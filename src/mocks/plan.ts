import type { DayLogMock, PlanDayMock } from './types';

/** 一周 4 练：周一推 / 周三腿 / 周五代谢 / 周日拉。0 = 周一。 */
export const planDays: PlanDayMock[] = [
  {
    index: 0,
    kind: 'training',
    title: '上肢推',
    focus: ['胸', '肩', '三头'],
    estMinutes: 60,
    blocks: [
      { exerciseId: 'bb-bench', sets: 4, reps: '6–8', restSec: 150, rpe: [7, 8], loadHint: 'heavy' },
      { exerciseId: 'incline-db', sets: 3, reps: '8–10', restSec: 120, rpe: [7, 8], loadHint: 'moderate' },
      { exerciseId: 'ohp', sets: 3, reps: '8–10', restSec: 120, rpe: [7, 8], loadHint: 'moderate' },
      {
        exerciseId: 'lateral-raise',
        sets: 3,
        reps: '12–15',
        restSec: 60,
        rpe: [8, 9],
        loadHint: 'light',
        note: '最后一组可做递减组',
      },
      { exerciseId: 'triceps-pushdown', sets: 3, reps: '12–15', restSec: 60, rpe: [8, 9], loadHint: 'light' },
    ],
  },
  { index: 1, kind: 'rest', title: '休息', focus: [], estMinutes: 0, blocks: [] },
  {
    index: 2,
    kind: 'training',
    title: '下肢',
    focus: ['股四头', '臀', '后链'],
    estMinutes: 62,
    blocks: [
      { exerciseId: 'back-squat', sets: 4, reps: '5–6', restSec: 180, rpe: [7, 8], loadHint: 'heavy' },
      { exerciseId: 'rdl', sets: 3, reps: '8', restSec: 150, rpe: [7, 8], loadHint: 'moderate' },
      { exerciseId: 'leg-press', sets: 3, reps: '10–12', restSec: 120, rpe: [8, 9], loadHint: 'moderate' },
      { exerciseId: 'bulgarian', sets: 3, reps: '10 / 侧', restSec: 90, rpe: [8, 9], loadHint: 'light' },
      { exerciseId: 'plank', sets: 3, reps: '45 秒', restSec: 45, rpe: [7, 8], loadHint: 'bodyweight' },
    ],
  },
  { index: 3, kind: 'rest', title: '休息', focus: [], estMinutes: 0, blocks: [] },
  {
    index: 4,
    kind: 'training',
    title: '全身代谢',
    focus: ['臀', '心肺', '核心'],
    estMinutes: 44,
    blocks: [
      { exerciseId: 'hip-thrust', sets: 3, reps: '12', restSec: 90, rpe: [7, 8], loadHint: 'moderate' },
      {
        exerciseId: 'incline-walk',
        sets: 1,
        reps: '20 分钟',
        restSec: 0,
        rpe: [5, 6],
        loadHint: 'bodyweight',
        note: '坡度 8%，能说短句的强度',
      },
      { exerciseId: 'face-pull', sets: 2, reps: '15', restSec: 60, rpe: [8, 9], loadHint: 'light' },
      { exerciseId: 'plank', sets: 2, reps: '45 秒', restSec: 45, rpe: [7, 8], loadHint: 'bodyweight' },
    ],
  },
  { index: 5, kind: 'rest', title: '休息', focus: [], estMinutes: 0, blocks: [] },
  {
    index: 6,
    kind: 'training',
    title: '上肢拉',
    focus: ['背', '二头', '后束'],
    estMinutes: 58,
    blocks: [
      { exerciseId: 'pull-up', sets: 4, reps: '6–8', restSec: 150, rpe: [8, 9], loadHint: 'bodyweight' },
      { exerciseId: 'seated-row', sets: 3, reps: '10–12', restSec: 120, rpe: [7, 8], loadHint: 'moderate' },
      {
        exerciseId: 'face-pull',
        sets: 3,
        reps: '15',
        restSec: 60,
        rpe: [8, 9],
        loadHint: 'light',
        note: '重点在肩胛控制',
      },
      { exerciseId: 'db-curl', sets: 3, reps: '10–12', restSec: 60, rpe: [8, 9], loadHint: 'light' },
      { exerciseId: 'dead-bug', sets: 3, reps: '10 / 侧', restSec: 45, rpe: [6, 7], loadHint: 'bodyweight' },
    ],
  },
];

/**
 * 本周打卡状态。演示数据的"今天"是周日（最后一个训练日），
 * 因此前三天已完成、今天是待执行。日期由页面按真实当天换算。
 */
export const dayLogs: DayLogMock[] = [
  { index: 0, status: 'done', rpe: 7, minutes: 58 },
  { index: 1, status: 'rest' },
  { index: 2, status: 'done', rpe: 8, minutes: 62 },
  { index: 3, status: 'rest' },
  { index: 4, status: 'done', rpe: 7, minutes: 44 },
  { index: 5, status: 'rest' },
  { index: 6, status: 'today' },
];

export const planMeta = {
  name: '增肌 · 上下肢四分化',
  week: 3,
  totalWeeks: 8,
  rationale: '每周 4 练，覆盖推、拉、蹲三类动作模式；单次 60 分钟内完成，主项留 3 秒离心。',
};
