// Formatação no padrão brasileiro. Sinal explícito: "+" para ganho e "−" (U+2212) para perda.

export const MENOS = "−";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const numero2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Intl usa espaço não separável (U+00A0) após "R$"; normalizamos para espaço comum. */
function limpar(s: string): string {
  return s.replace(/ /g, " ").replace(/-/g, MENOS);
}

export function formatarMoeda(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return limpar(moeda.format(v));
}

/** R$ com sinal: "+R$ 10,00" / "−R$ 10,00". */
export function formatarMoedaSinal(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  if (Math.abs(v) < 0.005) return formatarMoeda(0);
  return (v > 0 ? "+" : MENOS) + limpar(moeda.format(Math.abs(v)));
}

export function formatarNumero(v: number | null | undefined, casas = 2): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const f = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  return limpar(f.format(v));
}

export function formatarQuantidade(v: number): string {
  return limpar(new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 }).format(v));
}

/** 12,3% */
export function formatarPct(v: number | null | undefined, casas = 1): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return limpar((casas === 1 ? numero1 : casas === 2 ? numero2 : new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })).format(v)) + "%";
}

/** +12,3% / −4,5% */
export function formatarPctSinal(v: number | null | undefined, casas = 1): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const arred = Number(v.toFixed(casas));
  if (arred === 0) return formatarPct(0, casas);
  return (v > 0 ? "+" : MENOS) + formatarPct(Math.abs(v), casas);
}

/** "+1,2 p.p." */
export function formatarPp(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const arred = Number(v.toFixed(1));
  const s = limpar(numero1.format(Math.abs(v)));
  return (arred === 0 ? "" : v > 0 ? "+" : MENOS) + s + " p.p.";
}

/** AAAA-MM-DD → DD/MM/AAAA */
export function formatarData(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function formatarDataCurta(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}`;
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function formatarMesAno(iso: string): string {
  const [a, m] = iso.split("-");
  return `${MESES[Number(m) - 1]}/${a.slice(2)}`;
}

/** HH:MM no fuso de Brasília. */
export function formatarHora(d: Date | string): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(dt);
}

/** Data de hoje (AAAA-MM-DD) no fuso de Brasília. */
export function hojeBrasilia(agora = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
  return partes;
}

/** Classe de cor (sempre acompanhada de sinal no texto). */
export function classeSinal(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v) || Math.abs(v) < 1e-9) return "text-slate-500 dark:text-slate-400";
  return v > 0 ? "text-ganho dark:text-ganho-dark" : "text-perda dark:text-perda-dark";
}
