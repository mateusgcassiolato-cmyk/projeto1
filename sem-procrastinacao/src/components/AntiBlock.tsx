"use client";

import { useMemo, useState } from "react";
import { ANTI_BLOCK_TECHNIQUES } from "@/lib/blocks";
import { useStore } from "@/lib/store";
import { Sheet } from "./ui";

/** Kit anti-bloqueio: técnicas rápidas para quando “a inspiração falha”. */
export function AntiBlockSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const history = useStore((s) => s.antiBlock);
  const { logAntiBlock, rateAntiBlock } = useStore();
  const [current, setCurrent] = useState<{ useId: string; techniqueId: string } | null>(null);

  const ranked = useMemo(() => {
    const score = (id: string) => history.filter((h) => h.technique === id && h.helped).length;
    return [...ANTI_BLOCK_TECHNIQUES].sort((a, b) => score(b.id) - score(a.id));
  }, [history]);

  const helpedCount = (id: string) => history.filter((h) => h.technique === id && h.helped).length;
  const tech = current && ANTI_BLOCK_TECHNIQUES.find((t) => t.id === current.techniqueId);

  const close = () => {
    setCurrent(null);
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title={tech ? tech.title : "Travei 😮‍💨"}>
      {tech && current ? (
        <div className="space-y-5">
          <p className="text-lg leading-relaxed text-white">{tech.text}</p>
          <div>
            <p className="label">Depois de tentar: ajudou?</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn-primary"
                onClick={() => {
                  rateAntiBlock(current.useId, true);
                  close();
                }}
              >
                Sim, destravei
              </button>
              <button
                className="btn-ghost"
                onClick={() => {
                  rateAntiBlock(current.useId, false);
                  setCurrent(null);
                }}
              >
                Não, outra técnica
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="muted mb-3">Travar faz parte. Escolha uma técnica e faça agora. O app aprende quais funcionam para você.</p>
          {ranked.map((t) => (
            <button
              key={t.id}
              onClick={() => setCurrent({ useId: logAntiBlock(t.id), techniqueId: t.id })}
              className="flex w-full items-center justify-between rounded-xl bg-ink-700 px-4 py-3.5 text-left"
            >
              <span className="font-bold text-white">{t.title}</span>
              {helpedCount(t.id) > 0 && <span className="text-xs font-bold text-brand">funcionou {helpedCount(t.id)}x</span>}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
