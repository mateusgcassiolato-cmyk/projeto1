import { ordenarLancamentos } from "./posicao";
import type { Lancamento } from "./tipos";

/** Tabela de preços: ticker → lista ordenada de [data, fechamento]. */
export type TabelaPrecos = Map<string, [string, number][]>;

export interface PontoCarteira {
  data: string;
  patrimonio: number;
  /** fluxo líquido do dia: compras (+) e vendas (−), com custos */
  fluxo: number;
  /** proventos líquidos pagos no dia */
  proventos: number;
  /** total aportado acumulado (compras − vendas) */
  investidoLiquido: number;
}

export interface PagamentoProvento {
  data_pagamento: string;
  valorLiquido: number;
}

/** Último fechamento conhecido até `data` (busca binária). */
export function precoNaData(serie: [string, number][] | undefined, data: string): number | null {
  if (!serie || serie.length === 0) return null;
  let lo = 0;
  let hi = serie.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (serie[mid][0] <= data) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans >= 0 ? serie[ans][1] : null;
}

/**
 * Reconstrói o patrimônio diário a partir dos lançamentos e do histórico de preços.
 * `datas` deve vir em ordem crescente (dias úteis com cotação).
 */
export function serieCarteira(
  datas: string[],
  lancamentos: Lancamento[],
  precos: TabelaPrecos,
  pagamentos: PagamentoProvento[] = [],
): PontoCarteira[] {
  const ls = ordenarLancamentos(lancamentos);
  const qtd = new Map<string, number>();
  const pagPorDia = new Map<string, number>();
  for (const p of pagamentos) pagPorDia.set(p.data_pagamento, (pagPorDia.get(p.data_pagamento) ?? 0) + p.valorLiquido);

  const resultado: PontoCarteira[] = [];
  let i = 0;
  let investido = 0;
  let dataAnterior = "";
  for (const data of datas) {
    let fluxo = 0;
    while (i < ls.length && ls[i].data <= data) {
      const l = ls[i];
      const valor = l.quantidade * l.preco;
      if (l.tipo === "compra") {
        qtd.set(l.ticker, (qtd.get(l.ticker) ?? 0) + l.quantidade);
        fluxo += valor + (l.custos || 0);
      } else {
        qtd.set(l.ticker, (qtd.get(l.ticker) ?? 0) - l.quantidade);
        fluxo -= valor - (l.custos || 0);
      }
      i++;
    }
    investido += fluxo;
    let patrimonio = 0;
    qtd.forEach((q, t) => {
      if (q <= 0) return;
      const p = precoNaData(precos.get(t), data);
      if (p != null) patrimonio += q * p;
    });
    let proventos = 0;
    pagPorDia.forEach((v, d) => {
      if (d > dataAnterior && d <= data) proventos += v;
    });
    resultado.push({ data, patrimonio, fluxo, proventos, investidoLiquido: investido });
    dataAnterior = data;
  }
  return resultado;
}

/**
 * Rentabilidade ponderada pelo tempo (TWR), acumulada, em %.
 * Retorno do dia: (V_t + D_t) / (V_{t−1} + F_t) − 1, com fluxo F no início do dia
 * e proventos D somados só quando `comProventos`.
 * Retorna a série acumulada (mesmo tamanho da entrada).
 */
export function twrAcumulado(serie: PontoCarteira[], comProventos = true): { data: string; acumulado: number }[] {
  let fator = 1;
  let anterior = 0;
  return serie.map((p) => {
    const base = anterior + p.fluxo;
    if (base > 1e-9) {
      const r = (p.patrimonio + (comProventos ? p.proventos : 0)) / base - 1;
      fator *= 1 + r;
    }
    anterior = p.patrimonio;
    return { data: p.data, acumulado: (fator - 1) * 100 };
  });
}

/** TWR entre duas posições da série acumulada (em %). */
export function twrPeriodo(acum: { data: string; acumulado: number }[], dataInicio: string): number {
  if (acum.length === 0) return 0;
  const fim = 1 + acum[acum.length - 1].acumulado / 100;
  let base = 1;
  for (const p of acum) {
    if (p.data < dataInicio) base = 1 + p.acumulado / 100;
    else break;
  }
  return (fim / base - 1) * 100;
}

/**
 * Rentabilidade simples (%) sobre o total comprado:
 * (patrimônio atual + vendas líquidas + proventos − compras) ÷ compras.
 */
export function rentabilidadeSimples(
  lancamentos: Lancamento[],
  patrimonioAtual: number,
  proventosRecebidos = 0,
): number | null {
  let compras = 0;
  let vendas = 0;
  for (const l of lancamentos) {
    if (l.tipo === "compra") compras += l.quantidade * l.preco + (l.custos || 0);
    else vendas += l.quantidade * l.preco - (l.custos || 0);
  }
  if (compras <= 0) return null;
  return ((patrimonioAtual + vendas + proventosRecebidos - compras) / compras) * 100;
}

/** Acumula taxas diárias do CDI (% ao dia) em índice (%), na ordem das datas. */
export function cdiAcumulado(taxasDiarias: { data: string; taxa: number }[]): { data: string; acumulado: number }[] {
  let fator = 1;
  return taxasDiarias.map((t) => {
    fator *= 1 + t.taxa / 100;
    return { data: t.data, acumulado: (fator - 1) * 100 };
  });
}

/** Rebaseia uma série de preços (ex.: Ibovespa) para variação % desde o primeiro ponto. */
export function variacaoDesdeInicio(serie: { data: string; valor: number }[]): { data: string; acumulado: number }[] {
  if (serie.length === 0) return [];
  const base = serie[0].valor;
  return serie.map((p) => ({ data: p.data, acumulado: (p.valor / base - 1) * 100 }));
}

/** Rebaseia uma série acumulada (%) para começar em 0 numa nova data inicial. */
export function rebasear(serie: { data: string; acumulado: number }[]): { data: string; acumulado: number }[] {
  if (serie.length === 0) return [];
  const base = 1 + serie[0].acumulado / 100;
  return serie.map((p) => ({ data: p.data, acumulado: ((1 + p.acumulado / 100) / base - 1) * 100 }));
}

/** CDI anual líquido de IR, a partir da taxa anual bruta. */
export function cdiLiquido(cdiAnualPct: number, aliquotaIrPct = 15): number {
  return cdiAnualPct * (1 - aliquotaIrPct / 100);
}

/** Converte taxa diária (% a.d.) em anual (% a.a.), base 252 dias úteis. */
export function taxaDiariaParaAnual(taxaDiariaPct: number): number {
  return (Math.pow(1 + taxaDiariaPct / 100, 252) - 1) * 100;
}
