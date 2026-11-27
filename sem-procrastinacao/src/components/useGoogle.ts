"use client";

import { useCallback, useEffect, useState } from "react";
import { useStore, snapshot } from "@/lib/store";
import * as g from "@/lib/google";
import { weekDays } from "@/lib/date";

/** Hook que conecta ao Google quando preciso e expõe as ações de sincronização. */
export function useGoogle() {
  const settings = useStore((s) => s.settings);
  const clientId = g.resolveClientId(settings);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setConnected(g.isConnected());
  }, []);

  const ensure = useCallback(async () => {
    if (!g.isConnected()) await g.connect(clientId);
    setConnected(true);
  }, [clientId]);

  const run = useCallback(
    async <T,>(label: string, fn: () => Promise<T>): Promise<T> => {
      setBusy(label);
      try {
        await ensure();
        return await fn();
      } finally {
        setBusy(null);
      }
    },
    [ensure]
  );

  const syncWeek = useCallback(
    (weekStart: string) =>
      run("Enviando ao Google Agenda…", async () => {
        const days = weekDays(weekStart);
        const blocks = useStore.getState().blocks.filter((b) => days.includes(b.date));
        const { ids, removed } = await g.syncWeek(blocks, weekStart);
        const { updateBlock } = useStore.getState();
        for (const [blockId, eventId] of Object.entries(ids)) updateBlock(blockId, { gcalEventId: eventId });
        return { sent: Object.keys(ids).length, removed };
      }),
    [run]
  );

  const backup = useCallback(
    () =>
      run("Salvando backup no Drive…", async () => {
        await g.backupToDrive(snapshot());
        useStore.getState().updateSettings({ lastBackupAt: Date.now() });
      }),
    [run]
  );

  /** Backup silencioso: só roda se já houver sessão ativa (sem abrir login). */
  const backupIfConnected = useCallback(async () => {
    if (!g.isConnected()) return false;
    try {
      await g.backupToDrive(snapshot());
      useStore.getState().updateSettings({ lastBackupAt: Date.now() });
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    hasClientId: !!clientId,
    clientId,
    connected,
    busy,
    connect: () => run("Conectando…", async () => undefined),
    disconnect: () => {
      g.disconnect();
      setConnected(false);
    },
    syncWeek,
    backup,
    backupIfConnected,
    restore: () => run("Buscando backup…", () => g.restoreFromDrive()),
    createRituals: () => run("Criando lembretes…", () => g.createRitualEvents(useStore.getState().settings)),
  };
}
