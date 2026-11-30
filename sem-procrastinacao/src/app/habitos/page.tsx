"use client";

import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Hydrated, PageHeader, Sheet } from "@/components/ui";
import { useStore } from "@/lib/store";
import { habitDueOn, habitRate, habitStreak } from "@/lib/progress";
import { addDays, parseDate, todayStr, WEEKDAYS_SHORT } from "@/lib/date";
import { reward } from "@/lib/feedback";
import type { Habit } from "@/lib/types";

export default function HabitosPage() {
  return (
    <Hydrated>
      <Habitos />
    </Hydrated>
  );
}

const SUGGESTIONS = [
  { emoji: "📖", title: "Ler 10 páginas" },
  { emoji: "🏃", title: "Movimentar o corpo" },
  { emoji: "💧", title: "Beber 2L de água" },
  { emoji: "✍️", title: "Escrever 3 páginas" },
  { emoji: "🧘", title: "Meditar 5 minutos" },
  { emoji: "📵", title: "1h sem celular" },
  { emoji: "🎨", title: "Criar algo só por diversão" },
  { emoji: "😴", title: "Dormir antes das 23h" },
];

const EMOJIS = ["✅", "📖", "🏃", "💧", "✍️", "🧘", "📵", "🎨", "😴", "🥗", "🎸", "📷", "🧠", "🌱", "☀️", "💪"];

function Habitos() {
  const s = useStore();
  const today = todayStr();
  const [editing, setEditing] = useState<Habit | "new" | null>(null);
  const active = s.habits.filter((h) => !h.archived);
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <div>
      <PageHeader kicker="Hábitos" title="Pequenas vitórias, todos os dias." />
      <p className="muted -mt-2 mb-5">Hábitos curtos que sustentam sua energia criativa. A sequência só conta os dias que você escolheu, então folga programada não quebra nada.</p>

      {active.length === 0 ? (
        <div className="space-y-2">
          <p className="label">Comece com um destes</p>
          {SUGGESTIONS.map((sg) => (
            <button
              key={sg.title}
              onClick={() => s.addHabit({ title: sg.title, emoji: sg.emoji, weekdays: [0, 1, 2, 3, 4, 5, 6] })}
              className="flex w-full items-center gap-3 rounded-2xl bg-ink-700 px-4 py-3.5 text-left"
            >
              <span className="text-xl">{sg.emoji}</span>
              <span className="flex-1 font-semibold text-white">{sg.title}</span>
              <Plus size={18} className="text-brand" />
            </button>
          ))}
        </div>
      ) : (
        <ul className="space-y-2">
          {active.map((h) => {
            const done = (s.habitLog[today] ?? []).includes(h.id);
            const due = habitDueOn(h, today);
            const streak = habitStreak(h, s.habitLog);
            const rate = habitRate(h, s.habitLog);
            return (
              <li key={h.id} className="card">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      if (!done) reward();
                      s.toggleHabit(h.id, today);
                    }}
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl transition active:scale-90 ${done ? "animate-check bg-brand" : "bg-ink-600"}`}
                    aria-label={done ? "Desmarcar" : "Marcar como feito"}
                  >
                    {done ? <Check size={22} strokeWidth={3} className="text-black" /> : h.emoji}
                  </button>
                  <button onClick={() => setEditing(h)} className="min-w-0 flex-1 text-left">
                    <p className={`truncate font-semibold ${done ? "text-neutral-400" : "text-white"}`}>{h.title}</p>
                    <p className="text-xs text-neutral-500">
                      {streak > 0 ? <span className="font-semibold text-brand">🔥 {streak} {streak === 1 ? "dia seguido" : "dias seguidos"}</span> : "Comece hoje"}
                      {rate !== null && ` · ${Math.round(rate * 100)}% em 30 dias`}
                      {!due && " · folga hoje"}
                    </p>
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1">
                  {last7.map((d) => {
                    const ok = (s.habitLog[d] ?? []).includes(h.id);
                    const dueD = habitDueOn(h, d);
                    return (
                      <button key={d} onClick={() => s.toggleHabit(h.id, d)} className="flex flex-col items-center gap-1">
                        <span className="text-[10px] text-neutral-500">{WEEKDAYS_SHORT[parseDate(d).getDay()][0]}</span>
                        <span className={`h-6 w-full rounded-md ${ok ? "bg-brand" : dueD ? "bg-ink-600" : "bg-ink-800"}`} />
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button onClick={() => setEditing("new")} className="btn-primary mt-4 w-full">
        <Plus size={18} /> Novo hábito
      </button>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Novo hábito" : "Editar hábito"}>
        {editing && <HabitForm key={editing === "new" ? "new" : editing.id} habit={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function HabitForm({ habit, onDone }: { habit?: Habit; onDone: () => void }) {
  const { addHabit, updateHabit, deleteHabit } = useStore();
  const [title, setTitle] = useState(habit?.title ?? "");
  const [emoji, setEmoji] = useState(habit?.emoji ?? "✅");
  const [days, setDays] = useState<number[]>(habit?.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);

  const save = () => {
    if (!title.trim() || !days.length) return;
    if (habit) updateHabit(habit.id, { title: title.trim(), emoji, weekdays: days });
    else addHabit({ title: title.trim(), emoji, weekdays: days });
    onDone();
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="label">Hábito</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Ler 10 páginas" autoFocus={!habit} />
      </div>
      <div>
        <span className="label">Ícone</span>
        <div className="grid grid-cols-8 gap-1.5">
          {EMOJIS.map((e) => (
            <button key={e} onClick={() => setEmoji(e)} className={`rounded-xl py-2 text-xl ${emoji === e ? "bg-brand-soft ring-2 ring-brand" : "bg-ink-700"}`}>
              {e}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">Dias</span>
        <div className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} onClick={() => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]))} className={`rounded-lg py-2 text-xs font-semibold ${days.includes(d) ? "bg-brand text-black" : "bg-ink-600 text-neutral-400"}`}>
              {WEEKDAYS_SHORT[d]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 pt-2">
        {habit && (
          <button onClick={() => { deleteHabit(habit.id); onDone(); }} className="btn-ghost text-red-400" aria-label="Excluir">
            <Trash2 size={18} />
          </button>
        )}
        <button onClick={save} disabled={!title.trim() || !days.length} className="btn-primary flex-1">
          {habit ? "Salvar" : "Criar hábito"}
        </button>
      </div>
    </div>
  );
}
