"use client";

import { useState } from "react";
import { Check, Plus, Undo2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { reward } from "@/lib/feedback";

/** Tarefas dentro de um bloco + puxar tarefas da caixa de entrada. */
export function BlockTasks({ blockId, compact = false }: { blockId: string; compact?: boolean }) {
  const tasks = useStore((s) => s.tasks);
  const { addTask, updateTask, toggleTask } = useStore();
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);

  const mine = tasks.filter((t) => t.blockId === blockId && t.status !== "descartada");
  const inbox = tasks.filter((t) => t.status === "caixa");

  const add = () => {
    if (!text.trim()) return;
    addTask(text.trim(), { status: "agendada", blockId });
    setText("");
  };

  return (
    <div>
      {!compact && <span className="label">Tarefas deste bloco</span>}
      <ul className="space-y-1.5">
        {mine.map((t) => (
          <li key={t.id} className="flex items-center gap-3 rounded-lg bg-ink-800 px-3 py-2.5">
            <button
              onClick={() => {
                if (t.status !== "feita") reward();
                toggleTask(t.id);
              }}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${t.status === "feita" ? "border-brand bg-brand text-black" : "border-neutral-500"}`}
              aria-label="Concluir"
            >
              {t.status === "feita" && <Check size={14} strokeWidth={3.5} />}
            </button>
            <span className={`flex-1 text-sm ${t.status === "feita" ? "text-neutral-500 line-through" : "text-white"}`}>{t.title}</span>
            {t.status !== "feita" && (
              <button
                onClick={() => updateTask(t.id, { status: "caixa", blockId: undefined })}
                className="text-neutral-500"
                aria-label="Devolver para a caixa"
                title="Devolver para a caixa"
              >
                <Undo2 size={16} />
              </button>
            )}
          </li>
        ))}
        {mine.length === 0 && <li className="text-sm text-neutral-500">Nenhuma tarefa ainda.</li>}
      </ul>

      <div className="mt-2 flex gap-2">
        <input
          className="input py-2.5 text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Nova tarefa neste bloco"
        />
        <button onClick={add} className="btn-ghost btn-sm" aria-label="Adicionar">
          <Plus size={18} />
        </button>
      </div>

      {inbox.length > 0 && (
        <div className="mt-2">
          <button onClick={() => setPicking((p) => !p)} className="text-xs font-bold text-brand">
            {picking ? "Fechar caixa de entrada" : `Puxar da caixa de entrada (${inbox.length})`}
          </button>
          {picking && (
            <ul className="mt-2 space-y-1.5">
              {inbox.map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => updateTask(t.id, { status: "agendada", blockId })}
                    className="flex w-full items-center gap-2 rounded-lg border border-dashed border-ink-500 px-3 py-2 text-left text-sm text-neutral-300"
                  >
                    <Plus size={14} className="text-brand" /> {t.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
