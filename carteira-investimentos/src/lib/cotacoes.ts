import "server-only";
import { buscarCotacoes, buscarHistorico } from "./brapi";
import type { ClienteSupabase } from "./supabase/server";
import { hojeBrasilia } from "./formato";
import { somarDias } from "./calculos/proventos";

export const CACHE_MINUTOS = 15;
export const TICKER_IBOV = "^BVSP";

export interface Cotacao {
  ticker: string;
  preco: number;
  variacaoDia: number | null;
  variacaoPct: number | null;
  atualizadoEm: string | null;
  origem: "brapi" | "cache" | "historico";
}

export interface ResultadoCotacoes {
  cotacoes: Map<string, Cotacao>;
  /** horário (ISO) da cotação mais antiga em uso */
  atualizadoEm: string | null;
  /** brapi falhou e usamos preços salvos */
  usandoUltimosSalvos: boolean;
  semCotacao: string[];
}

/**
 * Cotações com cache de 15 min em `cotacoes_cache`.
 * Se a brapi falhar, usa o último valor do cache (qualquer idade) e, na falta dele,
 * o último fechamento de `historico_precos`. Nunca lança.
 */
export async function obterCotacoes(supabase: ClienteSupabase, userId: string, tickers: string[]): Promise<ResultadoCotacoes> {
  const cotacoes = new Map<string, Cotacao>();
  if (tickers.length === 0) return { cotacoes, atualizadoEm: null, usandoUltimosSalvos: false, semCotacao: [] };

  const { data: cache } = await supabase.from("cotacoes_cache").select("*").in("ticker", tickers);
  const limite = Date.now() - CACHE_MINUTOS * 60_000;
  const emCache = new Map((cache ?? []).map((c: any) => [c.ticker, c]));
  const vencidos = tickers.filter((t) => {
    const c = emCache.get(t);
    return !c || new Date(c.atualizado_em).getTime() < limite;
  });

  let usandoUltimosSalvos = false;
  if (vencidos.length > 0) {
    let novas: Awaited<ReturnType<typeof buscarCotacoes>> = { cotacoes: [], falhas: vencidos };
    try {
      novas = await buscarCotacoes(vencidos);
    } catch {
      // tratado abaixo como falha total
    }
    if (novas.falhas.length > 0) usandoUltimosSalvos = true;
    if (novas.cotacoes.length > 0) {
      const agora = new Date().toISOString();
      const linhas = novas.cotacoes.map((c) => ({
        user_id: userId,
        ticker: c.ticker,
        nome: c.nome,
        preco: c.preco,
        preco_anterior: c.precoAnterior,
        variacao_dia: c.variacaoDia,
        variacao_pct: c.variacaoPct,
        cotado_em: c.cotadoEm,
        atualizado_em: agora,
      }));
      await supabase.from("cotacoes_cache").upsert(linhas, { onConflict: "user_id,ticker" });
      linhas.forEach((l) => emCache.set(l.ticker, l));
    }
  }

  emCache.forEach((c: any, t: string) => {
    if (!tickers.includes(t)) return;
    cotacoes.set(t, {
      ticker: t,
      preco: Number(c.preco),
      variacaoDia: c.variacao_dia == null ? null : Number(c.variacao_dia),
      variacaoPct: c.variacao_pct == null ? null : Number(c.variacao_pct),
      atualizadoEm: c.atualizado_em,
      origem: "brapi",
    });
  });

  // Sem cache: último fechamento salvo
  const faltando = tickers.filter((t) => !cotacoes.has(t));
  if (faltando.length > 0) {
    const { data: hist } = await supabase
      .from("historico_precos")
      .select("ticker, data, fechamento")
      .in("ticker", faltando)
      .gte("data", somarDias(hojeBrasilia(), -30))
      .order("data", { ascending: false });
    const porTicker = new Map<string, any[]>();
    (hist ?? []).forEach((h: any) => {
      const arr = porTicker.get(h.ticker) ?? [];
      arr.push(h);
      porTicker.set(h.ticker, arr);
    });
    porTicker.forEach((arr, t) => {
      const [ult, ant] = arr;
      const variacaoDia = ant ? Number(ult.fechamento) - Number(ant.fechamento) : null;
      cotacoes.set(t, {
        ticker: t,
        preco: Number(ult.fechamento),
        variacaoDia,
        variacaoPct: ant && variacaoDia != null ? (variacaoDia / Number(ant.fechamento)) * 100 : null,
        atualizadoEm: `${ult.data}T21:00:00.000Z`,
        origem: "historico",
      });
    });
  }

  if (vencidos.length > 0 && usandoUltimosSalvos) {
    vencidos.forEach((t) => {
      const c = cotacoes.get(t);
      if (c && c.origem === "brapi") c.origem = "cache";
    });
  }

  const datas = Array.from(cotacoes.values()).map((c) => c.atualizadoEm).filter(Boolean) as string[];
  datas.sort();
  return {
    cotacoes,
    atualizadoEm: datas[0] ?? null,
    usandoUltimosSalvos,
    semCotacao: tickers.filter((t) => !cotacoes.has(t)),
  };
}

/**
 * Garante histórico diário recente para os tickers (inclui o Ibovespa).
 * Só chama a brapi quando o último fechamento salvo tem mais de 5 dias.
 * Falhas são silenciosas: o sistema segue com o que tem.
 */
export async function garantirHistorico(supabase: ClienteSupabase, userId: string, tickers: string[]): Promise<void> {
  if (tickers.length === 0) return;
  const hoje = hojeBrasilia();
  const { data } = await supabase.rpc("ultimas_datas_historico", { p_tickers: tickers });
  const ultima = new Map<string, string>((data ?? []).map((r: any) => [r.ticker, r.ultima]));
  const desatualizados = tickers.filter((t) => {
    const u = ultima.get(t);
    return !u || u < somarDias(hoje, -5);
  });
  await Promise.allSettled(
    desatualizados.slice(0, 12).map(async (t) => {
      const pts = await buscarHistorico(t, ultima.has(t) ? ["3mo", "1mo"] : ["1y", "6mo", "3mo", "1mo"]);
      if (pts.length === 0) return;
      await supabase.from("historico_precos").upsert(
        pts.map((p) => ({ user_id: userId, ticker: t, data: p.data, fechamento: p.fechamento, exemplo: false })),
        { onConflict: "user_id,ticker,data" },
      );
    }),
  );
}
