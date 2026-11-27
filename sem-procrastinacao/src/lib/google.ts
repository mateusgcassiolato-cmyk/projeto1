"use client";

/**
 * Integração com Google Agenda e Google Drive direto do navegador
 * (Google Identity Services). Sem servidor: o token fica só na memória.
 */
import type { Block, Settings } from "./types";
import { BLOCK_TYPES } from "./blocks";
import { addDays, timeZone, toLocalIso, todayStr } from "./date";
import type { Data } from "./store";

declare global {
  interface Window {
    google?: any;
  }
}

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/drive.appdata",
].join(" ");

const BACKUP_NAME = "sem-procrastinacao-backup.json";
const TOKEN_KEY = "sp-google-token";

let token: { value: string; exp: number } | null = null;

export const envClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export const resolveClientId = (s: Settings) => s.googleClientId.trim() || envClientId;

function loadSavedToken() {
  if (token) return;
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (raw) token = JSON.parse(raw);
  } catch {}
}

export function isConnected() {
  loadSavedToken();
  return !!token && token.exp > Date.now() + 60_000;
}

function loadScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.getElementById("gis-script");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      return;
    }
    const s = document.createElement("script");
    s.id = "gis-script";
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Não consegui carregar o login do Google. Verifique a internet."));
    document.head.appendChild(s);
  });
}

/** Abre o login do Google (precisa ser chamado a partir de um toque do usuário). */
export async function connect(clientId: string): Promise<void> {
  if (!clientId) throw new Error("Configure o Client ID do Google em Ajustes primeiro.");
  await loadScript();
  await new Promise<void>((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (resp: any) => {
        if (resp.error) return reject(new Error(resp.error_description || resp.error));
        token = { value: resp.access_token, exp: Date.now() + Number(resp.expires_in) * 1000 };
        try {
          sessionStorage.setItem(TOKEN_KEY, JSON.stringify(token));
        } catch {}
        resolve();
      },
      error_callback: (err: any) => reject(new Error(err?.message || "Login cancelado.")),
    });
    client.requestAccessToken({ prompt: "" });
  });
}

export function disconnect() {
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token.value, () => {});
  token = null;
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
}

async function api(url: string, init: RequestInit = {}) {
  if (!isConnected()) throw new Error("Conecte-se ao Google novamente (a sessão expira a cada hora).");
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token!.value}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (res.status === 401) {
    disconnect();
    throw new Error("Sessão do Google expirou. Toque em conectar de novo.");
  }
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const txt = await res.text();
    throw new Error(`Google respondeu ${res.status}: ${txt.slice(0, 160)}`);
  }
  if (res.status === 204 || res.status === 404 || res.status === 410) return null;
  return res.json();
}

const CAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

function blockEvent(b: Block) {
  const t = BLOCK_TYPES[b.type];
  return {
    summary: `${t.emoji} ${b.title || t.label}`,
    description: `${t.label} · criado pelo Sem Procrastinação`,
    colorId: t.gcalColor,
    start: { dateTime: toLocalIso(b.date, b.start), timeZone: timeZone() },
    end: { dateTime: toLocalIso(b.date, b.end), timeZone: timeZone() },
    reminders: { useDefault: false, overrides: b.type === "criacao" ? [{ method: "popup", minutes: 5 }] : [] },
    extendedProperties: { private: { semProcrastinacao: "1", blockId: b.id } },
  };
}

/** Cria ou atualiza os eventos dos blocos. Retorna o mapa blockId → eventId. */
export async function syncBlocks(blocks: Block[], onProgress?: (done: number, total: number) => void) {
  const result: Record<string, string> = {};
  let i = 0;
  for (const b of blocks) {
    let ev = null;
    if (b.gcalEventId) ev = await api(`${CAL}/${b.gcalEventId}`, { method: "PUT", body: JSON.stringify(blockEvent(b)) });
    if (!ev) ev = await api(CAL, { method: "POST", body: JSON.stringify(blockEvent(b)) });
    if (ev?.id) result[b.id] = ev.id;
    onProgress?.(++i, blocks.length);
  }
  return result;
}

export async function deleteEvent(eventId: string) {
  await api(`${CAL}/${eventId}`, { method: "DELETE" });
}

/**
 * Sincroniza uma semana inteira: cria/atualiza os blocos e apaga do Google
 * os eventos criados pelo app cujos blocos foram removidos.
 */
export async function syncWeek(weekBlocks: Block[], weekStart: string, onProgress?: (done: number, total: number) => void) {
  const ids = await syncBlocks(weekBlocks, onProgress);
  const params = new URLSearchParams({
    timeMin: toLocalIso(weekStart, "00:00"),
    timeMax: toLocalIso(addDays(weekStart, 7), "00:00"),
    privateExtendedProperty: "semProcrastinacao=1",
    singleEvents: "true",
    maxResults: "250",
  });
  const list = await api(`${CAL}?${params}`);
  const keep = new Set(Object.values(ids));
  let removed = 0;
  for (const ev of list?.items ?? []) {
    if (!keep.has(ev.id)) {
      await deleteEvent(ev.id);
      removed++;
    }
  }
  return { ids, removed };
}

/** Cria os lembretes recorrentes dos rituais (manhã, encerramento e planejamento semanal). */
export async function createRitualEvents(s: Settings) {
  const today = todayStr();
  const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const base = (summary: string, date: string, time: string, minutes: number, rule: string, description: string) => {
    const [h, m] = time.split(":").map(Number);
    const endMin = h * 60 + m + minutes;
    const end = `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
    return {
      summary,
      description,
      colorId: "5",
      start: { dateTime: toLocalIso(date, time), timeZone: timeZone() },
      end: { dateTime: toLocalIso(date, end), timeZone: timeZone() },
      recurrence: [rule],
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 0 }] },
      extendedProperties: { private: { semProcrastinacao: "ritual" } },
    };
  };
  let weeklyDate = today;
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    if (new Date(d + "T12:00").getDay() === s.weeklyDay) {
      weeklyDate = d;
      break;
    }
  }
  const events = [
    base("☀️ Ritual da manhã (2 min)", today, s.morningTime, 10, "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "Abra o Sem Procrastinação: energia, blocos do dia e a UMA coisa de hoje."),
    base("🌙 Encerramento do dia (3 min)", today, s.closingTime, 10, "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "Marque os blocos, registre suas vitórias e desligue."),
    base("🧱 Planejamento semanal (15 min)", weeklyDate, s.weeklyTime, 20, `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[s.weeklyDay]}`, "Revise a semana, esvazie a caixa, escolha 3 prioridades e monte os blocos."),
  ];
  for (const ev of events) await api(CAL, { method: "POST", body: JSON.stringify(ev) });
}

/* ---------- Backup no Google Drive (pasta oculta do app) ---------- */

async function findBackup(): Promise<{ id: string; modifiedTime: string } | null> {
  const q = encodeURIComponent(`name='${BACKUP_NAME}'`);
  const r = await api(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`);
  return r?.files?.[0] ?? null;
}

export async function backupToDrive(data: Data) {
  const body = JSON.stringify({ app: "sem-procrastinacao", version: 1, savedAt: Date.now(), data });
  const existing = await findBackup();
  if (existing) {
    await api(`https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`, { method: "PATCH", body });
    return;
  }
  const boundary = "sp" + Math.random().toString(36).slice(2);
  const meta = JSON.stringify({ name: BACKUP_NAME, parents: ["appDataFolder"] });
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  await api("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
    method: "POST",
    body: multipart,
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
  });
}

export async function restoreFromDrive(): Promise<{ data: Data; savedAt: number } | null> {
  const f = await findBackup();
  if (!f) return null;
  const r = await api(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`);
  if (!r?.data) return null;
  return { data: r.data as Data, savedAt: r.savedAt };
}
