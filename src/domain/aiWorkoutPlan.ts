/**
 * AI 训练建议的类型、校验与「建议 → 规则引擎参数」的映射。
 * AI 只产出建议；最终计划仍由 workoutPlan.ts 生成。
 */
import { GOAL_LABELS, type GoalKey, type Profile } from './profile';
import { exerciseCatalog, type ExerciseGroup } from './exerciseCatalog';
import { isContraindicated, isEquipmentAvailable, type WorkoutPlan } from './workoutPlan';

export const AI_PLAN_GOALS = Object.keys(GOAL_LABELS) as GoalKey[];

export const FOCUS_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'abs',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
] as const;

export type FocusGroup = (typeof FOCUS_GROUPS)[number];

export const FOCUS_LABELS: Record<FocusGroup, string> = {
  chest: '胸部',
  back: '背部',
  shoulders: '肩部',
  biceps: '二头',
  triceps: '三头',
  abs: '核心',
  quads: '股四头',
  hamstrings: '腘绳肌',
  glutes: '臀部',
  calves: '小腿',
};

/** 与 Profile 页面的选项保持一致 */
export const ALLOWED_MINUTES = [30, 45, 60, 75, 90];
export const ALLOWED_DAYS = [2, 3, 4, 5, 6];

export interface AIWorkoutRecommendation {
  summary: string;
  goalAnalysis: string;
  trainingApproach: string;
  recommendedSettings: {
    goal?: GoalKey;
    daysPerWeek?: number;
    minutesPerSession?: number;
  };
  focusGroups: FocusGroup[];
  reasons: string[];
  recoveryAdvice: string[];
  safetyWarnings: string[];
  followUpQuestions: string[];
}

export interface RecommendationValidation {
  ok: boolean;
  errors: string[];
  value?: AIWorkoutRecommendation;
}

const MAX_TEXT = 600;
const MAX_ITEMS = 6;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readText(value: unknown, field: string, errors: string[]): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    errors.push(`${field} 必须是非空字符串`);
    return '';
  }
  if (value.length > MAX_TEXT) {
    errors.push(`${field} 过长`);
    return '';
  }
  return value.trim();
}

function readList(value: unknown, field: string, errors: string[]): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    errors.push(`${field} 必须是数组`);
    return [];
  }
  if (value.length > MAX_ITEMS) {
    errors.push(`${field} 条目过多`);
    return [];
  }
  const items: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || item.trim().length === 0 || item.length > 300) {
      errors.push(`${field} 含非法条目`);
      return [];
    }
    items.push(item.trim());
  }
  return items;
}

/** 运行时兜底校验：服务端已用 Zod 校验，这里防止异常响应进入 UI */
export function validateRecommendation(input: unknown): RecommendationValidation {
  const errors: string[] = [];

  if (!isRecord(input)) return { ok: false, errors: ['返回内容不是对象'] };

  const summary = readText(input.summary, 'summary', errors);
  const goalAnalysis = readText(input.goalAnalysis, 'goalAnalysis', errors);
  const trainingApproach = readText(input.trainingApproach, 'trainingApproach', errors);
  const reasons = readList(input.reasons, 'reasons', errors);
  const recoveryAdvice = readList(input.recoveryAdvice, 'recoveryAdvice', errors);
  const safetyWarnings = readList(input.safetyWarnings, 'safetyWarnings', errors);
  const followUpQuestions = readList(input.followUpQuestions, 'followUpQuestions', errors);

  const settings: AIWorkoutRecommendation['recommendedSettings'] = {};
  if (input.recommendedSettings !== undefined) {
    if (!isRecord(input.recommendedSettings)) {
      errors.push('recommendedSettings 必须是对象');
    } else {
      const raw = input.recommendedSettings;

      if (raw.goal !== undefined) {
        if (typeof raw.goal !== 'string' || !AI_PLAN_GOALS.includes(raw.goal as GoalKey)) {
          errors.push('recommendedSettings.goal 不是合法目标');
        } else {
          settings.goal = raw.goal as GoalKey;
        }
      }
      if (raw.daysPerWeek !== undefined) {
        if (
          typeof raw.daysPerWeek !== 'number' ||
          !Number.isInteger(raw.daysPerWeek) ||
          !ALLOWED_DAYS.includes(raw.daysPerWeek)
        ) {
          errors.push('recommendedSettings.daysPerWeek 必须是 2–6 的整数');
        } else {
          settings.daysPerWeek = raw.daysPerWeek;
        }
      }
      if (raw.minutesPerSession !== undefined) {
        if (
          typeof raw.minutesPerSession !== 'number' ||
          !ALLOWED_MINUTES.includes(raw.minutesPerSession)
        ) {
          errors.push('recommendedSettings.minutesPerSession 不是支持的时长');
        } else {
          settings.minutesPerSession = raw.minutesPerSession;
        }
      }
    }
  }

  const focusGroups: FocusGroup[] = [];
  if (input.focusGroups !== undefined) {
    if (!Array.isArray(input.focusGroups)) {
      errors.push('focusGroups 必须是数组');
    } else {
      for (const item of input.focusGroups) {
        if (typeof item !== 'string' || !FOCUS_GROUPS.includes(item as FocusGroup)) {
          errors.push(`focusGroups 含未知肌群：${String(item)}`);
          break;
        }
        if (!focusGroups.includes(item as FocusGroup)) focusGroups.push(item as FocusGroup);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    value: {
      summary,
      goalAnalysis,
      trainingApproach,
      recommendedSettings: settings,
      focusGroups,
      reasons,
      recoveryAdvice,
      safetyWarnings,
      followUpQuestions,
    },
  };
}

export interface ParameterDiff {
  key: 'goal' | 'daysPerWeek' | 'minutesPerSession';
  label: string;
  current: string;
  recommended: string;
  changed: boolean;
}

/** 只比较 AI 明确给出的参数；没给的不算变化 */
export function diffParameters(profile: Profile, recommendation: AIWorkoutRecommendation): ParameterDiff[] {
  const diffs: ParameterDiff[] = [];
  const settings = recommendation.recommendedSettings;

  if (settings.goal) {
    diffs.push({
      key: 'goal',
      label: '健身目标',
      current: GOAL_LABELS[profile.goal],
      recommended: GOAL_LABELS[settings.goal],
      changed: settings.goal !== profile.goal,
    });
  }
  if (settings.daysPerWeek !== undefined) {
    diffs.push({
      key: 'daysPerWeek',
      label: '每周训练天数',
      current: `每周 ${profile.daysPerWeek} 天`,
      recommended: `每周 ${settings.daysPerWeek} 天`,
      changed: settings.daysPerWeek !== profile.daysPerWeek,
    });
  }
  if (settings.minutesPerSession !== undefined) {
    diffs.push({
      key: 'minutesPerSession',
      label: '单次训练时长',
      current: `${profile.minutesPerSession} 分钟`,
      recommended: `${settings.minutesPerSession} 分钟`,
      changed: settings.minutesPerSession !== profile.minutesPerSession,
    });
  }

  return diffs;
}

/** 生成计划时使用的临时档案：不写 Store，仅传入规则引擎 */
export function withRecommendation(profile: Profile, recommendation: AIWorkoutRecommendation): Profile {
  const settings = recommendation.recommendedSettings;
  return {
    ...profile,
    goal: settings.goal ?? profile.goal,
    daysPerWeek: settings.daysPerWeek ?? profile.daysPerWeek,
    minutesPerSession: settings.minutesPerSession ?? profile.minutesPerSession,
  };
}

export interface PlanCheckOptions {
  profile: Profile;
  daysPerWeek: number;
  minutesPerSession: number;
}

export interface PlanCheckResult {
  ok: boolean;
  issues: string[];
}

/**
 * 保存前的最后一道闸门：只信规则引擎的产物，逐项复核。
 * 任何一项失败都不允许写入 Store。
 */
export function validateGeneratedPlan(plan: WorkoutPlan, options: PlanCheckOptions): PlanCheckResult {
  const issues: string[] = [];
  const { profile, daysPerWeek, minutesPerSession } = options;

  if (plan.weeklySchedule.length !== daysPerWeek) {
    issues.push(`训练日数量为 ${plan.weeklySchedule.length}，与确认的每周 ${daysPerWeek} 天不一致`);
  }

  const seenDays = new Set<number>();
  const seenIds = new Set<string>();

  for (const workout of plan.weeklySchedule) {
    if (seenDays.has(workout.dayIndex)) issues.push(`训练日重复：第 ${workout.dayIndex + 1} 天`);
    seenDays.add(workout.dayIndex);

    if (seenIds.has(workout.id)) issues.push(`训练实例 ID 重复：${workout.id}`);
    seenIds.add(workout.id);

    if (workout.dayIndex < 0 || workout.dayIndex > 6) {
      issues.push(`训练日索引越界：${workout.dayIndex}`);
    }

    if (workout.exercises.length === 0) {
      issues.push(`${workout.title} 没有任何动作`);
    }

    if (workout.estimatedMinutes > minutesPerSession + 10) {
      issues.push(`${workout.title} 预计 ${workout.estimatedMinutes} 分钟，超出确认的 ${minutesPerSession} 分钟`);
    }

    for (const planned of workout.exercises) {
      const exercise = exerciseCatalog.find((item) => item.id === planned.exerciseId);
      if (!exercise) {
        issues.push(`动作不存在于动作库：${planned.exerciseId}`);
        continue;
      }
      if (!isEquipmentAvailable(exercise, profile.equipment)) {
        issues.push(`${exercise.name} 需要 ${exercise.equipment.join('/')}，不在可用器材内`);
      }
      if (isContraindicated(exercise, profile.limitations)) {
        issues.push(`${exercise.name} 与你的运动限制冲突`);
      }
      if (profile.level === 'beginner' && exercise.level === 'advanced') {
        issues.push(`${exercise.name} 难度过高，不适合新手`);
      }
      if (planned.sets < 1 || planned.sets > 6) {
        issues.push(`${exercise.name} 组数异常：${planned.sets}`);
      }
    }
  }

  return { ok: issues.length === 0, issues };
}

export function focusLabels(groups: FocusGroup[]): string[] {
  return groups.map((group) => FOCUS_LABELS[group] ?? group);
}

export function groupToFocus(group: ExerciseGroup): FocusGroup | null {
  return FOCUS_GROUPS.includes(group as FocusGroup) ? (group as FocusGroup) : null;
}
