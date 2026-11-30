"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Achievement,
  ActiveFocus,
  AntiBlockUse,
  Block,
  DayReview,
  EnergyLog,
  FocusSession,
  Habit,
  MorningCheck,
  Settings,
  Task,
  TemplateBlock,
  WeekPlan,
} from "./types";
import { DEFAULT_FOCUS_RITUAL, uid } from "./blocks";
import { fromMin, parseDate, toMin, weekDays } from "./date";

export interface Data {
  blocks: Block[];
  template: TemplateBlock[];
  tasks: Task[];
  energy: EnergyLog[];
  focus: FocusSession[];
  dayReviews: DayReview[];
  mornings: MorningCheck[];
  weekPlans: WeekPlan[];
  antiBlock: AntiBlockUse[];
  habits: Habit[];
  habitLog: Record<string, string[]>; // data → ids dos hábitos feitos
  achievements: Achievement[];
  activeFocus: ActiveFocus | null;
  lastLevel: number;
  settings: Settings;
}

export interface Celebration {
  emoji: string;
  title: string;
  sub?: string;
}

interface State extends Data {
  hydrated: boolean;
  setHydrated: () => void;

  /* estado de interface (não salvo) */
  focusDraft: { blockId?: string } | null;
  focusVisible: boolean;
  celebration: Celebration | null;
  openFocus: (blockId?: string) => void;
  setFocusVisible: (v: boolean) => void;
  closeFocusDraft: () => void;
  celebrate: (c: Celebration | null) => void;

  addBlock: (b: Omit<Block, "id" | "status">) => string;
  updateBlock: (id: string, patch: Partial<Block>) => void;
  deleteBlock: (id: string) => void;
  applyTemplateToWeek: (weekStart: string, overwrite: boolean) => number;
  /** Desloca os blocos do dia que começam a partir de `fromMin`. */
  shiftBlocks: (date: string, fromMin: number, delta: number, exceptId?: string) => void;
  /** Muda o fim de um bloco e empurra os seguintes, se encostarem. */
  extendBlock: (id: string, delta: number) => void;

  setTemplate: (t: TemplateBlock[]) => void;
  addTemplateBlock: (b: Omit<TemplateBlock, "id">) => void;
  updateTemplateBlock: (id: string, patch: Partial<TemplateBlock>) => void;
  deleteTemplateBlock: (id: string) => void;
  copyTemplateDay: (from: number, to: number[]) => void;

  addTask: (title: string, extra?: Partial<Task>) => string;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;

  addHabit: (h: Omit<Habit, "id" | "createdAt">) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabit: (id: string, date: string) => void;

  startFocus: (f: ActiveFocus) => void;
  updateActiveFocus: (patch: Partial<ActiveFocus>) => void;
  clearActiveFocus: () => void;

  logEnergy: (level: number) => void;
  addFocus: (f: Omit<FocusSession, "id">) => void;
  saveDayReview: (r: DayReview) => void;
  saveMorning: (m: MorningCheck) => void;
  saveWeekPlan: (w: WeekPlan) => void;
  logAntiBlock: (technique: string) => string;
  rateAntiBlock: (id: string, helped: boolean) => void;

  unlockAchievements: (ids: string[]) => void;
  setLastLevel: (n: number) => void;

  updateSettings: (patch: Partial<Settings>) => void;
  replaceAll: (d: Partial<Data>) => void;
}

export const DEFAULT_SETTINGS: Settings = {
  name: "",
  googleClientId: "",
  morningTime: "08:00",
  closingTime: "18:00",
  weeklyDay: 0,
  weeklyTime: "19:00",
  focusRitual: DEFAULT_FOCUS_RITUAL,
  maxDeepHoursPerDay: 4,
  ritualsInCalendar: false,
  diagnosisDone: false,
  weeklyFocusGoalHours: 8,
  sounds: true,
};

export const EMPTY_DATA: Data = {
  blocks: [],
  template: [],
  tasks: [],
  energy: [],
  focus: [],
  dayReviews: [],
  mornings: [],
  weekPlans: [],
  antiBlock: [],
  habits: [],
  habitLog: {},
  achievements: [],
  activeFocus: null,
  lastLevel: 1,
  settings: DEFAULT_SETTINGS,
};

const DATA_KEYS = Object.keys(EMPTY_DATA) as (keyof Data)[];

const sortBlocks = (a: { start: string }, b: { start: string }) => toMin(a.start) - toMin(b.start);
const clampMin = (m: number) => Math.max(0, Math.min(23 * 60 + 59, m));

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...EMPTY_DATA,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),

      focusDraft: null,
      focusVisible: false,
      celebration: null,
      openFocus: (blockId) => (get().activeFocus ? set({ focusVisible: true }) : set({ focusDraft: { blockId }, focusVisible: true })),
      setFocusVisible: (v) => set({ focusVisible: v }),
      closeFocusDraft: () => set({ focusDraft: null, focusVisible: false }),
      celebrate: (c) => set({ celebration: c }),

      addBlock: (b) => {
        const id = uid();
        set((s) => ({ blocks: [...s.blocks, { ...b, id, status: "planejado" as const }].sort(sortBlocks) }));
        return id;
      },
      updateBlock: (id, patch) =>
        set((s) => ({ blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)).sort(sortBlocks) })),
      deleteBlock: (id) =>
        set((s) => ({
          blocks: s.blocks.filter((b) => b.id !== id),
          // tarefas do bloco voltam para a caixa de entrada — nada se perde
          tasks: s.tasks.map((t): Task => (t.blockId === id && t.status === "agendada" ? { ...t, status: "caixa", blockId: undefined } : t)),
        })),
      applyTemplateToWeek: (weekStart, overwrite) => {
        const days = weekDays(weekStart);
        const { template, blocks } = get();
        let kept = blocks;
        if (overwrite) {
          const removed = new Set(blocks.filter((b) => days.includes(b.date) && b.status === "planejado").map((b) => b.id));
          kept = blocks.filter((b) => !removed.has(b.id));
        }
        const created: Block[] = [];
        for (const date of days) {
          const wd = parseDate(date).getDay();
          const hasBlocks = kept.some((b) => b.date === date);
          if (hasBlocks && !overwrite) continue;
          for (const t of template.filter((t) => t.weekday === wd)) {
            created.push({ id: uid(), date, start: t.start, end: t.end, type: t.type, title: t.title, status: "planejado" });
          }
        }
        set((s) => ({
          blocks: [...kept, ...created].sort(sortBlocks),
          tasks: s.tasks.map((t): Task =>
            t.blockId && t.status === "agendada" && !kept.some((b) => b.id === t.blockId) ? { ...t, status: "caixa", blockId: undefined } : t
          ),
        }));
        return created.length;
      },
      shiftBlocks: (date, from, delta, exceptId) =>
        set((s) => ({
          blocks: s.blocks
            .map((b) =>
              b.date === date && b.id !== exceptId && toMin(b.start) >= from && b.status === "planejado"
                ? { ...b, start: fromMin(clampMin(toMin(b.start) + delta)), end: fromMin(clampMin(toMin(b.end) + delta)) }
                : b
            )
            .sort(sortBlocks),
        })),
      extendBlock: (id, delta) => {
        const b = get().blocks.find((x) => x.id === id);
        if (!b) return;
        const oldEnd = toMin(b.end);
        const newEnd = clampMin(Math.max(toMin(b.start) + 5, oldEnd + delta));
        get().updateBlock(id, { end: fromMin(newEnd) });
        if (delta > 0) {
          const next = get().blocks.find((x) => x.date === b.date && x.id !== id && toMin(x.start) >= oldEnd);
          if (next && toMin(next.start) < newEnd) get().shiftBlocks(b.date, oldEnd, newEnd - toMin(next.start), id);
        }
      },

      setTemplate: (template) => set({ template }),
      addTemplateBlock: (b) => set((s) => ({ template: [...s.template, { ...b, id: uid() }].sort(sortBlocks) })),
      updateTemplateBlock: (id, patch) =>
        set((s) => ({ template: s.template.map((t) => (t.id === id ? { ...t, ...patch } : t)).sort(sortBlocks) })),
      deleteTemplateBlock: (id) => set((s) => ({ template: s.template.filter((t) => t.id !== id) })),
      copyTemplateDay: (from, to) =>
        set((s) => {
          const src = s.template.filter((t) => t.weekday === from);
          const rest = s.template.filter((t) => !to.includes(t.weekday));
          const copies = to.flatMap((weekday) => src.map((t) => ({ ...t, id: uid(), weekday })));
          return { template: [...rest, ...copies].sort(sortBlocks) };
        }),

      addTask: (title, extra) => {
        const id = uid();
        set((s) => ({ tasks: [{ id, title, status: "caixa", createdAt: Date.now(), ...extra }, ...s.tasks] }));
        return id;
      },
      updateTask: (id, patch) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
      toggleTask: (id) =>
        set((s) => ({
          tasks: s.tasks.map((t): Task =>
            t.id === id
              ? t.status === "feita"
                ? { ...t, status: t.blockId ? "agendada" : "caixa", doneAt: undefined }
                : { ...t, status: "feita", doneAt: Date.now() }
              : t
          ),
        })),

      addHabit: (h) => set((s) => ({ habits: [...s.habits, { ...h, id: uid(), createdAt: Date.now() }] })),
      updateHabit: (id, patch) => set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) })),
      deleteHabit: (id) => set((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),
      toggleHabit: (id, date) =>
        set((s) => {
          const day = s.habitLog[date] ?? [];
          const next = day.includes(id) ? day.filter((x) => x !== id) : [...day, id];
          return { habitLog: { ...s.habitLog, [date]: next } };
        }),

      startFocus: (f) => set({ activeFocus: f, focusDraft: null, focusVisible: true }),
      updateActiveFocus: (patch) => set((s) => (s.activeFocus ? { activeFocus: { ...s.activeFocus, ...patch } } : {})),
      clearActiveFocus: () => set({ activeFocus: null }),

      logEnergy: (level) => set((s) => ({ energy: [...s.energy, { id: uid(), ts: Date.now(), level }] })),
      addFocus: (f) => set((s) => ({ focus: [...s.focus, { ...f, id: uid() }] })),
      saveDayReview: (r) => set((s) => ({ dayReviews: [...s.dayReviews.filter((d) => d.date !== r.date), r] })),
      saveMorning: (m) => set((s) => ({ mornings: [...s.mornings.filter((d) => d.date !== m.date), m] })),
      saveWeekPlan: (w) => set((s) => ({ weekPlans: [...s.weekPlans.filter((d) => d.weekStart !== w.weekStart), w] })),
      logAntiBlock: (technique) => {
        const id = uid();
        set((s) => ({ antiBlock: [...s.antiBlock, { id, technique, ts: Date.now() }] }));
        return id;
      },
      rateAntiBlock: (id, helped) => set((s) => ({ antiBlock: s.antiBlock.map((a) => (a.id === id ? { ...a, helped } : a)) })),

      unlockAchievements: (ids) => set((s) => ({ achievements: [...s.achievements, ...ids.map((id) => ({ id, at: Date.now() }))] })),
      setLastLevel: (n) => set({ lastLevel: n }),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      replaceAll: (d) => set({ ...EMPTY_DATA, ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) } }),
    }),
    {
      name: "sem-procrastinacao-v1",
      version: 1,
      partialize: (s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as Data,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Data>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    }
  )
);

/** Retira apenas os dados (sem funções), para backup/exportação. */
export const snapshot = (): Data => {
  const s = useStore.getState();
  return Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as Data;
};
