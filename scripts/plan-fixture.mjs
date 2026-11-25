/**
 * E2E 用的训练计划 fixture。
 * 训练日与动作固定，保证断言稳定；真实生成逻辑由 domain/workoutPlan.ts 覆盖。
 */

const DEFAULT_EXERCISES = [
  ['back-squat', 4, '6–8', 150, [7, 8], 'heavy'],
  ['rdl', 3, '8', 150, [7, 8], 'moderate'],
  ['leg-press', 3, '10–12', 120, [8, 9], 'moderate'],
  ['bulgarian', 3, '10 / 侧', 90, [8, 9], 'light'],
  ['plank', 3, '45 秒', 45, [7, 8], 'bodyweight'],
];

export function planFixture({
  effectiveFrom,
  dayIndexes = [0, 1, 2, 3, 4, 5, 6],
  version = 1,
  id = `fixture-plan-v${version}`,
} = {}) {
  return {
    id,
    version,
    createdAt: new Date().toISOString(),
    effectiveFrom,
    goal: 'muscle_gain',
    level: 'intermediate',
    daysPerWeek: dayIndexes.length,
    minutesPerSession: 60,
    split: '测试计划',
    rationale: 'E2E fixture',
    profileSnapshot: {
      goal: 'muscle_gain',
      level: 'intermediate',
      activityLevel: 'moderate',
      daysPerWeek: dayIndexes.length,
      minutesPerSession: 60,
      equipment: ['杠铃'],
      limitations: [],
      age: 28,
      heightCm: 178,
      weightKg: 72,
    },
    weeklySchedule: dayIndexes.map((dayIndex) => ({
      id: `${id}-d${dayIndex}`,
      dayIndex,
      weekday: dayIndex + 1,
      title: dayIndex === 0 || dayIndex === 3 ? '下肢' : '全身',
      trainingType: 'lower',
      muscleGroups: ['腿', '核心'],
      estimatedMinutes: 55,
      exercises: DEFAULT_EXERCISES.map(([exerciseId, sets, reps, restSeconds, rpe, loadHint]) => ({
        exerciseId,
        sets,
        reps,
        restSeconds,
        rpe,
        loadHint,
      })),
    })),
    source: 'rule_engine',
  };
}

export function planPayload(options) {
  return { state: { plans: [planFixture(options)] }, version: 1 };
}
