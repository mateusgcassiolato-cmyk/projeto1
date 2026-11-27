"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Pause, Play, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES } from "@/lib/blocks";
import { nowMin, toMin } from "@/lib/date";
import type { Block } from "@/lib/types";
import { BlockTasks } from "./BlockTasks";
import { AntiBlockSheet } from "./AntiBlock";

type Phase = "ritual" | "running" | "done";

const fmt = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return (h ? `${h}:${String(m).padStart(2, "0")}` : String(m)) + `:${String(r).padStart(2, "0")}`;
};

/** Modo foco / Deep Work em tela cheia: ritual de entrada → timer → registro. */
export function FocusMode({ block, onClose }: { block?: Block; onClose: () => void }) {
  const ritual = useStore((s) => s.settings.focusRitual);
  const { addFocus, addTask } = useStore();

  const untilEnd = block ? Math.max(5, toMin(block.end) - nowMin()) : 0;
  const options = [...(block && untilEnd > 5 ? [{ label: "Até o fim do bloco", min: untilEnd }] : []), { label: "25 min", min: 25 }, { label: "50 min", min: 50 }, { label: "90 min", min: 90 }];

  const [phase, setPhase] = useState<Phase>("ritual");
  const [checked, setChecked] = useState<boolean[]>(ritual.map(() => false));
  const [minutes, setMinutes] = useState(options[0].min);
  const [endsAt, setEndsAt] = useState(0);
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [, tick] = useState(0);
  const [distractions, setDistractions] = useState(0);
  const [note, setNote] = useState("");
  const [stuck, setStuck] = useState(false);
  const [elapsedMin, setElapsedMin] = useState(0);
  const pausedMs = useRef(0);
  const pauseStart = useRef(0);
  const wakeLock = useRef<{ release: () => Promise<void> } | null>(null);

  const left = pausedLeft ?? (endsAt - Date.now()) / 1000;

  const finish = useCallback(() => {
    const mins = Math.round((Date.now() - startedAt - pausedMs.current - (pausedLeft !== null ? Date.now() - pauseStart.current : 0)) / 60000);
    setElapsedMin(mins);
    if (mins >= 1) addFocus({ blockId: block?.id, startedAt, minutes: mins, distractions });
    wakeLock.current?.release().catch(() => {});
    setPhase("done");
  }, [addFocus, block?.id, distractions, pausedLeft, startedAt]);

  useEffect(() => {
    if (phase !== "running") return;
    const i = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(i);
  }, [phase]);

  useEffect(() => {
    if (phase === "running" && pausedLeft === null && left <= 0) {
      navigator.vibrate?.([300, 150, 300]);
      finish();
    }
  }, [phase, left, pausedLeft, finish]);

  const start = async () => {
    const now = Date.now();
    setStartedAt(now);
    setEndsAt(now + minutes * 60000);
    setPhase("running");
    try {
      // mantém a tela ligada durante o foco
      const nav = navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
      wakeLock.current = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {}
  };

  const togglePause = () => {
    if (pausedLeft === null) {
      pauseStart.current = Date.now();
      setPausedLeft(left);
    } else {
      pausedMs.current += Date.now() - pauseStart.current;
      setEndsAt(Date.now() + pausedLeft * 1000);
      setPausedLeft(null);
    }
  };

  const capture = () => {
    if (!note.trim()) return;
    addTask(note.trim(), { fromDistraction: true });
    setDistractions((d) => d + 1);
    setNote("");
  };

  const color = block ? BLOCK_TYPES[block.type].color : "#FFE135";
  const total = minutes * 60;
  const pct = phase === "running" ? Math.min(100, Math.max(0, ((total - left) / total) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black">
      <div className="safe-bottom mx-auto flex min-h-full max-w-xl flex-col px-5 pb-8 pt-6">
        <div className="mb-6 flex items-center justify-between">
          <span className="pill">Modo foco</span>
          <button onClick={phase === "running" ? finish : onClose} className="rounded-full bg-ink-600 p-2 text-neutral-300" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        {block && (
          <div className="mb-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide" style={{ color }}>
              {BLOCK_TYPES[block.type].label} · {block.start}–{block.end}
            </div>
            <h2 className="h1 mt-1">{block.title}</h2>
          </div>
        )}

        {phase === "ritual" && (
          <div className="flex-1 space-y-6 animate-fade-in">
            <div>
              <p className="step mb-3">[RITUAL DE ENTRADA]</p>
              <ul className="space-y-2">
                {ritual.map((r, i) => (
                  <li key={i}>
                    <button
                      onClick={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
                      className="flex w-full items-center gap-3 rounded-xl bg-ink-700 px-4 py-3.5 text-left"
                    >
                      <span className={`flex h-6 w-6 items-center justify-center rounded-md border-2 ${checked[i] ? "border-sun bg-sun text-black" : "border-neutral-500"}`}>
                        {checked[i] && <Check size={14} strokeWidth={3.5} />}
                      </span>
                      <span className={checked[i] ? "text-neutral-400" : "text-white"}>{r}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label">Duração</p>
              <div className="flex flex-wrap gap-2">
                {options.map((o) => (
                  <button
                    key={o.label}
                    onClick={() => setMinutes(o.min)}
                    className={`rounded-full px-4 py-2 text-sm font-bold ${minutes === o.min ? "bg-sun text-black" : "bg-ink-600 text-neutral-300"}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={start} className="btn-primary w-full py-4 text-base">
              <Play size={18} /> Começar foco ({minutes} min)
            </button>
          </div>
        )}

        {phase === "running" && (
          <div className="flex flex-1 flex-col animate-fade-in">
            <div className="my-6 text-center">
              <div className="font-mono text-7xl font-bold tabular-nums tracking-tight text-white">{fmt(left)}</div>
              <div className="mx-auto mt-5 h-1.5 w-full overflow-hidden rounded-full bg-ink-600">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
              </div>
              {pausedLeft !== null && <p className="mt-3 text-sm font-bold text-sun">Pausado</p>}
            </div>

            <div className="mb-5 grid grid-cols-2 gap-2">
              <button onClick={togglePause} className="btn-ghost">
                {pausedLeft === null ? <Pause size={16} /> : <Play size={16} />} {pausedLeft === null ? "Pausar" : "Retomar"}
              </button>
              <button onClick={() => setStuck(true)} className="btn-ghost text-sun">
                Travei
              </button>
            </div>

            <div className="card mb-4">
              <p className="label">Distração? Anote e volte</p>
              <div className="flex gap-2">
                <input
                  className="input py-2.5 text-sm"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && capture()}
                  placeholder="Vai para a caixa de entrada"
                />
                <button onClick={capture} className="btn-primary btn-sm">
                  OK
                </button>
              </div>
              {distractions > 0 && <p className="mt-2 text-xs text-neutral-500">{distractions} pensamento(s) guardado(s) na caixa. Foco de volta.</p>}
            </div>

            {block && (
              <div className="card mb-4">
                <BlockTasks blockId={block.id} />
              </div>
            )}

            <button onClick={finish} className="btn-ghost mt-auto w-full">
              Encerrar foco agora
            </button>
          </div>
        )}

        {phase === "done" && (
          <div className="flex flex-1 flex-col items-center justify-center text-center animate-fade-in">
            <div className="mb-4 text-6xl">🎯</div>
            <h2 className="h1">{elapsedMin >= 1 ? `${elapsedMin} min de foco` : "Foco encerrado"}</h2>
            <p className="muted mt-3 max-w-xs">
              {elapsedMin >= 25 ? "Isso é trabalho profundo de verdade. Faça uma pausa curta antes do próximo bloco." : "Todo foco conta. Recomeçar é parte do processo."}
            </p>
            <button onClick={onClose} className="btn-primary mt-8 w-full">
              Voltar
            </button>
          </div>
        )}
      </div>
      <AntiBlockSheet open={stuck} onClose={() => setStuck(false)} />
    </div>
  );
}
