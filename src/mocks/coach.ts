export interface CoachMessageMock {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
  refs?: { label: string; value: string }[];
}

export const coachMessages: CoachMessageMock[] = [
  {
    id: 'm1',
    role: 'user',
    content: '这周体重只涨了 0.18 kg，是不是吃得太少了？',
    time: '周一 09:12',
  },
  {
    id: 'm2',
    role: 'assistant',
    content:
      '0.18 kg/周 落在增肌的合理区间（体重 0.25%–0.5%/周）内，不算慢。结合你的数据看，问题更可能出在蛋白摄入而不是总热量：最近 7 天平均 118 g，目标是 158 g。先把晚餐的蛋白补到 44 g 以上，两周后如果体重仍不动，再把每日热量上调 150 kcal。',
    time: '周一 09:12',
    refs: [
      { label: '本周训练量', value: '+5.2%' },
      { label: '蛋白达标', value: '74%' },
      { label: '平均 RPE', value: '7.3' },
    ],
  },
  {
    id: 'm3',
    role: 'user',
    content: '周日练背之前想吃点东西，有什么建议？',
    time: '今天 18:41',
  },
  {
    id: 'm4',
    role: 'assistant',
    content:
      '训练前 60–90 分钟吃一份易消化的碳水 + 少量蛋白就好，比如香蕉 1 根加无糖酸奶 150 g，或半碗米饭配两个蛋清。避免高脂和高纤维，它们会拖慢胃排空。练后 2 小时内再补正餐，今天的晚餐安排正好符合。',
    time: '今天 18:41',
    refs: [
      { label: '今日剩余热量', value: '770 kcal' },
      { label: '晚餐', value: '三文鱼红薯' },
    ],
  },
];

export const quickPrompts = [
  '分析我这周的训练瓶颈',
  '下周饮食怎么调整',
  '帮我把训练日改到早上',
  '深蹲时膝盖有点不舒服',
];

export const coachContext = [
  { label: '当前计划', value: '增肌 · 四分化 · 第 3 周' },
  { label: '本周完成', value: '3 / 4 次' },
  { label: '平均 RPE', value: '7.3' },
  { label: '体重趋势', value: '+0.18 kg / 周' },
];
