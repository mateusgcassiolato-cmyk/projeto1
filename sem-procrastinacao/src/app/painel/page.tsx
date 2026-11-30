"use client";

import Link from "next/link";
import { ArrowRight, Settings as Gear } from "lucide-react";
import { Hydrated, PageHeader, Stat } from "@/components/ui";
import { useStore } from "@/lib/store";
import { energyInsight, weekStats } from "@/lib/stats";
import { BLOCK_TYPES, BLOCK_TYPE_LIST } from "@/lib/blocks";
import { addDays, formatHours, todayStr, weekStartOf } from "@/lib/date";

export default function PainelPage() {
  return (
    <Hydrated>
      <Painel />
    </Hydrated>
  );
}

const pct = (v: number | null) => (v === null ? "–" : `${Math.round(v * 100)}%`);
const one = (v: number | null) => (v === null ? "–" : v.toFixed(1));

function Painel() {
  const s = useStore();
  const ws = weekStartOf(todayStr());
  const cur = weekStats(s, ws);
  const prev = weekStats(s, addDays(ws, -7));
  const insight = energyInsight(s.energy);

  const weeks = Array.from({ length: 8 }, (_, i) => addDays(ws, -7 * (7 - i))).map((w) => ({ w, st: weekStats(s, w) }));
  const maxFocus = Math.max(s.settings.weeklyFocusGoalHours * 60, ...weeks.map((x) => x.st.deepMin), 60);
  const goal = s.settings.weeklyFocusGoalHours * 60;
  const habitsDone7 = Array.from({ length: 7 }, (_, i) => (s.habitLog[addDays(todayStr(), -i)] ?? []).length).reduce((a, b) => a + b, 0);

  const totalType = BLOCK_TYPE_LIST.reduce((a, t) => a + (cur.byType[t] ?? 0), 0);

  const suggestions: string[] = [];
  if (prev.pastBlocks >= 5 && prev.completion !== null && prev.completion < 0.6)
    suggestions.push(`Semana passada você planejou ${prev.pastBlocks} blocos e cumpriu cerca de ${pct(prev.completion)}. Que tal planejar menos blocos e cumprir mais?`);
  if (insight) suggestions.push(`Seu pico de energia é às ${insight.peak.map((h) => `${h}h`).join(" e ")}. Garanta que seus blocos de criação estejam lá.`);
  if (cur.deepMin === 0 && new Date().getDay() >= 3) suggestions.push("Nenhum foco profundo registrado nesta semana ainda. Que tal um bloco de criação de 50 minutos hoje?");
  if (cur.closings < 3 && new Date().getDay() >= 4) suggestions.push("Poucos encerramentos esta semana. Use a versão mínima (30s) nos dias difíceis: o que importa é não abandonar.");

  return (
    <div>
      <PageHeader
        kicker="Progresso"
        title="Sua semana em números."
        action={
          <Link href="/ajustes/" className="rounded-full bg-ink-700 p-2.5 text-neutral-400" aria-label="Ajustes">
            <Gear size={18} />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Foco profundo" value={formatHours(cur.deepMin)} sub={`semana passada: ${formatHours(prev.deepMin)}`} />
        <Stat label="Blocos cumpridos" value={pct(cur.completion)} sub={`${cur.reviewedBlocks}/${cur.pastBlocks} marcados`} />
        <Stat label="Energia média" value={one(cur.energyAvg)} sub="de 5" />
        <Stat label="Dias encerrados" value={`${cur.closings}/7`} sub={`${cur.tasksDone} tarefas concluídas`} />
      </div>

      <section className="card mt-4">
        <div className="mb-3 flex items-end justify-between">
          <p className="font-semibold text-white">Foco profundo · 8 semanas</p>
          <p className="text-[11px] text-neutral-500">meta {s.settings.weeklyFocusGoalHours}h</p>
        </div>
        <div className="relative flex h-32 items-end gap-2">
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-brand/40" style={{ bottom: `${(goal / maxFocus) * 100}%` }} />
          {weeks.map(({ w, st }, i) => (
            <div key={w} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] tabular-nums text-neutral-500">{st.deepMin ? Math.round(st.deepMin / 60) + "h" : ""}</span>
              <div
                className={`w-full rounded-md ${st.deepMin >= goal ? "bg-brand" : i === 7 ? "bg-brand/60" : "bg-ink-500"}`}
                style={{ height: `${Math.max(3, (st.deepMin / maxFocus) * 100)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-2">
          {weeks.map(({ w }, i) => (
            <span key={w} className="flex-1 text-center text-[10px] text-neutral-500">{i === 7 ? "agora" : w.slice(8, 10) + "/" + w.slice(5, 7)}</span>
          ))}
        </div>
      </section>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link href="/habitos/" className="card p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Hábitos · 7 dias</p>
          <p className="mt-1 text-xl font-bold text-white">{habitsDone7} {habitsDone7 === 1 ? "check-in" : "check-ins"}</p>
        </Link>
        <Link href="/conquistas/" className="card p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Conquistas</p>
          <p className="mt-1 text-xl font-bold text-white">{s.achievements.length} desbloqueadas</p>
        </Link>
      </div>

      {suggestions.length > 0 && (
        <div className="mt-4 space-y-2">
          {suggestions.map((t, i) => (
            <p key={i} className="rounded-xl border border-brand/40 bg-brand-soft p-3 text-sm text-brand">💡 {t}</p>
          ))}
        </div>
      )}

      {totalType > 0 && (
        <section className="card mt-4">
          <p className="label">Distribuição da semana</p>
          <ul className="space-y-2">
            {BLOCK_TYPE_LIST.filter((t) => cur.byType[t]).map((t) => (
              <li key={t} className="flex items-center gap-3 text-sm">
                <span className="w-20 shrink-0 font-bold" style={{ color: BLOCK_TYPES[t].color }}>{BLOCK_TYPES[t].short}</span>
                <div className="h-2 flex-1 rounded-full bg-ink-600">
                  <div className="h-full rounded-full" style={{ width: `${(cur.byType[t] / totalType) * 100}%`, background: BLOCK_TYPES[t].color }} />
                </div>
                <span className="w-12 text-right text-xs text-neutral-400">{formatHours(cur.byType[t])}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/diagnostico/" className="card mt-6 flex items-center justify-between">
        <div>
          <p className="step text-xs">DIAGNÓSTICO</p>
          <p className="mt-1 font-bold text-white">Mapa de energia, sabotadores e dia modelo</p>
        </div>
        <ArrowRight className="text-brand" />
      </Link>
    </div>
  );
}
