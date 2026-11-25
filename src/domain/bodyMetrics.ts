/**
 * 身体指标领域模型：体重与围度。
 * 规则：同一天允许多次测量，趋势取「每天最后一次有效测量」。
 */
import { addDaysToKey, diffDays, isDateKey, toDateKey } from './dateKey';

export interface BodyMetricEntry {
  id: string;
  /** 本地日期 YYYY-MM-DD */
  date: string;
  /** 测量时间（ISO），同日多次测量用于排序 */
  recordedAt: string;
  weightKg?: number;
  bodyFatPct?: number;
  waistCm?: number;
  hipCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  note?: string;
}

export type BodyMetricKey =
  | 'weightKg'
  | 'bodyFatPct'
  | 'waistCm'
  | 'hipCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm';

export const METRIC_META: Record<BodyMetricKey, { label: string; unit: string; min: number; max: number }> = {
  weightKg: { label: '体重', unit: 'kg', min: 30, max: 250 },
  bodyFatPct: { label: '体脂率', unit: '%', min: 3, max: 60 },
  waistCm: { label: '腰围', unit: 'cm', min: 40, max: 200 },
  hipCm: { label: '臀围', unit: 'cm', min: 50, max: 200 },
  chestCm: { label: '胸围', unit: 'cm', min: 50, max: 200 },
  armCm: { label: '臂围', unit: 'cm', min: 15, max: 80 },
  thighCm: { label: '腿围', unit: 'cm', min: 25, max: 120 },
};

export const MEASUREMENT_KEYS: BodyMetricKey[] = ['waistCm', 'hipCm', 'chestCm', 'armCm', 'thighCm'];

export type MetricErrors = Partial<Record<'date' | BodyMetricKey, string>>;

export interface MetricInput {
  date: string;
  weightKg?: number;
  bodyFatPct?: number;
  waistCm?: number;
  hipCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  note?: string;
}

export type WeightRange = '7' | '30' | '90' | 'all';

export interface WeightPoint {
  date: string;
  value: number;
  recordedAt: string;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function validateMetricInput(input: MetricInput, now: Date = new Date()): MetricErrors {
  const errors: MetricErrors = {};

  if (!isDateKey(input.date)) errors.date = '请选择有效日期';
  else if (input.date > toDateKey(now)) errors.date = '不能记录未来日期';

  const hasAnyValue = (Object.keys(METRIC_META) as BodyMetricKey[]).some(
    (key) => typeof input[key] === 'number',
  );
  if (!hasAnyValue) errors.weightKg = '至少填写一项指标';

  for (const key of Object.keys(METRIC_META) as BodyMetricKey[]) {
    const value = input[key];
    if (value === undefined) continue;
    const meta = METRIC_META[key];
    if (!Number.isFinite(value) || value < meta.min || value > meta.max) {
      errors[key] = `${meta.label}应在 ${meta.min}–${meta.max} ${meta.unit} 之间`;
    }
  }

  return errors;
}

export function createMetricEntry(input: MetricInput, now: Date = new Date()): BodyMetricEntry {
  const entry: BodyMetricEntry = {
    id: makeId(),
    /* 记录时间取当前时钟，日期由用户选择 */
    recordedAt: now.toISOString(),
    date: input.date,
  };

  for (const key of Object.keys(METRIC_META) as BodyMetricKey[]) {
    const value = input[key];
    if (typeof value === 'number' && Number.isFinite(value)) entry[key] = value;
  }
  if (input.note?.trim()) entry.note = input.note.trim();
  return entry;
}

export function addMetricEntry(
  entries: BodyMetricEntry[],
  input: MetricInput,
  now: Date = new Date(),
): { ok: true; entries: BodyMetricEntry[]; entry: BodyMetricEntry } | { ok: false; errors: MetricErrors } {
  const errors = validateMetricInput(input, now);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const entry = createMetricEntry(input, now);
  return { ok: true, entries: sortEntries([...entries, entry]), entry };
}

export function updateMetricEntry(
  entries: BodyMetricEntry[],
  id: string,
  input: MetricInput,
  now: Date = new Date(),
): { ok: true; entries: BodyMetricEntry[] } | { ok: false; errors: MetricErrors } {
  const errors = validateMetricInput(input, now);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const target = entries.find((entry) => entry.id === id);
  if (!target) return { ok: false, errors: { date: '记录不存在' } };

  const next: BodyMetricEntry = {
    id,
    date: input.date,
    recordedAt: target.recordedAt,
  };
  for (const key of Object.keys(METRIC_META) as BodyMetricKey[]) {
    const value = input[key];
    if (typeof value === 'number' && Number.isFinite(value)) next[key] = value;
  }
  if (input.note?.trim()) next.note = input.note.trim();

  return {
    ok: true,
    entries: sortEntries(entries.map((entry) => (entry.id === id ? next : entry))),
  };
}

export function removeMetricEntry(entries: BodyMetricEntry[], id: string): BodyMetricEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

/** 日期升序；同日按测量时间升序 */
export function sortEntries(entries: BodyMetricEntry[]): BodyMetricEntry[] {
  return [...entries].sort((a, b) =>
    a.date === b.date ? a.recordedAt.localeCompare(b.recordedAt) : a.date.localeCompare(b.date),
  );
}

/** 每天的「最后一次有效体重」——趋势与当前体重都用这个口径 */
export function dailyLatestWeights(entries: BodyMetricEntry[]): WeightPoint[] {
  const byDate = new Map<string, BodyMetricEntry>();

  for (const entry of entries) {
    if (typeof entry.weightKg !== 'number') continue;
    const current = byDate.get(entry.date);
    if (!current || entry.recordedAt >= current.recordedAt) byDate.set(entry.date, entry);
  }

  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => ({ date: entry.date, value: entry.weightKg as number, recordedAt: entry.recordedAt }));
}

export function latestWeight(entries: BodyMetricEntry[]): WeightPoint | null {
  const points = dailyLatestWeights(entries);
  return points.length > 0 ? points[points.length - 1] : null;
}

function cutoffDate(range: WeightRange, now: Date): string | null {
  if (range === 'all') return null;
  const days = Number(range);
  return addDaysToKey(toDateKey(now), -(days - 1));
}

export function filterByRange(points: WeightPoint[], range: WeightRange, now: Date = new Date()): WeightPoint[] {
  const cutoff = cutoffDate(range, now);
  if (!cutoff) return points;
  return points.filter((point) => point.date >= cutoff);
}

export interface WeightTrendPoint extends WeightPoint {
  /** 含当日在内的 7 日均值；点数不足 3 时为 null（不编造均线） */
  average: number | null;
}

export function withSevenDayAverage(points: WeightPoint[]): WeightTrendPoint[] {
  return points.map((point, index) => {
    const from = addDaysToKey(point.date, -6);
    const window = points.slice(0, index + 1).filter((item) => item.date >= from);
    const average =
      window.length >= 3
        ? Number((window.reduce((sum, item) => sum + item.value, 0) / window.length).toFixed(2))
        : null;
    return { ...point, average };
  });
}

/** 区间内的变化量（首尾差），不足以判断时返回 null */
export function weightChange(points: WeightPoint[]): number | null {
  if (points.length < 2) return null;
  return Number((points[points.length - 1].value - points[0].value).toFixed(1));
}

/** 最近 N 天内首尾差（窗口内至少 2 个点才有意义） */
export function changeSinceDays(entries: BodyMetricEntry[], days: number, now: Date = new Date()): number | null {
  const points = dailyLatestWeights(entries);
  const cutoff = addDaysToKey(toDateKey(now), -(days - 1));
  return weightChange(points.filter((point) => point.date >= cutoff));
}

export interface MeasurementRow {
  key: BodyMetricKey;
  label: string;
  unit: string;
  value: number;
  delta: number | null;
}

/** 每项围度取最新一次测量，并给出与上一次的差值 */
export function latestMeasurements(entries: BodyMetricEntry[]): MeasurementRow[] {
  const sorted = sortEntries(entries);

  return MEASUREMENT_KEYS.map((key) => {
    const meta = METRIC_META[key];
    const withValue = sorted.filter((entry) => typeof entry[key] === 'number');
    const latest = withValue[withValue.length - 1];
    const previous = withValue[withValue.length - 2];

    return {
      key,
      label: meta.label,
      unit: meta.unit,
      value: latest ? (latest[key] as number) : Number.NaN,
      delta:
        latest && previous
          ? Number(((latest[key] as number) - (previous[key] as number)).toFixed(1))
          : null,
    };
  }).filter((row) => Number.isFinite(row.value));
}

export function entryCount(entries: BodyMetricEntry[]): number {
  return entries.length;
}

/** 供测试与调试：两天之差 */
export { diffDays };
