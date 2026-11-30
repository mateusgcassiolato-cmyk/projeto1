import type { Data } from "./store";
import type { Habit } from "./types";
import { addDays, parseDate, todayStr, weekStartOf } from "./date";
import { weekStats } from "./stats";

/* ---------------- XP e níveis (estilo Habitica) ---------------- */

export const XP_RULES = [
  ["Ritual da manhã", 10],
  ["Encerramento do dia", 20],
  ["Planejamento semanal", 50],
  ["Bloco feito (parcial = metade)", 10],
  ["Minuto de foco", 1],
  ["Tarefa concluída", 3],
  ["Hábito do dia", 5],
  ["Registro de energia", 1],
] as const;

export function totalXp(d: Data) {
  let xp = 0;
  xp += d.mornings.length * 10;
  xp += d.dayReviews.reduce((a, r) => a + (r.minimal ? 10 : 20), 0);
  xp += d.weekPlans.filter((w) => w.doneAt).length * 50;
  xp += d.blocks.reduce((a, b) => a + (b.status === "feito" ? 10 : b.status === "parcial" ? 5 : 0), 0);
  xp += d.focus.reduce((a, f) => a + f.minutes, 0);
  xp += d.tasks.filter((t) => t.status === "feita").length * 3;
  xp += Object.values(d.habitLog).reduce((a, ids) => a + ids.length * 5, 0);
  xp += d.energy.length;
  return xp;
}

export const LEVEL_NAMES = [
  "Iniciante",
  "Aprendiz do Tempo",
  "Construtor de Blocos",
  "Guardião do Foco",
  "Criativo Consistente",
  "Arquiteto da Rotina",
  "Mestre dos Blocos",
  "Lenda do Foco",
];

/** Nível n exige 100·n·(n−1)/2 XP acumulado (100, 300, 600, 1000…). */
export function levelInfo(xp: number) {
  let level = 1;
  while (xp >= (100 * level * (level + 1)) / 2) level++;
  const floor = (100 * (level - 1) * level) / 2;
  const ceil = (100 * level * (level + 1)) / 2;
  return {
    level,
    name: LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)],
    xp,
    into: xp - floor,
    needed: ceil - floor,
    pct: (xp - floor) / (ceil - floor),
  };
}

/* ---------------- Hábitos ---------------- */

export const habitDueOn = (h: Habit, date: string) => !h.archived && h.weekdays.includes(parseDate(date).getDay());

/** Sequência de dias programados concluídos (hoje conta se feito; se não, começa de ontem). */
export function habitStreak(h: Habit, log: Record<string, string[]>) {
  let date = todayStr();
  if (!(log[date] ?? []).includes(h.id)) date = addDays(date, -1);
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    if (habitDueOn(h, date)) {
      if ((log[date] ?? []).includes(h.id)) streak++;
      else break;
    }
    if (new Date(h.createdAt) > parseDate(date)) break;
    date = addDays(date, -1);
  }
  return streak;
}

/** % de dias programados cumpridos nos últimos 30 dias. */
export function habitRate(h: Habit, log: Record<string, string[]>) {
  let due = 0;
  let done = 0;
  for (let i = 0; i < 30; i++) {
    const date = addDays(todayStr(), -i);
    if (parseDate(date).getTime() + 86400000 < h.createdAt) break;
    if (!habitDueOn(h, date)) continue;
    due++;
    if ((log[date] ?? []).includes(h.id)) done++;
  }
  return due ? done / due : null;
}

/* ---------------- Conquistas ---------------- */

export interface AchievementDef {
  id: string;
  emoji: string;
  title: string;
  text: string;
  check: (d: Data) => boolean;
}

const focusTotal = (d: Data) => d.focus.reduce((a, f) => a + f.minutes, 0);

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "dia-modelo", emoji: "🧭", title: "Mapa traçado", text: "Criou seu Dia Médio Perfeito", check: (d) => d.template.length > 0 },
  { id: "primeiro-foco", emoji: "🎯", title: "Primeiro mergulho", text: "Completou a primeira sessão de foco", check: (d) => d.focus.length > 0 },
  { id: "foco-90", emoji: "🌊", title: "Mergulho profundo", text: "Uma sessão de foco de 90 minutos ou mais", check: (d) => d.focus.some((f) => f.minutes >= 90) },
  { id: "foco-10h", emoji: "⏳", title: "10 horas de foco", text: "Somou 10 horas de foco profundo", check: (d) => focusTotal(d) >= 600 },
  { id: "foco-50h", emoji: "🏔️", title: "50 horas de foco", text: "Somou 50 horas de foco profundo", check: (d) => focusTotal(d) >= 3000 },
  { id: "primeiro-encerramento", emoji: "🌙", title: "Desligou de verdade", text: "Fez o primeiro encerramento do dia", check: (d) => d.dayReviews.length > 0 },
  { id: "semana-completa", emoji: "🗓️", title: "Semana fechada", text: "5 encerramentos na mesma semana", check: (d) => weekCount(d.dayReviews.map((r) => r.date)) >= 5 },
  { id: "rituais-30", emoji: "🔁", title: "Hábito formado", text: "30 dias encerrados com ritual", check: (d) => d.dayReviews.length >= 30 },
  { id: "planejador", emoji: "🧱", title: "Arquiteto da semana", text: "Fez o planejamento semanal 4 vezes", check: (d) => d.weekPlans.filter((w) => w.doneAt).length >= 4 },
  { id: "caixa-zero", emoji: "📭", title: "Caixa zerada", text: "Processou 10+ tarefas e zerou a caixa", check: (d) => d.tasks.filter((t) => t.status !== "caixa").length >= 10 && !d.tasks.some((t) => t.status === "caixa") },
  { id: "tarefas-50", emoji: "✅", title: "50 entregas", text: "Concluiu 50 tarefas", check: (d) => d.tasks.filter((t) => t.status === "feita").length >= 50 },
  { id: "energia-20", emoji: "⚡", title: "Autoconhecimento", text: "20 registros de energia", check: (d) => d.energy.length >= 20 },
  { id: "habito-7", emoji: "🔥", title: "7 dias seguidos", text: "Manteve um hábito por 7 dias programados", check: (d) => d.habits.some((h) => habitStreak(h, d.habitLog) >= 7) },
  { id: "habito-30", emoji: "💎", title: "30 dias seguidos", text: "Manteve um hábito por 30 dias programados", check: (d) => d.habits.some((h) => habitStreak(h, d.habitLog) >= 30) },
  { id: "meta-semana", emoji: "🏆", title: "Meta batida", text: "Atingiu a meta semanal de foco", check: (d) => weekStats(d, weekStartOf(todayStr())).deepMin >= d.settings.weeklyFocusGoalHours * 60 },
  { id: "destravou", emoji: "🔓", title: "Destravou", text: "Usou o kit anti-bloqueio e funcionou", check: (d) => d.antiBlock.some((a) => a.helped) },
];

function weekCount(dates: string[]) {
  const acc: Record<string, number> = {};
  for (const date of dates) acc[weekStartOf(date)] = (acc[weekStartOf(date)] ?? 0) + 1;
  return Math.max(0, ...Object.values(acc));
}

/* ---------------- Frases ---------------- */

export const QUOTES = [
  "Feito é melhor que perfeito.",
  "Você não precisa de mais tempo. Precisa de blocos protegidos.",
  "Um bloco de cada vez.",
  "Constância vence intensidade.",
  "Descanso também é parte do trabalho criativo.",
  "Comece pequeno. Comece agora.",
  "O plano serve você, não o contrário.",
  "Proteja seu pico de energia como um compromisso.",
  "Dias ruins também contam. Só não abandone.",
  "Clareza antes de velocidade.",
];

export const quoteOfDay = () => QUOTES[Math.floor(Date.now() / 86400000) % QUOTES.length];
