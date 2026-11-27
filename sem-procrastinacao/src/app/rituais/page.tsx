"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Hydrated, PageHeader } from "@/components/ui";
import { useStore } from "@/lib/store";
import { closingsInLast } from "@/lib/stats";
import { addDays, planningWeekStart, todayStr, WEEKDAYS_LONG } from "@/lib/date";

export default function RituaisPage() {
  return (
    <Hydrated>
      <Rituais />
    </Hydrated>
  );
}

function Rituais() {
  const s = useStore();
  const today = todayStr();
  const morning = s.mornings.some((m) => m.date === today);
  const closing = s.dayReviews.some((r) => r.date === today);
  const weekly = s.weekPlans.some((w) => w.weekStart === planningWeekStart() && w.doneAt);
  const last7 = closingsInLast(s, 7);
  const last30 = closingsInLast(s, 30);

  const items = [
    { href: "/rituais/manha/", step: "DIÁRIO · 2 MIN", title: "Ritual da manhã", text: "Energia, blocos do dia e a UMA coisa que faz o dia valer.", done: morning, when: s.settings.morningTime },
    { href: "/rituais/encerramento/", step: "DIÁRIO · 3 MIN", title: "Encerramento do dia", text: "Marque os blocos, veja suas vitórias e desligue sem culpa.", done: closing, when: s.settings.closingTime },
    { href: "/rituais/semanal/", step: "SEMANAL · 15 MIN", title: "Planejamento semanal", text: "Revisar, escolher 3 prioridades, montar blocos e esvaziar a caixa.", done: weekly, when: `${WEEKDAYS_LONG[s.settings.weeklyDay]} ${s.settings.weeklyTime}` },
    { href: "/diagnostico/", step: "MENSAL · 20 MIN", title: "Diagnóstico do tempo", text: "Mapa de energia, sabotadores e ajuste do seu Dia Médio Perfeito.", done: false, when: "1x por mês" },
  ];

  return (
    <div>
      <PageHeader kicker="Passo 3 · Execução" title="Rituais curtos. Todos os dias." />

      <section className="card mb-4">
        <p className="label">Constância (sem culpa)</p>
        <div className="flex items-end gap-6">
          <div>
            <span className="text-3xl font-extrabold text-white">{last7}</span>
            <span className="text-neutral-500">/7 dias</span>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-white">{last30}</span>
            <span className="text-neutral-500">/30 dias</span>
          </div>
        </div>
        <p className="mt-2 text-xs text-neutral-500">Dias encerrados com ritual. Falhar um dia não zera nada: só recomece.</p>
        <div className="mt-3 flex gap-1">
          {Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)).map((d) => (
            <span key={d} className={`h-6 flex-1 rounded ${s.dayReviews.some((r) => r.date === d) ? "bg-sun" : "bg-ink-600"}`} title={d} />
          ))}
        </div>
      </section>

      <ul className="space-y-3">
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href} className="card flex items-center gap-3">
              <div className="flex-1">
                <p className="step text-xs">[{it.step}]</p>
                <p className="mt-1 text-lg font-extrabold text-white">{it.title}</p>
                <p className="mt-0.5 text-sm text-neutral-400">{it.text}</p>
                <p className="mt-2 text-[11px] font-bold uppercase text-neutral-500">{it.when}</p>
              </div>
              {it.done ? <CheckCircle2 className="shrink-0 text-sun" /> : <ArrowRight className="shrink-0 text-neutral-500" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
