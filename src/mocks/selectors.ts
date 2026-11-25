/**
 * @deprecated Phase 2C 起由 `@/domain/workoutSchedule` 取代（基于真实计划版本）。
 * 文件保留用于回滚参考，应用内已无引用。
 */
import { toDateKey, type TrainingRecords } from '@/domain/training';
import { dateOfWeekday, todayIndex } from '@/lib/date';
import type { DayKind, LogStatus, PlanBlockMock } from './types';
import { planDays } from './plan';

export interface WeekDay {
  index: number;
  date: Date;
  kind: DayKind;
  title: string;
  focus: string[];
  estMinutes: number;
  blocks: PlanBlockMock[];
  status: LogStatus;
  /** 该日期是否有任意一条训练记录（含手动打卡） */
  completed: boolean;
}

/**
 * 本周状态由「真实当天 + 打卡记录」共同决定：
 * 过去无记录 = 未完成，有记录 = 已完成；当天保留 today 状态用于高亮。
 * 这样训练日页面与打卡日历永远来自同一份数据。
 */
export function buildWeek(now: Date = new Date(), records: TrainingRecords = {}): WeekDay[] {
  const today = todayIndex(now);
  return planDays.map((day) => {
    const date = dateOfWeekday(day.index, now);
    const completed = (records[toDateKey(date)]?.sessions.length ?? 0) > 0;
    const base: WeekDay = { ...day, date, status: 'rest', completed };

    if (day.kind === 'rest') return base;
    if (completed) return { ...base, status: day.index === today ? 'today' : 'done' };
    if (day.index < today) return { ...base, status: 'missed' };
    if (day.index === today) return { ...base, status: 'today' };
    return { ...base, status: 'upcoming' };
  });
}

export function weekStats(week: WeekDay[]) {
  const training = week.filter((d) => d.kind !== 'rest');
  const done = training.filter((d) => d.completed);
  const planned = training.length;
  return {
    planned,
    done: done.length,
    pct: planned === 0 ? 0 : Math.round((done.length / planned) * 100),
    remaining: training.filter((d) => !d.completed).length,
  };
}

export function todayDay(week: WeekDay[]): WeekDay {
  const idx = todayIndex();
  return week.find((d) => d.index === idx) ?? week[0];
}

export function nextTrainingDay(week: WeekDay[], from: number): WeekDay | undefined {
  return week.find((d) => d.index > from && d.kind !== 'rest');
}
