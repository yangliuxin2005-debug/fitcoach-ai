import { addDays, startOfDay } from 'date-fns';
import type { MeasurementMock, PointMock } from './types';

const today = startOfDay(new Date());

/** 30 天体重，趋势为增肌期缓慢上行（+0.8 kg / 月） */
const weightValues = [
  71.6, 71.55, 71.7, 71.65, 71.5, 71.6, 71.75, 71.7, 71.8, 71.75, 71.9, 71.85, 71.8, 71.95, 72.0,
  71.9, 72.0, 72.1, 72.05, 72.15, 72.1, 72.2, 72.25, 72.15, 72.3, 72.2, 72.35, 72.3, 72.35, 72.4,
];

export const weightSeries: PointMock[] = weightValues.map((kg, i) => ({
  date: addDays(today, i - (weightValues.length - 1)),
  value: kg,
}));

export const volumeSeries = [
  { label: '第 1 周', kg: 12840 },
  { label: '第 2 周', kg: 13620 },
  { label: '第 3 周', kg: 14180 },
  { label: '第 4 周', kg: 14960 },
];

export const adherence = {
  sessionsDone: 3,
  sessionsPlanned: 4,
  caloriesPct: 86,
  proteinPct: 74,
  waterPct: 62,
  monthlyDone: 12,
  monthlyTarget: 16,
};

export const measurements: MeasurementMock[] = [
  { label: '胸围', value: 104.5, unit: 'cm', delta: 0.8 },
  { label: '腰围', value: 78.6, unit: 'cm', delta: -0.4 },
  { label: '臀围', value: 96.2, unit: 'cm', delta: 0.3 },
  { label: '左上臂', value: 36.4, unit: 'cm', delta: 0.6 },
  { label: '大腿', value: 57.8, unit: 'cm', delta: 0.5 },
];

export const progressSummary = {
  weightNow: 72.4,
  weightChange30d: 0.8,
  weightChangePct: 1.1,
  bodyFatPct: 15.8,
  avgSessionMinutes: 54,
  avgRpe: 7.3,
};
