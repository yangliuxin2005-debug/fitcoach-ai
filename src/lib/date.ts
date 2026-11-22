import { addDays, format, startOfWeek } from 'date-fns';
import { zhCN } from 'date-fns/locale';

export const WEEKDAY_CN = ['一', '二', '三', '四', '五', '六', '日'] as const;

/** 周一为一周起点 */
export function mondayOf(date: Date = new Date()) {
  return startOfWeek(date, { weekStartsOn: 1 });
}

export function dateOfWeekday(index: number, base: Date = new Date()) {
  return addDays(mondayOf(base), index);
}

/** 0 = 周一 … 6 = 周日 */
export function todayIndex(date: Date = new Date()) {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
}

export function formatCN(date: Date, pattern: string) {
  return format(date, pattern, { locale: zhCN });
}

export function formatMonthDay(date: Date) {
  return formatCN(date, 'M月d日');
}

export function formatFullDate(date: Date) {
  return `${formatCN(date, 'M月d日')} ${formatCN(date, 'EEEE')}`;
}
