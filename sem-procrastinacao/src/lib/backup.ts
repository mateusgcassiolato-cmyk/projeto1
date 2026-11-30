"use client";

import { snapshot, useStore } from "./store";

/** Baixa um arquivo .json com todos os dados e registra a data do backup. */
export function exportJson() {
  const blob = new Blob([JSON.stringify({ app: "sem-procrastinacao", version: 2, savedAt: Date.now(), data: snapshot() }, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sem-procrastinacao-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  useStore.getState().updateSettings({ lastBackupAt: Date.now() });
}

/** Precisa lembrar de backup? (há dados de pelo menos 3 dias e nenhum backup em 7 dias) */
export function backupDue() {
  const s = useStore.getState();
  const firstUse = Math.min(...s.dayReviews.map((r) => r.doneAt), ...s.focus.map((f) => f.startedAt), Date.now());
  const usedFor = Date.now() - firstUse;
  if (usedFor < 3 * 86400000) return false;
  return !s.settings.lastBackupAt || Date.now() - s.settings.lastBackupAt > 7 * 86400000;
}
