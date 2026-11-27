"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  AntiBlockUse,
  Block,
  DayReview,
  EnergyLog,
  FocusSession,
  MorningCheck,
  Settings,
  Task,
  TemplateBlock,
  WeekPlan,
} from "./types";
import { DEFAULT_FOCUS_RITUAL, uid } from "./blocks";
import { parseDate, toMin, weekDays } from "./date";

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
  settings: Settings;
}

interface State extends Data {
  hydrated: boolean;
  setHydrated: () => void;

  addBlock: (b: Omit<Block, "id" | "status">) => string;
  updateBlock: (id: string, patch: Partial<Block>) => void;
  deleteBlock: (id: string) => void;
  applyTemplateToWeek: (weekStart: string, overwrite: boolean) => number;

  setTemplate: (t: TemplateBlock[]) => void;
  addTemplateBlock: (b: Omit<TemplateBlock, "id">) => void;
  updateTemplateBlock: (id: string, patch: Partial<TemplateBlock>) => void;
  deleteTemplateBlock: (id: string) => void;
  copyTemplateDay: (from: number, to: number[]) => void;

  addTask: (title: string, extra?: Partial<Task>) => string;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;

  logEnergy: (level: number) => void;
  addFocus: (f: Omit<FocusSession, "id">) => void;
  saveDayReview: (r: DayReview) => void;
  saveMorning: (m: MorningCheck) => void;
  saveWeekPlan: (w: WeekPlan) => void;
  logAntiBlock: (technique: string) => string;
  rateAntiBlock: (id: string, helped: boolean) => void;

  updateSettings: (patch: Partial<Settings>) => void;
  replaceAll: (d: Data) => void;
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
};

const empty: Data = {
  blocks: [],
  template: [],
  tasks: [],
  energy: [],
  focus: [],
  dayReviews: [],
  mornings: [],
  weekPlans: [],
  antiBlock: [],
  settings: DEFAULT_SETTINGS,
};

const sortBlocks = (a: { start: string }, b: { start: string }) => toMin(a.start) - toMin(b.start);

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...empty,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),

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

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      replaceAll: (d) => set({ ...empty, ...d, settings: { ...DEFAULT_SETTINGS, ...d.settings } }),
    }),
    {
      name: "sem-procrastinacao-v1",
      version: 1,
      partialize: (s) => {
        const { hydrated, ...rest } = s;
        void hydrated;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== "function")) as unknown as Data;
      },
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
  return {
    blocks: s.blocks,
    template: s.template,
    tasks: s.tasks,
    energy: s.energy,
    focus: s.focus,
    dayReviews: s.dayReviews,
    mornings: s.mornings,
    weekPlans: s.weekPlans,
    antiBlock: s.antiBlock,
    settings: s.settings,
  };
};
