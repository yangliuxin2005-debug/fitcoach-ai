import { describe, expect, it } from 'vitest';
import { BACKUP_VERSION, buildBackup, summarizeBackup, validateBackup } from '@/domain/backup';
import { emptyProfile } from '@/domain/profile';
import type { BodyMetricEntry } from '@/domain/bodyMetrics';
import type { DayLog, NutritionTargets } from '@/domain/nutrition';
import type { TrainingRecords } from '@/domain/training';

const NOW = new Date(2026, 10, 25, 12, 0, 0);

const entries: BodyMetricEntry[] = [
  { id: 'm1', date: '2026-11-24', recordedAt: '2026-11-24T07:00:00Z', weightKg: 72.4 },
];

const targets: NutritionTargets = {
  kcal: 2400,
  proteinG: 150,
  carbsG: 260,
  fatG: 70,
  waterMl: 2800,
  source: 'manual',
  updatedAt: '2026-11-25T08:00:00Z',
};

const days: Record<string, DayLog> = {
  '2026-11-25': {
    date: '2026-11-25',
    waterMl: 1000,
    meals: [
      {
        id: 'meal-breakfast',
        slot: 'breakfast',
        items: [
          {
            id: 'f1',
            name: '燕麦',
            amount: 60,
            unit: 'g',
            kcal: 220,
            proteinG: 8,
            carbsG: 38,
            fatG: 4,
            loggedAt: '2026-11-25T08:00:00Z',
          },
        ],
      },
    ],
  },
};

const records: TrainingRecords = {
  '2026-11-25': {
    date: '2026-11-25',
    sessions: [
      {
        id: 's1',
        source: 'workout-plan',
        workoutId: 'plan-2026-11-25-2',
        activityType: 'strength',
        durationMinutes: 55,
        completedAt: '2026-11-25T19:00:00Z',
      },
    ],
  },
};

const valid = buildBackup({
  profile: { ...emptyProfile, name: '林岸', age: 28, heightCm: 178 },
  entries,
  targets,
  days,
  records,
  now: NOW,
});

describe('数据包构建与摘要', () => {
  it('包含必需字段与版本', () => {
    expect(valid.application).toBe('fitpilot-ai');
    expect(valid.schemaVersion).toBe(BACKUP_VERSION);
    expect(valid.exportedAt).toBe(NOW.toISOString());
  });

  it('摘要统计与内容一致', () => {
    const summary = summarizeBackup(valid);
    expect(summary.hasProfile).toBe(true);
    expect(summary.metricEntries).toBe(1);
    expect(summary.nutritionDays).toBe(1);
    expect(summary.nutritionItems).toBe(1);
    expect(summary.trainingDays).toBe(1);
    expect(summary.trainingSessions).toBe(1);
  });
});

describe('数据包校验', () => {
  it('合法数据包通过', () => {
    const result = validateBackup(JSON.parse(JSON.stringify(valid)));
    expect(result.ok).toBe(true);
  });

  it('拒绝非对象与错误应用标识', () => {
    expect(validateBackup('nope').ok).toBe(false);
    const wrongApp = { ...valid, application: 'other-app' };
    const result = validateBackup(wrongApp);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('FitPilot');
  });

  it('拒绝缺失分区', () => {
    const result = validateBackup({ ...valid, training: undefined });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join()).toContain('训练记录');
  });

  it('拒绝过高的 schemaVersion', () => {
    const result = validateBackup({ ...valid, schemaVersion: BACKUP_VERSION + 1 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join()).toContain('高于当前支持');
  });

  it('拒绝非法日期键与非法场次来源', () => {
    const badDate = validateBackup({
      ...valid,
      training: { records: { '2026-13-01': { date: '2026-13-01', sessions: [] } } },
    });
    expect(badDate.ok).toBe(false);

    const badSource = validateBackup({
      ...valid,
      training: {
        records: {
          '2026-11-25': {
            date: '2026-11-25',
            sessions: [{ id: 'x', completedAt: '2026-11-25T10:00:00Z', source: 'hacked' }],
          },
        },
      },
    });
    expect(badSource.ok).toBe(false);
  });
});
