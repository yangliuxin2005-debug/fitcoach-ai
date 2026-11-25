import { describe, expect, it } from 'vitest';
import {
  emptyProfile,
  estimateNutritionTargets,
  isProfileComplete,
  validateProfile,
  type Profile,
} from '@/domain/profile';
import { sanitizeProfile } from '@/stores/profileStore';

const validProfile: Profile = {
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
  equipment: ['杠铃', '哑铃'],
  diet: 'none',
  dailyBudget: 80,
  allergies: [],
  dislikes: ['香菜'],
  limitations: [],
  updatedAt: null,
};

describe('档案校验', () => {
  it('完整档案通过校验', () => {
    expect(validateProfile(validProfile)).toEqual({});
    expect(isProfileComplete(validProfile)).toBe(true);
  });

  it('缺称呼 / 年龄越界 / 身高越界都会报错', () => {
    expect(validateProfile({ ...validProfile, name: '  ' }).name).toContain('称呼');
    expect(validateProfile({ ...validProfile, age: 8 }).age).toContain('14–90');
    expect(validateProfile({ ...validProfile, age: null }).age).toContain('年龄');
    expect(validateProfile({ ...validProfile, heightCm: 300 }).heightCm).toContain('120–230');
  });

  it('预算为负数时报错，空预算合法', () => {
    expect(validateProfile({ ...validProfile, dailyBudget: -1 }).dailyBudget).toBeTruthy();
    expect(validateProfile({ ...validProfile, dailyBudget: null }).dailyBudget).toBeUndefined();
  });

  it('空腹档案不通过校验（不会默认成完整档案）', () => {
    expect(isProfileComplete(emptyProfile)).toBe(false);
  });
});

describe('档案清洗（持久化容错）', () => {
  it('非对象输入回退为空档案', () => {
    expect(sanitizeProfile(null)).toEqual(emptyProfile);
    expect(sanitizeProfile('oops')).toEqual(emptyProfile);
  });

  it('未知字段被丢弃，缺失字段回退默认值', () => {
    const cleaned = sanitizeProfile({ name: '张三', unknown: 'x', daysPerWeek: 99 });
    expect(cleaned.name).toBe('张三');
    expect(cleaned.daysPerWeek).toBe(3);
    expect('unknown' in cleaned).toBe(false);
  });

  it('非法枚举值回退到安全默认，不会让页面崩溃', () => {
    const cleaned = sanitizeProfile({ goal: 'become_god', level: 'god', sex: 'x' });
    expect(cleaned.goal).toBe('muscle_gain');
    expect(cleaned.level).toBe('beginner');
    expect(cleaned.sex).toBe('unspecified');
  });

  it('数组字段里的非字符串被过滤', () => {
    const cleaned = sanitizeProfile({ equipment: ['杠铃', 3, null, '哑铃'] });
    expect(cleaned.equipment).toEqual(['杠铃', '哑铃']);
  });
});

describe('营养目标估算', () => {
  it('缺少体重时返回 null，不编造数字', () => {
    expect(estimateNutritionTargets(validProfile, null)).toBeNull();
  });

  it('缺少身高时返回 null', () => {
    expect(estimateNutritionTargets({ ...validProfile, heightCm: null }, 72)).toBeNull();
  });

  it('增肌目标的估算高于减脂目标，且蛋白达标', () => {
    const gain = estimateNutritionTargets({ ...validProfile, goal: 'muscle_gain' }, 72);
    const cut = estimateNutritionTargets({ ...validProfile, goal: 'fat_loss' }, 72);

    expect(gain).not.toBeNull();
    expect(cut).not.toBeNull();
    if (!gain || !cut) return;

    expect(gain.kcal).toBeGreaterThan(cut.kcal);
    expect(gain.proteinG).toBeGreaterThan(0);
    expect(cut.proteinG).toBeGreaterThan(gain.proteinG);
    expect(gain.kcal).toBeGreaterThanOrEqual(1500);
  });

  it('热量有安全下限，不会给出极端低值', () => {
    const cut = estimateNutritionTargets(
      { ...validProfile, goal: 'fat_loss', activityLevel: 'sedentary', daysPerWeek: 6 },
      45,
    );
    expect(cut?.kcal).toBeGreaterThanOrEqual(1500);
  });
});
