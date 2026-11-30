"use client";

import { useState } from "react";
import Link from "next/link";
import { Hydrated, Scale } from "@/components/ui";
import { Stepper } from "@/components/Stepper";
import { useGoogle } from "@/components/useGoogle";
import { reward } from "@/lib/feedback";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES, THIEVES } from "@/lib/blocks";
import { formatHours, parseDate, todayStr } from "@/lib/date";
import type { BlockStatus } from "@/lib/types";

export default function EncerramentoPage() {
  return (
    <Hydrated>
      <Encerramento />
    </Hydrated>
  );
}

const STATUS: { id: BlockStatus; label: string }[] = [
  { id: "feito", label: "Feito" },
  { id: "parcial", label: "Parcial" },
  { id: "pulado", label: "Pulado" },
];

function Encerramento() {
  const s = useStore();
  const google = useGoogle();
  const today = todayStr();
  const existing = s.dayReviews.find((r) => r.date === today);
  const [minimal, setMinimal] = useState(false);
  const [step, setStep] = useState(1);
  const [wins, setWins] = useState(existing?.wins ?? "");
  const [mood, setMood] = useState<number | undefined>(existing?.mood);
  const [thieves, setThieves] = useState<string[]>(existing?.thieves ?? []);
  const [finished, setFinished] = useState(false);

  const blocks = s.blocks.filter((b) => b.date === today);
  const focused = new Set(s.focus.map((f) => f.blockId).filter(Boolean));
  const blockIds = new Set(blocks.map((b) => b.id));
  const pending = s.tasks.filter((t) => t.status === "agendada" && t.blockId && blockIds.has(t.blockId));
  const doneToday = s.tasks.filter((t) => t.doneAt && new Date(t.doneAt).toDateString() === parseDate(today).toDateString());
  const focusToday = s.focus.filter((f) => new Date(f.startedAt).toDateString() === parseDate(today).toDateString()).reduce((a, f) => a + f.minutes, 0);
  const oneThing = s.mornings.find((m) => m.date === today)?.oneThing;

  const finish = () => {
    // tarefas não feitas voltam para a caixa, sem culpa: entram no próximo planejamento
    for (const t of pending) s.updateTask(t.id, { status: "caixa", blockId: undefined });
    // blocos não marcados: com sessão de foco contam como feitos, os demais como pulados
    for (const b of blocks) if (b.status === "planejado") s.updateBlock(b.id, { status: focused.has(b.id) ? "feito" : "pulado" });
    reward();
    s.saveDayReview({ date: today, wins: wins.trim(), mood: mood ?? 3, thieves, minimal, doneAt: Date.now() });
    google.backupIfConnected();
    setFinished(true);
  };

  if (finished)
    return (
      <div className="flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center text-center animate-fade-in">
        <div className="text-6xl">🌙</div>
        <h1 className="h1 mt-4">Dia encerrado.<br />Pode desligar.</h1>
        <div className="mt-6 grid w-full grid-cols-3 gap-2">
          <div className="card"><p className="text-2xl font-bold text-white">{blocks.filter((b) => b.status === "feito" || b.status === "parcial").length}</p><p className="text-[11px] text-neutral-500">blocos</p></div>
          <div className="card"><p className="text-2xl font-bold text-white">{doneToday.length}</p><p className="text-[11px] text-neutral-500">tarefas</p></div>
          <div className="card"><p className="text-2xl font-bold text-white">{formatHours(focusToday)}</p><p className="text-[11px] text-neutral-500">de foco</p></div>
        </div>
        {wins && <p className="muted mt-6 max-w-sm">“{wins}”</p>}
        <Link href="/" className="btn-primary mt-8 w-full">Até amanhã</Link>
      </div>
    );

  if (minimal)
    return (
      <Stepper kicker="Modo dia ruim" step={1} total={1} title="Dias ruins também contam." footer={
        <button disabled={!mood} onClick={finish} className="btn-primary w-full">Encerrar o dia</button>
      }>
        <p className="muted mb-4">Versão mínima: uma coisa boa e como você está. Só isso já mantém o hábito vivo.</p>
        <label className="label">Uma coisa que deu certo (por menor que seja)</label>
        <input className="input mb-5" value={wins} onChange={(e) => setWins(e.target.value)} placeholder="Ex.: respondi o cliente" />
        <label className="label">Como você termina o dia?</label>
        <Scale value={mood} onChange={setMood} />
        <button onClick={() => setMinimal(false)} className="mt-6 text-xs font-bold text-neutral-500">Voltar ao ritual completo</button>
      </Stepper>
    );

  if (step === 1)
    return (
      <Stepper kicker="Encerramento" step={1} total={3} title="Como foram seus blocos?" footer={
        <button onClick={() => setStep(2)} className="btn-primary w-full">Continuar</button>
      }>
        {blocks.length === 0 && <p className="card text-sm text-neutral-400">Nenhum bloco hoje. Tudo bem: siga para as vitórias.</p>}
        <ul className="space-y-2">
          {blocks.map((b) => (
            <li key={b.id} className="card p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: BLOCK_TYPES[b.type].color }} />
                <span className="text-xs text-neutral-400">{b.start}</span>
                <span className="truncate font-bold text-white">{b.title}</span>
                {focused.has(b.id) && <span className="ml-auto shrink-0 text-[11px] font-semibold text-brand">🎯 teve foco</span>}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {STATUS.map((st) => (
                  <button key={st.id} onClick={() => s.updateBlock(b.id, { status: st.id })} className={`rounded-lg py-2 text-xs font-bold ${b.status === st.id ? "bg-brand text-black" : "bg-ink-600 text-neutral-300"}`}>
                    {st.label}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-neutral-500">Blocos sem marcação: com foco registrado contam como feitos; os outros, como pulados.</p>
        {pending.length > 0 && (
          <p className="mt-4 text-sm text-neutral-400">
            {pending.length} tarefa(s) não concluída(s) voltam para a caixa de entrada e entram no próximo planejamento. Sem culpa.
          </p>
        )}
        <button onClick={() => setMinimal(true)} className="mt-6 text-xs font-bold text-neutral-500">Dia ruim? Usar versão mínima (30s)</button>
      </Stepper>
    );

  if (step === 2)
    return (
      <Stepper kicker="Encerramento" step={2} total={3} title="O que roubou seu tempo hoje?" onBack={() => setStep(1)} footer={
        <button onClick={() => setStep(3)} className="btn-primary w-full">Continuar</button>
      }>
        <div className="flex flex-wrap gap-2">
          {THIEVES.map((t) => {
            const on = thieves.includes(t);
            return (
              <button key={t} onClick={() => setThieves((p) => (on ? p.filter((x) => x !== t) : [...p, t]))} className={`rounded-full px-4 py-2 text-sm font-bold ${on ? "bg-brand text-black" : "bg-ink-600 text-neutral-300"}`}>
                {t}
              </button>
            );
          })}
        </div>
        <p className="muted mt-4">Isso alimenta o diagnóstico: você vai ver exatamente o que mais sabota seus dias.</p>
      </Stepper>
    );

  return (
    <Stepper kicker="Encerramento" step={3} total={3} title="O que você avançou hoje?" onBack={() => setStep(2)} footer={
      <button disabled={!mood} onClick={finish} className="btn-primary w-full">Desligar</button>
    }>
      {(doneToday.length > 0 || oneThing) && (
        <div className="card mb-4">
          {oneThing && <p className="mb-2 text-sm text-neutral-400">A UMA coisa: <b className="text-white">{oneThing}</b></p>}
          {doneToday.length > 0 && (
            <ul className="space-y-1 text-sm text-white">
              {doneToday.slice(0, 8).map((t) => <li key={t.id}>✓ {t.title}</li>)}
            </ul>
          )}
        </div>
      )}
      <label className="label">Suas vitórias de hoje</label>
      <textarea className="input mb-5 min-h-[90px]" value={wins} onChange={(e) => setWins(e.target.value)} placeholder="O que avançou, o que aprendeu, o que deu certo…" />
      <label className="label">Como você termina o dia?</label>
      <Scale value={mood} onChange={setMood} />
    </Stepper>
  );
}
