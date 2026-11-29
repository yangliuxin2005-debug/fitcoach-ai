import { describe, expect, it } from 'vitest';
import {
  ALLOWED_DAYS,
  ALLOWED_MINUTES,
  diffParameters,
  validateGeneratedPlan,
  validateRecommendation,
  withRecommendation,
  type AIWorkoutRecommendation,
} from '@/domain/aiWorkoutPlan';
import { emptyProfile, type Profile } from '@/domain/profile';
import { generateWorkoutPlan } from '@/domain/workoutPlan';

const profile: Profile = {
  ...emptyProfile,
  name: '林岸',
  age: 28,
  heightCm: 178,
  goal: 'muscle_gain',
  level: 'intermediate',
  activityLevel: 'moderate',
  daysPerWeek: 4,
  minutesPerSession: 60,
  equipment: ['杠铃', '哑铃', '可调哑铃凳', '引体向上架', '绳索/龙门架', '腿举机'],
  limitations: ['膝'],
};

const now = new Date(2026, 10, 25, 9, 0, 0);

const recommendation: AIWorkoutRecommendation = {
  summary: '建议先降到每周 3 练，给恢复留出空间。',
  goalAnalysis: '目标是增肌，当前频率偏高但可以接受。',
  trainingApproach: '全身三分化，复合动作优先。',
  recommendedSettings: { goal: 'muscle_gain', daysPerWeek: 3, minutesPerSession: 45 },
  focusGroups: ['chest', 'back'],
  reasons: ['每周 3 练更容易坚持'],
  recoveryAdvice: ['保证 7 小时睡眠'],
  safetyWarnings: ['膝盖不适时停止深蹲'],
  followUpQuestions: ['每周哪几天方便训练？'],
};

function raw(overrides: Record<string, unknown> = {}) {
  return { ...recommendation, ...overrides };
}

describe('AI 建议校验', () => {
  it('合法建议通过', () => {
    const result = validateRecommendation(raw());
    expect(result.ok).toBe(true);
    expect(result.value?.recommendedSettings.daysPerWeek).toBe(3);
  });

  it('缺少必需文本字段时报错', () => {
    const result = validateRecommendation(raw({ summary: '' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join()).toContain('summary');
  });

  it('非法目标被拒绝', () => {
    const result = validateRecommendation(raw({ recommendedSettings: { goal: 'get_huge' } }));
    expect(result.ok).toBe(false);
  });

  it('非法天数被拒绝', () => {
    expect(validateRecommendation(raw({ recommendedSettings: { daysPerWeek: 1 } })).ok).toBe(false);
    expect(validateRecommendation(raw({ recommendedSettings: { daysPerWeek: 7 } })).ok).toBe(false);
    expect(validateRecommendation(raw({ recommendedSettings: { daysPerWeek: 4 } })).ok).toBe(true);
  });

  it('非法时长被拒绝', () => {
    expect(validateRecommendation(raw({ recommendedSettings: { minutesPerSession: 40 } })).ok).toBe(false);
    expect(validateRecommendation(raw({ recommendedSettings: { minutesPerSession: 45 } })).ok).toBe(true);
  });

  it('未知肌群被拒绝', () => {
    const result = validateRecommendation(raw({ focusGroups: ['chest', 'wings'] }));
    expect(result.ok).toBe(false);
    expect(result.errors.join()).toContain('wings');
  });

  it('数组超长被拒绝', () => {
    const result = validateRecommendation(raw({ reasons: Array.from({ length: 7 }, () => '理由') }));
    expect(result.ok).toBe(false);
  });

  it('非对象或 null 被拒绝', () => {
    expect(validateRecommendation(null).ok).toBe(false);
    expect(validateRecommendation('text').ok).toBe(false);
  });

  it('未给出参数时不强制修改', () => {
    const result = validateRecommendation(raw({ recommendedSettings: {} }));
    expect(result.ok).toBe(true);
    expect(result.value?.recommendedSettings).toEqual({});
  });
});

describe('参数差异与临时档案', () => {
  it('识别发生变化与未变化的参数', () => {
    const diffs = diffParameters(profile, recommendation);
    const days = diffs.find((diff) => diff.key === 'daysPerWeek');
    const goal = diffs.find((diff) => diff.key === 'goal');

    expect(days?.changed).toBe(true);
    expect(days?.current).toBe('每周 4 天');
    expect(days?.recommended).toBe('每周 3 天');
    expect(goal?.changed).toBe(false);
  });

  it('没有推荐参数时不产生差异项', () => {
    expect(diffParameters(profile, { ...recommendation, recommendedSettings: {} })).toEqual([]);
  });

  it('withRecommendation 只覆盖给定字段且不修改原对象', () => {
    const next = withRecommendation(profile, recommendation);
    expect(next.daysPerWeek).toBe(3);
    expect(next.minutesPerSession).toBe(45);
    expect(next.goal).toBe('muscle_gain');
    expect(next.equipment).toEqual(profile.equipment);
    expect(profile.daysPerWeek).toBe(4);
  });
});

describe('规则引擎产物安全检查', () => {
  function build(overrides: Partial<Profile> = {}) {
    const base = { ...profile, ...overrides };
    return {
      base,
      plan: generateWorkoutPlan({
        profile: base,
        weightKg: 72,
        now,
        effectiveFrom: '2026-11-23',
        version: 1,
      }),
    };
  }

  it('正常生成的计划通过检查', () => {
    const { base, plan } = build({ daysPerWeek: 3, minutesPerSession: 45 });
    const result = validateGeneratedPlan(plan, {
      profile: base,
      daysPerWeek: 3,
      minutesPerSession: 45,
    });
    expect(result.issues).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('动作 ID 不存在时失败', () => {
    const { base, plan } = build();
    const tampered = JSON.parse(JSON.stringify(plan));
    tampered.weeklySchedule[0].exercises[0].exerciseId = 'not-a-real-exercise';

    const result = validateGeneratedPlan(tampered, {
      profile: base,
      daysPerWeek: base.daysPerWeek,
      minutesPerSession: base.minutesPerSession,
    });
    expect(result.ok).toBe(false);
    expect(result.issues.join()).toContain('动作不存在');
  });

  it('器材不匹配时失败', () => {
    const { base, plan } = build();
    const result = validateGeneratedPlan(plan, {
      profile: { ...base, equipment: ['徒手'] },
      daysPerWeek: base.daysPerWeek,
      minutesPerSession: base.minutesPerSession,
    });
    expect(result.ok).toBe(false);
    expect(result.issues.join()).toContain('不在可用器材内');
  });

  it('与运动限制冲突时失败', () => {
    const { base, plan } = build();
    const result = validateGeneratedPlan(plan, {
      profile: { ...base, limitations: ['膝', '下背', '肩', '肘', '髋', '腕', '踝', '颈'] },
      daysPerWeek: base.daysPerWeek,
      minutesPerSession: base.minutesPerSession,
    });
    expect(result.ok).toBe(false);
    expect(result.issues.join()).toContain('运动限制冲突');
  });

  it('训练日数量与确认参数不符时失败', () => {
    const { base, plan } = build({ daysPerWeek: 3 });
    const result = validateGeneratedPlan(plan, {
      profile: base,
      daysPerWeek: 4,
      minutesPerSession: base.minutesPerSession,
    });
    expect(result.ok).toBe(false);
    expect(result.issues.join()).toContain('训练日数量');
  });

  it('单次时长超出确认值时失败', () => {
    const { base, plan } = build({ minutesPerSession: 60 });
    const result = validateGeneratedPlan(plan, {
      profile: base,
      daysPerWeek: base.daysPerWeek,
      minutesPerSession: 30,
    });
    expect(result.ok).toBe(false);
    expect(result.issues.join()).toContain('超出确认的 30 分钟');
  });

  it('训练实例 ID 重复时失败', () => {
    const { base, plan } = build();
    const tampered = JSON.parse(JSON.stringify(plan));
    tampered.weeklySchedule[1].id = tampered.weeklySchedule[0].id;

    const result = validateGeneratedPlan(tampered, {
      profile: base,
      daysPerWeek: base.daysPerWeek,
      minutesPerSession: base.minutesPerSession,
    });
    expect(result.ok).toBe(false);
    expect(result.issues.join()).toContain('ID 重复');
  });

  it('新手计划不含进阶动作且组数保守', () => {
    const beginner = { ...profile, level: 'beginner' as const, daysPerWeek: 3, minutesPerSession: 45 };
    const plan = generateWorkoutPlan({
      profile: beginner,
      weightKg: 72,
      now,
      effectiveFrom: '2026-11-23',
      version: 1,
    });

    const result = validateGeneratedPlan(plan, {
      profile: beginner,
      daysPerWeek: 3,
      minutesPerSession: 45,
    });

    expect(result.ok).toBe(true);
    expect(ALLOWED_DAYS).toContain(beginner.daysPerWeek);
    expect(ALLOWED_MINUTES).toContain(beginner.minutesPerSession);
  });
});
