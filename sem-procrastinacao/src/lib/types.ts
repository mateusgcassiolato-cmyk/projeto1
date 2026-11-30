export type BlockType = "criacao" | "raso" | "reuniao" | "aprendizado" | "descanso" | "buffer";

export type BlockStatus = "planejado" | "feito" | "parcial" | "pulado";

/** Um bloco de tempo em um dia específico da agenda. */
export interface Block {
  id: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string; // HH:MM
  type: BlockType;
  title: string;
  status: BlockStatus;
  gcalEventId?: string;
}

/** Bloco do "Dia Médio Perfeito" — o modelo usado para montar a semana. */
export interface TemplateBlock {
  id: string;
  weekday: number; // 0 = domingo … 6 = sábado
  start: string;
  end: string;
  type: BlockType;
  title: string;
}

export type TaskStatus = "caixa" | "agendada" | "feita" | "descartada";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  blockId?: string;
  createdAt: number;
  doneAt?: number;
  fromDistraction?: boolean;
}

export interface EnergyLog {
  id: string;
  ts: number;
  level: number; // 1..5
}

export interface FocusSession {
  id: string;
  blockId?: string;
  startedAt: number;
  minutes: number;
  distractions: number;
}

export interface DayReview {
  date: string;
  wins: string;
  mood: number; // 1..5
  minimal?: boolean; // feito no "modo dia ruim"
  thieves?: string[]; // o que roubou tempo hoje (auditoria)
  doneAt: number;
}

export interface MorningCheck {
  date: string;
  oneThing: string;
  doneAt: number;
}

export interface WeekPlan {
  weekStart: string; // segunda-feira YYYY-MM-DD
  priorities: string[];
  lessons: string;
  doneAt?: number;
}

export interface AntiBlockUse {
  id: string;
  technique: string;
  ts: number;
  helped?: boolean;
}

export interface Settings {
  name: string;
  googleClientId: string;
  morningTime: string;
  closingTime: string;
  weeklyDay: number; // 0 = domingo
  weeklyTime: string;
  focusRitual: string[];
  maxDeepHoursPerDay: number;
  ritualsInCalendar: boolean;
  lastBackupAt?: number;
  diagnosisDone: boolean;
  weeklyFocusGoalHours: number;
  sounds: boolean;
}

/** Hábito diário (estilo Streaks/TickTick). */
export interface Habit {
  id: string;
  title: string;
  emoji: string;
  weekdays: number[]; // dias em que o hábito vale
  createdAt: number;
  archived?: boolean;
}

/** Sessão de foco em andamento — salva para sobreviver a troca de tela/app. */
export interface ActiveFocus {
  blockId?: string;
  startedAt: number;
  endsAt: number;
  minutes: number;
  pausedLeft: number | null; // segundos restantes quando pausado
  pausedMs: number;
  pauseStart?: number;
  distractions: number;
}

export interface Achievement {
  id: string;
  at: number;
}
