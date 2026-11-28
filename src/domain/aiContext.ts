/**
 * AI 上下文构建器：只按用户授权的类别，从现有 Store 数据中提取白名单字段。
 * 不读取姓名、自由文本备注、完整食物列表与历史明细。
 */
import {
  ACTIVITY_LABELS,
  DIET_LABELS,
  GOAL_LABELS,
  LEVEL_LABELS,
  type Profile,
} from './profile';
import type { BodyMetricEntry } from './bodyMetrics';
import { changeSinceDays, latestWeight, sortEntries } from './bodyMetrics';
import type { DayLog, NutritionTargets } from './nutrition';
import { dayTotals } from './nutrition';
import { monthStats, type TrainingRecords } from './training';
import { addDaysToKey, toDateKey } from './dateKey';
import { latestPlan, planForDate, resolveWeek, weekStats } from './workoutSchedule';
import type { WorkoutPlan } from './workoutPlan';

export type ContextCategory = 'profile' | 'training' | 'metrics' | 'nutrition' | 'limitations';

export const CONTEXT_CATEGORIES: {
  key: ContextCategory;
  label: string;
  description: string;
  /** 敏感类别：单独授权、单独提示 */
  sensitive?: boolean;
}[] = [
  { key: 'profile', label: '个人档案', description: '年龄、身高、目标、经验、每周天数、器材、饮食偏好与预算' },
  { key: 'training', label: '训练计划与记录', description: '当前计划拆分与版本、每周安排、近 7/30 天训练次数、完成率' },
  { key: 'metrics', label: '身体指标', description: '最新体重、近 30 天体重变化、体脂与腰围（仅有记录时）' },
  { key: 'nutrition', label: '饮食记录', description: '每日营养目标与近 7 天摄入汇总（不含具体食物名称）' },
  {
    key: 'limitations',
    label: '运动限制',
    description: '你标注的受限部位或伤病相关信息',
    sensitive: true,
  },
];

export const CONTEXT_CATEGORY_LABELS: Record<ContextCategory, string> = {
  profile: '个人档案',
  training: '训练计划与记录',
  metrics: '身体指标',
  nutrition: '饮食记录',
  limitations: '运动限制',
};

export interface AIProfileContext {
  age?: number;
  heightCm?: number;
  goal?: string;
  level?: string;
  activityLevel?: string;
  daysPerWeek?: number;
  minutesPerSession?: number;
  equipment?: string[];
  diet?: string;
  dailyBudget?: number;
}

export interface AITrainingContext {
  split?: string;
  planVersion?: number;
  weeklySchedule?: { weekday: number; title: string; minutes: number }[];
  sessions7d?: number;
  sessions30d?: number;
  monthDays?: number;
  completionRate?: number;
}

export interface AIMetricsContext {
  latestWeightKg?: number;
  recentWeightChangeKg?: number;
  bodyFatPct?: number;
  waistCm?: number;
}

export interface AINutritionContext {
  calorieTarget?: number;
  proteinTargetG?: number;
  carbsTargetG?: number;
  fatTargetG?: number;
  waterTargetMl?: number;
  averageKcal7d?: number;
  averageProteinG7d?: number;
  loggedDays7d?: number;
}

export interface AILimitationsContext {
  restrictedAreas?: string[];
}

export interface AIContext {
  profile?: AIProfileContext;
  training?: AITrainingContext;
  metrics?: AIMetricsContext;
  nutrition?: AINutritionContext;
  limitations?: AILimitationsContext;
}

export interface ContextSummaryItem {
  category: ContextCategory;
  label: string;
  value: string;
}

export interface BuildAIContextInput {
  profile: Profile;
  plans: WorkoutPlan[];
  records: TrainingRecords;
  metrics: BodyMetricEntry[];
  targets: NutritionTargets | null;
  days: Record<string, DayLog>;
  categories: ContextCategory[];
  now?: Date;
}

export interface BuildAIContextResult {
  context: AIContext;
  summary: ContextSummaryItem[];
}

const round = (value: number, digits = 1) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function countSessions(records: TrainingRecords, fromKey: string, toKey: string): number {
  let total = 0;
  for (const [dateKey, record] of Object.entries(records)) {
    if (dateKey >= fromKey && dateKey <= toKey) total += record.sessions.length;
  }
  return total;
}

function latestNumber(
  entries: BodyMetricEntry[],
  key: 'bodyFatPct' | 'waistCm',
): number | undefined {
  const sorted = sortEntries(entries);
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const value = sorted[index][key];
    if (typeof value === 'number') return value;
  }
  return undefined;
}

function buildProfile(profile: Profile): { data: AIProfileContext; summary: ContextSummaryItem[] } {
  const data: AIProfileContext = {};
  const summary: ContextSummaryItem[] = [];
  const push = (label: string, value: string) => summary.push({ category: 'profile', label, value });

  if (typeof profile.age === 'number') {
    data.age = profile.age;
    push('年龄', `${profile.age} 岁`);
  }
  if (typeof profile.heightCm === 'number') {
    data.heightCm = profile.heightCm;
    push('身高', `${profile.heightCm} cm`);
  }
  if (profile.goal) {
    data.goal = GOAL_LABELS[profile.goal];
    push('健身目标', GOAL_LABELS[profile.goal]);
  }
  if (profile.level) {
    data.level = LEVEL_LABELS[profile.level];
    push('训练经验', LEVEL_LABELS[profile.level]);
  }
  if (profile.activityLevel) {
    data.activityLevel = ACTIVITY_LABELS[profile.activityLevel];
    push('日常活动', ACTIVITY_LABELS[profile.activityLevel]);
  }
  if (profile.daysPerWeek) {
    data.daysPerWeek = profile.daysPerWeek;
    push('每周训练', `${profile.daysPerWeek} 天`);
  }
  if (profile.minutesPerSession) {
    data.minutesPerSession = profile.minutesPerSession;
    push('单次时长', `${profile.minutesPerSession} 分钟`);
  }
  if (profile.equipment.length > 0) {
    data.equipment = [...profile.equipment].sort();
    push('可用器材', profile.equipment.join(' / '));
  }
  if (profile.diet) {
    data.diet = DIET_LABELS[profile.diet];
    push('饮食偏好', DIET_LABELS[profile.diet]);
  }
  if (typeof profile.dailyBudget === 'number') {
    data.dailyBudget = profile.dailyBudget;
    push('每日预算', `${profile.dailyBudget} 元`);
  }

  return { data, summary };
}

function buildTraining(
  plans: WorkoutPlan[],
  records: TrainingRecords,
  now: Date,
): { data: AITrainingContext; summary: ContextSummaryItem[] } {
  const data: AITrainingContext = {};
  const summary: ContextSummaryItem[] = [];
  const push = (label: string, value: string) => summary.push({ category: 'training', label, value });

  const today = toDateKey(now);
  const plan = planForDate(plans, today) ?? latestPlan(plans);

  if (plan) {
    data.split = plan.split;
    data.planVersion = plan.version;
    data.weeklySchedule = plan.weeklySchedule.map((workout) => ({
      weekday: workout.weekday,
      title: workout.title,
      minutes: workout.estimatedMinutes,
    }));
    push('当前计划', `${plan.split}（第 ${plan.version} 版）`);
    push('每周训练日', plan.weeklySchedule.map((workout) => `周${'一二三四五六日'[workout.weekday - 1]} ${workout.title}`).join('、'));
  } else {
    push('当前计划', '未生成');
  }

  const week = resolveWeek(plans, records, now);
  const stats = weekStats(week);
  if (stats.planned > 0) {
    data.completionRate = stats.pct;
    push('本周完成率', `${stats.done}/${stats.due}（${stats.pct}%）`);
  }

  data.sessions7d = countSessions(records, addDaysToKey(today, -6), today);
  data.sessions30d = countSessions(records, addDaysToKey(today, -29), today);
  const month = monthStats(records, now.getFullYear(), now.getMonth());
  data.monthDays = month.days;

  push('近 7 天训练', `${data.sessions7d} 次`);
  push('近 30 天训练', `${data.sessions30d} 次`);
  push('本月训练', `${data.monthDays} 天`);

  return { data, summary };
}

function buildMetrics(entries: BodyMetricEntry[]): {
  data: AIMetricsContext;
  summary: ContextSummaryItem[];
} {
  const data: AIMetricsContext = {};
  const summary: ContextSummaryItem[] = [];
  const push = (label: string, value: string) => summary.push({ category: 'metrics', label, value });

  const weight = latestWeight(entries);
  if (weight) {
    data.latestWeightKg = round(weight.value);
    push('最新体重', `${round(weight.value)} kg`);
  } else {
    push('最新体重', '未记录');
  }

  const change = changeSinceDays(entries, 30);
  if (change !== null) {
    data.recentWeightChangeKg = round(change);
    push('近 30 天变化', `${change > 0 ? '+' : ''}${round(change)} kg`);
  }

  const bodyFat = latestNumber(entries, 'bodyFatPct');
  if (bodyFat !== undefined) {
    data.bodyFatPct = round(bodyFat);
    push('最新体脂', `${round(bodyFat)}%`);
  }

  const waist = latestNumber(entries, 'waistCm');
  if (waist !== undefined) {
    data.waistCm = round(waist);
    push('最新腰围', `${round(waist)} cm`);
  }

  return { data, summary };
}

function buildNutrition(
  targets: NutritionTargets | null,
  days: Record<string, DayLog>,
  now: Date,
): { data: AINutritionContext; summary: ContextSummaryItem[] } {
  const data: AINutritionContext = {};
  const summary: ContextSummaryItem[] = [];
  const push = (label: string, value: string) => summary.push({ category: 'nutrition', label, value });

  if (targets) {
    data.calorieTarget = targets.kcal;
    data.proteinTargetG = targets.proteinG;
    data.carbsTargetG = targets.carbsG;
    data.fatTargetG = targets.fatG;
    data.waterTargetMl = targets.waterMl;
    push('热量目标', `${targets.kcal} kcal`);
    push('蛋白目标', `${targets.proteinG} g`);
    push('碳水 / 脂肪目标', `${targets.carbsG} g / ${targets.fatG} g`);
    push('饮水目标', `${targets.waterMl} ml`);
  } else {
    push('营养目标', '未设置');
  }

  const today = toDateKey(now);
  let loggedDays = 0;
  let totalKcal = 0;
  let totalProtein = 0;

  for (let offset = 0; offset < 7; offset += 1) {
    const dateKey = addDaysToKey(today, -offset);
    const day = days[dateKey];
    if (!day) continue;
    const totals = dayTotals(day);
    if (totals.items === 0) continue;
    loggedDays += 1;
    totalKcal += totals.kcal;
    totalProtein += totals.proteinG;
  }

  data.loggedDays7d = loggedDays;
  if (loggedDays > 0) {
    data.averageKcal7d = Math.round(totalKcal / loggedDays);
    data.averageProteinG7d = Math.round(totalProtein / loggedDays);
    push('近 7 天平均热量', `${data.averageKcal7d} kcal（${loggedDays} 天有记录）`);
    push('近 7 天平均蛋白', `${data.averageProteinG7d} g`);
  } else {
    push('近 7 天饮食', '未记录');
  }

  return { data, summary };
}

function buildLimitations(profile: Profile): {
  data: AILimitationsContext;
  summary: ContextSummaryItem[];
} {
  const areas = [...profile.limitations];

  if (areas.length > 0) {
    return {
      data: { restrictedAreas: areas },
      summary: [{ category: 'limitations', label: '受限部位', value: areas.join('、') }],
    };
  }

  return {
    data: {},
    summary: [{ category: 'limitations', label: '受限部位', value: '未记录' }],
  };
}

/**
 * 只构建被授权的类别；未授权类别完全不会出现在结果里。
 * 结果可以直接作为 context 发送，summary 用于发送前预览。
 */
export function buildAIContext(input: BuildAIContextInput): BuildAIContextResult {
  const now = input.now ?? new Date();
  const enabled = new Set(input.categories);
  const context: AIContext = {};
  const summary: ContextSummaryItem[] = [];

  if (enabled.has('profile')) {
    const result = buildProfile(input.profile);
    context.profile = result.data;
    summary.push(...result.summary);
  }
  if (enabled.has('training')) {
    const result = buildTraining(input.plans, input.records, now);
    context.training = result.data;
    summary.push(...result.summary);
  }
  if (enabled.has('metrics')) {
    const result = buildMetrics(input.metrics);
    context.metrics = result.data;
    summary.push(...result.summary);
  }
  if (enabled.has('nutrition')) {
    const result = buildNutrition(input.targets, input.days, now);
    context.nutrition = result.data;
    summary.push(...result.summary);
  }
  if (enabled.has('limitations')) {
    const result = buildLimitations(input.profile);
    context.limitations = result.data;
    summary.push(...result.summary);
  }

  return { context, summary };
}

export function describeCategories(categories: ContextCategory[]): string {
  if (categories.length === 0) return '未附带个人数据';
  return categories.map((category) => CONTEXT_CATEGORY_LABELS[category]).join('、');
}
