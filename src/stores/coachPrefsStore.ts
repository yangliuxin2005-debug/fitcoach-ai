import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  CONTEXT_CATEGORIES,
  type ContextCategory,
} from '@/domain/aiContext';
import { STORAGE_PREFIX, createResilientStorage, isRecord, quarantineRaw } from '@/lib/storage';

export const COACH_STORAGE_KEY = `${STORAGE_PREFIX}:coach`;
const SCHEMA_VERSION = 1;

const VALID = new Set<string>(CONTEXT_CATEGORIES.map((item) => item.key));

export interface CoachPreferences {
  savedCategories: ContextCategory[];
  remember: boolean;
  consentAt: string | null;
}

function sanitize(input: unknown): CoachPreferences {
  if (!isRecord(input)) return { savedCategories: [], remember: false, consentAt: null };

  const savedCategories = Array.isArray(input.savedCategories)
    ? (input.savedCategories.filter(
        (item): item is ContextCategory => typeof item === 'string' && VALID.has(item),
      ) as ContextCategory[])
    : [];

  return {
    savedCategories: [...new Set(savedCategories)],
    remember: input.remember === true,
    consentAt: typeof input.consentAt === 'string' ? input.consentAt : null,
  };
}

interface CoachPrefsStore extends CoachPreferences {
  /** 用户主动勾选「记住我的选择」后才写入 */
  persistPreferences: (categories: ContextCategory[]) => void;
  forgetPreferences: () => void;
  acceptConsent: () => void;
  reset: () => void;
}

export const useCoachPrefsStore = create<CoachPrefsStore>()(
  persist(
    (set) => ({
      savedCategories: [],
      remember: false,
      consentAt: null,

      persistPreferences: (categories) =>
        set({ savedCategories: [...new Set(categories)], remember: true }),

      forgetPreferences: () => set({ savedCategories: [], remember: false }),

      acceptConsent: () => set({ consentAt: new Date().toISOString() }),

      reset: () => set({ savedCategories: [], remember: false, consentAt: null }),
    }),
    {
      name: COACH_STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(createResilientStorage),
      partialize: (state) => ({
        savedCategories: state.savedCategories,
        remember: state.remember,
        consentAt: state.consentAt,
      }),
      migrate: (persisted, version) => {
        if (version < 1) return sanitize(persisted);
        if (!isRecord(persisted)) {
          quarantineRaw('coach', persisted);
          return { savedCategories: [], remember: false, consentAt: null };
        }
        return sanitize(persisted);
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) quarantineRaw('coach', error);
        if (state) Object.assign(state, sanitize(state));
      },
    },
  ),
);
