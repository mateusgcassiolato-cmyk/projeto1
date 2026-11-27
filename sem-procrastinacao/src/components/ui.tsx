"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES } from "@/lib/blocks";
import type { BlockType } from "@/lib/types";

/** Só renderiza depois que os dados locais foram carregados. */
export function Hydrated({ children }: { children: React.ReactNode }) {
  const hydrated = useStore((s) => s.hydrated);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !hydrated) return <div className="py-32 text-center text-sm text-neutral-500">Carregando…</div>;
  return <>{children}</>;
}

export function PageHeader({ kicker, title, action }: { kicker?: string; title: string; action?: React.ReactNode }) {
  return (
    <header className="mb-5 animate-fade-in">
      <div className="mb-3 flex items-center justify-between gap-3">
        {kicker ? <span className="pill">{kicker}</span> : <span />}
        {action}
      </div>
      <h1 className="h1">{title}</h1>
    </header>
  );
}

/** Painel que sobe de baixo (padrão mobile). */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={onClose}>
      <div
        className="safe-bottom max-h-[92vh] w-full max-w-xl animate-slide-up overflow-y-auto rounded-t-2xl border-t border-ink-500 bg-ink-800 px-4 pb-6 pt-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink-500" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="h2">{title}</h2>
          <button onClick={onClose} className="rounded-full bg-ink-600 p-2 text-neutral-300" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function TypeDot({ type, size = 10 }: { type: BlockType; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: BLOCK_TYPES[type].color }} />;
}

export function Scale({
  value,
  onChange,
  labels = ["😵", "😕", "😐", "🙂", "🔥"],
}: {
  value?: number;
  onChange: (v: number) => void;
  labels?: string[];
}) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {labels.map((l, i) => (
        <button
          key={i}
          onClick={() => onChange(i + 1)}
          className={`rounded-xl py-3 text-2xl transition active:scale-95 ${value === i + 1 ? "bg-sun" : "bg-ink-600"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function Toast({ msg, onDone }: { msg: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  if (!msg) return null;
  return (
    <div className="fixed inset-x-4 bottom-24 z-[60] mx-auto max-w-md animate-fade-in rounded-xl bg-sun px-4 py-3 text-center text-sm font-bold text-black shadow-lg">
      {msg}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card">
      <div className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-white">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-neutral-500">{sub}</div>}
    </div>
  );
}
