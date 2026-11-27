const pad = (n: number) => String(n).padStart(2, "0");

export const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayStr = () => toDateStr(new Date());

export const parseDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s: string, n: number) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};

/** Segunda-feira da semana da data informada. */
export const weekStartOf = (s: string) => {
  const d = parseDate(s);
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return toDateStr(d);
};

export const weekDays = (weekStart: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const fromMin = (min: number) => {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

export const durationMin = (start: string, end: string) => Math.max(0, toMin(end) - toMin(start));

export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const WEEKDAYS_LONG = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export const formatDayLong = (s: string) => {
  const d = parseDate(s);
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
};

export const formatDayShort = (s: string) => {
  const d = parseDate(s);
  return `${WEEKDAYS_SHORT[d.getDay()]} ${d.getDate()}`;
};

export const formatHours = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}min`;
  return m ? `${h}h${pad(m)}` : `${h}h`;
};

/** ISO com o fuso local (ex.: 2026-11-27T09:00:00-03:00), usado no Google Agenda. */
export const toLocalIso = (date: string, hhmm: string) => {
  const d = parseDate(date);
  const [h, m] = hhmm.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return `${date}T${pad(h)}:${pad(m)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
};

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Semana alvo do planejamento: no fim de semana, planeja a próxima. */
export const planningWeekStart = () => {
  const d = new Date().getDay();
  const ws = weekStartOf(todayStr());
  return d === 0 || d === 6 ? addDays(ws, 7) : ws;
};
