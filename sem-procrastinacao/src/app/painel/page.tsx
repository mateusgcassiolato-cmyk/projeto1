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

      {suggestions.length > 0 && (
        <div className="mt-4 space-y-2">
          {suggestions.map((t, i) => (
            <p key={i} className="rounded-xl border border-sun/40 bg-sun-soft p-3 text-sm text-sun">💡 {t}</p>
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
          <p className="step text-xs">[DIAGNÓSTICO]</p>
          <p className="mt-1 font-bold text-white">Mapa de energia, sabotadores e dia modelo</p>
        </div>
        <ArrowRight className="text-sun" />
      </Link>
    </div>
  );
}
