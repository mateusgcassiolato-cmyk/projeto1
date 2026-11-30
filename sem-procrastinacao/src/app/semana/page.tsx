"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarCheck, ChevronLeft, ChevronRight, Plus, Wand2 } from "lucide-react";
import { Hydrated, PageHeader, Sheet, Toast } from "@/components/ui";
import { BlockForm, type BlockValues } from "@/components/BlockForm";
import { BlockTasks } from "@/components/BlockTasks";
import { useGoogle } from "@/components/useGoogle";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES, BLOCK_TYPE_LIST } from "@/lib/blocks";
import { deepMinutesOnDay, plannedMinutesOnDay } from "@/lib/stats";
import { addDays, durationMin, formatDayLong, formatHours, fromMin, parseDate, toMin, todayStr, weekDays, weekStartOf, WEEKDAYS_SHORT } from "@/lib/date";
import type { Block, BlockStatus } from "@/lib/types";
import * as g from "@/lib/google";

export default function SemanaPage() {
  return (
    <Hydrated>
      <Semana />
    </Hydrated>
  );
}

const STATUS: { id: BlockStatus; label: string }[] = [
  { id: "feito", label: "Feito" },
  { id: "parcial", label: "Parcial" },
  { id: "pulado", label: "Pulado" },
  { id: "planejado", label: "Planejado" },
];

function Semana() {
  const s = useStore();
  const google = useGoogle();
  const today = todayStr();
  const [weekStart, setWeekStart] = useState(weekStartOf(today));
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState<Block | "new" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmApply, setConfirmApply] = useState(false);

  const days = weekDays(weekStart);
  const dayBlocks = s.blocks.filter((b) => b.date === day);
  const weekBlocks = s.blocks.filter((b) => days.includes(b.date));
  const maxDeep = s.settings.maxDeepHoursPerDay * 60;
  const plan = s.weekPlans.find((w) => w.weekStart === weekStart);

  const byType = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const b of weekBlocks) acc[b.type] = (acc[b.type] ?? 0) + durationMin(b.start, b.end);
    return acc;
  }, [weekBlocks]);
  const weekTotal = Object.values(byType).reduce((a, b) => a + b, 0);

  const goWeek = (n: number) => {
    const ws = addDays(weekStart, n * 7);
    setWeekStart(ws);
    setDay(weekDays(ws).includes(today) ? today : ws);
  };

  const warnFor = (editingId?: string) => (v: BlockValues) => {
    const others = dayBlocks.filter((b) => b.id !== editingId);
    const overlap = others.find((b) => toMin(v.start) < toMin(b.end) && toMin(v.end) > toMin(b.start));
    if (overlap) return `Conflita com “${overlap.title}” (${overlap.start}–${overlap.end}).`;
    const deep = deepMinutesOnDay(others, day) + (v.type === "criacao" ? durationMin(v.start, v.end) : 0);
    if (deep > maxDeep) return `Isso dá ${formatHours(deep)} de criação profunda no dia. O recomendado é no máximo ${s.settings.maxDeepHoursPerDay}h: o cérebro criativo não sustenta mais que isso.`;
    const total = plannedMinutesOnDay(others, day) + (v.type !== "descanso" ? durationMin(v.start, v.end) : 0);
    if (total > 10 * 60) return `Dia com ${formatHours(total)} de trabalho planejado. Lembre de deixar espaço para descanso.`;
    return null;
  };

  const newDefaults = (): BlockValues => {
    const last = dayBlocks[dayBlocks.length - 1];
    const start = last ? last.end : "09:00";
    return { type: "criacao", title: BLOCK_TYPES.criacao.label, start, end: fromMin(toMin(start) + 90) };
  };

  const removeBlock = async (b: Block) => {
    s.deleteBlock(b.id);
    setEditing(null);
    if (b.gcalEventId && g.isConnected()) g.deleteEvent(b.gcalEventId).catch(() => {});
  };

  const apply = (overwrite: boolean) => {
    const n = s.applyTemplateToWeek(weekStart, overwrite);
    setConfirmApply(false);
    setToast(n ? `${n} blocos criados a partir do seu Dia Médio Perfeito` : "Nenhum dia vazio para preencher");
  };

  const sync = async () => {
    try {
      const r = await google.syncWeek(weekStart);
      setToast(`${r.sent} blocos no Google Agenda${r.removed ? `, ${r.removed} removidos` : ""} ✓`);
    } catch (e) {
      setToast((e as Error).message);
    }
  };

  const weekLabel = `${parseDate(days[0]).getDate()}/${parseDate(days[0]).getMonth() + 1} – ${parseDate(days[6]).getDate()}/${parseDate(days[6]).getMonth() + 1}`;

  return (
    <div>
      <PageHeader kicker="Passo 2 · Estruturação" title="Sua semana em blocos." />

      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => goWeek(-1)} className="rounded-full bg-ink-700 p-2" aria-label="Semana anterior">
          <ChevronLeft size={18} />
        </button>
        <button onClick={() => { setWeekStart(weekStartOf(today)); setDay(today); }} className="text-sm font-bold text-white">
          {weekLabel}
        </button>
        <button onClick={() => goWeek(1)} className="rounded-full bg-ink-700 p-2" aria-label="Próxima semana">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const bs = s.blocks.filter((b) => b.date === d);
          const over = deepMinutesOnDay(s.blocks, d) > maxDeep;
          const on = d === day;
          return (
            <button key={d} onClick={() => setDay(d)} className={`flex flex-col items-center rounded-lg py-2 ${on ? "bg-brand text-black" : d === today ? "bg-ink-600 text-white" : "bg-ink-800 text-neutral-400"}`}>
              <span className="text-[10px] font-bold uppercase">{WEEKDAYS_SHORT[parseDate(d).getDay()]}</span>
              <span className="text-lg font-bold leading-tight">{parseDate(d).getDate()}</span>
              <span className="mt-1 flex h-1.5 gap-0.5">
                {bs.slice(0, 5).map((b) => (
                  <span key={b.id} className="h-1.5 w-1.5 rounded-full" style={{ background: on ? "#000" : BLOCK_TYPES[b.type].color }} />
                ))}
                {over && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
              </span>
            </button>
          );
        })}
      </div>

      {weekTotal > 0 && (
        <div className="mb-4">
          <div className="flex h-2.5 overflow-hidden rounded-full">
            {BLOCK_TYPE_LIST.filter((t) => byType[t]).map((t) => (
              <div key={t} style={{ width: `${(byType[t] / weekTotal) * 100}%`, background: BLOCK_TYPES[t].color }} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-400">
            {BLOCK_TYPE_LIST.filter((t) => byType[t]).map((t) => (
              <span key={t}>
                <b style={{ color: BLOCK_TYPES[t].color }}>●</b> {BLOCK_TYPES[t].short} {formatHours(byType[t])}
              </span>
            ))}
          </div>
        </div>
      )}

      {plan && plan.priorities.filter(Boolean).length > 0 && (
        <div className="card mb-4">
          <p className="label">Prioridades da semana</p>
          <ol className="space-y-1 text-sm text-white">
            {plan.priorities.filter(Boolean).map((p, i) => (
              <li key={i}>
                <b className="text-brand">{i + 1}.</b> {p}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2">
        {s.template.length > 0 ? (
          <button onClick={() => setConfirmApply(true)} className="btn-ghost btn-sm">
            <Wand2 size={16} /> Aplicar meu dia modelo
          </button>
        ) : (
          <Link href="/diagnostico/" className="btn-ghost btn-sm">
            <Wand2 size={16} /> Criar dia modelo
          </Link>
        )}
        <button onClick={sync} disabled={!google.hasClientId || !!google.busy || weekBlocks.length === 0} className="btn-ghost btn-sm">
          <CalendarCheck size={16} /> {google.busy ?? "Enviar ao Google"}
        </button>
      </div>
      {!google.hasClientId && (
        <p className="-mt-2 mb-4 text-xs text-neutral-500">
          Para enviar ao Google Agenda, configure em{" "}
          <Link href="/ajustes/" className="font-bold text-brand">
            Ajustes
          </Link>
          .
        </p>
      )}

      <div className="mb-2 flex items-end justify-between">
        <h2 className="h2 capitalize">{formatDayLong(day)}</h2>
        <span className="text-xs text-neutral-500">{formatHours(plannedMinutesOnDay(s.blocks, day))} planejado</span>
      </div>
      {deepMinutesOnDay(s.blocks, day) > maxDeep && (
        <p className="mb-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
          ⚠️ {formatHours(deepMinutesOnDay(s.blocks, day))} de criação profunda neste dia. Acima do seu limite de {s.settings.maxDeepHoursPerDay}h.
        </p>
      )}

      <ul className="space-y-2">
        {dayBlocks.map((b) => {
          const t = BLOCK_TYPES[b.type];
          const nTasks = s.tasks.filter((x) => x.blockId === b.id && x.status !== "descartada");
          const nDone = nTasks.filter((x) => x.status === "feita").length;
          return (
            <li key={b.id}>
              <button onClick={() => setEditing(b)} className={`flex w-full gap-3 rounded-xl bg-ink-700 p-3 text-left ${b.status === "pulado" ? "opacity-50" : ""}`}>
                <span className="w-1 shrink-0 rounded-full" style={{ background: t.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-neutral-400">
                      {b.start}–{b.end} · {formatHours(durationMin(b.start, b.end))}
                    </span>
                    {b.status !== "planejado" && (
                      <span className={`text-[10px] font-bold uppercase ${b.status === "feito" ? "text-brand" : "text-neutral-400"}`}>{b.status}</span>
                    )}
                  </div>
                  <p className="truncate font-bold text-white">{b.title}</p>
                  <p className="text-xs" style={{ color: t.color }}>
                    {t.short}
                    {nTasks.length > 0 && <span className="text-neutral-500"> · {nDone}/{nTasks.length} tarefas</span>}
                    {b.gcalEventId && <span className="text-neutral-500"> · na agenda</span>}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      {dayBlocks.length === 0 && <p className="card text-center text-sm text-neutral-500">Dia sem blocos. Adicione um ou aplique seu dia modelo.</p>}

      <button onClick={() => setEditing("new")} className="btn-primary mt-4 w-full">
        <Plus size={18} /> Novo bloco
      </button>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Novo bloco" : "Editar bloco"}>
        {editing === "new" && (
          <BlockForm
            key="new"
            initial={newDefaults()}
            warn={warnFor()}
            saveLabel="Criar bloco"
            onSave={(v) => {
              s.addBlock({ ...v, date: day });
              setEditing(null);
            }}
          />
        )}
        {editing && editing !== "new" && (
          <BlockForm
            key={editing.id}
            initial={editing}
            warn={warnFor(editing.id)}
            onSave={(v) => {
              s.updateBlock(editing.id, v);
              setEditing(null);
            }}
            onDelete={() => removeBlock(editing)}
          >
            <div>
              <span className="label">Status</span>
              <div className="grid grid-cols-4 gap-1.5">
                {STATUS.map((st) => {
                  const cur = s.blocks.find((b) => b.id === editing.id)?.status;
                  return (
                    <button
                      key={st.id}
                      onClick={() => s.updateBlock(editing.id, { status: st.id })}
                      className={`rounded-lg py-2 text-xs font-bold ${cur === st.id ? "bg-brand text-black" : "bg-ink-600 text-neutral-300"}`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <BlockTasks blockId={editing.id} />
          </BlockForm>
        )}
      </Sheet>

      <Sheet open={confirmApply} onClose={() => setConfirmApply(false)} title="Aplicar dia modelo">
        <p className="muted mb-5">Seu Dia Médio Perfeito vira os blocos desta semana. Como tratar os dias que já têm blocos?</p>
        <div className="space-y-2">
          <button onClick={() => apply(false)} className="btn-primary w-full">
            Preencher só os dias vazios
          </button>
          <button onClick={() => apply(true)} className="btn-ghost w-full">
            Substituir blocos ainda não feitos
          </button>
        </div>
      </Sheet>

      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
