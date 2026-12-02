import "server-only";

// API SGS do Banco Central (pública, sem token).
// 12 = CDI diário (% a.d.), 432 = Selic meta (% a.a.), 433 = IPCA mensal (%).

export const SERIES_BCB = { cdi: 12, selicMeta: 432, ipca: 433 } as const;

function br(d: string): string {
  const [a, m, dia] = d.split("-");
  return `${dia}/${m}/${a}`;
}

function iso(d: string): string {
  const [dia, m, a] = d.split("/");
  return `${a}-${m}-${dia}`;
}

/** Série do SGS entre duas datas (AAAA-MM-DD). Cache de 6 horas. Lança em caso de falha. */
export async function serieBcb(codigo: number, inicio: string, fim: string): Promise<{ data: string; valor: number }[]> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados?formato=json&dataInicial=${br(inicio)}&dataFinal=${br(fim)}`;
  const resp = await fetch(url, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(8000) });
  if (!resp.ok) throw new Error(`BCB respondeu ${resp.status}`);
  const json = (await resp.json()) as { data: string; valor: string }[];
  if (!Array.isArray(json)) throw new Error("BCB: resposta inesperada");
  return json.map((p) => ({ data: iso(p.data), valor: Number(p.valor) })).filter((p) => Number.isFinite(p.valor));
}

/** Últimos N valores de uma série. */
export async function ultimosBcb(codigo: number, n = 1): Promise<{ data: string; valor: number }[]> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados/ultimos/${n}?formato=json`;
  const resp = await fetch(url, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(8000) });
  if (!resp.ok) throw new Error(`BCB respondeu ${resp.status}`);
  const json = (await resp.json()) as { data: string; valor: string }[];
  return json.map((p) => ({ data: iso(p.data), valor: Number(p.valor) }));
}
