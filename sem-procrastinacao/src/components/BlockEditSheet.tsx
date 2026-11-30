"use client";

import { Clock, Play } from "lucide-react";
import { useStore } from "@/lib/store";
import { fromMin, nowMin, toMin, todayStr } from "@/lib/date";
import * as g from "@/lib/google";
import type { Block, BlockStatus } from "@/lib/types";
import { BlockForm } from "./BlockForm";
import { BlockTasks } from "./BlockTasks";
import { Sheet } from "./ui";

const STATUS: { id: BlockStatus; label: string }[] = [
  { id: "feito", label: "Feito" },
  { id: "parcial", label: "Parcial" },
  { id: "pulado", label: "Pulado" },
  { id: "planejado", label: "Planejado" },
];

/** Editar um bloco: horário, tipo, status, tarefas e ações rápidas do dia. */
export function BlockEditSheet({ block, onClose }: { block: Block | null; onClose: () => void }) {
  const s = useStore();
  const live = block ? s.blocks.find((b) => b.id === block.id) : undefined;
  const isToday = block?.date === todayStr();

  const postpone = (min: number) => {
    if (!live) return;
    s.updateBlock(live.id, { start: fromMin(toMin(live.start) + min), end: fromMin(toMin(live.end) + min) });
    onClose();
  };
  const startNow = () => {
    if (!live) return;
    const d = toMin(live.end) - toMin(live.start);
    const n = nowMin();
    s.updateBlock(live.id, { start: fromMin(n), end: fromMin(n + d) });
    s.openFocus(live.id);
    onClose();
  };

  return (
    <Sheet open={!!block} onClose={onClose} title="Bloco">
      {live && (
        <BlockForm
          key={live.id}
          initial={live}
          onSave={(v) => {
            s.updateBlock(live.id, v);
            onClose();
          }}
          onDelete={() => {
            s.deleteBlock(live.id);
            if (live.gcalEventId && g.isConnected()) g.deleteEvent(live.gcalEventId).catch(() => {});
            onClose();
          }}
        >
          {isToday && live.status === "planejado" && (
            <div>
              <span className="label">Ações rápidas</span>
              <div className="grid grid-cols-3 gap-1.5">
                <button onClick={startNow} className="btn-ghost btn-sm"><Play size={14} /> Agora</button>
                <button onClick={() => postpone(15)} className="btn-ghost btn-sm"><Clock size={14} /> +15 min</button>
                <button onClick={() => postpone(60)} className="btn-ghost btn-sm"><Clock size={14} /> +1h</button>
              </div>
            </div>
          )}
          <div>
            <span className="label">Status</span>
            <div className="grid grid-cols-4 gap-1.5">
              {STATUS.map((st) => (
                <button key={st.id} onClick={() => s.updateBlock(live.id, { status: st.id })} className={`rounded-lg py-2 text-xs font-semibold ${live.status === st.id ? "bg-brand text-black" : "bg-ink-600 text-neutral-300"}`}>
                  {st.label}
                </button>
              ))}
            </div>
          </div>
          <BlockTasks blockId={live.id} />
        </BlockForm>
      )}
    </Sheet>
  );
}
