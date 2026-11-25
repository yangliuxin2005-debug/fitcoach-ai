import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createResilientStorage } from '@/lib/storage';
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
import { isDateKey } from '@/domain/dateKey';

const STORAGE_KEY = 'fitpilot:training';
const SCHEMA_VERSION = 1;

interface TrainingStore {
  records: TrainingRecords;
  add: (date: string, input: NewSessionInput) => SessionResult;
  update: (date: string, sessionId: string, patch: SessionPatch) => SessionResult;
  remove: (date: string, sessionId: string) => SessionResult;
  removeByWorkout: (workoutId: string) => SessionResult;
  /** 导入备份时整表替换；结构不合法的记录直接丢弃，避免脏数据 */
  replace: (records: TrainingRecords) => void;
}

function sanitizeRecords(input: unknown): TrainingRecords {
  if (!input || typeof input !== 'object') return {};
  const records: TrainingRecords = {};

  for (const [date, record] of Object.entries(input as Record<string, unknown>)) {
    if (!isDateKey(date)) continue;
    if (!record || typeof record !== 'object') continue;
    const sessions = (record as { sessions?: unknown }).sessions;
    if (!Array.isArray(sessions)) continue;

    records[date] = {
      date,
      sessions: sessions.filter(
        (session): session is TrainingRecords[string]['sessions'][number] =>
          Boolean(
            session &&
              typeof session === 'object' &&
              typeof (session as { id?: unknown }).id === 'string' &&
              typeof (session as { completedAt?: unknown }).completedAt === 'string' &&
              ((session as { source?: unknown }).source === 'manual' ||
                (session as { source?: unknown }).source === 'workout-plan'),
          ),
      ),
    };
  }

  return records;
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

      removeByWorkout: (workoutId) => {
        const result = removeWorkoutSession(get().records, workoutId);
        if (result.ok) set({ records: result.records });
        return result;
      },

      replace: (records) => set({ records: sanitizeRecords(records) }),
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(createResilientStorage),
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
