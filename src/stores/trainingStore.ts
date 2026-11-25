import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  addSession,
  removeSession,
  removeWorkoutSession,
  updateSession,
  type NewSessionInput,
  type SessionPatch,
  type SessionResult,
  type TrainingRecords,
} from '@/domain/training';

const STORAGE_KEY = 'fitpilot:training';
const SCHEMA_VERSION = 1;

interface TrainingStore {
  records: TrainingRecords;
  add: (date: string, input: NewSessionInput) => SessionResult;
  update: (date: string, sessionId: string, patch: SessionPatch) => SessionResult;
  remove: (date: string, sessionId: string) => SessionResult;
  removeByWorkout: (date: string, workoutId: string) => SessionResult;
}

export const useTrainingStore = create<TrainingStore>()(
  persist(
    (set, get) => ({
      records: {},

      add: (date, input) => {
        const result = addSession(get().records, date, input);
        if (result.ok) set({ records: result.records });
        return result;
      },

      update: (date, sessionId, patch) => {
        const result = updateSession(get().records, date, sessionId, patch);
        if (result.ok) set({ records: result.records });
        return result;
      },

      remove: (date, sessionId) => {
        const result = removeSession(get().records, date, sessionId);
        if (result.ok) set({ records: result.records });
        return result;
      },

      removeByWorkout: (date, workoutId) => {
        const result = removeWorkoutSession(get().records, date, workoutId);
        if (result.ok) set({ records: result.records });
        return result;
      },
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      partialize: (state) => ({ records: state.records }),
      migrate: (persisted, version) => {
        /* v1 是首个持久化版本；未来在这里按 version 逐级升级。
           任何无法识别的结构都回退到空记录，避免脏数据让页面崩溃。 */
        if (version < 1) return { records: {} };
        const state = persisted as { records?: TrainingRecords } | undefined;
        return { records: state?.records ?? {} };
      },
    },
  ),
);

export const TRAINING_STORAGE_KEY = STORAGE_KEY;
