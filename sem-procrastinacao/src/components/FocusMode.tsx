"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Minimize2, Pause, Play, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES } from "@/lib/blocks";
import { nowMin, toMin } from "@/lib/date";
import { buzz, chime } from "@/lib/feedback";
import type { ActiveFocus } from "@/lib/types";
import { BlockTasks } from "./BlockTasks";
import { AntiBlockSheet } from "./AntiBlock";

export const fmtClock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return (h ? `${h}:${String(m).padStart(2, "0")}` : String(m)) + `:${String(r).padStart(2, "0")}`;
};

export const focusLeft = (f: ActiveFocus) => f.pausedLeft ?? (f.endsAt - Date.now()) / 1000;

const elapsedMin = (f: ActiveFocus) => {
  const pausedNow = f.pausedLeft !== null && f.pauseStart ? Date.now() - f.pauseStart : 0;
  const end = Math.min(Date.now(), f.endsAt + f.pausedMs + pausedNow);
  return Math.round((end - f.startedAt - f.pausedMs - pausedNow) / 60000);
};

/**
 * Hospeda o modo foco no layout: o timer fica salvo na store e sobrevive
 * a troca de tela, de app e até ao fechamento do navegador.
 */
export function FocusHost() {
  const draft = useStore((s) => s.focusDraft);
  const active = useStore((s) => s.activeFocus);
  const visible = useStore((s) => s.focusVisible);
  const [done, setDone] = useState<{ minutes: number; blockId?: string } | null>(null);

  const finish = useCallback(() => {
    const s = useStore.getState();
    const f = s.activeFocus;
    if (!f) return;
    const minutes = elapsedMin(f);
    if (minutes >= 1) s.addFocus({ blockId: f.blockId, startedAt: f.startedAt, minutes, distractions: f.distractions });
    s.clearActiveFocus();
    s.setFocusVisible(true);
    setDone({ minutes, blockId: f.blockId });
  }, []);

  // terminou enquanto o app estava fechado/minimizado
  useEffect(() => {
    if (!active || active.pausedLeft !== null) return;
    const check = () => {
      const f = useStore.getState().activeFocus;
      if (f && focusLeft(f) <= 0) {
        buzz([300, 150, 300]);
        chime("big");
        finish();
      }
    };
    check();
    const i = setInterval(check, 1000);
    return () => clearInterval(i);
  }, [active, finish]);

  if (done)
    return (
      <FocusDone
        minutes={done.minutes}
        blockId={done.blockId}
        onClose={() => {
          setDone(null);
          useStore.getState().setFocusVisible(false);
        }}
      />
    );
  if (!visible) return null;
  if (active) return <FocusRunning f={active} onFinish={finish} />;
  if (draft) return <FocusRitual blockId={draft.blockId} />;
  return null;
}

function Shell({ children, onClose, closeIcon = "x" }: { children: React.ReactNode; onClose: () => void; closeIcon?: "x" | "min" }) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black">
      <div className="safe-bottom mx-auto flex min-h-full max-w-xl flex-col px-5 pb-8 pt-6">
        <div className="mb-6 flex items-center justify-between">
          <span className="pill">Modo foco</span>
          <button onClick={onClose} className="rounded-full bg-ink-600 p-2 text-neutral-300" aria-label={closeIcon === "min" ? "Minimizar" : "Fechar"}>
            {closeIcon === "min" ? <Minimize2 size={18} /> : <X size={18} />}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function BlockHeader({ blockId }: { blockId?: string }) {
  const block = useStore((s) => s.blocks.find((b) => b.id === blockId));
  if (!block) return null;
  return (
    <div className="mb-6">
      <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: BLOCK_TYPES[block.type].color }}>
        {BLOCK_TYPES[block.type].label} · {block.start}–{block.end}
      </div>
      <h2 className="h1 mt-1">{block.title}</h2>
    </div>
  );
}

function FocusRitual({ blockId }: { blockId?: string }) {
  const ritual = useStore((s) => s.settings.focusRitual);
  const block = useStore((s) => s.blocks.find((b) => b.id === blockId));
  const { startFocus, closeFocusDraft } = useStore();
  const untilEnd = block ? toMin(block.end) - nowMin() : 0;
  const options = [...(block && untilEnd > 5 ? [{ label: "Até o fim do bloco", min: untilEnd }] : []), { label: "25 min", min: 25 }, { label: "50 min", min: 50 }, { label: "90 min", min: 90 }];
  const [checked, setChecked] = useState<boolean[]>(ritual.map(() => false));
  const [minutes, setMinutes] = useState(options[0].min);

  const start = () => {
    const now = Date.now();
    startFocus({ blockId, startedAt: now, endsAt: now + minutes * 60000, minutes, pausedLeft: null, pausedMs: 0, distractions: 0 });
    buzz(20);
  };

  return (
    <Shell onClose={closeFocusDraft}>
      <BlockHeader blockId={blockId} />
      <div className="flex-1 space-y-6 animate-fade-in">
        <div>
          <p className="step mb-3">Ritual de entrada</p>
          <ul className="space-y-2">
            {ritual.map((r, i) => (
              <li key={i}>
                <button onClick={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))} className="flex w-full items-center gap-3 rounded-xl bg-ink-700 px-4 py-3.5 text-left">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 transition ${checked[i] ? "animate-check border-brand bg-brand text-black" : "border-neutral-600"}`}>
                    {checked[i] && <Check size={14} strokeWidth={3.5} />}
                  </span>
                  <span className={checked[i] ? "text-neutral-500" : "text-white"}>{r}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label">Duração</p>
          <div className="flex flex-wrap gap-2">
            {options.map((o) => (
              <button key={o.label} onClick={() => setMinutes(o.min)} className={`rounded-full px-4 py-2 text-sm font-semibold ${minutes === o.min ? "bg-brand text-black" : "bg-ink-600 text-neutral-300"}`}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <button onClick={start} className="btn-primary w-full py-4 text-base">
          <Play size={18} /> Começar foco ({minutes} min)
        </button>
      </div>
    </Shell>
  );
}

function FocusRunning({ f, onFinish }: { f: ActiveFocus; onFinish: () => void }) {
  const { addTask, updateActiveFocus, setFocusVisible } = useStore();
  const block = useStore((s) => s.blocks.find((b) => b.id === f.blockId));
  const [, tick] = useState(0);
  const [note, setNote] = useState("");
  const [stuck, setStuck] = useState(false);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 1000);
    (async () => {
      try {
        const nav = navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
        wake.current = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {}
    })();
    return () => {
      clearInterval(i);
      wake.current?.release().catch(() => {});
    };
  }, []);

  const left = focusLeft(f);
  const total = f.minutes * 60;
  const pct = Math.min(100, Math.max(0, ((total - left) / total) * 100));
  const color = block ? BLOCK_TYPES[block.type].color : "#22C55E";

  const togglePause = () => {
    if (f.pausedLeft === null) updateActiveFocus({ pausedLeft: left, pauseStart: Date.now() });
    else updateActiveFocus({ pausedMs: f.pausedMs + (Date.now() - (f.pauseStart ?? Date.now())), endsAt: Date.now() + f.pausedLeft * 1000, pausedLeft: null, pauseStart: undefined });
  };

  const capture = () => {
    if (!note.trim()) return;
    addTask(note.trim(), { fromDistraction: true });
    updateActiveFocus({ distractions: f.distractions + 1 });
    setNote("");
    buzz(15);
  };

  const R = 108;
  const C = 2 * Math.PI * R;

  return (
    <Shell onClose={() => setFocusVisible(false)} closeIcon="min">
      <BlockHeader blockId={f.blockId} />
      <div className="flex flex-1 flex-col animate-fade-in">
        <div className="relative mx-auto my-4 h-[240px] w-[240px]">
          <svg viewBox="0 0 240 240" className="h-full w-full -rotate-90">
            <circle cx="120" cy="120" r={R} fill="none" stroke="#232327" strokeWidth="10" />
            <circle cx="120" cy="120" r={R} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} className="transition-[stroke-dashoffset] duration-1000" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-5xl font-bold tabular-nums tracking-tight text-white">{fmtClock(left)}</div>
            <div className="mt-1 text-xs font-semibold text-neutral-500">{f.pausedLeft !== null ? "pausado" : `de ${f.minutes} min`}</div>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2">
          <button onClick={togglePause} className="btn-ghost">
            {f.pausedLeft === null ? <Pause size={16} /> : <Play size={16} />} {f.pausedLeft === null ? "Pausar" : "Retomar"}
          </button>
          <button onClick={() => setStuck(true)} className="btn-ghost text-brand">
            Travei
          </button>
        </div>

        <div className="card mb-4">
          <p className="label">Distração? Anote e volte</p>
          <div className="flex gap-2">
            <input className="input py-2.5 text-sm" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && capture()} placeholder="Vai para a caixa de entrada" />
            <button onClick={capture} className="btn-primary btn-sm">OK</button>
          </div>
          {f.distractions > 0 && <p className="mt-2 text-xs text-neutral-500">{f.distractions} pensamento(s) guardado(s) na caixa. Foco de volta.</p>}
        </div>

        {block && (
          <div className="card mb-4">
            <BlockTasks blockId={block.id} />
          </div>
        )}

        <p className="mb-3 text-center text-xs text-neutral-600">Pode sair do app: o foco continua contando.</p>
        <button onClick={onFinish} className="btn-ghost mt-auto w-full">Encerrar foco agora</button>
      </div>
      <AntiBlockSheet open={stuck} onClose={() => setStuck(false)} />
    </Shell>
  );
}

function FocusDone({ minutes, blockId, onClose }: { minutes: number; blockId?: string; onClose: () => void }) {
  const block = useStore((s) => s.blocks.find((b) => b.id === blockId));
  const updateBlock = useStore((s) => s.updateBlock);
  const [marked, setMarked] = useState(false);
  return (
    <Shell onClose={onClose}>
      <div className="flex flex-1 flex-col items-center justify-center text-center animate-pop">
        <div className="mb-4 text-6xl">🎯</div>
        <h2 className="h1">{minutes >= 1 ? `${minutes} min de foco` : "Foco encerrado"}</h2>
        {minutes >= 1 && <p className="mt-2 text-sm font-semibold text-brand">+{minutes} XP</p>}
        <p className="muted mt-3 max-w-xs">
          {minutes >= 25 ? "Isso é trabalho profundo de verdade. Faça uma pausa curta antes do próximo bloco." : "Todo foco conta. Recomeçar é parte do processo."}
        </p>
        {block && block.status === "planejado" && !marked && (
          <div className="mt-6 w-full">
            <p className="label text-center">Como ficou o bloco “{block.title}”?</p>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => { updateBlock(block.id, { status: "feito" }); setMarked(true); }}>Feito ✓</button>
              <button className="btn-ghost" onClick={() => { updateBlock(block.id, { status: "parcial" }); setMarked(true); }}>Parcial</button>
            </div>
          </div>
        )}
        <button onClick={onClose} className="btn-primary mt-8 w-full">Voltar</button>
      </div>
    </Shell>
  );
}

/** Barra fixa quando há foco rodando e a tela de foco está minimizada. */
export function FocusBanner() {
  const f = useStore((s) => s.activeFocus);
  const visible = useStore((s) => s.focusVisible);
  const block = useStore((s) => s.blocks.find((b) => b.id === s.activeFocus?.blockId));
  const setVisible = useStore((s) => s.setFocusVisible);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!f) return;
    const i = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(i);
  }, [f]);
  if (!f || visible) return null;
  return (
    <button onClick={() => setVisible(true)} className="fixed inset-x-3 bottom-[76px] z-40 mx-auto flex max-w-xl items-center gap-3 rounded-2xl bg-brand px-4 py-3 text-left text-black shadow-lg shadow-brand/20">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-black/40" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-black" />
      </span>
      <span className="flex-1 truncate text-sm font-semibold">
        {f.pausedLeft !== null ? "Foco pausado" : "Foco em andamento"}
        {block ? ` · ${block.title}` : ""}
      </span>
      <span className="text-sm font-bold tabular-nums">{fmtClock(focusLeft(f))}</span>
    </button>
  );
}
