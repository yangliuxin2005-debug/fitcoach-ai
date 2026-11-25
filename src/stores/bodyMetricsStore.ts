import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  addMetricEntry,
  removeMetricEntry,
  sortEntries,
  updateMetricEntry,
  type BodyMetricEntry,
  type MetricErrors,
  type MetricInput,
} from '@/domain/bodyMetrics';
import { isDateKey } from '@/domain/dateKey';
import { STORAGE_PREFIX, createResilientStorage, isRecord, quarantineRaw } from '@/lib/storage';

export const METRICS_STORAGE_KEY = `${STORAGE_PREFIX}:metrics`;
const SCHEMA_VERSION = 1;

const NUMERIC_FIELDS = [
  'weightKg',
  'bodyFatPct',
  'waistCm',
  'hipCm',
  'chestCm',
  'armCm',
  'thighCm',
] as const;

export function sanitizeEntries(input: unknown): BodyMetricEntry[] {
  if (!Array.isArray(input)) return [];

  const entries: BodyMetricEntry[] = [];
  for (const item of input) {
    if (!isRecord(item)) continue;
    const { id, date, recordedAt } = item;
    if (typeof id !== 'string' || !isDateKey(date) || typeof recordedAt !== 'string') continue;

    const entry: BodyMetricEntry = { id, date, recordedAt };
    for (const field of NUMERIC_FIELDS) {
      const value = item[field];
      if (typeof value === 'number' && Number.isFinite(value)) entry[field] = value;
    }
    if (typeof item.note === 'string' && item.note.trim()) entry.note = item.note.trim();
    entries.push(entry);
  }
  return sortEntries(entries);
}

type Result =
  | { ok: true; entry?: BodyMetricEntry }
  | { ok: false; errors: MetricErrors };

interface BodyMetricsStore {
  entries: BodyMetricEntry[];
  add: (input: MetricInput) => Result;
  update: (id: string, input: MetricInput) => Result;
  remove: (id: string) => void;
  replace: (entries: BodyMetricEntry[]) => void;
}

export const useBodyMetricsStore = create<BodyMetricsStore>()(
  persist(
    (set, get) => ({
      entries: [],

      add: (input) => {
        const result = addMetricEntry(get().entries, input);
        if (!result.ok) return result;
        set({ entries: result.entries });
        return { ok: true, entry: result.entry };
      },

      update: (id, input) => {
        const result = updateMetricEntry(get().entries, id, input);
        if (!result.ok) return result;
        set({ entries: result.entries });
        return { ok: true };
      },

      remove: (id) => set({ entries: removeMetricEntry(get().entries, id) }),

      replace: (entries) => set({ entries: sanitizeEntries(entries) }),
    }),
    {
      name: METRICS_STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(createResilientStorage),
      partialize: (state) => ({ entries: state.entries }),
      migrate: (persisted, version) => {
        if (version < 1) return { entries: sanitizeEntries((persisted as { entries?: unknown })?.entries) };
        if (!isRecord(persisted) || !Array.isArray(persisted.entries)) {
          quarantineRaw('metrics', persisted);
          return { entries: [] };
        }
        return { entries: sanitizeEntries(persisted.entries) };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) quarantineRaw('metrics', error);
        if (state) state.entries = sanitizeEntries(state.entries);
      },
    },
  ),
);
