import type { MealMock, NutritionTargetsMock } from './types';

export const targets: NutritionTargetsMock = {
  kcal: 2480,
  protein: 158,
  carbs: 292,
  fat: 76,
  fiber: 35,
  waterMl: 2800,
};

export const meals: MealMock[] = [
  {
    slot: 'breakfast',
    time: '07:40',
    title: '燕麦蛋白早餐',
    items: ['燕麦 60 g', '鸡蛋 2 个', '蓝莓 80 g', '无糖豆浆 250 ml'],
    kcal: 610,
    protein: 34,
    carbs: 66,
    fat: 22,
    logged: true,
  },
  {
    slot: 'lunch',
    time: '12:20',
    title: '鸡胸糙米碗',
    items: ['鸡胸肉 180 g', '糙米 150 g', '西兰花 200 g', '橄榄油 8 g'],
    kcal: 780,
    protein: 62,
    carbs: 78,
    fat: 24,
    logged: true,
  },
  {
    slot: 'snack',
    time: '16:10',
    title: '训练前加餐',
    items: ['希腊酸奶 150 g', '香蕉 1 根', '杏仁 15 g'],
    kcal: 320,
    protein: 18,
    carbs: 38,
    fat: 10,
    logged: true,
  },
  {
    slot: 'dinner',
    time: '19:30',
    title: '三文鱼红薯',
    items: ['三文鱼 160 g', '红薯 220 g', '混合时蔬 200 g'],
    kcal: 770,
    protein: 44,
    carbs: 66,
    fat: 30,
    logged: false,
  },
];

export const nutritionMeta = {
  dietLabel: '均衡饮食 · 无特殊限制',
  note: '目标按增肌期 +8% 热量盈余计算，蛋白 2.2 g/kg 体重。',
};

/** 替换池：同类食物的等价方案，Phase 2 会由食物库按热量差 ≤15% 生成 */
export const swapPools: Record<string, { name: string; kcal: number; protein: number }[]> = {
  lunch: [
    { name: '牛肉藜麦碗', kcal: 770, protein: 58 },
    { name: '虾仁意面', kcal: 760, protein: 52 },
    { name: '豆腐菌菇饭', kcal: 745, protein: 38 },
  ],
  dinner: [
    { name: '鸡腿肉配土豆', kcal: 760, protein: 46 },
    { name: '牛肉荞麦面', kcal: 755, protein: 42 },
  ],
};
