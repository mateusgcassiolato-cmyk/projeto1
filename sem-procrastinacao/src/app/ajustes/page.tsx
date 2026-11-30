"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, Download, Plus, Smartphone, Upload, X } from "lucide-react";
import { Hydrated, PageHeader, Sheet, Toast } from "@/components/ui";
import { useGoogle } from "@/components/useGoogle";
import { useStore, type Data } from "@/lib/store";
import { exportJson } from "@/lib/backup";
import Link from "next/link";
import { WEEKDAYS_LONG } from "@/lib/date";

export default function AjustesPage() {
  return (
    <Hydrated>
      <Ajustes />
    </Hydrated>
  );
}

type InstallEvent = Event & { prompt: () => Promise<void> };

function Ajustes() {
  const s = useStore();
  const st = s.settings;
  const google = useGoogle();
  const [toast, setToast] = useState<string | null>(null);
  const [newRitual, setNewRitual] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [restoreData, setRestoreData] = useState<{ data: Data; savedAt: number } | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [origin, setOrigin] = useState("");
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    const h = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  const set = s.updateSettings;
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      setToast(ok);
    } catch (e) {
      setToast((e as Error).message);
    }
  };

  const importJson = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text());
      if (!parsed?.data?.settings) throw new Error();
      setRestoreData({ data: parsed.data, savedAt: parsed.savedAt ?? Date.now() });
    } catch {
      setToast("Arquivo inválido.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader kicker="Ajustes" title="Seu sistema, do seu jeito." />

      <section className="card space-y-4">
        <div>
          <label className="label">Seu nome</label>
          <input className="input" value={st.name} onChange={(e) => set({ name: e.target.value })} placeholder="Como quer ser chamado" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Ritual da manhã</label>
            <input type="time" className="input" value={st.morningTime} onChange={(e) => set({ morningTime: e.target.value })} />
          </div>
          <div>
            <label className="label">Encerramento</label>
            <input type="time" className="input" value={st.closingTime} onChange={(e) => set({ closingTime: e.target.value })} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Planejamento semanal</label>
            <select className="input" value={st.weeklyDay} onChange={(e) => set({ weeklyDay: Number(e.target.value) })}>
              {WEEKDAYS_LONG.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Horário</label>
            <input type="time" className="input" value={st.weeklyTime} onChange={(e) => set({ weeklyTime: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">Limite de criação profunda por dia: {st.maxDeepHoursPerDay}h</label>
          <input type="range" min={1} max={8} value={st.maxDeepHoursPerDay} onChange={(e) => set({ maxDeepHoursPerDay: Number(e.target.value) })} className="w-full accent-[#22C55E]" />
        </div>
        <div>
          <label className="label">Meta semanal de foco profundo: {st.weeklyFocusGoalHours}h</label>
          <input type="range" min={2} max={30} value={st.weeklyFocusGoalHours} onChange={(e) => set({ weeklyFocusGoalHours: Number(e.target.value) })} className="w-full accent-[#22C55E]" />
        </div>
        <label className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Sons e vibração ao concluir</span>
          <input type="checkbox" checked={st.sounds} onChange={(e) => set({ sounds: e.target.checked })} className="h-5 w-5 accent-[#22C55E]" />
        </label>
      </section>

      <section className="card divide-y divide-white/5 p-0">
        {[
          ["/habitos/", "🔥", "Hábitos diários"],
          ["/conquistas/", "🏆", "Nível, conquistas e mural de vitórias"],
          ["/diagnostico/", "🧭", "Diagnóstico e Dia Médio Perfeito"],
        ].map(([href, e, t]) => (
          <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3.5">
            <span className="text-lg">{e}</span>
            <span className="flex-1 text-sm font-semibold text-white">{t}</span>
            <ChevronRight size={16} className="text-neutral-600" />
          </Link>
        ))}
      </section>

      <section className="card">
        <p className="label">Ritual de entrada no foco</p>
        <ul className="space-y-1.5">
          {st.focusRitual.map((r, i) => (
            <li key={i} className="flex items-center gap-2 rounded-lg bg-ink-800 px-3 py-2 text-sm text-white">
              <span className="flex-1">{r}</span>
              <button onClick={() => set({ focusRitual: st.focusRitual.filter((_, j) => j !== i) })} className="text-neutral-500" aria-label="Remover"><X size={16} /></button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input className="input py-2.5 text-sm" value={newRitual} onChange={(e) => setNewRitual(e.target.value)} placeholder="Ex.: Colocar a playlist de foco" onKeyDown={(e) => { if (e.key === "Enter" && newRitual.trim()) { set({ focusRitual: [...st.focusRitual, newRitual.trim()] }); setNewRitual(""); } }} />
          <button className="btn-ghost btn-sm" onClick={() => { if (newRitual.trim()) { set({ focusRitual: [...st.focusRitual, newRitual.trim()] }); setNewRitual(""); } }}><Plus size={16} /></button>
        </div>
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <p className="h2">Google Agenda e Drive</p>
          <span className={`text-xs font-bold ${google.connected ? "text-brand" : "text-neutral-500"}`}>{google.connected ? "● conectado" : "○ desconectado"}</span>
        </div>
        <p className="muted">Seus blocos e lembretes dos rituais vão para o Google Agenda, e o backup fica numa pasta oculta do seu Google Drive. Sem servidor: tudo sai direto do seu celular para a sua conta.</p>

        <div>
          <label className="label">Client ID do Google</label>
          <input className="input text-xs" value={st.googleClientId} onChange={(e) => set({ googleClientId: e.target.value.trim() })} placeholder="xxxxxxxx.apps.googleusercontent.com" />
          <button onClick={() => setShowHelp((v) => !v)} className="mt-2 text-xs font-bold text-brand">{showHelp ? "Fechar instruções" : "Como conseguir o Client ID (10 min, uma vez só)"}</button>
        </div>

        {showHelp && (
          <ol className="list-decimal space-y-2 rounded-lg bg-ink-800 p-4 pl-8 text-sm text-neutral-300">
            <li>Acesse <b className="text-white">console.cloud.google.com</b> e crie um projeto (ex.: “Sem Procrastinação”).</li>
            <li>Em <b className="text-white">APIs e serviços → Biblioteca</b>, ative a <b className="text-white">Google Calendar API</b> e a <b className="text-white">Google Drive API</b>.</li>
            <li>Em <b className="text-white">Tela de consentimento OAuth</b>: tipo “Externo”, preencha nome e seu e-mail. Em <b className="text-white">Usuários de teste</b>, adicione seu próprio e-mail.</li>
            <li>Em <b className="text-white">Credenciais → Criar credenciais → ID do cliente OAuth</b>, escolha “Aplicativo da Web”.</li>
            <li>Em <b className="text-white">Origens JavaScript autorizadas</b>, adicione: <code className="break-all rounded bg-black px-1.5 py-0.5 text-brand">{origin}</code></li>
            <li>Copie o <b className="text-white">ID do cliente</b> e cole no campo acima.</li>
          </ol>
        )}

        <div className="grid grid-cols-2 gap-2">
          {google.connected ? (
            <button onClick={google.disconnect} className="btn-ghost btn-sm">Desconectar</button>
          ) : (
            <button disabled={!google.hasClientId || !!google.busy} onClick={() => act(google.connect, "Conectado ao Google ✓")} className="btn-primary btn-sm">Conectar</button>
          )}
          <button disabled={!google.hasClientId || !!google.busy} onClick={() => act(async () => { await google.createRituals(); set({ ritualsInCalendar: true }); }, "Lembretes dos rituais criados na agenda ✓")} className="btn-ghost btn-sm">
            {st.ritualsInCalendar ? "Recriar lembretes" : "Criar lembretes"}
          </button>
          <button disabled={!google.hasClientId || !!google.busy} onClick={() => act(google.backup, "Backup salvo no Google Drive ✓")} className="btn-ghost btn-sm">Backup agora</button>
          <button
            disabled={!google.hasClientId || !!google.busy}
            onClick={() => act(async () => { const r = await google.restore(); if (!r) throw new Error("Nenhum backup encontrado no Drive."); setRestoreData(r); }, "Backup encontrado")}
            className="btn-ghost btn-sm"
          >
            Restaurar do Drive
          </button>
        </div>
        {google.busy && <p className="text-xs text-brand">{google.busy}</p>}
        <p className="text-xs text-neutral-500">
          {st.ritualsInCalendar && "Lembretes dos rituais já estão na sua agenda (o celular avisa nos horários). "}
          Último backup: {st.lastBackupAt ? new Date(st.lastBackupAt).toLocaleString("pt-BR") : "nunca"}. Com o Google conectado, o backup roda sozinho a cada encerramento do dia.
          {st.ritualsInCalendar && " Mudou os horários? Apague os eventos antigos na agenda e toque em “Recriar lembretes”."}
        </p>
      </section>

      <section className="card space-y-3">
        <p className="h2">Instalar no celular</p>
        {install ? (
          <button onClick={() => install.prompt().then(() => setInstall(null))} className="btn-primary w-full"><Smartphone size={16} /> Instalar app</button>
        ) : (
          <p className="muted">No Chrome do Android: menu <b className="text-white">⋮</b> → <b className="text-white">Adicionar à tela inicial</b> (ou “Instalar app”). Ele abre em tela cheia, funciona offline e mantém seus dados.</p>
        )}
      </section>

      <section className="card space-y-3">
        <p className="h2">Seus dados</p>
        <p className="muted">Tudo fica salvo neste aparelho. Exporte um arquivo de vez em quando por segurança.</p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={exportJson} className="btn-ghost btn-sm"><Download size={14} /> Exportar</button>
          <button onClick={() => fileRef.current?.click()} className="btn-ghost btn-sm"><Upload size={14} /> Importar</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        <button onClick={() => setConfirmWipe(true)} className="text-xs font-bold text-red-400">Apagar todos os dados</button>
      </section>

      <Sheet open={!!restoreData} onClose={() => setRestoreData(null)} title="Restaurar backup?">
        {restoreData && (
          <div className="space-y-4">
            <p className="muted">
              Backup de <b className="text-white">{new Date(restoreData.savedAt).toLocaleString("pt-BR")}</b> com {restoreData.data.blocks?.length ?? 0} blocos e {restoreData.data.tasks?.length ?? 0} tarefas. Os dados atuais deste aparelho serão substituídos.
            </p>
            <button onClick={() => { s.replaceAll(restoreData.data); setRestoreData(null); setToast("Dados restaurados ✓"); }} className="btn-primary w-full">Restaurar</button>
          </div>
        )}
      </Sheet>

      <Sheet open={confirmWipe} onClose={() => setConfirmWipe(false)} title="Apagar tudo?">
        <p className="muted mb-4">Isso apaga blocos, tarefas, rituais e histórico deste aparelho. Não dá para desfazer, a não ser que você tenha um backup.</p>
        <button
          onClick={() => {
            s.replaceAll({ blocks: [], template: [], tasks: [], energy: [], focus: [], dayReviews: [], mornings: [], weekPlans: [], antiBlock: [], settings: { ...st, lastBackupAt: undefined } });
            setConfirmWipe(false);
            setToast("Dados apagados.");
          }}
          className="btn w-full bg-red-500 text-white"
        >
          Apagar definitivamente
        </button>
      </Sheet>

      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
