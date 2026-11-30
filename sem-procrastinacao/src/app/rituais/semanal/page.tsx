"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Hydrated, Toast } from "@/components/ui";
import { Stepper } from "@/components/Stepper";
import { useGoogle } from "@/components/useGoogle";
import { useStore } from "@/lib/store";
import { weekStats } from "@/lib/stats";
import { BLOCK_TYPES } from "@/lib/blocks";
import { addDays, formatDayShort, formatHours, planningWeekStart, weekDays } from "@/lib/date";

export default function SemanalPage() {
  return (
    <Hydrated>
      <Semanal />
    </Hydrated>
  );
}

function Semanal() {
  const s = useStore();
  const router = useRouter();
  const google = useGoogle();
  const target = planningWeekStart();
  const prevWeek = addDays(target, -7);
  const existing = s.weekPlans.find((w) => w.weekStart === target);
  const [step, setStep] = useState(1);
  const [lessons, setLessons] = useState(existing?.lessons ?? "");
  const [prios, setPrios] = useState<string[]>(existing?.priorities ?? ["", "", ""]);
  const [toast, setToast] = useState<string | null>(null);

  const prev = weekStats(s, prevWeek);
  const prevPrios = s.weekPlans.find((w) => w.weekStart === prevWeek)?.priorities.filter(Boolean) ?? [];
  const days = weekDays(target);
  const targetBlocks = s.blocks.filter((b) => days.includes(b.date));
  const inbox = s.tasks.filter((t) => t.status === "caixa");
  const total = 5;

  const save = (done = false) => s.saveWeekPlan({ weekStart: target, priorities: prios, lessons, doneAt: done ? Date.now() : existing?.doneAt });

  const finish = () => {
    save(true);
    google.backupIfConnected();
    router.push("/semana/");
  };

  const sync = async () => {
    try {
      const r = await google.syncWeek(target);
      setToast(`${r.sent} blocos enviados ao Google Agenda ✓`);
    } catch (e) {
      setToast((e as Error).message);
    }
  };

  const body = () => {
    switch (step) {
      case 1:
        return (
          <Stepper kicker="Planejamento semanal" step={1} total={total} title="Como foi a semana passada?" footer={
            <button onClick={() => { save(); setStep(2); }} className="btn-primary w-full">Continuar</button>
          }>
            <div className="mb-4 grid grid-cols-3 gap-2">
              <div className="card p-3"><p className="text-xl font-bold text-white">{prev.completion === null ? "–" : `${Math.round(prev.completion * 100)}%`}</p><p className="text-[11px] text-neutral-500">blocos cumpridos</p></div>
              <div className="card p-3"><p className="text-xl font-bold text-white">{formatHours(prev.deepMin)}</p><p className="text-[11px] text-neutral-500">foco profundo</p></div>
              <div className="card p-3"><p className="text-xl font-bold text-white">{prev.closings}/7</p><p className="text-[11px] text-neutral-500">dias encerrados</p></div>
            </div>
            {prevPrios.length > 0 && (
              <div className="card mb-4">
                <p className="label">Prioridades da semana passada</p>
                <ul className="space-y-1 text-sm text-white">{prevPrios.map((p, i) => <li key={i}>• {p}</li>)}</ul>
              </div>
            )}
            {prev.pastBlocks > 0 && prev.completion !== null && prev.completion < 0.6 && (
              <p className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
                Você cumpriu cerca de {Math.round(prev.completion * 100)}% dos blocos. Que tal planejar menos e cumprir mais? Um plano realista vence um plano perfeito.
              </p>
            )}
            <label className="label">O que funcionou? O que ajustar?</label>
            <textarea className="input min-h-[100px]" value={lessons} onChange={(e) => setLessons(e.target.value)} placeholder="Ex.: criação de manhã funcionou; reuniões na sexta me drenaram…" />
          </Stepper>
        );
      case 2:
        return (
          <Stepper kicker="Planejamento semanal" step={2} total={total} title="3 prioridades da semana." onBack={() => setStep(1)} footer={
            <button disabled={!prios.some((p) => p.trim())} onClick={() => { save(); setStep(3); }} className="btn-primary w-full">Continuar</button>
          }>
            <p className="muted mb-4">Se só essas três coisas avançarem, a semana valeu. Não mais que três.</p>
            {prios.map((p, i) => (
              <div key={i} className="mb-3 flex items-center gap-3">
                <span className="step text-lg">{i + 1}</span>
                <input className="input" value={p} onChange={(e) => setPrios((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))} placeholder={["A mais importante", "Segunda", "Terceira"][i]} />
              </div>
            ))}
          </Stepper>
        );
      case 3:
        return (
          <Stepper kicker="Planejamento semanal" step={3} total={total} title="Monte os blocos da semana." onBack={() => setStep(2)} footer={
            <button onClick={() => setStep(4)} className="btn-primary w-full">Continuar</button>
          }>
            <div className="space-y-2">
              {s.template.length > 0 && (
                <button onClick={() => { const n = s.applyTemplateToWeek(target, false); setToast(n ? `${n} blocos criados do seu dia modelo` : "Todos os dias já têm blocos"); }} className="btn-ghost w-full">
                  Aplicar meu Dia Médio Perfeito
                </button>
              )}
              <Link href="/semana/" className="btn-ghost w-full">Ajustar no planejador</Link>
            </div>
            <div className="mt-5 space-y-2">
              {days.map((d) => {
                const bs = targetBlocks.filter((b) => b.date === d);
                return (
                  <div key={d} className="flex items-center gap-3">
                    <span className="w-14 text-xs font-bold text-neutral-400">{formatDayShort(d)}</span>
                    <div className="flex h-5 flex-1 gap-0.5 overflow-hidden rounded">
                      {bs.length === 0 ? <span className="flex-1 bg-ink-700" /> : bs.map((b) => <span key={b.id} className="flex-1" style={{ background: BLOCK_TYPES[b.type].color }} />)}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="muted mt-4">Coloque os blocos de criação nos seus picos de energia e garanta descanso e buffer todos os dias.</p>
          </Stepper>
        );
      case 4:
        return (
          <Stepper kicker="Planejamento semanal" step={4} total={total} title="Esvazie a caixa de entrada." onBack={() => setStep(3)} footer={
            <button onClick={() => setStep(5)} className="btn-primary w-full">Continuar</button>
          }>
            <p className="muted mb-4">Cada item vai para um bloco ou é descartado. Descarte o que não serve às suas prioridades.</p>
            {inbox.length === 0 ? (
              <p className="card text-center font-bold text-white">📭 Caixa vazia!</p>
            ) : (
              <>
                <ul className="mb-3 space-y-1.5">
                  {inbox.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 rounded-lg bg-ink-700 px-3 py-2.5">
                      <span className="flex-1 text-sm text-white">{t.title}</span>
                      <button onClick={() => s.updateTask(t.id, { status: "descartada" })} className="text-neutral-500" aria-label="Descartar"><Trash2 size={16} /></button>
                    </li>
                  ))}
                </ul>
                <Link href="/caixa/" className="btn-ghost btn-sm w-full">Abrir caixa para colocar nos blocos</Link>
              </>
            )}
          </Stepper>
        );
      default:
        return (
          <Stepper kicker="Planejamento semanal" step={5} total={total} title="Proteja seus blocos na agenda." onBack={() => setStep(4)} footer={
            <button onClick={finish} className="btn-primary w-full">Concluir planejamento</button>
          }>
            <p className="muted mb-4">Enviar os blocos ao Google Agenda protege seu tempo criativo: ninguém marca nada por cima.</p>
            {google.hasClientId ? (
              <button onClick={sync} disabled={!!google.busy || targetBlocks.length === 0} className="btn-ghost w-full">{google.busy ?? `Enviar ${targetBlocks.length} blocos ao Google Agenda`}</button>
            ) : (
              <Link href="/ajustes/" className="btn-ghost w-full">Configurar Google Agenda</Link>
            )}
          </Stepper>
        );
    }
  };

  return (
    <>
      {body()}
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}
