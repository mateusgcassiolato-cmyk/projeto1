import "server-only";

// Cliente da brapi.dev. SOMENTE servidor: o token vem de BRAPI_TOKEN e é enviado
// no cabeçalho Authorization — nunca chega ao navegador.

const BASE = "https://brapi.dev/api";
const TIMEOUT_MS = 8000;

export interface CotacaoBrapi {
  ticker: string;
  nome: string | null;
  preco: number;
  precoAnterior: number | null;
  variacaoDia: number | null;
  variacaoPct: number | null;
  cotadoEm: string | null;
}

export class ErroBrapi extends Error {
  constructor(mensagem: string, public status?: number) {
    super(mensagem);
  }
}

async function chamar(caminho: string, params: Record<string, string> = {}): Promise<any> {
  const token = process.env.BRAPI_TOKEN;
  const url = new URL(`${BASE}${caminho}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const resp = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!resp.ok) {
    let msg = `brapi respondeu ${resp.status}`;
    try {
      const corpo = await resp.json();
      if (corpo?.message) msg += `: ${corpo.message}`;
    } catch {}
    throw new ErroBrapi(msg, resp.status);
  }
  return resp.json();
}

function converterCotacao(r: any): CotacaoBrapi | null {
  if (!r || typeof r.regularMarketPrice !== "number") return null;
  return {
    ticker: String(r.symbol).toUpperCase(),
    nome: r.longName ?? r.shortName ?? null,
    preco: r.regularMarketPrice,
    precoAnterior: typeof r.regularMarketPreviousClose === "number" ? r.regularMarketPreviousClose : null,
    variacaoDia: typeof r.regularMarketChange === "number" ? r.regularMarketChange : null,
    variacaoPct: typeof r.regularMarketChangePercent === "number" ? r.regularMarketChangePercent : null,
    cotadoEm: r.regularMarketTime
      ? new Date(typeof r.regularMarketTime === "number" && r.regularMarketTime < 1e12 ? r.regularMarketTime * 1000 : r.regularMarketTime).toISOString()
      : null,
  };
}

/**
 * Cotações atuais. O plano gratuito aceita 1 ativo por requisição, então
 * buscamos um a um em paralelo. Retorna as que deram certo + lista de falhas.
 */
export async function buscarCotacoes(tickers: string[]): Promise<{ cotacoes: CotacaoBrapi[]; falhas: string[] }> {
  const resultados = await Promise.allSettled(
    tickers.map(async (t) => {
      const json = await chamar(`/quote/${encodeURIComponent(t)}`);
      const c = converterCotacao(json?.results?.[0]);
      if (!c) throw new ErroBrapi(`sem cotação para ${t}`);
      return c;
    }),
  );
  const cotacoes: CotacaoBrapi[] = [];
  const falhas: string[] = [];
  resultados.forEach((r, i) => (r.status === "fulfilled" ? cotacoes.push(r.value) : falhas.push(tickers[i])));
  return { cotacoes, falhas };
}

/** Histórico diário de fechamentos. Tenta o intervalo pedido e cai para intervalos menores (plano gratuito). */
export async function buscarHistorico(
  ticker: string,
  intervalos: string[] = ["1y", "6mo", "3mo", "1mo"],
): Promise<{ data: string; fechamento: number }[]> {
  let ultimoErro: unknown;
  for (const range of intervalos) {
    try {
      const json = await chamar(`/quote/${encodeURIComponent(ticker)}`, { range, interval: "1d" });
      const pts: any[] = json?.results?.[0]?.historicalDataPrice ?? [];
      return pts
        .filter((p) => typeof p.close === "number" && p.close > 0)
        .map((p) => ({ data: new Date(p.date * 1000).toISOString().slice(0, 10), fechamento: p.close }));
    } catch (e) {
      ultimoErro = e;
      if (e instanceof ErroBrapi && e.status && e.status !== 400 && e.status !== 401 && e.status !== 403) break;
    }
  }
  throw ultimoErro ?? new ErroBrapi("falha ao buscar histórico");
}
