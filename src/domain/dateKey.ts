/**
 * 本地日期键工具（YYYY-MM-DD）。
 * 全部使用本地时区，禁止 toISOString().slice(0,10)（会因 UTC 偏移错一天）。
 */

const pad = (value: number) => String(value).padStart(2, '0');

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function isFutureDate(key: string, now: Date = new Date()): boolean {
  return key > todayKey(now);
}

export function addDaysToKey(key: string, days: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** 两个日期键相差的天数（b - a） */
export function diffDays(a: string, b: string): number {
  const start = parseDateKey(a).getTime();
  const end = parseDateKey(b).getTime();
  return Math.round((end - start) / 86400000);
}

/** 校验真实存在的本地日期（拒绝 2026-13-01、2026-02-30 这类值） */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
