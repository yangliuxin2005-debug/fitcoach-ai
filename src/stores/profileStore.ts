import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  emptyProfile,
  validateProfile,
  type Profile,
  type ProfileErrors,
} from '@/domain/profile';
import { STORAGE_PREFIX, createResilientStorage, isRecord, quarantineRaw } from '@/lib/storage';

export const PROFILE_STORAGE_KEY = `${STORAGE_PREFIX}:profile`;
const SCHEMA_VERSION = 1;

const asString = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const asNumberOrNull = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const asStringArray = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** 把任意持久化数据洗成合法 Profile：未知字段丢弃，缺失字段回退默认值 */
export function sanitizeProfile(input: unknown): Profile {
  if (!isRecord(input)) return { ...emptyProfile };

  const goal = input.goal;
  const level = input.level;
  const sex = input.sex;
  const activityLevel = input.activityLevel;
  const diet = input.diet;

  return {
    name: asString(input.name),
    age: asNumberOrNull(input.age),
    sex: sex === 'male' || sex === 'female' || sex === 'unspecified' ? sex : 'unspecified',
    heightCm: asNumberOrNull(input.heightCm),
    goal:
      goal === 'fat_loss' ||
      goal === 'muscle_gain' ||
      goal === 'recomp' ||
      goal === 'strength' ||
      goal === 'endurance' ||
      goal === 'health'
        ? goal
        : 'muscle_gain',
    level: level === 'beginner' || level === 'intermediate' || level === 'advanced' ? level : 'beginner',
    activityLevel:
      activityLevel === 'sedentary' || activityLevel === 'light' || activityLevel === 'moderate' || activityLevel === 'high'
        ? activityLevel
        : 'moderate',
    daysPerWeek: typeof input.daysPerWeek === 'number' && input.daysPerWeek >= 1 && input.daysPerWeek <= 7 ? input.daysPerWeek : 3,
    minutesPerSession:
      typeof input.minutesPerSession === 'number' && input.minutesPerSession >= 10 && input.minutesPerSession <= 180
        ? input.minutesPerSession
        : 60,
    equipment: asStringArray(input.equipment),
    diet:
      diet === 'none' ||
      diet === 'vegetarian' ||
      diet === 'vegan' ||
      diet === 'halal' ||
      diet === 'lactose_free' ||
      diet === 'gluten_free'
        ? diet
        : 'none',
    dailyBudget:
      typeof input.dailyBudget === 'number' && Number.isFinite(input.dailyBudget) && input.dailyBudget >= 0
        ? input.dailyBudget
        : null,
    allergies: asStringArray(input.allergies),
    dislikes: asStringArray(input.dislikes),
    limitations: asStringArray(input.limitations),
    updatedAt: asString(input.updatedAt) || null,
  };
}

interface ProfileStore {
  profile: Profile;
  save: (next: Profile) => { ok: true } | { ok: false; errors: ProfileErrors };
  replace: (next: Profile) => void;
  reset: () => void;
}

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set) => ({
      profile: { ...emptyProfile },

      save: (next) => {
        const errors = validateProfile(next);
        if (Object.keys(errors).length > 0) return { ok: false, errors };
        set({ profile: { ...next, updatedAt: new Date().toISOString() } });
        return { ok: true };
      },

      replace: (next) => set({ profile: { ...next, updatedAt: new Date().toISOString() } }),

      reset: () => set({ profile: { ...emptyProfile, updatedAt: new Date().toISOString() } }),
    }),
    {
      name: PROFILE_STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(createResilientStorage),
      partialize: (state) => ({ profile: state.profile }),
      migrate: (persisted, version) => {
        /* v1 为首个持久化版本；用 sanitize 兜住未知结构与字段漂移 */
        if (version < 1) {
          const legacy = persisted as { profile?: unknown } | undefined;
          return { profile: sanitizeProfile(legacy?.profile ?? persisted) };
        }
        if (!isRecord(persisted) || !isRecord(persisted.profile)) {
          quarantineRaw('profile', persisted);
          return { profile: { ...emptyProfile } };
        }
        return { profile: sanitizeProfile(persisted.profile) };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) quarantineRaw('profile', error);
        if (state) state.profile = sanitizeProfile(state.profile);
      },
    },
  ),
);
