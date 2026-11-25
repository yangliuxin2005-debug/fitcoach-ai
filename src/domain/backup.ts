/**
 * 数据包：导出 / 校验 / 摘要。
 * 原则：先完整校验，再一次性应用；任何一步失败都不改动现有数据。
 */
import { isDateKey } from './dateKey';
import type { Profile } from './profile';
import type { BodyMetricEntry } from './bodyMetrics';
import type { DayLog, NutritionTargets } from './nutrition';
import type { TrainingRecords } from './training';
import type { WorkoutPlan } from './workoutPlan';
import { isRecord } from '@/lib/storage';

export const BACKUP_APPLICATION = 'fitpilot-ai';
export const BACKUP_VERSION = 1;

export interface BackupPackage {
  application: typeof BACKUP_APPLICATION;
  schemaVersion: number;
  exportedAt: string;
  profile: Profile | null;
  bodyMetrics: { entries: BodyMetricEntry[] };
  nutrition: { targets: NutritionTargets | null; days: Record<string, DayLog> };
  training: { records: TrainingRecords };
  /** Phase 2C 起加入；旧数据包没有该字段时保持现有计划不动 */
  workoutPlans?: WorkoutPlan[];
}

export interface BackupSummary {
  application: string;
  schemaVersion: number;
  exportedAt: string;
  hasProfile: boolean;
  metricEntries: number;
  nutritionDays: number;
  nutritionItems: number;
  trainingDays: number;
  trainingSessions: number;
  workoutPlans: number;
}

export function buildBackup(input: {
  profile: Profile | null;
  entries: BodyMetricEntry[];
  targets: NutritionTargets | null;
  days: Record<string, DayLog>;
  records: TrainingRecords;
  plans?: WorkoutPlan[];
  now?: Date;
}): BackupPackage {
  return {
    application: BACKUP_APPLICATION,
    schemaVersion: BACKUP_VERSION,
    exportedAt: (input.now ?? new Date()).toISOString(),
    profile: input.profile,
    bodyMetrics: { entries: [...input.entries] },
    nutrition: { targets: input.targets, days: { ...input.days } },
    training: { records: { ...input.records } },
    workoutPlans: [...(input.plans ?? [])],
  };
}

export function summarizeBackup(data: BackupPackage): BackupSummary {
  const nutritionDays = Object.keys(data.nutrition?.days ?? {}).length;
  const nutritionItems = Object.values(data.nutrition?.days ?? {}).reduce(
    (sum, day) => sum + (day?.meals ?? []).reduce((inner, meal) => inner + meal.items.length, 0),
    0,
  );
  const trainingDays = Object.keys(data.training?.records ?? {}).length;
  const trainingSessions = Object.values(data.training?.records ?? {}).reduce(
    (sum, record) => sum + (record?.sessions?.length ?? 0),
    0,
  );

  return {
    application: data.application,
    schemaVersion: data.schemaVersion,
    exportedAt: data.exportedAt,
    hasProfile: Boolean(data.profile),
    metricEntries: data.bodyMetrics?.entries?.length ?? 0,
    nutritionDays,
    nutritionItems,
    trainingDays,
    trainingSessions,
    workoutPlans: data.workoutPlans?.length ?? 0,
  };
}

export type BackupValidation =
  | { ok: true; data: BackupPackage; summary: BackupSummary }
  | { ok: false; errors: string[] };

/** 训练记录的结构校验：日期键合法、场次字段齐全 */
function validateTrainingSection(input: unknown, errors: string[]): boolean {
  if (!isRecord(input) || !isRecord(input.records)) {
    errors.push('缺少训练记录（training.records）');
    return false;
  }

  for (const [date, record] of Object.entries(input.records)) {
    if (!isDateKey(date)) {
      errors.push(`训练记录日期格式错误：${date}`);
      return false;
    }
    if (!isRecord(record) || !Array.isArray(record.sessions)) {
      errors.push(`训练记录结构错误：${date}`);
      return false;
    }
    for (const session of record.sessions) {
      if (!isRecord(session) || typeof session.id !== 'string' || typeof session.completedAt !== 'string') {
        errors.push(`训练场次结构错误：${date}`);
        return false;
      }
      if (session.source !== 'manual' && session.source !== 'workout-plan') {
        errors.push(`训练场次来源非法：${date}`);
        return false;
      }
    }
  }
  return true;
}

function validateMetricsSection(input: unknown, errors: string[]): boolean {
  if (!isRecord(input) || !Array.isArray(input.entries)) {
    errors.push('缺少身体数据（bodyMetrics.entries）');
    return false;
  }
  for (const entry of input.entries) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !isDateKey(entry.date)) {
      errors.push('身体数据存在结构非法的记录');
      return false;
    }
  }
  return true;
}

function validateNutritionSection(input: unknown, errors: string[]): boolean {
  if (!isRecord(input)) {
    errors.push('缺少饮食数据（nutrition）');
    return false;
  }
  if (input.targets !== null && !isRecord(input.targets)) {
    errors.push('饮食目标结构非法');
    return false;
  }
  if (!isRecord(input.days)) {
    errors.push('缺少饮食记录（nutrition.days）');
    return false;
  }
  for (const [date, day] of Object.entries(input.days)) {
    if (!isDateKey(date)) {
      errors.push(`饮食记录日期格式错误：${date}`);
      return false;
    }
    if (!isRecord(day) || !Array.isArray(day.meals)) {
      errors.push(`饮食记录结构错误：${date}`);
      return false;
    }
  }
  return true;
}

export function validateBackup(raw: unknown): BackupValidation {
  const errors: string[] = [];

  if (!isRecord(raw)) return { ok: false, errors: ['文件内容不是 JSON 对象'] };

  if (raw.application !== BACKUP_APPLICATION) {
    errors.push('这不是 FitPilot AI 导出的数据文件');
  }

  if (typeof raw.schemaVersion !== 'number' || !Number.isInteger(raw.schemaVersion)) {
    errors.push('缺少有效的 schemaVersion');
  } else if (raw.schemaVersion > BACKUP_VERSION) {
    errors.push(
      `数据版本 ${raw.schemaVersion} 高于当前支持的 ${BACKUP_VERSION}，请升级应用后再导入`,
    );
  } else if (raw.schemaVersion < 1) {
    errors.push(`数据版本 ${raw.schemaVersion} 过旧，无法安全迁移`);
  }

  if (typeof raw.exportedAt !== 'string') errors.push('缺少导出时间 exportedAt');

  if (raw.profile !== null && !isRecord(raw.profile)) {
    errors.push('个人档案结构非法');
  }

  validateMetricsSection(raw.bodyMetrics, errors);
  validateNutritionSection(raw.nutrition, errors);
  validateTrainingSection(raw.training, errors);

  if (raw.workoutPlans !== undefined) {
    if (!Array.isArray(raw.workoutPlans)) {
      errors.push('训练计划数据格式非法（workoutPlans 应为数组）');
    } else {
      for (const plan of raw.workoutPlans) {
        if (
          !isRecord(plan) ||
          typeof plan.id !== 'string' ||
          typeof plan.version !== 'number' ||
          !isDateKey(plan.effectiveFrom)
        ) {
          errors.push('训练计划数据存在结构非法项');
          break;
        }
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const data = raw as unknown as BackupPackage;
  return { ok: true, data, summary: summarizeBackup(data) };
}

export function backupFileName(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `fitpilot-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
    now.getHours(),
  )}${pad(now.getMinutes())}.json`;
}
