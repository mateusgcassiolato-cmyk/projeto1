"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Hydrated, PageHeader } from "@/components/ui";
import { snapshot, useStore } from "@/lib/store";
import { ACHIEVEMENTS, levelInfo, totalXp, XP_RULES } from "@/lib/progress";
import { parseDate } from "@/lib/date";

export default function ConquistasPage() {
  return (
    <Hydrated>
      <Conquistas />
    </Hydrated>
  );
}

const MOODS = ["😵", "😕", "😐", "🙂", "🔥"];

function Conquistas() {
  const s = useStore();
  const [tab, setTab] = useState<"conquistas" | "vitorias">("conquistas");
  const lvl = levelInfo(totalXp(snapshot()));
  const unlocked = new Map(s.achievements.map((a) => [a.id, a.at]));
  const wins = [...s.dayReviews].filter((r) => r.wins.trim()).sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div>
      <PageHeader kicker="Sua jornada" title="Cada bloco conta." />

      <section className="card mb-5 overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand text-2xl font-bold text-black">{lvl.level}</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-neutral-500">Nível {lvl.level}</p>
            <p className="truncate text-lg font-bold text-white">{lvl.name}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-600">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${lvl.pct * 100}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-neutral-500">
              {lvl.into} / {lvl.needed} XP para o nível {lvl.level + 1} · {lvl.xp} XP no total
            </p>
          </div>
        </div>
        <details className="mt-4 text-sm text-neutral-400">
          <summary className="cursor-pointer text-xs font-semibold text-brand">Como ganhar XP</summary>
          <ul className="mt-2 space-y-1">
            {XP_RULES.map(([l, v]) => (
              <li key={l} className="flex justify-between">
                <span>{l}</span>
                <span className="font-semibold text-white">+{v}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-ink-800 p-1">
        {(["conquistas", "vitorias"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-lg py-2 text-sm font-semibold ${tab === t ? "bg-ink-600 text-white" : "text-neutral-500"}`}>
            {t === "conquistas" ? `Conquistas ${unlocked.size}/${ACHIEVEMENTS.length}` : `Mural de vitórias (${wins.length})`}
          </button>
        ))}
      </div>

      {tab === "conquistas" ? (
        <div className="grid grid-cols-2 gap-2">
          {ACHIEVEMENTS.map((a) => {
            const at = unlocked.get(a.id);
            return (
              <div key={a.id} className={`rounded-2xl border p-4 ${at ? "border-brand/30 bg-brand-soft" : "border-white/[0.04] bg-ink-800"}`}>
                <div className={`text-3xl ${at ? "" : "opacity-25 grayscale"}`}>{at ? a.emoji : <Lock size={26} className="text-neutral-600" />}</div>
                <p className={`mt-2 text-sm font-semibold ${at ? "text-white" : "text-neutral-500"}`}>{a.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-neutral-500">{a.text}</p>
                {at && <p className="mt-1 text-[10px] font-semibold text-brand">{new Date(at).toLocaleDateString("pt-BR")}</p>}
              </div>
            );
          })}
        </div>
      ) : wins.length === 0 ? (
        <div className="card text-center">
          <p className="text-2xl">🏅</p>
          <p className="mt-1 font-semibold text-white">Suas vitórias aparecem aqui</p>
          <p className="muted mt-1">Escreva o que avançou no encerramento do dia. Releia nos dias difíceis.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {wins.map((r) => (
            <li key={r.date} className="card">
              <div className="mb-1 flex items-center justify-between text-xs text-neutral-500">
                <span className="capitalize">{parseDate(r.date).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" })}</span>
                <span className="text-base">{MOODS[(r.mood ?? 3) - 1]}</span>
              </div>
              <p className="text-[15px] leading-relaxed text-white">{r.wins}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
