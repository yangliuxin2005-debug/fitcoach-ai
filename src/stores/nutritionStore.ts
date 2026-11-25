import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  MEAL_SLOTS,
  addFoodToDay,
  emptyDay,
  removeFoodFromDay,
  clearMeal,
  setDayWater,
  updateFoodInDay,
  type DayLog,
  type FoodErrors,
  type FoodInput,
  type MealSlot,
  type NutritionTargets,
} from '@/domain/nutrition';
import { isDateKey, toDateKey } from '@/domain/dateKey';
import { STORAGE_PREFIX, createResilientStorage, isRecord, quarantineRaw } from '@/lib/storage';

export const NUTRITION_STORAGE_KEY = `${STORAGE_PREFIX}:nutrition`;
const SCHEMA_VERSION = 1;

type Result = { ok: true } | { ok: false; errors: FoodErrors };

const num = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export function sanitizeTargets(input: unknown): NutritionTargets | null {
  if (!isRecord(input)) return null;
  const kcal = num(input.kcal);
  if (kcal <= 0) return null;
  return {
    kcal,
    proteinG: num(input.proteinG),
    carbsG: num(input.carbsG),
    fatG: num(input.fatG),
    waterMl: num(input.waterMl),
    source: input.source === 'estimated' ? 'estimated' : 'manual',
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : null,
  };
}

function sanitizeDay(input: unknown, date: string): DayLog {
  if (!isRecord(input)) return emptyDay(date);

  const meals = MEAL_SLOTS.map((slot) => {
    const rawMeal = Array.isArray(input.meals)
      ? (input.meals as unknown[]).find((meal) => isRecord(meal) && meal.slot === slot)
      : undefined;
    const items = isRecord(rawMeal) && Array.isArray(rawMeal.items) ? rawMeal.items : [];

    return {
      id: `meal-${slot}`,
      slot,
      items: items
        .filter(
          (item): item is Record<string, unknown> =>
            isRecord(item) &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            typeof item.loggedAt === 'string',
        )
        .map((item) => ({
          id: String(item.id),
          name: String(item.name),
          amount: num(item.amount),
          unit: typeof item.unit === 'string' ? item.unit : 'g',
          kcal: num(item.kcal),
          proteinG: num(item.proteinG),
          carbsG: num(item.carbsG),
          fatG: num(item.fatG),
          loggedAt: String(item.loggedAt),
          note: typeof item.note === 'string' && item.note ? item.note : undefined,
        })),
    };
  });

  return { date, meals, waterMl: num(input.waterMl) };
}

export function sanitizeDays(input: unknown): Record<string, DayLog> {
  if (!isRecord(input)) return {};
  const days: Record<string, DayLog> = {};
  for (const [date, value] of Object.entries(input)) {
    if (!isDateKey(date)) continue;
    days[date] = sanitizeDay(value, date);
  }
  return days;
}

interface NutritionStore {
  targets: NutritionTargets | null;
  days: Record<string, DayLog>;
  setTargets: (targets: NutritionTargets) => void;
  applyEstimate: (estimate: Omit<NutritionTargets, 'source' | 'updatedAt'>) => void;
  addFood: (date: string, slot: MealSlot, input: FoodInput) => Result;
  updateFood: (date: string, foodId: string, input: FoodInput) => Result;
  removeFood: (date: string, foodId: string) => void;
  clearMeal: (date: string, slot: MealSlot) => void;
  setWater: (date: string, waterMl: number) => void;
  replace: (payload: { targets: NutritionTargets | null; days: Record<string, DayLog> }) => void;
}

function withDay(days: Record<string, DayLog>, date: string, next: DayLog) {
  return { ...days, [date]: next };
}

export const useNutritionStore = create<NutritionStore>()(
  persist(
    (set, get) => ({
      targets: null,
      days: {},

      setTargets: (targets) =>
        set({ targets: { ...targets, source: 'manual', updatedAt: new Date().toISOString() } }),

      applyEstimate: (estimate) =>
        set({
          targets: { ...estimate, source: 'estimated', updatedAt: new Date().toISOString() },
        }),

      addFood: (date, slot, input) => {
        const current = get().days[date] ?? emptyDay(date);
        const result = addFoodToDay(current, slot, input);
        if (!result.ok) return result;
        set({ days: withDay(get().days, date, result.day) });
        return { ok: true };
      },

      updateFood: (date, foodId, input) => {
        const current = get().days[date] ?? emptyDay(date);
        const result = updateFoodInDay(current, foodId, input);
        if (!result.ok) return result;
        set({ days: withDay(get().days, date, result.day) });
        return { ok: true };
      },

      removeFood: (date, foodId) => {
        const current = get().days[date] ?? emptyDay(date);
        set({ days: withDay(get().days, date, removeFoodFromDay(current, foodId)) });
      },

      clearMeal: (date, slot) => {
        const current = get().days[date] ?? emptyDay(date);
        set({ days: withDay(get().days, date, clearMeal(current, slot)) });
      },

      setWater: (date, waterMl) => {
        const current = get().days[date] ?? emptyDay(date);
        set({ days: withDay(get().days, date, setDayWater(current, waterMl)) });
      },

      replace: ({ targets, days }) =>
        set({ targets: sanitizeTargets(targets), days: sanitizeDays(days) }),
    }),
    {
      name: NUTRITION_STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(createResilientStorage),
      partialize: (state) => ({ targets: state.targets, days: state.days }),
      migrate: (persisted, version) => {
        if (version < 1) {
          const legacy = persisted as { targets?: unknown; days?: unknown } | undefined;
          return { targets: sanitizeTargets(legacy?.targets), days: sanitizeDays(legacy?.days) };
        }
        if (!isRecord(persisted)) {
          quarantineRaw('nutrition', persisted);
          return { targets: null, days: {} };
        }
        return {
          targets: sanitizeTargets(persisted.targets),
          days: sanitizeDays(persisted.days),
        };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) quarantineRaw('nutrition', error);
        if (state) {
          state.targets = sanitizeTargets(state.targets);
          state.days = sanitizeDays(state.days);
        }
      },
    },
  ),
);

export const todayNutritionDate = () => toDateKey(new Date());
