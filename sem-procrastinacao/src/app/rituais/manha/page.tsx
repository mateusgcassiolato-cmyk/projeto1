"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Hydrated, Scale } from "@/components/ui";
import { Stepper } from "@/components/Stepper";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES } from "@/lib/blocks";
import { todayStr, weekStartOf } from "@/lib/date";

export default function ManhaPage() {
  return (
    <Hydrated>
      <Manha />
    </Hydrated>
  );
}

function Manha() {
  const s = useStore();
  const router = useRouter();
  const today = todayStr();
  const existing = s.mornings.find((m) => m.date === today);
  const [step, setStep] = useState(1);
  const [energy, setEnergy] = useState<number>();
  const [oneThing, setOneThing] = useState(existing?.oneThing ?? "");

  const blocks = s.blocks.filter((b) => b.date === today);
  const blockIds = new Set(blocks.map((b) => b.id));
  const todayTasks = s.tasks.filter((t) => t.status === "agendada" && t.blockId && blockIds.has(t.blockId));
  const priorities = s.weekPlans.find((w) => w.weekStart === weekStartOf(today))?.priorities.filter(Boolean) ?? [];
  const suggestions = [...priorities, ...todayTasks.map((t) => t.title)].slice(0, 6);

  const finish = () => {
    s.saveMorning({ date: today, oneThing: oneThing.trim(), doneAt: Date.now() });
    router.push("/");
  };

  if (step === 1)
    return (
      <Stepper kicker="Ritual da manhã" step={1} total={3} title="Como está sua energia agora?" footer={
        <button disabled={!energy} onClick={() => { s.logEnergy(energy!); setStep(2); }} className="btn-primary w-full">Continuar</button>
      }>
        <Scale value={energy} onChange={setEnergy} />
        <p className="muted mt-4">Registrar a energia todo dia revela seus picos e vales. É a base do diagnóstico.</p>
      </Stepper>
    );

  if (step === 2)
    return (
      <Stepper kicker="Ritual da manhã" step={2} total={3} title="Seu dia em blocos." onBack={() => setStep(1)} footer={
        <button onClick={() => setStep(3)} className="btn-primary w-full">Está bom assim</button>
      }>
        {blocks.length === 0 ? (
          <div className="card">
            <p className="text-white">Nenhum bloco para hoje ainda.</p>
            <Link href="/semana/" className="btn-ghost btn-sm mt-3">Montar o dia agora</Link>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {blocks.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-lg bg-ink-700 px-3 py-3">
                <span className="h-8 w-1 rounded-full" style={{ background: BLOCK_TYPES[b.type].color }} />
                <span className="w-24 text-xs text-neutral-400">{b.start}–{b.end}</span>
                <span className="flex-1 truncate font-bold text-white">{b.title}</span>
              </li>
            ))}
          </ul>
        )}
        {energy && energy <= 2 && blocks.some((b) => b.type === "criacao") && (
          <p className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
            Energia baixa hoje. Considere encurtar o bloco de criação ou trocar por algo mais leve. Respeitar o ritmo também é produtividade.
          </p>
        )}
      </Stepper>
    );

  return (
    <Stepper kicker="Ritual da manhã" step={3} total={3} title="Qual é a UMA coisa que faz o dia valer?" onBack={() => setStep(2)} footer={
      <button disabled={!oneThing.trim()} onClick={finish} className="btn-primary w-full">Começar o dia</button>
    }>
      <input className="input" value={oneThing} onChange={(e) => setOneThing(e.target.value)} placeholder="Se eu fizer só isso hoje, já avancei." autoFocus />
      {suggestions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((t, i) => (
            <button key={i} onClick={() => setOneThing(t)} className="rounded-full bg-ink-600 px-3 py-1.5 text-xs font-bold text-neutral-200">{t}</button>
          ))}
        </div>
      )}
    </Stepper>
  );
}
