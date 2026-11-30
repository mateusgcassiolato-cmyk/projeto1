"use client";

import { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { Hydrated, PageHeader, Sheet, Toast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES } from "@/lib/blocks";
import { addDays, formatDayShort, nowMin, toMin, todayStr } from "@/lib/date";
import type { Task } from "@/lib/types";

export default function CaixaPage() {
  return (
    <Hydrated>
      <Caixa />
    </Hydrated>
  );
}

function Caixa() {
  const s = useStore();
  const [text, setText] = useState("");
  const [sel, setSel] = useState<Task | null>(null);
  const [edit, setEdit] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  // conteúdo compartilhado de outro app (Compartilhar → Sem Procrastinação)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const parts = [q.get("title"), q.get("text"), q.get("url")].filter((x): x is string => !!x && !!x.trim());
    if (!parts.length) return;
    const title = Array.from(new Set(parts)).join(" — ").slice(0, 300);
    useStore.getState().addTask(title);
    setToast("Recebido de outro app ✓");
    window.history.replaceState(null, "", "/caixa/");
  }, []);

  const inbox = s.tasks.filter((t) => t.status === "caixa");
  const scheduled = s.tasks.filter((t) => t.status === "agendada");
  const done = s.tasks.filter((t) => t.status === "feita").sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)).slice(0, 20);

  const today = todayStr();
  const horizon = addDays(today, 13);
  const futureBlocks = s.blocks.filter(
    (b) => b.date >= today && b.date <= horizon && b.status === "planejado" && (b.date > today || toMin(b.end) > nowMin()) && b.type !== "descanso"
  );
  const byDay = futureBlocks.reduce<Record<string, typeof futureBlocks>>((acc, b) => {
    (acc[b.date] ??= []).push(b);
    return acc;
  }, {});

  const add = () => {
    if (!text.trim()) return;
    s.addTask(text.trim());
    setText("");
  };

  const open = (t: Task) => {
    setSel(t);
    setEdit(t.title);
  };

  const close = () => {
    if (sel && edit.trim() && edit.trim() !== sel.title) s.updateTask(sel.id, { title: edit.trim() });
    setSel(null);
  };

  const blockName = (id?: string) => {
    const b = s.blocks.find((x) => x.id === id);
    return b ? `${formatDayShort(b.date)} · ${b.start} · ${b.title}` : "";
  };

  return (
    <div>
      <PageHeader kicker="Caixa de entrada" title="Nada fica solto." />
      <p className="muted -mt-2 mb-5">Tudo entra aqui. No planejamento, cada item vai para dentro de um bloco ou é descartado. Sem lista infinita.</p>

      <div className="mb-5 flex gap-2">
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="O que está na sua cabeça?"
          autoFocus
        />
        <button onClick={add} className="btn-primary">
          +
        </button>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <span className="label">Para processar ({inbox.length})</span>
      </div>
      {inbox.length === 0 ? (
        <div className="card text-center">
          <p className="text-2xl">📭</p>
          <p className="mt-1 font-bold text-white">Caixa vazia. Mente leve.</p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {inbox.map((t) => (
            <li key={t.id}>
              <button onClick={() => open(t)} className="flex w-full items-center gap-3 rounded-xl bg-ink-700 px-4 py-3 text-left">
                <span className="flex-1 text-sm font-bold text-white">{t.title}</span>
                {t.fromDistraction && <span className="text-[10px] font-bold uppercase text-neutral-500">do foco</span>}
                <span className="text-xs font-bold text-brand">Processar</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {scheduled.length > 0 && (
        <>
          <p className="label mt-6">Já em blocos ({scheduled.length})</p>
          <ul className="space-y-1.5">
            {scheduled.map((t) => (
              <li key={t.id}>
                <button onClick={() => open(t)} className="w-full rounded-xl bg-ink-800 px-4 py-2.5 text-left">
                  <p className="text-sm text-white">{t.title}</p>
                  <p className="text-[11px] text-neutral-500">{blockName(t.blockId)}</p>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {done.length > 0 && (
        <button onClick={() => setShowDone((v) => !v)} className="mt-6 text-xs font-bold text-neutral-500">
          {showDone ? "Ocultar" : "Ver"} concluídas recentes ({done.length})
        </button>
      )}
      {showDone && (
        <ul className="mt-2 space-y-1">
          {done.map((t) => (
            <li key={t.id} className="flex items-center gap-2 px-1 text-sm text-neutral-500">
              <Check size={14} className="text-brand" /> <span className="line-through">{t.title}</span>
              <button onClick={() => s.toggleTask(t.id)} className="ml-auto text-xs">
                desfazer
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!sel} onClose={close} title="Processar tarefa">
        {sel && (
          <div className="space-y-5">
            <input className="input" value={edit} onChange={(e) => setEdit(e.target.value)} />

            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn-ghost"
                onClick={() => {
                  s.toggleTask(sel.id);
                  setSel(null);
                  setToast("Concluída ✓");
                }}
              >
                <Check size={16} /> Já fiz
              </button>
              <button
                className="btn-ghost text-red-400"
                onClick={() => {
                  s.updateTask(sel.id, { status: "descartada", blockId: undefined });
                  setSel(null);
                  setToast("Descartada. Menos uma coisa na cabeça.");
                }}
              >
                <Trash2 size={16} /> Descartar
              </button>
            </div>
            {sel.status === "agendada" && (
              <button
                className="btn-ghost w-full"
                onClick={() => {
                  s.updateTask(sel.id, { status: "caixa", blockId: undefined });
                  setSel(null);
                }}
              >
                Tirar do bloco (voltar à caixa)
              </button>
            )}

            <div>
              <p className="label">Colocar dentro de um bloco</p>
              {Object.keys(byDay).length === 0 && <p className="text-sm text-neutral-500">Nenhum bloco planejado nos próximos 14 dias. Crie blocos na aba Semana.</p>}
              <div className="space-y-3">
                {Object.entries(byDay).map(([date, bs]) => (
                  <div key={date}>
                    <p className="mb-1 text-xs font-bold text-neutral-400">{date === today ? "Hoje" : formatDayShort(date)}</p>
                    <div className="space-y-1">
                      {bs.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => {
                            s.updateTask(sel.id, { status: "agendada", blockId: b.id, title: edit.trim() || sel.title });
                            setSel(null);
                            setToast(`Agendada em ${b.title}`);
                          }}
                          className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${sel.blockId === b.id ? "bg-brand text-black" : "bg-ink-700 text-white"}`}
                        >
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: BLOCK_TYPES[b.type].color }} />
                          <span className="text-xs opacity-70">{b.start}</span>
                          <span className="truncate font-bold">{b.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Sheet>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
