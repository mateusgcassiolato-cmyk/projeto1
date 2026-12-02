import { quantidadeNaData } from "./posicao";
import type { Lancamento, Provento } from "./tipos";

export interface ProventoDoUsuario extends Provento {
  quantidade: number;
  valorBruto: number;
  impostoRetido: number;
  valorLiquido: number;
  situacao: "recebido" | "a_receber";
}

/** Data (AAAA-MM-DD) somando dias. */
export function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function somarMeses(data: string, meses: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + meses);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d.toISOString().slice(0, 10);
}

/** JCP: IR retido na fonte. Dividendos e rendimentos de FII (PF): isentos aqui. */
export function impostoProvento(tipo: Provento["tipo"], valorBruto: number, aliquotaJcpPct: number): number {
  return tipo === "jcp" ? valorBruto * (aliquotaJcpPct / 100) : 0;
}

/**
 * Provento só é do usuário se ele tinha o ativo no fechamento da data-com.
 * Fica "a receber" até a data de pagamento (inclusive quando ainda sem data).
 */
export function proventosDoUsuario(
  proventos: Provento[],
  lancamentos: Lancamento[],
  hoje: string,
  aliquotaJcpPct = 17.5,
): ProventoDoUsuario[] {
  const resultado: ProventoDoUsuario[] = [];
  for (const p of proventos) {
    const quantidade = quantidadeNaData(p.ticker, p.data_com, lancamentos);
    if (quantidade <= 0) continue;
    const valorBruto = quantidade * p.valor_por_cota;
    const impostoRetido = impostoProvento(p.tipo, valorBruto, aliquotaJcpPct);
    resultado.push({
      ...p,
      quantidade,
      valorBruto,
      impostoRetido,
      valorLiquido: valorBruto - impostoRetido,
      situacao: p.data_pagamento && p.data_pagamento <= hoje ? "recebido" : "a_receber",
    });
  }
  return resultado.sort((a, b) => (a.data_com < b.data_com ? -1 : 1));
}

/** Soma dos proventos por cota com data-com nos últimos 12 meses (hoje − 12m, hoje]. */
export function proventosPorCota12m(proventos: Provento[], ticker: string, hoje: string): number {
  const inicio = somarMeses(hoje, -12);
  return proventos
    .filter((p) => p.ticker === ticker && p.data_com > inicio && p.data_com <= hoje)
    .reduce((s, p) => s + p.valor_por_cota, 0);
}

/** DY 12 meses = proventos por ação com data-com nos últimos 12 meses ÷ cotação. Em %. */
export function dy12m(proventos: Provento[], ticker: string, cotacao: number, hoje: string): number | null {
  if (!cotacao || cotacao <= 0) return null;
  return (proventosPorCota12m(proventos, ticker, hoje) / cotacao) * 100;
}

/** Yield on cost = proventos (brutos) dos últimos 12 meses ÷ valor investido. Em %. */
export function yieldOnCost(proventosUsuario: ProventoDoUsuario[], valorInvestido: number, hoje: string): number | null {
  if (valorInvestido <= 0) return null;
  const inicio = somarMeses(hoje, -12);
  const total = proventosUsuario
    .filter((p) => p.data_com > inicio && p.data_com <= hoje)
    .reduce((s, p) => s + p.valorBruto, 0);
  return (total / valorInvestido) * 100;
}

/**
 * Lei 15.270/2025: retenção de 10% quando uma mesma empresa paga mais de
 * R$ 50 mil em dividendos à mesma pessoa física no mesmo mês.
 * Retorna as combinações (ticker, mês de pagamento) acima do limite.
 */
export function alertasRetencaoMensal(
  proventosUsuario: ProventoDoUsuario[],
  limite = 50000,
): { ticker: string; mes: string; total: number }[] {
  const soma = new Map<string, number>();
  for (const p of proventosUsuario) {
    if (p.tipo === "jcp" || !p.data_pagamento) continue;
    const chave = `${p.ticker}|${p.data_pagamento.slice(0, 7)}`;
    soma.set(chave, (soma.get(chave) ?? 0) + p.valorBruto);
  }
  return Array.from(soma.entries())
    .filter(([, total]) => total > limite)
    .map(([chave, total]) => {
      const [ticker, mes] = chave.split("|");
      return { ticker, mes, total };
    });
}

/** Proventos (por cota) somados por ano-calendário da data-com. */
export function dpaPorAno(proventos: Provento[], ticker: string): Map<number, number> {
  const m = new Map<number, number>();
  for (const p of proventos) {
    if (p.ticker !== ticker) continue;
    const ano = Number(p.data_com.slice(0, 4));
    m.set(ano, (m.get(ano) ?? 0) + p.valor_por_cota);
  }
  return m;
}

/**
 * Preço-teto de Bazin = média do DPA dos últimos `anos` anos completos ÷ taxa mínima.
 * Anos sem pagamento contam como zero. Retorna null se não houver nenhum provento no período.
 */
export function precoTetoBazin(
  proventos: Provento[],
  ticker: string,
  anoAtual: number,
  taxaPct = 7,
  anos = 5,
): { precoTeto: number; dpaMedio: number } | null {
  const porAno = dpaPorAno(proventos, ticker);
  let soma = 0;
  let algum = false;
  for (let a = anoAtual - anos; a < anoAtual; a++) {
    const v = porAno.get(a) ?? 0;
    if (v > 0) algum = true;
    soma += v;
  }
  if (!algum || taxaPct <= 0) return null;
  const dpaMedio = soma / anos;
  return { dpaMedio, precoTeto: dpaMedio / (taxaPct / 100) };
}

/** Preço-teto com DPA projetado (ex.: DPA dos últimos 12 meses ou informado). */
export function precoTetoProjetado(dpaProjetado: number, taxaPct = 7): number | null {
  if (dpaProjetado <= 0 || taxaPct <= 0) return null;
  return dpaProjetado / (taxaPct / 100);
}

/** Quantos dos últimos `janela` anos completos tiveram pagamento. */
export function anosComPagamento(proventos: Provento[], ticker: string, anoAtual: number, janela = 6): number {
  const porAno = dpaPorAno(proventos, ticker);
  let n = 0;
  for (let a = anoAtual - janela; a < anoAtual; a++) if ((porAno.get(a) ?? 0) > 0) n++;
  return n;
}
