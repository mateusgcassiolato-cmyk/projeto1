"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Settings as Gear, Sparkles, Target } from "lucide-react";
import { Hydrated, Scale, Toast } from "@/components/ui";
import { BlockTasks } from "@/components/BlockTasks";
import { FocusMode } from "@/components/FocusMode";
import { AntiBlockSheet } from "@/components/AntiBlock";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES } from "@/lib/blocks";
import { formatDayLong, formatHours, nowMin, planningWeekStart, toMin, todayStr } from "@/lib/date";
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
  const [, setTick] = useState(0);
  const [focusBlock, setFocusBlock] = useState<Block | "free" | null>(null);
  const [stuck, setStuck] = useState(false);
  const [capture, setCapture] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [energyDone, setEnergyDone] = useState(false);

  useEffect(() => {
    const i = setInterval(() => setTick((n) => n + 1), 30_000);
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

  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const doCapture = () => {
    if (!capture.trim()) return;
    s.addTask(capture.trim());
    setCapture("");
    setToast("Guardado na caixa de entrada ✓");
  };

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between">
        <div>
          <p className="text-sm font-bold capitalize text-neutral-500">{formatDayLong(today)}</p>
          <h1 className="h1 mt-1">
            {greeting}
            {s.settings.name ? `, ${s.settings.name}` : ""}.
          </h1>
        </div>
        <Link href="/ajustes/" className="rounded-full bg-ink-700 p-2.5 text-neutral-400" aria-label="Ajustes">
          <Gear size={20} />
        </Link>
      </header>

      {onboarding && (
        <section className="card border border-sun/40">
          <span className="pill">Comece aqui</span>
          <h2 className="h2 mt-3">3 passos para montar seu sistema</h2>
          <ol className="mt-4 space-y-3 text-sm">
            <li>
              <Link href="/diagnostico/" className="flex items-center justify-between rounded-lg bg-ink-800 p-3">
                <span><b className="step">[1]</b> <b className="text-white">Diagnóstico</b>: monte seu Dia Médio Perfeito</span>
                <ArrowRight size={16} className="text-sun" />
              </Link>
            </li>
            <li>
              <Link href="/semana/" className="flex items-center justify-between rounded-lg bg-ink-800 p-3">
                <span><b className="step">[2]</b> <b className="text-white">Estruture</b>: aplique o modelo na semana</span>
                <ArrowRight size={16} className="text-sun" />
              </Link>
            </li>
            <li>
              <Link href="/ajustes/" className="flex items-center justify-between rounded-lg bg-ink-800 p-3">
                <span><b className="step">[3]</b> <b className="text-white">Conecte</b> o Google Agenda</span>
                <ArrowRight size={16} className="text-sun" />
              </Link>
            </li>
          </ol>
        </section>
      )}

      {!morning && hour >= 5 && hour < 13 && !onboarding && (
        <Link href="/rituais/manha/" className="card flex items-center justify-between border border-sun/40">
          <div>
            <p className="step">[RITUAL DA MANHÃ · 2 MIN]</p>
            <p className="mt-1 font-bold text-white">Energia, blocos do dia e a UMA coisa de hoje</p>
          </div>
          <ArrowRight className="text-sun" />
        </Link>
      )}

      {morning?.oneThing && (
        <section className="card flex items-start gap-3">
          <Target className="mt-0.5 shrink-0 text-sun" size={20} />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">A UMA coisa de hoje</p>
            <p className="mt-0.5 font-bold text-white">{morning.oneThing}</p>
          </div>
        </section>
      )}

      {askEnergy && (
        <section className="card">
          <p className="mb-3 font-bold text-white">Como está sua energia agora?</p>
          <Scale
            onChange={(v) => {
              s.logEnergy(v);
              setEnergyDone(true);
              setToast("Energia registrada. Isso alimenta seu mapa de energia.");
            }}
          />
        </section>
      )}

      {current ? (
        <CurrentBlock block={current} onFocus={() => setFocusBlock(current)} onStuck={() => setStuck(true)} />
      ) : (
        <section className="card">
          <p className="step">[AGORA]</p>
          <h2 className="h2 mt-2">{todays.length === 0 ? "Nenhum bloco planejado hoje" : next ? "Intervalo livre" : "Blocos do dia concluídos"}</h2>
          <p className="muted mt-1">
            {next
              ? `Próximo: ${next.title} às ${next.start} (em ${formatHours(toMin(next.start) - now)}).`
              : todays.length === 0
                ? "Monte o dia em blocos para saber sempre o que fazer agora."
                : "Hora de fechar o dia e desligar."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {todays.length === 0 && (
              <Link href="/semana/" className="btn-primary btn-sm">
                Planejar hoje
              </Link>
            )}
            <button onClick={() => setFocusBlock("free")} className="btn-ghost btn-sm">
              Foco livre
            </button>
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section>
          <p className="label mt-2">Ainda hoje</p>
          <ul className="space-y-1.5">
            {upcoming.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-lg bg-ink-800 px-3 py-2.5">
                <span className="h-8 w-1 rounded-full" style={{ background: BLOCK_TYPES[b.type].color }} />
                <span className="w-24 font-mono text-xs text-neutral-400">
                  {b.start}–{b.end}
                </span>
                <span className="flex-1 truncate text-sm font-bold text-white">{b.title}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <p className="label">Captura rápida</p>
        <div className="flex gap-2">
          <input
            className="input py-2.5 text-sm"
            value={capture}
            onChange={(e) => setCapture(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && doCapture()}
            placeholder="Ideia, tarefa, lembrete…"
          />
          <button onClick={doCapture} className="btn-primary btn-sm">
            +
          </button>
        </div>
      </section>

      {!closed && hour * 60 + new Date().getMinutes() >= toMin(s.settings.closingTime) - 30 && !onboarding && (
        <Link href="/rituais/encerramento/" className="card flex items-center justify-between border border-sun/40">
          <div>
            <p className="step">[ENCERRAMENTO · 3 MIN]</p>
            <p className="mt-1 font-bold text-white">Marque o que avançou e desligue</p>
          </div>
          <ArrowRight className="text-sun" />
        </Link>
      )}
      {closed && (
        <section className="card text-center">
          <p className="text-2xl">🌙</p>
          <p className="mt-1 font-bold text-white">Dia encerrado. Você avançou.</p>
        </section>
      )}

      {!weekPlanned && isPlanningDay && !onboarding && (
        <Link href="/rituais/semanal/" className="card flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="text-sun" size={20} />
            <div>
              <p className="font-bold text-white">Planejamento semanal pendente</p>
              <p className="text-xs text-neutral-500">15 minutos que poupam a semana inteira</p>
            </div>
          </div>
          <ArrowRight className="text-sun" />
        </Link>
      )}

      {focusBlock && <FocusMode block={focusBlock === "free" ? undefined : focusBlock} onClose={() => setFocusBlock(null)} />}
      <AntiBlockSheet open={stuck} onClose={() => setStuck(false)} />
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function CurrentBlock({ block, onFocus, onStuck }: { block: Block; onFocus: () => void; onStuck: () => void }) {
  const t = BLOCK_TYPES[block.type];
  const now = nowMin();
  const total = toMin(block.end) - toMin(block.start);
  const done = now - toMin(block.start);
  const left = toMin(block.end) - now;
  return (
    <section className="rounded-xl p-[1px]" style={{ background: `linear-gradient(135deg, ${t.color}, transparent 70%)` }}>
      <div className="rounded-xl bg-ink-700 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: t.color }}>
            Agora · {t.label}
          </span>
          <span className="font-mono text-xs text-neutral-400">
            {block.start}–{block.end}
          </span>
        </div>
        <h2 className="mt-2 text-[26px] font-extrabold leading-tight text-white">{block.title}</h2>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-500">
          <div className="h-full rounded-full" style={{ width: `${(done / total) * 100}%`, background: t.color }} />
        </div>
        <p className="mt-1.5 text-xs text-neutral-400">Faltam {formatHours(left)}</p>

        <div className="mt-4">
          <BlockTasks blockId={block.id} compact />
        </div>

        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <button onClick={onFocus} className="btn-primary">
            Entrar em foco
          </button>
          <button onClick={onStuck} className="btn-ghost">
            Travei
          </button>
        </div>
      </div>
    </section>
  );
}
