/**
 * 饮食领域模型。
 * 原则：营养数据全部由用户录入或由餐食记录汇总，不伪造数值。
 */

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const MEAL_LABELS: Record<MealSlot, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};

export const MEAL_TIME_HINT: Record<MealSlot, string> = {
  breakfast: '07:00–09:00',
  lunch: '11:30–13:00',
  dinner: '18:00–20:00',
  snack: '随时',
};

export const UNIT_OPTIONS = ['g', 'ml', '份', '个', '碗', '杯'] as const;

export interface FoodEntry {
  id: string;
  name: string;
  amount: number;
  unit: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  loggedAt: string;
  note?: string;
}

export interface Meal {
  id: string;
  slot: MealSlot;
  items: FoodEntry[];
}

export interface DayLog {
  date: string;
  meals: Meal[];
  waterMl: number;
}

export interface DayTotals {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  items: number;
}

export interface NutritionTargets {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  /** estimated = 按档案估算的建议值；manual = 用户手动设置 */
  source: 'estimated' | 'manual';
  updatedAt: string | null;
}

export const emptyTargets: NutritionTargets = {
  kcal: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
  waterMl: 0,
  source: 'manual',
  updatedAt: null,
};

export interface FoodInput {
  name: string;
  amount: number;
  unit: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  note?: string;
}

export type FoodErrors = Partial<Record<'name' | 'amount' | 'kcal' | 'proteinG' | 'carbsG' | 'fatG', string>>;

const LIMITS = {
  amount: { min: 0.1, max: 5000, label: '数量' },
  kcal: { min: 0, max: 5000, label: '热量' },
  proteinG: { min: 0, max: 500, label: '蛋白质' },
  carbsG: { min: 0, max: 500, label: '碳水' },
  fatG: { min: 0, max: 500, label: '脂肪' },
} as const;

export function validateFood(input: FoodInput): FoodErrors {
  const errors: FoodErrors = {};

  if (!input.name.trim()) errors.name = '请填写食物名称';

  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const value = input[key];
    const limit = LIMITS[key];
    if (!Number.isFinite(value) || value < limit.min || value > limit.max) {
      errors[key] = `${limit.label}应在 ${limit.min}–${limit.max} 之间`;
    }
  }

  return errors;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `f-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyDay(date: string): DayLog {
  return { date, meals: MEAL_SLOTS.map((slot) => ({ id: `meal-${slot}`, slot, items: [] })), waterMl: 0 };
}

function ensureMeals(day: DayLog): DayLog {
  if (day.meals.length === MEAL_SLOTS.length) return day;
  const bySlot = new Map(day.meals.map((meal) => [meal.slot, meal]));
  return {
    ...day,
    meals: MEAL_SLOTS.map((slot) => bySlot.get(slot) ?? { id: `meal-${slot}`, slot, items: [] }),
  };
}

export function dayOf(days: Record<string, DayLog>, date: string): DayLog {
  return days[date] ?? emptyDay(date);
}

export function dayTotals(day: DayLog): DayTotals {
  return day.meals.reduce<DayTotals>(
    (totals, meal) => {
      for (const item of meal.items) {
        totals.kcal += item.kcal;
        totals.proteinG += item.proteinG;
        totals.carbsG += item.carbsG;
        totals.fatG += item.fatG;
        totals.items += 1;
      }
      return totals;
    },
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, items: 0 },
  );
}

export function isDayEmpty(day: DayLog): boolean {
  return day.meals.every((meal) => meal.items.length === 0) && day.waterMl === 0;
}

function sortItems(items: FoodEntry[]): FoodEntry[] {
  return [...items].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
}

export function addFoodToDay(
  day: DayLog,
  slot: MealSlot,
  input: FoodInput,
  now: Date = new Date(),
): { ok: true; day: DayLog } | { ok: false; errors: FoodErrors } {
  const errors = validateFood(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const base = ensureMeals(day);
  const item: FoodEntry = {
    id: makeId(),
    name: input.name.trim(),
    amount: input.amount,
    unit: input.unit,
    kcal: input.kcal,
    proteinG: input.proteinG,
    carbsG: input.carbsG,
    fatG: input.fatG,
    loggedAt: now.toISOString(),
    note: input.note?.trim() || undefined,
  };

  return {
    ok: true,
    day: {
      ...base,
      meals: base.meals.map((meal) =>
        meal.slot === slot ? { ...meal, items: sortItems([...meal.items, item]) } : meal,
      ),
    },
  };
}

export function updateFoodInDay(
  day: DayLog,
  foodId: string,
  input: FoodInput,
): { ok: true; day: DayLog } | { ok: false; errors: FoodErrors } {
  const errors = validateFood(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const base = ensureMeals(day);
  let found = false;

  const meals = base.meals.map((meal) => ({
    ...meal,
    items: meal.items.map((item) => {
      if (item.id !== foodId) return item;
      found = true;
      return {
        ...item,
        name: input.name.trim(),
        amount: input.amount,
        unit: input.unit,
        kcal: input.kcal,
        proteinG: input.proteinG,
        carbsG: input.carbsG,
        fatG: input.fatG,
        note: input.note?.trim() || undefined,
      };
    }),
  }));

  if (!found) return { ok: false, errors: { name: '记录不存在' } };
  return { ok: true, day: { ...base, meals } };
}

export function removeFoodFromDay(day: DayLog, foodId: string): DayLog {
  const base = ensureMeals(day);
  return {
    ...base,
    meals: base.meals.map((meal) => ({
      ...meal,
      items: meal.items.filter((item) => item.id !== foodId),
    })),
  };
}

/** 清空某一餐（删除该餐所有食物，保留餐次本身） */
export function clearMeal(day: DayLog, slot: MealSlot): DayLog {
  const base = ensureMeals(day);
  return {
    ...base,
    meals: base.meals.map((meal) => (meal.slot === slot ? { ...meal, items: [] } : meal)),
  };
}

export function setDayWater(day: DayLog, waterMl: number): DayLog {
  return { ...ensureMeals(day), waterMl: Math.max(0, Math.min(8000, Math.round(waterMl))) };
}

export function addWater(day: DayLog, delta: number): DayLog {
  return setDayWater(day, day.waterMl + delta);
}

/** 目标完成百分比，目标为 0 时返回 null（不做除零与虚假完成度） */
export function ratio(value: number, target: number): number | null {
  if (!target || target <= 0) return null;
  return Math.max(0, Math.round((value / target) * 100));
}

export function emptyTargetsFrom(partial: Partial<NutritionTargets>): NutritionTargets {
  return { ...emptyTargets, ...partial };
}
