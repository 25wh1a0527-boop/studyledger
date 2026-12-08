import type { Timestamp } from 'firebase/firestore';

export type WorkspaceView = 'dashboard' | 'tasks' | 'calendar' | 'timer' | 'settings';

export type ThemeMode = 'light' | 'dark';

export type SubjectColor =
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'violet'
  | 'teal'
  | 'slate';

export type TaskType = 'assignment' | 'exam' | 'reading' | 'project' | 'general';

export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskStatus = 'pending' | 'completed';

export type SessionMode = 'focus' | 'deep_work' | 'custom';

/**
 * Limits synchronized directly with firebase-blueprint.json
 */
export const SCHEMA_LIMITS = {
  TITLE_MAX: 140,
  DESCRIPTION_MAX: 1000,
  SUBJECT_NAME_MAX: 60,
  SUBJECT_CODE_MAX: 16,
  SESSION_LABEL_MAX: 120,
  SESSION_MINUTES_MIN: 1,
  SESSION_MINUTES_MAX: 240,
  FOCUS_MINUTES_MIN: 5,
  FOCUS_MINUTES_MAX: 120,
  BREAK_MINUTES_MIN: 1,
  BREAK_MINUTES_MAX: 60,
  DAILY_GOAL_MIN: 15,
  DAILY_GOAL_MAX: 720,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  TIME_PATTERN: /^(|[0-2][0-9]:[0-5][0-9])$/,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserPreferences {
  ownerId: string;
  theme: ThemeMode;
  defaultFocusMinutes: number;
  defaultBreakMinutes: number;
  dailyGoalMinutes: number;
  defaultView: WorkspaceView;
  showCompletedInCalendar: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Subject {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  color: SubjectColor;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  subjectId: string;
  taskType: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM or ''
  completedAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StudySession {
  id: string;
  ownerId: string;
  subjectId: string;
  taskId: string;
  label: string;
  sessionMode: SessionMode;
  durationMinutes: number;
  sessionDate: string; // YYYY-MM-DD
  createdAt: Timestamp | null;
}

export interface TaskInput {
  title: string;
  description: string;
  subjectId: string;
  taskType: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  dueTime: string;
}

export interface SubjectInput {
  name: string;
  code: string;
  color: SubjectColor;
}

export const SUBJECT_COLOR_META: Record<
  SubjectColor,
  { label: string; dotClass: string; textClass: string; barClass: string }
> = {
  indigo: {
    label: 'Cobalt',
    dotClass: 'bg-indigo-600 dark:bg-indigo-400',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    barClass: 'bg-indigo-600 dark:bg-indigo-500',
  },
  emerald: {
    label: 'Emerald',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    barClass: 'bg-emerald-600 dark:bg-emerald-500',
  },
  amber: {
    label: 'Amber',
    dotClass: 'bg-amber-600 dark:bg-amber-400',
    textClass: 'text-amber-700 dark:text-amber-300',
    barClass: 'bg-amber-600 dark:bg-amber-500',
  },
  rose: {
    label: 'Crimson',
    dotClass: 'bg-rose-600 dark:bg-rose-400',
    textClass: 'text-rose-700 dark:text-rose-300',
    barClass: 'bg-rose-600 dark:bg-rose-500',
  },
  sky: {
    label: 'Sky',
    dotClass: 'bg-sky-600 dark:bg-sky-400',
    textClass: 'text-sky-700 dark:text-sky-300',
    barClass: 'bg-sky-600 dark:bg-sky-500',
  },
  violet: {
    label: 'Violet',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
    textClass: 'text-violet-700 dark:text-violet-300',
    barClass: 'bg-violet-600 dark:bg-violet-500',
  },
  teal: {
    label: 'Teal',
    dotClass: 'bg-teal-600 dark:bg-teal-400',
    textClass: 'text-teal-700 dark:text-teal-300',
    barClass: 'bg-teal-600 dark:bg-teal-500',
  },
  slate: {
    label: 'Slate',
    dotClass: 'bg-slate-600 dark:bg-slate-400',
    textClass: 'text-slate-700 dark:text-slate-300',
    barClass: 'bg-slate-600 dark:bg-slate-500',
  },
};
