/**
 * 个人档案领域模型。
 * 纯函数：不依赖 React / 存储；体重不在这里（由身体指标派生）。
 */

export type Sex = 'male' | 'female' | 'unspecified';

export type GoalKey = 'fat_loss' | 'muscle_gain' | 'recomp' | 'strength' | 'endurance' | 'health';

export type Level = 'beginner' | 'intermediate' | 'advanced';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high';

export type DietPreference =
  | 'none'
  | 'vegetarian'
  | 'vegan'
  | 'halal'
  | 'lactose_free'
  | 'gluten_free';

export interface Profile {
  name: string;
  age: number | null;
  sex: Sex;
  heightCm: number | null;
  goal: GoalKey;
  level: Level;
  activityLevel: ActivityLevel;
  daysPerWeek: number;
  minutesPerSession: number;
  equipment: string[];
  diet: DietPreference;
  /** 每日饮食预算（元），仅用于提示，不参与热量计算 */
  dailyBudget: number | null;
  allergies: string[];
  dislikes: string[];
  limitations: string[];
  updatedAt: string | null;
}

export const GOAL_LABELS: Record<GoalKey, string> = {
  fat_loss: '减脂',
  muscle_gain: '增肌',
  recomp: '身体重组',
  strength: '力量提升',
  endurance: '耐力',
  health: '健康维持',
};

export const LEVEL_LABELS: Record<Level, string> = {
  beginner: '初学者',
  intermediate: '进阶',
  advanced: '高级',
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: '久坐少动',
  light: '轻度活动',
  moderate: '中等活跃',
  high: '高强度活动',
};

export const DIET_LABELS: Record<DietPreference, string> = {
  none: '无特殊限制',
  vegetarian: '素食',
  vegan: '纯素',
  halal: '清真',
  lactose_free: '低乳糖',
  gluten_free: '无麸质',
};

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
};

const GOAL_DELTA: Record<GoalKey, number> = {
  fat_loss: -0.15,
  muscle_gain: 0.08,
  recomp: -0.05,
  strength: 0.05,
  endurance: 0,
  health: 0,
};

const PROTEIN_PER_KG: Record<GoalKey, number> = {
  fat_loss: 2.0,
  muscle_gain: 1.8,
  recomp: 1.8,
  strength: 1.6,
  endurance: 1.4,
  health: 1.4,
};

export const emptyProfile: Profile = {
  name: '',
  age: null,
  sex: 'unspecified',
  heightCm: null,
  goal: 'muscle_gain',
  level: 'beginner',
  activityLevel: 'moderate',
  daysPerWeek: 3,
  minutesPerSession: 60,
  equipment: [],
  diet: 'none',
  dailyBudget: null,
  allergies: [],
  dislikes: [],
  limitations: [],
  updatedAt: null,
};

export type ProfileErrors = Partial<Record<'name' | 'age' | 'heightCm' | 'dailyBudget', string>>;

export function validateProfile(profile: Profile): ProfileErrors {
  const errors: ProfileErrors = {};

  if (!profile.name.trim()) errors.name = '请填写称呼';

  if (profile.age === null) errors.age = '请填写年龄';
  else if (!Number.isFinite(profile.age) || profile.age < 14 || profile.age > 90) {
    errors.age = '请输入 14–90 岁之间的年龄';
  }

  if (profile.heightCm === null) errors.heightCm = '请填写身高';
  else if (!Number.isFinite(profile.heightCm) || profile.heightCm < 120 || profile.heightCm > 230) {
    errors.heightCm = '请输入 120–230 cm 之间的身高';
  }

  if (profile.dailyBudget !== null) {
    if (!Number.isFinite(profile.dailyBudget) || profile.dailyBudget < 0) {
      errors.dailyBudget = '预算不能为负数';
    }
  }

  return errors;
}

export function isProfileComplete(profile: Profile): boolean {
  return Object.keys(validateProfile(profile)).length === 0;
}

export interface TargetEstimate {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  /** 估算依据，用于在界面上说明「这是建议值」 */
  basis: { bmr: number; tdee: number; weightKg: number };
}

/**
 * 依据档案 + 最新体重估算每日目标。缺少年龄/身高/体重时返回 null（不编造）。
 * 这是通用估算，不是营养诊断。
 */
export function estimateNutritionTargets(
  profile: Profile,
  weightKg: number | null,
): TargetEstimate | null {
  if (!weightKg || !profile.heightCm || profile.age === null) return null;

  const isMale =
    profile.sex === 'male' || (profile.sex === 'unspecified' && profile.age < 60);
  const bmr = 10 * weightKg + 6.25 * profile.heightCm - 5 * profile.age + (isMale ? 5 : -161);
  const tdee = bmr * ACTIVITY_FACTOR[profile.activityLevel];

  let kcal = tdee * (1 + GOAL_DELTA[profile.goal]);
  const floor = isMale ? 1500 : 1200;
  kcal = Math.max(floor, Math.round(kcal / 10) * 10);

  const proteinG = Math.round(weightKg * PROTEIN_PER_KG[profile.goal]);
  const fatG = Math.round(weightKg * 0.9);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  const waterMl = Math.round((weightKg * 35 + 500) / 50) * 50;

  return {
    kcal,
    proteinG,
    carbsG,
    fatG,
    waterMl,
    basis: { bmr: Math.round(bmr), tdee: Math.round(tdee), weightKg },
  };
}
