"use client";

import { useMemo, useState } from "react";
import { Copy, Plus, Wand2 } from "lucide-react";
import { Hydrated, PageHeader, Sheet, Toast } from "@/components/ui";
import { BlockForm, type BlockValues } from "@/components/BlockForm";
import { useStore } from "@/lib/store";
import { BLOCK_TYPES, BLOCK_TYPE_LIST, generateTemplate } from "@/lib/blocks";
import { energyByHour, energyInsight } from "@/lib/stats";
import { addDays, durationMin, formatHours, fromMin, toMin, todayStr, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "@/lib/date";
import type { TemplateBlock } from "@/lib/types";

export default function DiagnosticoPage() {
  return (
    <Hydrated>
      <Diagnostico />
    </Hydrated>
  );
}

function Diagnostico() {
  const [toast, setToast] = useState<string | null>(null);

  return (
    <div className="space-y-8">
      <PageHeader kicker="Passo 1 · Diagnóstico" title="Descubra onde sua energia realmente vai." />
      <EnergyMap />
      <Thieves />
      <TimeAudit />
      <PerfectDay onToast={setToast} />
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function EnergyMap() {
  const energy = useStore((s) => s.energy);
  const hours = energyByHour(energy).filter((h) => h.hour >= 6 && h.hour <= 23);
  const insight = energyInsight(energy);
  return (
    <section>
      <p className="step">[MAPA DE ENERGIA]</p>
      <h2 className="h2 mt-1">Seus picos e vales</h2>
      <div className="card mt-3">
        <div className="flex h-32 items-end gap-[3px]">
          {hours.map((h) => (
            <div key={h.hour} className="flex flex-1 flex-col items-center justify-end">
              <div
                className="w-full rounded-t"
                style={{ height: h.avg ? `${(h.avg / 5) * 100}%` : "4%", background: h.avg ? (h.avg >= 4 ? "#FFE135" : h.avg >= 3 ? "#a3a3a3" : "#525252") : "#262626" }}
                title={h.avg ? `${h.hour}h: ${h.avg.toFixed(1)} (${h.n})` : `${h.hour}h: sem dados`}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-neutral-500">
          <span>6h</span><span>12h</span><span>18h</span><span>23h</span>
        </div>
        <p className="mt-3 text-sm text-neutral-300">
          {insight ? (
            <>Seu pico costuma ser às <b className="text-sun">{insight.peak.map((h) => `${h}h`).join(" e ")}</b>. A energia cai às <b className="text-white">{insight.low.map((h) => `${h}h`).join(" e ")}</b>. Coloque criação nos picos e trabalho raso nos vales.</>
          ) : (
            <>Registre sua energia pela tela Agora e no ritual da manhã. Faltam <b className="text-sun">{Math.max(1, 6 - energy.length)}</b> registros para o mapa ganhar forma ({energy.length} até agora).</>
          )}
        </p>
      </div>
    </section>
  );
}

function Thieves() {
  const reviews = useStore((s) => s.dayReviews);
  const ranking = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const r of reviews.slice(-30)) for (const t of r.thieves ?? []) if (!t.startsWith("Nada")) acc[t] = (acc[t] ?? 0) + 1;
    return Object.entries(acc).sort((a, b) => b[1] - a[1]);
  }, [reviews]);
  const max = ranking[0]?.[1] ?? 1;
  return (
    <section>
      <p className="step">[SABOTADORES]</p>
      <h2 className="h2 mt-1">O que está sabotando seu dia</h2>
      <div className="card mt-3">
        {ranking.length === 0 ? (
          <p className="text-sm text-neutral-400">Aparece aqui conforme você marca “o que roubou seu tempo” no encerramento do dia.</p>
        ) : (
          <ul className="space-y-2.5">
            {ranking.slice(0, 6).map(([t, n], i) => (
              <li key={t}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className={i === 0 ? "font-bold text-sun" : "text-white"}>{t}</span>
                  <span className="text-neutral-500">{n} dia(s)</span>
                </div>
                <div className="h-1.5 rounded-full bg-ink-600">
                  <div className="h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: i === 0 ? "#FFE135" : "#737373" }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function TimeAudit() {
  const blocks = useStore((s) => s.blocks);
  const from = addDays(todayStr(), -28);
  const today = todayStr();
  const past = blocks.filter((b) => b.date >= from && b.date <= today);
  const rows = BLOCK_TYPE_LIST.map((t) => {
    const bs = past.filter((b) => b.type === t);
    const planned = bs.reduce((a, b) => a + durationMin(b.start, b.end), 0);
    const done = bs.reduce((a, b) => a + durationMin(b.start, b.end) * (b.status === "feito" ? 1 : b.status === "parcial" ? 0.5 : 0), 0);
    return { t, planned, done };
  }).filter((r) => r.planned > 0);
  return (
    <section>
      <p className="step">[AUDITORIA · 4 SEMANAS]</p>
      <h2 className="h2 mt-1">Para onde o tempo foi</h2>
      <div className="card mt-3">
        {rows.length === 0 ? (
          <p className="text-sm text-neutral-400">Aparece depois que você usar os blocos por alguns dias e marcá-los no encerramento.</p>
        ) : (
          <ul className="space-y-3">
            {rows.map(({ t, planned, done }) => (
              <li key={t}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-bold" style={{ color: BLOCK_TYPES[t].color }}>{BLOCK_TYPES[t].label}</span>
                  <span className="text-neutral-400">{formatHours(done)} de {formatHours(planned)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-ink-600">
                  <div className="h-full rounded-full" style={{ width: `${(done / planned) * 100}%`, background: BLOCK_TYPES[t].color }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function PerfectDay({ onToast }: { onToast: (m: string) => void }) {
  const s = useStore();
  const [wizard, setWizard] = useState(false);
  const [wd, setWd] = useState(1);
  const [editing, setEditing] = useState<TemplateBlock | "new" | null>(null);
  const [copying, setCopying] = useState(false);
  const dayBlocks = s.template.filter((t) => t.weekday === wd);
  const deep = dayBlocks.filter((b) => b.type === "criacao").reduce((a, b) => a + durationMin(b.start, b.end), 0);

  const warn = (id?: string) => (v: BlockValues) => {
    const overlap = dayBlocks.filter((b) => b.id !== id).find((b) => toMin(v.start) < toMin(b.end) && toMin(v.end) > toMin(b.start));
    return overlap ? `Conflita com “${overlap.title}” (${overlap.start}–${overlap.end}).` : null;
  };

  return (
    <section>
      <p className="step">[DIA MÉDIO PERFEITO]</p>
      <h2 className="h2 mt-1">Seu dia modelo</h2>
      <p className="muted mt-1">Uma rotina ideal baseada na sua realidade, não em fórmulas genéricas. Ela vira o molde da sua semana.</p>

      {s.template.length === 0 || wizard ? (
        <Wizard
          onDone={(n) => {
            setWizard(false);
            onToast(`Dia modelo criado com ${n} blocos ✓`);
          }}
          onCancel={s.template.length ? () => setWizard(false) : undefined}
        />
      ) : (
        <>
          <div className="mt-4 grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button key={d} onClick={() => setWd(d)} className={`rounded-lg py-2 text-xs font-bold ${wd === d ? "bg-sun text-black" : "bg-ink-700 text-neutral-400"}`}>
                {WEEKDAYS_SHORT[d]}
                <span className="block text-[10px] opacity-70">{s.template.filter((t) => t.weekday === d).length}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm font-bold text-white">{WEEKDAYS_LONG[wd]}</span>
            <span className="text-xs text-neutral-500">criação: {formatHours(deep)}</span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {dayBlocks.map((b) => (
              <li key={b.id}>
                <button onClick={() => setEditing(b)} className="flex w-full items-center gap-3 rounded-lg bg-ink-700 px-3 py-2.5 text-left">
                  <span className="h-7 w-1 rounded-full" style={{ background: BLOCK_TYPES[b.type].color }} />
                  <span className="w-24 font-mono text-xs text-neutral-400">{b.start}–{b.end}</span>
                  <span className="flex-1 truncate text-sm font-bold text-white">{b.title}</span>
                </button>
              </li>
            ))}
            {dayBlocks.length === 0 && <li className="text-sm text-neutral-500">Dia livre no modelo.</li>}
          </ul>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button onClick={() => setEditing("new")} className="btn-ghost btn-sm"><Plus size={14} /> Bloco</button>
            <button onClick={() => setCopying(true)} disabled={!dayBlocks.length} className="btn-ghost btn-sm"><Copy size={14} /> Copiar</button>
            <button onClick={() => setWizard(true)} className="btn-ghost btn-sm"><Wand2 size={14} /> Refazer</button>
          </div>
        </>
      )}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? `Novo bloco · ${WEEKDAYS_LONG[wd]}` : "Editar bloco do modelo"}>
        {editing === "new" && (
          <BlockForm
            key="new"
            initial={{ type: "criacao", title: BLOCK_TYPES.criacao.label, start: dayBlocks.at(-1)?.end ?? "09:00", end: fromMin(toMin(dayBlocks.at(-1)?.end ?? "09:00") + 90) }}
            warn={warn()}
            saveLabel="Adicionar ao modelo"
            onSave={(v) => { s.addTemplateBlock({ ...v, weekday: wd }); setEditing(null); }}
          />
        )}
        {editing && editing !== "new" && (
          <BlockForm
            key={editing.id}
            initial={editing}
            warn={warn(editing.id)}
            onSave={(v) => { s.updateTemplateBlock(editing.id, v); setEditing(null); }}
            onDelete={() => { s.deleteTemplateBlock(editing.id); setEditing(null); }}
          />
        )}
      </Sheet>

      <Sheet open={copying} onClose={() => setCopying(false)} title={`Copiar ${WEEKDAYS_LONG[wd]} para…`}>
        <div className="space-y-2">
          <button className="btn-primary w-full" onClick={() => { s.copyTemplateDay(wd, [1, 2, 3, 4, 5].filter((d) => d !== wd)); setCopying(false); onToast("Copiado para os dias úteis ✓"); }}>
            Todos os dias úteis
          </button>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4, 5, 6, 0].filter((d) => d !== wd).map((d) => (
              <button key={d} className="btn-ghost btn-sm" onClick={() => { s.copyTemplateDay(wd, [d]); setCopying(false); onToast(`Copiado para ${WEEKDAYS_LONG[d]} ✓`); }}>
                {WEEKDAYS_SHORT[d]}
              </button>
            ))}
          </div>
          <p className="text-xs text-neutral-500">Os blocos do dia de destino serão substituídos.</p>
        </div>
      </Sheet>
    </section>
  );
}

function Wizard({ onDone, onCancel }: { onDone: (n: number) => void; onCancel?: () => void }) {
  const s = useStore();
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("18:00");
  const [lunch, setLunch] = useState("12:30");
  const [peak, setPeak] = useState<"manha" | "tarde" | "noite">("manha");
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const create = () => {
    const t = generateTemplate({ workStart, workEnd, lunch, peak, weekdays: days });
    s.setTemplate(t);
    s.updateSettings({ diagnosisDone: true, maxDeepHoursPerDay: s.settings.maxDeepHoursPerDay });
    onDone(t.length);
  };

  return (
    <div className="card mt-4 space-y-4">
      <p className="font-bold text-white">Exercício guiado: responda com a sua realidade, não com o ideal.</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Começo a trabalhar</label>
          <input type="time" className="input" value={workStart} onChange={(e) => setWorkStart(e.target.value)} />
        </div>
        <div>
          <label className="label">Paro de trabalhar</label>
          <input type="time" className="input" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Almoço/pausa principal</label>
        <input type="time" className="input" value={lunch} onChange={(e) => setLunch(e.target.value)} />
      </div>
      <div>
        <span className="label">Quando você cria melhor?</span>
        <div className="grid grid-cols-3 gap-2">
          {([["manha", "Manhã"], ["tarde", "Tarde"], ["noite", "Noite"]] as const).map(([id, l]) => (
            <button key={id} onClick={() => setPeak(id)} className={`rounded-lg py-2.5 text-sm font-bold ${peak === id ? "bg-sun text-black" : "bg-ink-600 text-neutral-300"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">Dias de trabalho</span>
        <div className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} onClick={() => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]))} className={`rounded-lg py-2 text-xs font-bold ${days.includes(d) ? "bg-sun text-black" : "bg-ink-600 text-neutral-400"}`}>
              {WEEKDAYS_SHORT[d]}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-neutral-500">Vou gerar um modelo com criação no seu pico, trabalho raso nos vales, descanso e buffer. Depois você ajusta bloco a bloco.</p>
      <div className="flex gap-2">
        {onCancel && <button onClick={onCancel} className="btn-ghost">Cancelar</button>}
        <button onClick={create} disabled={!days.length || toMin(workEnd) - toMin(workStart) < 180} className="btn-primary flex-1">Gerar meu dia modelo</button>
      </div>
    </div>
  );
}
