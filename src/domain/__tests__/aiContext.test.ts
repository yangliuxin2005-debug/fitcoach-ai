import { describe, expect, it } from 'vitest';
import { buildAIContext, describeCategories, type ContextCategory } from '@/domain/aiContext';
import { emptyProfile, type Profile } from '@/domain/profile';
import { generateWorkoutPlan } from '@/domain/workoutPlan';
import type { TrainingRecords } from '@/domain/training';
import type { BodyMetricEntry } from '@/domain/bodyMetrics';
import type { DayLog, NutritionTargets } from '@/domain/nutrition';

const NOW = new Date(2026, 10, 25, 10, 0, 0); // 2026-11-25 周三

const profile: Profile = {
  ...emptyProfile,
  name: '林岸',
  age: 28,
  sex: 'male',
  heightCm: 178,
  goal: 'muscle_gain',
  level: 'intermediate',
  activityLevel: 'moderate',
  daysPerWeek: 4,
  minutesPerSession: 60,
  equipment: ['哑铃', '杠铃'],
  diet: 'none',
  dailyBudget: 80,
  allergies: ['花生'],
  dislikes: ['香菜'],
  limitations: ['膝'],
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const plan = generateWorkoutPlan({
  profile,
  weightKg: 72.4,
  now: NOW,
  effectiveFrom: '2026-11-23',
  version: 2,
});

const records: TrainingRecords = {
  '2026-11-01': {
    date: '2026-11-01',
    sessions: [{ id: 's1', source: 'manual', activityType: 'run', durationMinutes: 30, completedAt: '2026-11-01T09:00:00.000Z' }],
  },
  '2026-11-20': {
    date: '2026-11-20',
    sessions: [{ id: 's2', source: 'manual', activityType: 'strength', durationMinutes: 40, completedAt: '2026-11-20T09:00:00.000Z' }],
  },
  '2026-11-24': {
    date: '2026-11-24',
    sessions: [
      { id: 's3', source: 'workout-plan', workoutId: 'plan-2026-11-24-1', activityType: 'strength', completedAt: '2026-11-24T09:00:00.000Z' },
      { id: 's4', source: 'manual', activityType: 'run', durationMinutes: 20, completedAt: '2026-11-24T18:00:00.000Z' },
    ],
  },
};

const metrics: BodyMetricEntry[] = [
  { id: 'm1', date: '2026-11-01', recordedAt: '2026-11-01T07:00:00.000Z', weightKg: 74 },
  { id: 'm2', date: '2026-11-15', recordedAt: '2026-11-15T07:00:00.000Z', weightKg: 73, bodyFatPct: 18.5 },
  { id: 'm3', date: '2026-11-24', recordedAt: '2026-11-24T07:00:00.000Z', weightKg: 72.4, waistCm: 80 },
];

const targets: NutritionTargets = {
  kcal: 2400,
  proteinG: 150,
  carbsG: 260,
  fatG: 70,
  waterMl: 2800,
  source: 'manual',
  updatedAt: '2026-11-20T00:00:00.000Z',
};

const days: Record<string, DayLog> = {
  '2026-11-24': {
    date: '2026-11-24',
    waterMl: 500,
    meals: [
      {
        id: 'meal-breakfast',
        slot: 'breakfast',
        items: [
          { id: 'f1', name: '燕麦', amount: 60, unit: 'g', kcal: 600, proteinG: 30, carbsG: 40, fatG: 10, loggedAt: '2026-11-24T08:00:00.000Z' },
        ],
      },
    ],
  },
  '2026-11-25': {
    date: '2026-11-25',
    waterMl: 250,
    meals: [
      {
        id: 'meal-lunch',
        slot: 'lunch',
        items: [
          { id: 'f2', name: '鸡胸肉', amount: 150, unit: 'g', kcal: 400, proteinG: 20, carbsG: 5, fatG: 5, loggedAt: '2026-11-25T12:00:00.000Z' },
        ],
      },
    ],
  },
};

function build(categories: ContextCategory[]) {
  return buildAIContext({
    profile,
    plans: [plan],
    records,
    metrics,
    targets,
    days,
    categories,
    now: NOW,
  });
}

describe('上下文授权边界', () => {
  it('默认不附带任何数据', () => {
    const { context, summary } = build([]);
    expect(context).toEqual({});
    expect(summary).toHaveLength(0);
    expect(JSON.stringify(context)).not.toContain('林岸');
  });

  it('只授权档案时不包含训练、身体、饮食、限制', () => {
    const { context } = build(['profile']);
    expect(context.profile).toBeDefined();
    expect(context.training).toBeUndefined();
    expect(context.metrics).toBeUndefined();
    expect(context.nutrition).toBeUndefined();
    expect(context.limitations).toBeUndefined();
  });

  it('只授权训练时不包含饮食与档案', () => {
    const { context } = build(['training']);
    expect(context.training).toBeDefined();
    expect(context.nutrition).toBeUndefined();
    expect(context.profile).toBeUndefined();
  });

  it('只授权身体数据时不包含档案自由文本', () => {
    const { context } = build(['metrics']);
    expect(context.metrics?.latestWeightKg).toBe(72.4);
    expect(context.profile).toBeUndefined();
    const json = JSON.stringify(context);
    expect(json).not.toContain('林岸');
    expect(json).not.toContain('香菜');
    expect(json).not.toContain('花生');
  });

  it('运动限制必须单独授权', () => {
    expect(build(['profile']).context.limitations).toBeUndefined();
    expect(build(['limitations']).context.limitations).toEqual({ restrictedAreas: ['膝'] });
    expect(build(['limitations']).context.profile).toBeUndefined();
  });

  it('不发送姓名与自由文本备注', () => {
    const json = JSON.stringify(build(['profile', 'training', 'metrics', 'nutrition', 'limitations']).context);
    expect(json).not.toContain('林岸');
    expect(json).not.toContain('allergies');
    expect(json).not.toContain('dislikes');
    expect(json).not.toContain('香菜');
  });
});

describe('档案上下文', () => {
  it('包含目标、经验、器材与预算，且器材排序', () => {
    const { context, summary } = build(['profile']);
    expect(context.profile).toMatchObject({
      age: 28,
      heightCm: 178,
      goal: '增肌',
      level: '进阶',
      activityLevel: '中等活跃',
      daysPerWeek: 4,
      minutesPerSession: 60,
      equipment: ['哑铃', '杠铃'],
      dailyBudget: 80,
    });
    expect(summary.some((item) => item.label === '健身目标')).toBe(true);
  });

  it('没有年龄时不虚构', () => {
    const { context } = buildAIContext({
      profile: { ...profile, age: null },
      plans: [],
      records: {},
      metrics: [],
      targets: null,
      days: {},
      categories: ['profile'],
      now: NOW,
    });
    expect(context.profile?.age).toBeUndefined();
  });
});

describe('训练上下文', () => {
  it('读取当前计划、版本与每周安排', () => {
    const { context } = build(['training']);
    expect(context.training?.planVersion).toBe(2);
    expect(context.training?.split).toBe(plan.split);
    expect(context.training?.weeklySchedule).toHaveLength(4);
    expect(context.training?.weeklySchedule?.[0]).toMatchObject({
      weekday: expect.any(Number),
      title: expect.any(String),
      minutes: expect.any(Number),
    });
  });

  it('近 7 天与近 30 天训练次数正确', () => {
    const { context } = build(['training']);
    expect(context.training?.sessions7d).toBe(3); // 11-20 一次 + 11-24 两次
    expect(context.training?.sessions30d).toBe(4); // 加上 11-01
    expect(context.training?.monthDays).toBe(3);
  });

  it('完成率是 0–100 的整数', () => {
    const { context } = build(['training']);
    expect(context.training?.completionRate).toBeGreaterThanOrEqual(0);
    expect(context.training?.completionRate).toBeLessThanOrEqual(100);
  });

  it('没有计划时标记未生成而不是编造', () => {
    const { context, summary } = buildAIContext({
      profile,
      plans: [],
      records: {},
      metrics: [],
      targets: null,
      days: {},
      categories: ['training'],
      now: NOW,
    });
    expect(context.training?.split).toBeUndefined();
    expect(summary.find((item) => item.label === '当前计划')?.value).toBe('未生成');
    expect(context.training?.sessions7d).toBe(0);
  });
});

describe('身体与饮食上下文', () => {
  it('最新体重与变化来自真实测量', () => {
    const { context } = build(['metrics']);
    expect(context.metrics?.latestWeightKg).toBe(72.4);
    expect(context.metrics?.bodyFatPct).toBe(18.5);
    expect(context.metrics?.waistCm).toBe(80);
    expect(context.metrics?.recentWeightChangeKg).toBeLessThan(0);
  });

  it('没有任何体重记录时标记未记录', () => {
    const { context, summary } = buildAIContext({
      profile,
      plans: [],
      records: {},
      metrics: [],
      targets: null,
      days: {},
      categories: ['metrics'],
      now: NOW,
    });
    expect(context.metrics?.latestWeightKg).toBeUndefined();
    expect(summary.find((item) => item.label === '最新体重')?.value).toBe('未记录');
  });

  it('营养目标与近 7 天平均值正确', () => {
    const { context } = build(['nutrition']);
    expect(context.nutrition).toMatchObject({
      calorieTarget: 2400,
      proteinTargetG: 150,
      carbsTargetG: 260,
      fatTargetG: 70,
      waterTargetMl: 2800,
      averageKcal7d: 500,
      averageProteinG7d: 25,
      loggedDays7d: 2,
    });
  });

  it('没有目标与记录时标记未设置/未记录', () => {
    const { context, summary } = buildAIContext({
      profile,
      plans: [],
      records: {},
      metrics: [],
      targets: null,
      days: {},
      categories: ['nutrition'],
      now: NOW,
    });
    expect(context.nutrition?.calorieTarget).toBeUndefined();
    expect(context.nutrition?.averageKcal7d).toBeUndefined();
    expect(summary.find((item) => item.label === '营养目标')?.value).toBe('未设置');
    expect(summary.find((item) => item.label === '近 7 天饮食')?.value).toBe('未记录');
  });
});

describe('预览摘要', () => {
  it('摘要与授权类别一致', () => {
    const { summary } = build(['profile', 'metrics']);
    expect(summary.every((item) => item.category === 'profile' || item.category === 'metrics')).toBe(true);
    expect(summary.length).toBeGreaterThan(0);
  });

  it('类别名称可用于界面展示', () => {
    expect(describeCategories([])).toBe('未附带个人数据');
    expect(describeCategories(['profile', 'limitations'])).toBe('个人档案、运动限制');
  });
});
