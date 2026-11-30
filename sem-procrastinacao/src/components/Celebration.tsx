"use client";

import { useEffect, useMemo } from "react";
import { useStore } from "@/lib/store";
import { buzz, chime } from "@/lib/feedback";

const COLORS = ["#22C55E", "#86EFAC", "#a78bfa", "#60a5fa", "#fb923c", "#facc15", "#ffffff"];

/** Tela de comemoração com confete (conquistas, nível, metas). */
export function Celebration() {
  const c = useStore((s) => s.celebration);
  const celebrate = useStore((s) => s.celebrate);

  const pieces = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 1.8 + Math.random() * 1.4,
        size: 6 + Math.random() * 7,
        color: COLORS[i % COLORS.length],
        rot: Math.random() * 360,
      })),
    // novas peças a cada celebração
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [c]
  );

  useEffect(() => {
    if (!c) return;
    buzz([40, 60, 40]);
    chime("big");
    const t = setTimeout(() => celebrate(null), 4200);
    return () => clearTimeout(t);
  }, [c, celebrate]);

  if (!c) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-6" onClick={() => celebrate(null)}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {pieces.map((p, i) => (
          <span
            key={i}
            className="absolute top-[-20px] block rounded-sm"
            style={{
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 0.6,
              background: p.color,
              transform: `rotate(${p.rot}deg)`,
              animation: `confetti ${p.dur}s ${p.delay}s ease-in forwards`,
            }}
          />
        ))}
      </div>
      <div className="relative w-full max-w-sm animate-pop rounded-3xl border border-brand/30 bg-ink-800 px-6 py-8 text-center shadow-2xl shadow-brand/10">
        <div className="text-6xl">{c.emoji}</div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">{c.title}</h2>
        {c.sub && <p className="mt-2 text-sm text-neutral-400">{c.sub}</p>}
        <p className="mt-6 text-xs font-semibold text-brand">Toque para continuar</p>
      </div>
    </div>
  );
}
