/**
 * 把「计划 + 打卡记录 + 今天」解析成一周视图，并提供完成率统计。
 * 关键规则：
 * - 只有带对应 workoutId 的计划训练记录才算完成（手动运动不冒充）
 * - 未来训练日不计入完成率分母
 * - 休息日不计入分母
 * - 历史日期使用当时生效的计划版本
 */
import { addDaysToKey, parseDateKey, toDateKey } from './dateKey';
import { makeWorkoutId, type TrainingRecords } from './training';
import type { PlannedWorkout, WorkoutPlan } from './workoutPlan';

export type DayKind = 'training' | 'rest' | 'unplanned';

export type DayStatus = 'done' | 'missed' | 'skipped' | 'today' | 'upcoming' | 'rest' | 'unplanned';

export interface ScheduleBlock {
  exerciseId: string;
  sets: number;
  reps: string;
  restSec: number;
  rpe: [number, number];
  loadHint: 'bodyweight' | 'light' | 'moderate' | 'heavy';
  note?: string;
  durationMinutes?: number;
}

export interface WeekDay {
  index: number;
  date: Date;
  dateKey: string;
  kind: DayKind;
  title: string;
  focus: string[];
  estMinutes: number;
  blocks: ScheduleBlock[];
  status: DayStatus;
  completed: boolean;
  workoutId: string | null;
  planId: string | null;
  planVersion: number | null;
}

export function mondayKeyOf(date: Date): string {
  const key = toDateKey(date);
  const parsed = parseDateKey(key);
  const offset = (parsed.getDay() + 6) % 7;
  return addDaysToKey(key, -offset);
}

/** 某个日期生效的计划：生效日 <= 该日期 的最后一个版本 */
export function planForDate(plans: WorkoutPlan[], dateKey: string): WorkoutPlan | null {
  const eligible = plans
    .filter((plan) => plan.effectiveFrom <= dateKey)
    .sort((a, b) => a.version - b.version);
  return eligible.length > 0 ? eligible[eligible.length - 1] : null;
}

/** 最新版本（可能尚未生效） */
export function latestPlan(plans: WorkoutPlan[]): WorkoutPlan | null {
  if (plans.length === 0) return null;
  return [...plans].sort((a, b) => a.version - b.version)[plans.length - 1];
}

export function findWorkout(plan: WorkoutPlan, dayIndex: number): PlannedWorkout | undefined {
  return plan.weeklySchedule.find((workout) => workout.dayIndex === dayIndex);
}

function toBlocks(workout: PlannedWorkout): ScheduleBlock[] {
  return workout.exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId,
    sets: exercise.sets,
    reps: exercise.reps,
    restSec: exercise.restSeconds,
    rpe: exercise.rpe,
    loadHint: exercise.loadHint,
    note: exercise.notes,
    durationMinutes: exercise.durationMinutes,
  }));
}

export function resolveWeek(
  plans: WorkoutPlan[],
  records: TrainingRecords,
  now: Date = new Date(),
): WeekDay[] {
  const monday = mondayKeyOf(now);
  const todayKey = toDateKey(now);
  const todayIdx = (parseDateKey(todayKey).getDay() + 6) % 7;

  return Array.from({ length: 7 }, (_, index) => {
    const dateKey = addDaysToKey(monday, index);
    const date = parseDateKey(dateKey);
    const plan = planForDate(plans, dateKey);
    const base = {
      index,
      date,
      dateKey,
      completed: false,
      workoutId: null,
      planId: plan?.id ?? null,
      planVersion: plan?.version ?? null,
    };

    if (!plan) {
      return {
        ...base,
        kind: 'unplanned' as const,
        title: '未安排',
        focus: [],
        estMinutes: 0,
        blocks: [],
        status: 'unplanned' as const,
      };
    }

    const workout = findWorkout(plan, index);
    if (!workout) {
      return {
        ...base,
        kind: 'rest' as const,
        title: '休息',
        focus: [],
        estMinutes: 0,
        blocks: [],
        status: 'rest' as const,
      };
    }

    const workoutId = makeWorkoutId(dateKey, index);
    const completed = (records[dateKey]?.sessions ?? []).some(
      (session) => session.workoutId === workoutId,
    );

    const status: DayStatus =
      index === todayIdx
        ? 'today'
        : completed
          ? 'done'
          : dateKey < todayKey
            ? 'missed'
            : 'upcoming';

    return {
      ...base,
      completed,
      workoutId,
      kind: 'training' as const,
      title: workout.title,
      focus: workout.muscleGroups,
      estMinutes: workout.estimatedMinutes,
      blocks: toBlocks(workout),
      status,
    };
  });
}

export interface WeekStats {
  /** 本周计划训练天数 */
  planned: number;
  /** 截至今天应完成的天数（含今天） */
  due: number;
  /** 已完成的天数 */
  done: number;
  pct: number;
  /** 本周还没完成的训练天数（含未来） */
  remaining: number;
  upcoming: number;
}

export function weekStats(week: WeekDay[], now: Date = new Date()): WeekStats {
  const todayKey = toDateKey(now);
  const training = week.filter((day) => day.kind === 'training');
  const due = training.filter((day) => day.dateKey <= todayKey);
  const done = due.filter((day) => day.completed);

  return {
    planned: training.length,
    due: due.length,
    done: done.length,
    pct: due.length === 0 ? 0 : Math.round((done.length / due.length) * 100),
    remaining: training.length - done.length,
    upcoming: training.length - due.length,
  };
}

export function todayDay(week: WeekDay[]): WeekDay {
  const todayIndex = (new Date().getDay() + 6) % 7;
  const todayKey = toDateKey(new Date());
  return week.find((day) => day.dateKey === todayKey) ?? week[todayIndex] ?? week[0];
}

export function nextTrainingDay(week: WeekDay[], fromIndex: number): WeekDay | undefined {
  return week.find((day) => day.index > fromIndex && day.kind === 'training');
}

export interface MonthPlanStats {
  planned: number;
  due: number;
  done: number;
  pct: number;
}

/** 自然月内的计划执行情况：逐日解析当时生效的计划 */
export function monthPlanStats(
  plans: WorkoutPlan[],
  records: TrainingRecords,
  year: number,
  month: number,
  now: Date = new Date(),
): MonthPlanStats {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = toDateKey(now);
  let planned = 0;
  let due = 0;
  let done = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const plan = planForDate(plans, dateKey);
    if (!plan) continue;

    const weekdayIndex = (parseDateKey(dateKey).getDay() + 6) % 7;
    const workout = findWorkout(plan, weekdayIndex);
    if (!workout) continue;

    planned += 1;
    if (dateKey > todayKey) continue;
    due += 1;

    const workoutId = makeWorkoutId(dateKey, weekdayIndex);
    if ((records[dateKey]?.sessions ?? []).some((session) => session.workoutId === workoutId)) {
      done += 1;
    }
  }

  return { planned, due, done, pct: due === 0 ? 0 : Math.round((done / due) * 100) };
}
