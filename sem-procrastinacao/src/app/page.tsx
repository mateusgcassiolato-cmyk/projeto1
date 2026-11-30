"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronRight, CloudUpload, Settings as Gear, Sparkles, Target } from "lucide-react";
import { Hydrated, Scale, Toast } from "@/components/ui";
import { BlockTasks } from "@/components/BlockTasks";
import { BlockEditSheet } from "@/components/BlockEditSheet";
import { AntiBlockSheet } from "@/components/AntiBlock";
import { useGoogle } from "@/components/useGoogle";
import { snapshot, useStore } from "@/lib/store";
import { BLOCK_TYPES } from "@/lib/blocks";
import { formatDayLong, formatHours, nowMin, planningWeekStart, toMin, todayStr, weekStartOf } from "@/lib/date";
import { habitDueOn, habitStreak, levelInfo, quoteOfDay, totalXp } from "@/lib/progress";
import { weekStats } from "@/lib/stats";
import { backupDue, exportJson } from "@/lib/backup";
import { reward } from "@/lib/feedback";
import type { Block } from "@/lib/types";

export default function AgoraPage() {
  return (
    <Hydrated>
      <Agora />
    </Hydrated>
  );
}

function Agora() {
  const s = useStore();
  const google = useGoogle();
  const [, setTick] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [editing, setEditing] = useState<Block | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [energyDone, setEnergyDone] = useState(false);
  const [showBackup, setShowBackup] = useState(false);

  useEffect(() => {
    const i = setInterval(() => setTick((n) => n + 1), 30_000);
    setShowBackup(backupDue());
    return () => clearInterval(i);
  }, []);

  const today = todayStr();
  const now = nowMin();
  const hour = new Date().getHours();
  const todays = s.blocks.filter((b) => b.date === today);
  const current = todays.find((b) => toMin(b.start) <= now && now < toMin(b.end));
  const upcoming = todays.filter((b) => toMin(b.start) > now);
  const next = upcoming[0];

  const morning = s.mornings.find((m) => m.date === today);
  const closed = s.dayReviews.find((r) => r.date === today);
  const lastEnergy = s.energy[s.energy.length - 1];
  const askEnergy = !energyDone && hour >= 7 && hour < 22 && (!lastEnergy || Date.now() - lastEnergy.ts > 2.5 * 3600_000);
  const weekPlanned = s.weekPlans.some((w) => w.weekStart === planningWeekStart() && w.doneAt);
  const weekday = new Date().getDay();
  const isPlanningDay = weekday === s.settings.weeklyDay || weekday === 1;
  const onboarding = s.template.length === 0 && s.blocks.length === 0;

  const lvl = levelInfo(totalXp(snapshot()));
  const week = weekStats(s, weekStartOf(today));
  const goalMin = s.settings.weeklyFocusGoalHours * 60;
  const goalPct = Math.min(1, week.deepMin / goalMin);
  const habitsToday = s.habits.filter((h) => habitDueOn(h, today));
  const habitsDone = habitsToday.filter((h) => (s.habitLog[today] ?? []).includes(h.id)).length;

  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const doBackup = async () => {
    try {
      if (google.hasClientId) await google.backup();
      else exportJson();
      setShowBackup(false);
      setToast("Backup feito ✓");
    } catch (e) {
      setToast((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium capitalize text-neutral-500">{formatDayLong(today)}</p>
          <h1 className="h1 mt-1">
            {greeting}
            {s.settings.name ? `, ${s.settings.name}` : ""}.
          </h1>
          <p className="mt-1 text-sm text-neutral-500">{quoteOfDay()}</p>
        </div>
        <Link href="/ajustes/" className="shrink-0 rounded-full bg-ink-700 p-2.5 text-neutral-400" aria-label="Ajustes">
          <Gear size={20} />
        </Link>
      </header>

      {!onboarding && (
        <div className="grid grid-cols-2 gap-2">
          <Link href="/conquistas/" className="card flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-base font-bold text-black">{lvl.level}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{lvl.name}</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-500">
                <div className="h-full rounded-full bg-brand" style={{ width: `${lvl.pct * 100}%` }} />
              </div>
            </div>
          </Link>
          <Link href="/painel/" className="card flex items-center gap-3 p-3">
            <Ring pct={goalPct} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">Foco da semana</p>
              <p className="text-[11px] text-neutral-500">
                {formatHours(week.deepMin)} de {s.settings.weeklyFocusGoalHours}h
              </p>
            </div>
          </Link>
        </div>
      )}

      {onboarding && (
        <section className="card border-brand/30">
          <span className="pill">Comece aqui</span>
          <h2 className="h2 mt-3">3 passos para montar seu sistema</h2>
          <ol className="mt-4 space-y-2 text-sm">
            {[
              ["/diagnostico/", "Diagnóstico", "monte seu Dia Médio Perfeito"],
              ["/semana/", "Estruture", "aplique o modelo na semana"],
              ["/ajustes/", "Conecte", "o Google Agenda (opcional)"],
            ].map(([href, t, d], i) => (
              <li key={href}>
                <Link href={href} className="flex items-center gap-3 rounded-xl bg-ink-800 p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">{i + 1}</span>
                  <span className="flex-1 text-neutral-300"><b className="font-semibold text-white">{t}</b>: {d}</span>
                  <ArrowRight size={16} className="text-brand" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!morning && hour >= 5 && hour < 13 && !onboarding && (
        <Link href="/rituais/manha/" className="card flex items-center justify-between border-brand/30">
          <div>
            <p className="step">Ritual da manhã · 2 min</p>
            <p className="mt-1 font-semibold text-white">Energia, blocos do dia e a UMA coisa de hoje</p>
          </div>
          <ArrowRight className="shrink-0 text-brand" />
        </Link>
      )}

      {morning?.oneThing && (
        <section className="card flex items-start gap-3">
          <Target className="mt-0.5 shrink-0 text-brand" size={20} />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">A UMA coisa de hoje</p>
            <p className="mt-0.5 font-semibold text-white">{morning.oneThing}</p>
          </div>
        </section>
      )}

      {current ? (
        <CurrentBlock block={current} onFocus={() => s.openFocus(current.id)} onStuck={() => setStuck(true)} />
      ) : (
        <section className="card">
          <p className="step">Agora</p>
          <h2 className="h2 mt-2">{todays.length === 0 ? "Nenhum bloco planejado hoje" : next ? "Intervalo livre" : "Blocos do dia concluídos"}</h2>
          <p className="muted mt-1">
            {next
              ? `Próximo: ${next.title} às ${next.start} (em ${formatHours(toMin(next.start) - now)}).`
              : todays.length === 0
                ? "Monte o dia em blocos para saber sempre o que fazer agora."
                : "Hora de fechar o dia e desligar."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {todays.length === 0 && <Link href="/semana/" className="btn-primary btn-sm">Planejar hoje</Link>}
            {next && <button onClick={() => setEditing(next)} className="btn-primary btn-sm">Começar o próximo agora</button>}
            <button onClick={() => s.openFocus()} className="btn-ghost btn-sm">Foco livre</button>
          </div>
        </section>
      )}

      {askEnergy && (
        <section className="card">
          <p className="mb-3 font-semibold text-white">Como está sua energia agora?</p>
          <Scale
            onChange={(v) => {
              s.logEnergy(v);
              setEnergyDone(true);
              setToast("Energia registrada (+1 XP)");
            }}
          />
        </section>
      )}

      {habitsToday.length > 0 && (
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-semibold text-white">Hábitos de hoje</p>
            <Link href="/habitos/" className="text-xs font-semibold text-neutral-500">
              {habitsDone}/{habitsToday.length} <ChevronRight size={14} className="inline" />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {habitsToday.map((h) => {
              const done = (s.habitLog[today] ?? []).includes(h.id);
              const streak = habitStreak(h, s.habitLog);
              return (
                <button
                  key={h.id}
                  onClick={() => {
                    if (!done) reward();
                    s.toggleHabit(h.id, today);
                  }}
                  className={`flex items-center gap-2 rounded-full py-2 pl-2 pr-3.5 text-sm font-semibold transition active:scale-95 ${done ? "bg-brand text-black" : "bg-ink-600 text-white"}`}
                >
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full ${done ? "bg-black/15" : "bg-ink-500"}`}>{done ? <Check size={14} strokeWidth={3} /> : h.emoji}</span>
                  {h.title}
                  {streak > 1 && <span className={done ? "text-black/60" : "text-brand"}>🔥{streak}</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}
      {s.habits.length === 0 && !onboarding && (
        <Link href="/habitos/" className="card flex items-center justify-between">
          <div>
            <p className="font-semibold text-white">Crie seus hábitos diários</p>
            <p className="text-xs text-neutral-500">Leitura, exercício, água… com sequência de dias 🔥</p>
          </div>
          <ArrowRight className="shrink-0 text-brand" />
        </Link>
      )}

      {upcoming.length > 0 && (
        <section>
          <p className="label mt-2">Ainda hoje</p>
          <ul className="space-y-1.5">
            {upcoming.map((b) => (
              <li key={b.id}>
                <button onClick={() => setEditing(b)} className="flex w-full items-center gap-3 rounded-xl bg-ink-800 px-3 py-2.5 text-left active:bg-ink-700">
                  <span className="h-8 w-1 rounded-full" style={{ background: BLOCK_TYPES[b.type].color }} />
                  <span className="w-24 text-xs tabular-nums text-neutral-400">
                    {b.start}–{b.end}
                  </span>
                  <span className="flex-1 truncate text-sm font-semibold text-white">{b.title}</span>
                  <ChevronRight size={16} className="text-neutral-600" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {showBackup && (
        <section className="card flex items-center gap-3 border-amber-400/20">
          <CloudUpload className="shrink-0 text-amber-300" size={22} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Faça um backup</p>
            <p className="text-xs text-neutral-500">{s.settings.lastBackupAt ? "Último backup há mais de 7 dias." : "Seus dados ainda estão só neste celular."}</p>
          </div>
          <button onClick={doBackup} disabled={!!google.busy} className="btn-primary btn-sm shrink-0">
            {google.busy ? "…" : google.hasClientId ? "Drive" : "Salvar"}
          </button>
        </section>
      )}

      {!closed && hour * 60 + new Date().getMinutes() >= toMin(s.settings.closingTime) - 30 && !onboarding && (
        <Link href="/rituais/encerramento/" className="card flex items-center justify-between border-brand/30">
          <div>
            <p className="step">Encerramento · 3 min</p>
            <p className="mt-1 font-semibold text-white">Marque o que avançou e desligue</p>
          </div>
          <ArrowRight className="shrink-0 text-brand" />
        </Link>
      )}
      {closed && (
        <section className="card text-center">
          <p className="text-2xl">🌙</p>
          <p className="mt-1 font-semibold text-white">Dia encerrado. Você avançou.</p>
        </section>
      )}

      {!weekPlanned && isPlanningDay && !onboarding && (
        <Link href="/rituais/semanal/" className="card flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="text-brand" size={20} />
            <div>
              <p className="font-semibold text-white">Planejamento semanal pendente</p>
              <p className="text-xs text-neutral-500">15 minutos que poupam a semana inteira · +50 XP</p>
            </div>
          </div>
          <ArrowRight className="shrink-0 text-brand" />
        </Link>
      )}

      <BlockEditSheet block={editing} onClose={() => setEditing(null)} />
      <AntiBlockSheet open={stuck} onClose={() => setStuck(false)} />
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function Ring({ pct }: { pct: number }) {
  const R = 16;
  const C = 2 * Math.PI * R;
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0 -rotate-90">
      <circle cx="20" cy="20" r={R} fill="none" stroke="#2e2e33" strokeWidth="5" />
      <circle cx="20" cy="20" r={R} fill="none" stroke="#22C55E" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
    </svg>
  );
}

function CurrentBlock({ block, onFocus, onStuck }: { block: Block; onFocus: () => void; onStuck: () => void }) {
  const { extendBlock, updateBlock, shiftBlocks } = useStore();
  const t = BLOCK_TYPES[block.type];
  const now = nowMin();
  const total = toMin(block.end) - toMin(block.start);
  const done = now - toMin(block.start);
  const left = toMin(block.end) - now;
  const [adjust, setAdjust] = useState(false);

  return (
    <section className="rounded-2xl p-[1px]" style={{ background: `linear-gradient(135deg, ${t.color}, transparent 70%)` }}>
      <div className="rounded-2xl bg-ink-700 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: t.color }}>
            Agora · {t.label}
          </span>
          <span className="text-xs tabular-nums text-neutral-400">
            {block.start}–{block.end}
          </span>
        </div>
        <h2 className="mt-2 text-[24px] font-bold leading-tight tracking-tight text-white">{block.title}</h2>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-500">
          <div className="h-full rounded-full" style={{ width: `${(done / total) * 100}%`, background: t.color }} />
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <p className="text-xs text-neutral-400">Faltam {formatHours(left)}</p>
          <button onClick={() => setAdjust((v) => !v)} className="text-xs font-semibold text-brand">
            {adjust ? "Fechar" : "Ajustar o dia"}
          </button>
        </div>

        {adjust && (
          <div className="mt-3 grid grid-cols-3 gap-1.5 animate-fade-in">
            <button onClick={() => extendBlock(block.id, 15)} className="btn-ghost btn-sm">+15 min</button>
            <button
              onClick={() => {
                updateBlock(block.id, { end: `${String(Math.floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`, status: "feito" });
                reward();
                setAdjust(false);
              }}
              className="btn-ghost btn-sm"
            >
              Terminei
            </button>
            <button onClick={() => { shiftBlocks(block.date, toMin(block.end), 30); setAdjust(false); }} className="btn-ghost btn-sm">
              Empurrar resto +30
            </button>
          </div>
        )}

        <div className="mt-4">
          <BlockTasks blockId={block.id} compact />
        </div>

        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <button onClick={onFocus} className="btn-primary">Entrar em foco</button>
          <button onClick={onStuck} className="btn-ghost">Travei</button>
        </div>
      </div>
    </section>
  );
}
