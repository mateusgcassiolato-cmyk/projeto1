"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { BLOCK_TYPES, BLOCK_TYPE_LIST } from "@/lib/blocks";
import { energyInsight } from "@/lib/stats";
import { toMin } from "@/lib/date";
import { useStore } from "@/lib/store";
import type { BlockType } from "@/lib/types";

export interface BlockValues {
  type: BlockType;
  title: string;
  start: string;
  end: string;
}

export function BlockForm({
  initial,
  onSave,
  onDelete,
  warn,
  children,
  saveLabel = "Salvar bloco",
}: {
  initial: BlockValues;
  onSave: (v: BlockValues) => void;
  onDelete?: () => void;
  warn?: (v: BlockValues) => string | null;
  children?: React.ReactNode;
  saveLabel?: string;
}) {
  const [v, setV] = useState<BlockValues>(initial);
  const energy = useStore((s) => s.energy);
  const insight = energyInsight(energy);
  const invalid = toMin(v.end) <= toMin(v.start);
  const warning = !invalid && warn ? warn(v) : null;

  const set = (patch: Partial<BlockValues>) => setV((p) => ({ ...p, ...patch }));

  return (
    <div className="space-y-4">
      <div>
        <span className="label">Tipo de bloco</span>
        <div className="grid grid-cols-2 gap-2">
          {BLOCK_TYPE_LIST.map((t) => {
            const on = v.type === t;
            return (
              <button
                key={t}
                onClick={() => set({ type: t, title: v.title && v.title !== BLOCK_TYPES[v.type].label ? v.title : BLOCK_TYPES[t].label })}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-bold ${on ? "border-brand bg-brand-soft text-white" : "border-ink-500 text-neutral-300"}`}
              >
                <span className="h-3 w-3 rounded-full" style={{ background: BLOCK_TYPES[t].color }} />
                {BLOCK_TYPES[t].short}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-neutral-500">{BLOCK_TYPES[v.type].hint}</p>
      </div>

      <div>
        <label className="label">Nome do bloco</label>
        <input className="input" value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Roteiro do vídeo" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Início</label>
          <input type="time" className="input" value={v.start} onChange={(e) => set({ start: e.target.value })} />
        </div>
        <div>
          <label className="label">Fim</label>
          <input type="time" className="input" value={v.end} onChange={(e) => set({ end: e.target.value })} />
        </div>
      </div>

      {insight && v.type === "criacao" && (
        <p className="rounded-lg bg-ink-700 p-3 text-xs text-neutral-300">
          ⚡ Seus picos de energia costumam ser às <b className="text-brand">{insight.peak.map((h) => `${h}h`).join(" e ")}</b>. Bom momento para criação profunda.
        </p>
      )}
      {invalid && <p className="text-sm font-bold text-red-400">O fim precisa ser depois do início.</p>}
      {warning && <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">⚠️ {warning}</p>}

      {children}

      <div className="flex gap-2 pt-2">
        {onDelete && (
          <button onClick={onDelete} className="btn-ghost text-red-400" aria-label="Excluir bloco">
            <Trash2 size={18} />
          </button>
        )}
        <button disabled={invalid} onClick={() => onSave({ ...v, title: v.title.trim() || BLOCK_TYPES[v.type].label })} className="btn-primary flex-1">
          {saveLabel}
        </button>
      </div>
    </div>
  );
}
