/**
 * 训练打卡的领域模型与纯函数。
 * 这一层不依赖 React、不读 localStorage，所有规则都可单测。
 */

import { addDaysToKey, isFutureDate, parseDateKey, toDateKey } from './dateKey';

const pad = (value: number) => String(value).padStart(2, '0');

export type ActivityType = 'strength' | 'cardio' | 'run' | 'ball' | 'other';

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  strength: '力量训练',
  cardio: '有氧训练',
  run: '跑步',
  ball: '球类运动',
  other: '其他运动',
};

export const ACTIVITY_TYPES: ActivityType[] = ['strength', 'cardio', 'run', 'ball', 'other'];

export interface TrainingSession {
  id: string;
  /** 手动打卡 or 训练计划完成时自动写入 */
  source: 'manual' | 'workout-plan';
  /** 计划训练的唯一标识，用于防止重复导入 */
  workoutId?: string;
  activityType: ActivityType;
  activityName?: string;
  durationMinutes?: number;
  note?: string;
  /** ISO 时间戳 */
  completedAt: string;
}

export interface TrainingDayRecord {
  /** 本地日期 YYYY-MM-DD（不是 UTC） */
  date: string;
  sessions: TrainingSession[];
}

export type TrainingRecords = Record<string, TrainingDayRecord>;

export type SessionFailure = 'future_date' | 'duplicate_workout' | 'not_found' | 'plan_linked';

export type SessionResult =
  | { ok: true; records: TrainingRecords; session?: TrainingSession }
  | { ok: false; reason: SessionFailure; records: TrainingRecords };

export interface NewSessionInput {
  source?: 'manual' | 'workout-plan';
  workoutId?: string;
  activityType: ActivityType;
  activityName?: string;
  durationMinutes?: number;
  note?: string;
}

/* ── 日期工具（全部按本地时区，禁止 toISOString 截取） ───────────── */

export { toDateKey, parseDateKey, todayKey, isFutureDate, addDaysToKey } from './dateKey';

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function shiftMonth(year: number, month: number, delta: number) {
  const next = new Date(year, month + delta, 1);
  return { year: next.getFullYear(), month: next.getMonth() };
}

export function monthLabel(year: number, month: number): string {
  return `${year}年${month + 1}月`;
}

export function monthKey(year: number, month: number): string {
  return `${year}-${pad(month + 1)}-`;
}

/* ── 月历网格 ────────────────────────────────────────────────── */

export interface CalendarCell {
  key: string;
  day: number;
  /** false 表示上/下月的补位日期 */
  inMonth: boolean;
}

/** 周一为第一列；返回按周分组的二维数组 */
export function buildMonthMatrix(year: number, month: number): CalendarCell[][] {
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const total = daysInMonth(year, month);
  const cells: CalendarCell[] = [];

  for (let i = firstWeekday; i > 0; i -= 1) {
    const date = new Date(year, month, 1 - i);
    cells.push({ key: toDateKey(date), day: date.getDate(), inMonth: false });
  }

  for (let day = 1; day <= total; day += 1) {
    const date = new Date(year, month, day);
    cells.push({ key: toDateKey(date), day, inMonth: true });
  }

  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    const date = new Date(year, month + 1, nextDay);
    nextDay += 1;
    cells.push({ key: toDateKey(date), day: date.getDate(), inMonth: false });
  }

  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/* ── 统计（全部从记录派生，不存统计值） ─────────────────────────── */

export interface MonthStats {
  days: number;
  sessions: number;
  planSessions: number;
  manualSessions: number;
}

export function monthStats(records: TrainingRecords, year: number, month: number): MonthStats {
  const prefix = monthKey(year, month);
  let days = 0;
  let sessions = 0;
  let planSessions = 0;
  let manualSessions = 0;

  for (const [key, record] of Object.entries(records)) {
    if (!key.startsWith(prefix) || record.sessions.length === 0) continue;
    days += 1;
    sessions += record.sessions.length;
    for (const session of record.sessions) {
      if (session.source === 'workout-plan') planSessions += 1;
      else manualSessions += 1;
    }
  }

  return { days, sessions, planSessions, manualSessions };
}

export function sessionsOn(records: TrainingRecords, date: string): TrainingSession[] {
  return records[date]?.sessions ?? [];
}

/**
 * 计划训练的实例标识：日期 + 当日槽位（0–6）。
 * 同一天同一槽位 = 同一个实例（用于防重复提交）；
 * 不同周的同槽位 = 不同实例（用于允许每周重复完成同一模板）。
 * 只能在领域层构造，避免调用方写出模板级的 id。
 */
export function makeWorkoutId(date: string, dayIndex: number): string {
  return `plan-${date}-${dayIndex}`;
}

export function findSessionByWorkoutId(
  records: TrainingRecords,
  workoutId: string,
): { date: string; session: TrainingSession } | null {
  for (const [date, record] of Object.entries(records)) {
    const session = record.sessions.find((item) => item.workoutId === workoutId);
    if (session) return { date, session };
  }
  return null;
}

/* ── 写操作（纯函数：输入旧记录，返回新记录与结果） ───────────────── */

function withSessions(
  records: TrainingRecords,
  date: string,
  sessions: TrainingSession[],
): TrainingRecords {
  const next = { ...records };
  if (sessions.length === 0) delete next[date];
  else next[date] = { date, sessions: [...sessions].sort(sortByTime) };
  return next;
}

function sortByTime(a: TrainingSession, b: TrainingSession) {
  return a.completedAt.localeCompare(b.completedAt);
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createSession(input: NewSessionInput, now: Date = new Date()): TrainingSession {
  return {
    id: makeId(),
    source: input.source ?? 'manual',
    workoutId: input.workoutId,
    activityType: input.activityType,
    activityName: input.activityName?.trim() || undefined,
    durationMinutes:
      typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes)
        ? Math.max(0, Math.round(input.durationMinutes))
        : undefined,
    note: input.note?.trim() || undefined,
    completedAt: now.toISOString(),
  };
}

export function addSession(
  records: TrainingRecords,
  date: string,
  input: NewSessionInput,
  now: Date = new Date(),
): SessionResult {
  if (isFutureDate(date, now)) {
    return { ok: false, reason: 'future_date', records };
  }
  if (input.workoutId && findSessionByWorkoutId(records, input.workoutId)) {
    return { ok: false, reason: 'duplicate_workout', records };
  }

  const session = createSession(input, now);
  const sessions = [...sessionsOn(records, date), session];
  return { ok: true, records: withSessions(records, date, sessions), session };
}

export type SessionPatch = Partial<
  Pick<TrainingSession, 'activityType' | 'activityName' | 'durationMinutes' | 'note'>
>;

export function updateSession(
  records: TrainingRecords,
  date: string,
  sessionId: string,
  patch: SessionPatch,
): SessionResult {
  const sessions = sessionsOn(records, date);
  const target = sessions.find((item) => item.id === sessionId);
  if (!target) return { ok: false, reason: 'not_found', records };

  const next: TrainingSession = {
    ...target,
    ...patch,
    activityName: patch.activityName?.trim() || undefined,
    note: patch.note?.trim() || undefined,
    durationMinutes:
      typeof patch.durationMinutes === 'number' && Number.isFinite(patch.durationMinutes)
        ? Math.max(0, Math.round(patch.durationMinutes))
        : patch.durationMinutes === undefined
          ? target.durationMinutes
          : undefined,
  };

  const updated = sessions.map((item) => (item.id === sessionId ? next : item));
  return { ok: true, records: withSessions(records, date, updated), session: next };
}

/** 日历里只能删除手动打卡；计划训练记录必须回到训练日页面撤销 */
export function removeSession(
  records: TrainingRecords,
  date: string,
  sessionId: string,
): SessionResult {
  const sessions = sessionsOn(records, date);
  const target = sessions.find((item) => item.id === sessionId);
  if (!target) return { ok: false, reason: 'not_found', records };
  if (target.source === 'workout-plan') return { ok: false, reason: 'plan_linked', records };

  const remaining = sessions.filter((item) => item.id !== sessionId);
  return { ok: true, records: withSessions(records, date, remaining) };
}

/**
 * 训练日页面撤销完成时使用。
 * workoutId 全局唯一，因此在全部记录中定位后移除——即使该实例被写到了与预期不同的日期，
 * 也不会出现「页面显示已完成、撤销却找不到」的死锁。
 */
export function removeWorkoutSession(
  records: TrainingRecords,
  workoutId: string,
): SessionResult {
  for (const [date, record] of Object.entries(records)) {
    const remaining = record.sessions.filter((item) => item.workoutId !== workoutId);
    if (remaining.length !== record.sessions.length) {
      return { ok: true, records: withSessions(records, date, remaining) };
    }
  }
  return { ok: false, reason: 'not_found', records };
}

/* ── 训练量统计（「数据」页，全部由记录派生） ───────────────────── */

export interface WeeklyTrainingStat {
  label: string;
  minutes: number;
  sessions: number;
  days: number;
}

function mondayOfKey(key: string): string {
  const date = parseDateKey(key);
  const offset = (date.getDay() + 6) % 7;
  return addDaysToKey(key, -offset);
}

/** 最近 N 个自然周（周一起）的训练时长 / 次数 / 天数 */
export function weeklyTrainingStats(
  records: TrainingRecords,
  weeks = 4,
  now: Date = new Date(),
): WeeklyTrainingStat[] {
  const currentMonday = mondayOfKey(toDateKey(now));
  const stats: WeeklyTrainingStat[] = [];

  for (let index = weeks - 1; index >= 0; index -= 1) {
    const start = addDaysToKey(currentMonday, -7 * index);
    const end = addDaysToKey(start, 6);

    let minutes = 0;
    let sessions = 0;
    const days = new Set<string>();

    for (const [date, record] of Object.entries(records)) {
      if (date < start || date > end) continue;
      for (const session of record.sessions) {
        sessions += 1;
        days.add(date);
        minutes += session.durationMinutes ?? 0;
      }
    }

    stats.push({
      label: `${Number(start.slice(5, 7))}/${Number(start.slice(8, 10))}`,
      minutes,
      sessions,
      days: days.size,
    });
  }

  return stats;
}
