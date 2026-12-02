import "server-only";
import { serieBcb, SERIES_BCB } from "./bcb";
import { somarDias } from "./calculos/proventos";
import { cdiAcumulado, serieCarteira, twrAcumulado, twrPeriodo, variacaoDesdeInicio, type TabelaPrecos } from "./calculos/rentabilidade";
import { TICKER_IBOV } from "./cotacoes";
import { carregarHistorico, type DadosCarteira } from "./dados";
import type { ClienteSupabase } from "./supabase/server";
import type { PontoEvolucao } from "@/components/GraficoEvolucao";

export interface Evolucao {
  pontos: PontoEvolucao[];
  rentabilidadeAno: number | null;
  rentabilidadeAnoSemProventos: number | null;
  cdiIndisponivel: boolean;
}

/** Reconstrói a evolução diária da carteira e alinha CDI e Ibovespa. */
export async function montarEvolucao(supabase: ClienteSupabase, d: DadosCarteira): Promise<Evolucao> {
  const vazio: Evolucao = { pontos: [], rentabilidadeAno: null, rentabilidadeAnoSemProventos: null, cdiIndisponivel: false };
  if (d.lancamentos.length === 0) return vazio;

  const inicio = d.lancamentos[0].data;
  const tickers = Array.from(new Set(d.lancamentos.map((l) => l.ticker)));
  const precos: TabelaPrecos = await carregarHistorico(supabase, [...tickers, TICKER_IBOV], somarDias(inicio, -7));

  // Hoje: usa a cotação atual como último ponto.
  for (const l of d.linhas) {
    if (l.cotacao == null) continue;
    const s = precos.get(l.ticker) ?? [];
    if (s.length && s[s.length - 1][0] === d.hoje) s[s.length - 1][1] = l.cotacao;
    else s.push([d.hoje, l.cotacao]);
    precos.set(l.ticker, s);
  }

  const datasSet = new Set<string>();
  precos.forEach((s, t) => {
    if (t === TICKER_IBOV) return;
    s.forEach(([data]) => data >= inicio && datasSet.add(data));
  });
  const datas = Array.from(datasSet).sort();
  if (datas.length === 0) return vazio;

  const pagamentos = d.proventosUsuario
    .filter((p) => p.data_pagamento && p.data_pagamento <= d.hoje)
    .map((p) => ({ data_pagamento: p.data_pagamento as string, valorLiquido: p.valorLiquido }));
  const serie = serieCarteira(datas, d.lancamentos, precos, pagamentos);
  const twr = twrAcumulado(serie, true);
  const twrSem = twrAcumulado(serie, false);
  const anoInicio = `${d.hoje.slice(0, 4)}-01-01`;

  // CDI (BCB) — se falhar, o gráfico segue sem ele.
  let cdiMapa = new Map<string, number>();
  let cdiIndisponivel = false;
  try {
    const taxas = await serieBcb(SERIES_BCB.cdi, datas[0], d.hoje);
    // A taxa do dia d remunera de d para d+1: acumulamos até o dia anterior.
    const acum = cdiAcumulado(taxas.map((t) => ({ data: t.data, taxa: t.valor })));
    let k = 0;
    let atual = 0;
    for (const data of datas) {
      while (k < acum.length && acum[k].data < data) atual = acum[k++].acumulado;
      cdiMapa.set(data, atual);
    }
  } catch {
    cdiIndisponivel = true;
    cdiMapa = new Map();
  }

  // Ibovespa
  const ibovSerie = (precos.get(TICKER_IBOV) ?? []).filter(([data]) => data >= datas[0]);
  const ibovVar = variacaoDesdeInicio(ibovSerie.map(([data, valor]) => ({ data, valor })));
  const ibovMapa = new Map(ibovVar.map((p) => [p.data, p.acumulado]));
  let ultimoIbov: number | null = null;

  const pontos: PontoEvolucao[] = datas.map((data, i) => {
    if (ibovMapa.has(data)) ultimoIbov = ibovMapa.get(data)!;
    return {
      data,
      carteira: serie[i].patrimonio > 0 || twr[i].acumulado !== 0 ? twr[i].acumulado : null,
      cdi: cdiMapa.has(data) ? cdiMapa.get(data)! : null,
      ibov: ultimoIbov,
    };
  });

  return {
    pontos,
    rentabilidadeAno: twrPeriodo(twr, anoInicio),
    rentabilidadeAnoSemProventos: twrPeriodo(twrSem, anoInicio),
    cdiIndisponivel,
  };
}
