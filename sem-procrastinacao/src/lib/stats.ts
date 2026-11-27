import type { Block, BlockType, EnergyLog } from "./types";
import type { Data } from "./store";
import { addDays, durationMin, parseDate, toDateStr, toMin, weekDays } from "./date";

/** Média de energia por hora do dia (só horas com registros). */
export function energyByHour(logs: EnergyLog[]) {
  const acc: Record<number, { sum: number; n: number }> = {};
  for (const l of logs) {
    const h = new Date(l.ts).getHours();
    acc[h] ??= { sum: 0, n: 0 };
    acc[h].sum += l.level;
    acc[h].n++;
  }
  return Array.from({ length: 24 }, (_, h) => ({ hour: h, avg: acc[h] ? acc[h].sum / acc[h].n : null, n: acc[h]?.n ?? 0 }));
}

/** Melhor e pior janela de energia, quando há dados suficientes. */
export function energyInsight(logs: EnergyLog[]) {
  if (logs.length < 6) return null;
  const byHour = energyByHour(logs).filter((h) => h.avg !== null) as { hour: number; avg: number; n: number }[];
  if (byHour.length < 3) return null;
  const sorted = [...byHour].sort((a, b) => b.avg - a.avg);
  return { peak: sorted.slice(0, 2).map((h) => h.hour).sort((a, b) => a - b), low: sorted.slice(-2).map((h) => h.hour).sort((a, b) => a - b) };
}

export function weekStats(d: Data, weekStart: string) {
  const days = weekDays(weekStart);
  const inWeek = (date: string) => days.includes(date);
  const blocks = d.blocks.filter((b) => inWeek(b.date));
  const now = new Date();
  const today = toDateStr(now);
  const nowM = now.getHours() * 60 + now.getMinutes();
  // só conta blocos que já terminaram (ou que já foram marcados)
  const past = blocks.filter((b) => b.status !== "planejado" || b.date < today || (b.date === today && toMin(b.end) <= nowM));
  const done = past.filter((b) => b.status === "feito").length + past.filter((b) => b.status === "parcial").length * 0.5;
  const reviewed = past.filter((b) => b.status !== "planejado").length;

  const start = parseDate(weekStart).getTime();
  const end = parseDate(addDays(weekStart, 7)).getTime();
  const inRange = (ts: number) => ts >= start && ts < end;

  const focusMin = d.focus.filter((f) => inRange(f.startedAt)).reduce((a, f) => a + f.minutes, 0);
  const deepDoneMin = blocks
    .filter((b) => b.type === "criacao" && (b.status === "feito" || b.status === "parcial"))
    .reduce((a, b) => a + durationMin(b.start, b.end) * (b.status === "parcial" ? 0.5 : 1), 0);
  const energy = d.energy.filter((e) => inRange(e.ts));
  const reviews = d.dayReviews.filter((r) => inWeek(r.date));
  const mornings = d.mornings.filter((m) => inWeek(m.date));
  const plan = d.weekPlans.find((w) => w.weekStart === weekStart);

  const byType = {} as Record<BlockType, number>;
  for (const b of blocks) byType[b.type] = (byType[b.type] ?? 0) + durationMin(b.start, b.end);

  const energyAvg = energy.length ? energy.reduce((a, e) => a + e.level, 0) / energy.length : null;
  const energyStd = energy.length > 1 && energyAvg !== null
    ? Math.sqrt(energy.reduce((a, e) => a + (e.level - energyAvg) ** 2, 0) / energy.length)
    : null;

  return {
    plannedBlocks: blocks.length,
    pastBlocks: past.length,
    reviewedBlocks: reviewed,
    completion: past.length ? done / past.length : null,
    focusMin,
    deepMin: Math.max(focusMin, deepDoneMin),
    energyAvg,
    energyStd,
    moodAvg: reviews.length ? reviews.reduce((a, r) => a + r.mood, 0) / reviews.length : null,
    closings: reviews.length,
    mornings: mornings.length,
    plannedAhead: !!plan?.doneAt,
    priorities: plan?.priorities.filter(Boolean) ?? [],
    byType,
    tasksDone: d.tasks.filter((t) => t.doneAt && inRange(t.doneAt)).length,
  };
}

export function deepMinutesOnDay(blocks: Block[], date: string) {
  return blocks.filter((b) => b.date === date && b.type === "criacao").reduce((a, b) => a + durationMin(b.start, b.end), 0);
}

export function plannedMinutesOnDay(blocks: Block[], date: string) {
  return blocks.filter((b) => b.date === date && b.type !== "descanso").reduce((a, b) => a + durationMin(b.start, b.end), 0);
}

/** Dias com ritual de encerramento nos últimos N dias (sequência flexível, sem culpa). */
export function closingsInLast(d: Data, n: number) {
  const today = toDateStr(new Date());
  const from = addDays(today, -(n - 1));
  return d.dayReviews.filter((r) => r.date >= from && r.date <= today).length;
}
