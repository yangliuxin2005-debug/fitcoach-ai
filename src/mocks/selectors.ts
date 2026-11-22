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
  rpe?: number;
  minutes?: number;
}

/** 已完成的训练日记录（仅描述"如果这天在今天就之前，它的完成情况"） */
const histories: Record<number, { rpe: number; minutes: number }> = {
  0: { rpe: 7, minutes: 58 },
  2: { rpe: 8, minutes: 62 },
  4: { rpe: 7, minutes: 44 },
};

/**
 * 由真实当天反推本周状态：过去 = 已完成，当天 = 待执行，未来 = 未开始。
 * 这样演示数据在任何一天打开都自洽，不会出现"今天已完成"的矛盾。
 */
export function buildWeek(now: Date = new Date()): WeekDay[] {
  const today = todayIndex(now);
  return planDays.map((day) => {
    const base: WeekDay = {
      ...day,
      date: dateOfWeekday(day.index, now),
      status: 'rest',
    };

    if (day.kind === 'rest') return base;

    if (day.index < today) {
      const history = histories[day.index];
      return { ...base, status: 'done', rpe: history?.rpe, minutes: history?.minutes };
    }
    if (day.index === today) return { ...base, status: 'today' };
    return { ...base, status: 'upcoming' };
  });
}

export function weekStats(week: WeekDay[]) {
  const training = week.filter((d) => d.kind !== 'rest');
  const done = training.filter((d) => d.status === 'done');
  const planned = training.length;
  return {
    planned,
    done: done.length,
    pct: planned === 0 ? 0 : Math.round((done.length / planned) * 100),
    remaining: training.filter((d) => d.status === 'today' || d.status === 'upcoming').length,
  };
}

export function todayDay(week: WeekDay[]): WeekDay {
  const idx = todayIndex();
  return week.find((d) => d.index === idx) ?? week[0];
}

export function nextTrainingDay(week: WeekDay[], from: number): WeekDay | undefined {
  return week.find((d) => d.index > from && d.kind !== 'rest');
}
