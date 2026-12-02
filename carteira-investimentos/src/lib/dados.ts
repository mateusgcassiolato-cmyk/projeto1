import "server-only";
import { redirect } from "next/navigation";
import { calcularPosicoes, desvioPeso, desvioRelevante, lucroNaoRealizado } from "./calculos/posicao";
import { dy12m, precoTetoBazin, precoTetoProjetado, proventosDoUsuario, proventosPorCota12m, type ProventoDoUsuario } from "./calculos/proventos";
import type { Lancamento, Provento } from "./calculos/tipos";
import { garantirHistorico, obterCotacoes, TICKER_IBOV, type ResultadoCotacoes } from "./cotacoes";
import { hojeBrasilia } from "./formato";
import { criarClienteServidor, usuarioAtual, type ClienteSupabase } from "./supabase/server";

export interface Ativo {
  id: string;
  ticker: string;
  nome: string | null;
  tipo: "acao" | "fii";
  setor: string;
  peso_alvo: number;
  preco_teto_manual: number | null;
  ativo_exemplo: boolean;
}

export interface LancamentoDb extends Lancamento {
  id: string;
  observacao: string | null;
  exemplo: boolean;
  criado_em: string;
}

export interface ProventoDb extends Provento {
  id: string;
  status: "anunciado" | "recebido";
  fonte: string;
  exemplo: boolean;
}

export interface Configuracoes {
  taxa_bazin: number;
  aliquota_ir_jcp: number;
  aliquota_ir_cdi: number;
  desvio_peso_alerta: number;
  concentracao_max_ativo: number;
  concentracao_max_setor: number;
  dy_minimo: number;
  [k: string]: unknown;
}

const CONFIG_PADRAO: Configuracoes = {
  taxa_bazin: 7,
  aliquota_ir_jcp: 17.5,
  aliquota_ir_cdi: 15,
  desvio_peso_alerta: 2,
  concentracao_max_ativo: 15,
  concentracao_max_setor: 35,
  dy_minimo: 6,
};

export interface LinhaCarteira {
  ticker: string;
  nome: string | null;
  tipo: "acao" | "fii";
  setor: string;
  pesoAlvo: number;
  quantidade: number;
  precoMedio: number;
  valorInvestido: number;
  lucroRealizado: number;
  cotacao: number | null;
  origemCotacao: string | null;
  variacaoDiaPct: number | null;
  variacaoDiaValor: number | null;
  valorAtual: number;
  lucro: number | null;
  lucroPct: number | null;
  pesoAtual: number;
  desvio: number;
  desvioRelevante: boolean;
  dy12m: number | null;
  dpa12m: number;
  precoTeto: number | null;
  precoTetoFonte: "manual" | "bazin" | null;
  precoTetoProjetado: number | null;
  exemplo: boolean;
}

export interface DadosCarteira {
  userId: string;
  email: string | null;
  hoje: string;
  ativos: Ativo[];
  lancamentos: LancamentoDb[];
  proventos: ProventoDb[];
  proventosUsuario: ProventoDoUsuario[];
  config: Configuracoes;
  linhas: LinhaCarteira[];
  cotacoes: Omit<ResultadoCotacoes, "cotacoes">;
  totais: {
    patrimonio: number;
    investido: number;
    lucro: number;
    lucroPct: number | null;
    lucroRealizado: number;
    variacaoDia: number | null;
    variacaoDiaPct: number | null;
  };
  temExemplo: boolean;
}

/** Busca todas as linhas (o Supabase limita a 1000 por requisição). */
export async function selecionarTodos<T>(
  montar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pagina = 1000,
): Promise<T[]> {
  const todos: T[] = [];
  for (let de = 0; ; de += pagina) {
    const { data, error } = await montar(de, de + pagina - 1);
    if (error) throw error;
    todos.push(...(data ?? []));
    if (!data || data.length < pagina) break;
  }
  return todos;
}

const num = (v: unknown) => (v == null ? 0 : Number(v));

export async function exigirUsuario() {
  const supabase = await criarClienteServidor();
  const user = await usuarioAtual(supabase);
  if (!user) redirect("/login");
  return { supabase, user };
}

async function carregarBase(supabase: ClienteSupabase) {
  const [ativosR, lancs, provs, cfgR] = await Promise.all([
    supabase.from("ativos").select("*").order("ticker"),
    selecionarTodos<any>((de, ate) => supabase.from("lancamentos").select("*").order("data").order("criado_em").range(de, ate)),
    selecionarTodos<any>((de, ate) => supabase.from("proventos").select("*").order("data_com").range(de, ate)),
    supabase.from("configuracoes").select("*").maybeSingle(),
  ]);
  const ativos: Ativo[] = (ativosR.data ?? []).map((a: any) => ({
    ...a,
    peso_alvo: num(a.peso_alvo),
    preco_teto_manual: a.preco_teto_manual == null ? null : Number(a.preco_teto_manual),
  }));
  const lancamentos: LancamentoDb[] = lancs.map((l: any) => ({
    ...l,
    quantidade: num(l.quantidade),
    preco: num(l.preco),
    custos: num(l.custos),
  }));
  const proventos: ProventoDb[] = provs.map((p: any) => ({ ...p, valor_por_cota: num(p.valor_por_cota) }));
  const config: Configuracoes = { ...CONFIG_PADRAO };
  if (cfgR.data) {
    for (const [k, v] of Object.entries(cfgR.data)) config[k] = typeof v === "string" && !isNaN(Number(v)) ? Number(v) : v;
  }
  return { ativos, lancamentos, proventos, config };
}

/** Carrega e calcula a carteira do usuário logado. */
export async function carregarCarteira(opcoes: { historico?: boolean } = {}): Promise<DadosCarteira & { supabase: ClienteSupabase }> {
  const { supabase, user } = await exigirUsuario();
  const hoje = hojeBrasilia();
  const { ativos, lancamentos, proventos, config } = await carregarBase(supabase);

  const posicoes = calcularPosicoes(lancamentos);
  const emCarteira = posicoes.filter((p) => p.quantidade > 0);
  const tickers = emCarteira.map((p) => p.ticker);

  if (opcoes.historico) {
    // Atualiza o histórico real (brapi) apenas quando estiver desatualizado.
    await garantirHistorico(supabase, user.id, [...tickers, TICKER_IBOV]);
  }
  const resCot = await obterCotacoes(supabase, user.id, tickers);

  const proventosUsuario = proventosDoUsuario(proventos, lancamentos, hoje, config.aliquota_ir_jcp);
  const anoAtual = Number(hoje.slice(0, 4));
  const mapaAtivos = new Map(ativos.map((a) => [a.ticker, a]));

  const parciais = emCarteira.map((p) => {
    const a = mapaAtivos.get(p.ticker);
    const c = resCot.cotacoes.get(p.ticker);
    const cotacao = c?.preco ?? null;
    const valorAtual = cotacao != null ? cotacao * p.quantidade : p.valorInvestido;
    return { p, a, c, cotacao, valorAtual };
  });
  const patrimonio = parciais.reduce((s, x) => s + x.valorAtual, 0);

  const linhas: LinhaCarteira[] = parciais.map(({ p, a, c, cotacao, valorAtual }) => {
    const pesoAtual = patrimonio > 0 ? (valorAtual / patrimonio) * 100 : 0;
    const pesoAlvo = a?.peso_alvo ?? 0;
    const desvio = desvioPeso(pesoAtual, pesoAlvo);
    const lucro = cotacao != null ? lucroNaoRealizado(p, cotacao) : null;
    const bazin = precoTetoBazin(proventos, p.ticker, anoAtual, config.taxa_bazin, 5);
    const dpa12m = proventosPorCota12m(proventos, p.ticker, hoje);
    const manual = a?.preco_teto_manual ?? null;
    return {
      ticker: p.ticker,
      nome: a?.nome ?? null,
      tipo: a?.tipo ?? "acao",
      setor: a?.setor ?? "Não classificado",
      pesoAlvo,
      quantidade: p.quantidade,
      precoMedio: p.precoMedio,
      valorInvestido: p.valorInvestido,
      lucroRealizado: p.lucroRealizado,
      cotacao,
      origemCotacao: c?.origem ?? null,
      variacaoDiaPct: c?.variacaoPct ?? null,
      variacaoDiaValor: c?.variacaoDia != null ? c.variacaoDia * p.quantidade : null,
      valorAtual,
      lucro,
      lucroPct: lucro != null && p.valorInvestido > 0 ? (lucro / p.valorInvestido) * 100 : null,
      pesoAtual,
      desvio,
      desvioRelevante: desvioRelevante(desvio, config.desvio_peso_alerta),
      dy12m: cotacao != null ? dy12m(proventos, p.ticker, cotacao, hoje) : null,
      dpa12m,
      precoTeto: manual ?? bazin?.precoTeto ?? null,
      precoTetoFonte: manual != null ? "manual" : bazin ? "bazin" : null,
      precoTetoProjetado: precoTetoProjetado(dpa12m, config.taxa_bazin),
      exemplo: a?.ativo_exemplo ?? false,
    };
  });

  const investido = linhas.reduce((s, l) => s + l.valorInvestido, 0);
  const lucro = linhas.reduce((s, l) => s + (l.lucro ?? 0), 0);
  const comVariacao = linhas.filter((l) => l.variacaoDiaValor != null);
  const variacaoDia = comVariacao.length ? comVariacao.reduce((s, l) => s + (l.variacaoDiaValor ?? 0), 0) : null;
  const patrimonioOntem = variacaoDia != null ? patrimonio - variacaoDia : null;

  const temExemplo = ativos.some((a) => a.ativo_exemplo) || lancamentos.some((l) => l.exemplo) || proventos.some((p) => p.exemplo);

  return {
    supabase,
    userId: user.id,
    email: user.email ?? null,
    hoje,
    ativos,
    lancamentos,
    proventos,
    proventosUsuario,
    config,
    linhas: linhas.sort((a, b) => b.valorAtual - a.valorAtual),
    cotacoes: {
      atualizadoEm: resCot.atualizadoEm,
      usandoUltimosSalvos: resCot.usandoUltimosSalvos,
      semCotacao: resCot.semCotacao,
    },
    totais: {
      patrimonio,
      investido,
      lucro,
      lucroPct: investido > 0 ? (lucro / investido) * 100 : null,
      lucroRealizado: posicoes.reduce((s, p) => s + p.lucroRealizado, 0),
      variacaoDia,
      variacaoDiaPct: variacaoDia != null && patrimonioOntem && patrimonioOntem > 0 ? (variacaoDia / patrimonioOntem) * 100 : null,
    },
    temExemplo,
  };
}

/** Histórico de preços (ticker → [data, fechamento][]) a partir de uma data. */
export async function carregarHistorico(supabase: ClienteSupabase, tickers: string[], desde: string) {
  const linhas = await selecionarTodos<any>((de, ate) =>
    supabase
      .from("historico_precos")
      .select("ticker, data, fechamento")
      .in("ticker", tickers)
      .gte("data", desde)
      .order("data")
      .order("ticker")
      .range(de, ate),
  );
  const mapa = new Map<string, [string, number][]>();
  for (const l of linhas) {
    const arr = mapa.get(l.ticker) ?? [];
    arr.push([l.data, Number(l.fechamento)]);
    mapa.set(l.ticker, arr);
  }
  return mapa;
}

export async function existeDadoExemplo(supabase: ClienteSupabase): Promise<boolean> {
  const [a, l] = await Promise.all([
    supabase.from("ativos").select("id", { count: "exact", head: true }).eq("ativo_exemplo", true),
    supabase.from("lancamentos").select("id", { count: "exact", head: true }).eq("exemplo", true),
  ]);
  return (a.count ?? 0) > 0 || (l.count ?? 0) > 0;
}
