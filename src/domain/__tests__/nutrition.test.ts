import { describe, expect, it } from 'vitest';
import {
  addFoodToDay,
  addWater,
  clearMeal,
  dayTotals,
  emptyDay,
  isDayEmpty,
  ratio,
  removeFoodFromDay,
  setDayWater,
  updateFoodInDay,
  validateFood,
  type DayLog,
} from '@/domain/nutrition';
import { sanitizeDays, sanitizeTargets } from '@/stores/nutritionStore';

const DAY = '2026-11-25';
const NOW = new Date(2026, 10, 25, 8, 0, 0);

const oatmeal = {
  name: '燕麦',
  amount: 60,
  unit: 'g',
  kcal: 220,
  proteinG: 8,
  carbsG: 38,
  fatG: 4,
};

function add(day: DayLog, food = oatmeal, slot: 'breakfast' | 'lunch' = 'breakfast') {
  const result = addFoodToDay(day, slot, food, NOW);
  if (!result.ok) throw new Error('unexpected');
  return result.day;
}

describe('食物录入校验', () => {
  it('名称必填', () => {
    expect(validateFood({ ...oatmeal, name: ' ' }).name).toBeTruthy();
  });

  it('数量与宏量超出范围会报错', () => {
    expect(validateFood({ ...oatmeal, amount: 0 }).amount).toBeTruthy();
    expect(validateFood({ ...oatmeal, kcal: 9999 }).kcal).toBeTruthy();
    expect(validateFood({ ...oatmeal, proteinG: -1 }).proteinG).toBeTruthy();
  });

  it('合法输入通过', () => {
    expect(validateFood(oatmeal)).toEqual({});
  });
});

describe('餐食 CRUD 与汇总', () => {
  it('添加食物后当日汇总更新', () => {
    const day = add(emptyDay(DAY));
    const totals = dayTotals(day);
    expect(totals.kcal).toBe(220);
    expect(totals.proteinG).toBe(8);
    expect(totals.items).toBe(1);
  });

  it('多餐多食物累加', () => {
    let day = add(emptyDay(DAY));
    day = add(day, { ...oatmeal, name: '鸡蛋', kcal: 70, proteinG: 6, carbsG: 1, fatG: 5 });
    day = add(day, { ...oatmeal, name: '米饭', kcal: 300, proteinG: 6, carbsG: 66, fatG: 1 }, 'lunch');

    const totals = dayTotals(day);
    expect(totals.kcal).toBe(590);
    expect(totals.items).toBe(3);
  });

  it('编辑食物后汇总重算', () => {
    const day = add(emptyDay(DAY));
    const item = day.meals[0].items[0];
    const updated = updateFoodInDay(day, item.id, { ...oatmeal, kcal: 250 });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(dayTotals(updated.day).kcal).toBe(250);
  });

  it('删除食物后汇总减少，全部删除后当日为空', () => {
    const day = add(emptyDay(DAY));
    const item = day.meals[0].items[0];
    const removed = removeFoodFromDay(day, item.id);
    expect(dayTotals(removed).items).toBe(0);
    expect(isDayEmpty(removed)).toBe(true);
  });

  it('清空某一餐不影响其他餐', () => {
    let day = add(emptyDay(DAY));
    day = add(day, { ...oatmeal, name: '米饭', kcal: 300 }, 'lunch');
    day = clearMeal(day, 'breakfast');
    expect(dayTotals(day).items).toBe(1);
    expect(dayTotals(day).kcal).toBe(300);
  });

  it('空的一天不是"已完成"', () => {
    expect(isDayEmpty(emptyDay(DAY))).toBe(true);
    expect(dayTotals(emptyDay(DAY)).kcal).toBe(0);
  });
});

describe('饮水与完成度', () => {
  it('饮水不会为负也不会无限增长', () => {
    expect(setDayWater(emptyDay(DAY), -100).waterMl).toBe(0);
    expect(setDayWater(emptyDay(DAY), 99999).waterMl).toBe(8000);
    expect(addWater(emptyDay(DAY), 250).waterMl).toBe(250);
  });

  it('目标为 0 时完成度返回 null，而不是 0% 或 NaN', () => {
    expect(ratio(100, 0)).toBeNull();
    expect(ratio(110, 200)).toBe(55);
  });
});

describe('饮食持久化清洗', () => {
  it('目标结构非法时返回 null', () => {
    expect(sanitizeTargets(null)).toBeNull();
    expect(sanitizeTargets({ kcal: 0 })).toBeNull();
    expect(sanitizeTargets({ kcal: 2000, proteinG: 150, carbsG: 200, fatG: 60, waterMl: 2500, source: 'estimated' })).toMatchObject({
      kcal: 2000,
      source: 'estimated',
    });
  });

  it('非法日期键被丢弃，合法日期保留', () => {
    const days = sanitizeDays({
      '2026-11-25': {
        meals: [
          { slot: 'breakfast', items: [{ id: 'a', name: '燕麦', amount: 60, unit: 'g', kcal: 220, proteinG: 8, carbsG: 38, fatG: 4, loggedAt: '2026-11-25T08:00:00Z' }] },
        ],
        waterMl: 500,
      },
      'bad-key': { meals: [] },
    });
    expect(Object.keys(days)).toEqual(['2026-11-25']);
    expect(days['2026-11-25'].meals[0].items[0].name).toBe('燕麦');
    expect(days['2026-11-25'].waterMl).toBe(500);
  });
});
