import type { Lancamento, Posicao } from "./tipos";

const EPS = 1e-9;

/** Ordena lançamentos por data e, no mesmo dia, pela ordem de criação. */
export function ordenarLancamentos<T extends Pick<Lancamento, "data" | "criado_em">>(ls: T[]): T[] {
  return [...ls].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    return (a.criado_em ?? "").localeCompare(b.criado_em ?? "");
  });
}

/**
 * Preço médio ponderado com custos.
 * - Compra: custo += quantidade × preço + custos; preço médio = custo / quantidade.
 * - Venda: NÃO altera o preço médio. Lucro realizado = quantidade × preço − custos − quantidade × PM.
 * - Se a posição zera, o preço médio volta a zero.
 */
export function calcularPosicao(ticker: string, lancamentos: Lancamento[]): Posicao {
  let quantidade = 0;
  let custo = 0;
  let lucroRealizado = 0;
  let totalComprado = 0;

  for (const l of ordenarLancamentos(lancamentos.filter((x) => x.ticker === ticker))) {
    if (l.tipo === "compra") {
      const valor = l.quantidade * l.preco + (l.custos || 0);
      custo += valor;
      totalComprado += valor;
      quantidade += l.quantidade;
    } else {
      if (l.quantidade > quantidade + EPS) {
        throw new Error(
          `Venda de ${l.quantidade} ${ticker} em ${l.data} maior que a posição (${quantidade}).`,
        );
      }
      const pm = quantidade > 0 ? custo / quantidade : 0;
      lucroRealizado += l.quantidade * l.preco - (l.custos || 0) - l.quantidade * pm;
      quantidade -= l.quantidade;
      custo = quantidade > EPS ? pm * quantidade : 0;
      if (quantidade <= EPS) quantidade = 0;
    }
  }

  const precoMedio = quantidade > 0 ? custo / quantidade : 0;
  return { ticker, quantidade, precoMedio, valorInvestido: custo, lucroRealizado, totalComprado };
}

export function calcularPosicoes(lancamentos: Lancamento[]): Posicao[] {
  const tickers = Array.from(new Set(lancamentos.map((l) => l.ticker))).sort();
  return tickers.map((t) => calcularPosicao(t, lancamentos));
}

/** Quantidade em carteira ao fim do dia `data` (inclui operações do próprio dia). */
export function quantidadeNaData(ticker: string, data: string, lancamentos: Lancamento[]): number {
  let q = 0;
  for (const l of lancamentos) {
    if (l.ticker !== ticker || l.data > data) continue;
    q += l.tipo === "compra" ? l.quantidade : -l.quantidade;
  }
  return Math.max(0, q);
}

/** Lucro/prejuízo não realizado = (cotação − preço médio) × quantidade. */
export function lucroNaoRealizado(p: Pick<Posicao, "quantidade" | "precoMedio">, cotacao: number): number {
  return (cotacao - p.precoMedio) * p.quantidade;
}

/** Desvio de peso em pontos percentuais (peso atual − peso-alvo). */
export function desvioPeso(pesoAtualPct: number, pesoAlvoPct: number): number {
  return pesoAtualPct - pesoAlvoPct;
}

export function desvioRelevante(desvioPp: number, limitePp = 2): boolean {
  return Math.abs(desvioPp) > limitePp;
}

/**
 * Valida que nenhuma venda ultrapassa a posição na data.
 * Retorna mensagem de erro ou null.
 */
export function validarLancamentos(lancamentos: Lancamento[]): string | null {
  const porTicker = new Map<string, number>();
  for (const l of ordenarLancamentos(lancamentos)) {
    const q = porTicker.get(l.ticker) ?? 0;
    const nova = l.tipo === "compra" ? q + l.quantidade : q - l.quantidade;
    if (nova < -EPS) {
      return `Venda de ${l.quantidade} ${l.ticker} em ${l.data} deixaria a posição negativa (${q} em carteira).`;
    }
    porTicker.set(l.ticker, nova);
  }
  return null;
}
