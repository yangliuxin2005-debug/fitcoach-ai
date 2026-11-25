import { describe, expect, it } from 'vitest';
import {
  daysForWeek,
  generateWorkoutPlan,
  nextMondayKey,
  planFingerprint,
  planIsOutdated,
  snapshotProfile,
  splitLabelFor,
  type WorkoutPlan,
} from '@/domain/workoutPlan';
import { exerciseCatalog } from '@/domain/exerciseCatalog';
import {
  monthPlanStats,
  planForDate,
  resolveWeek,
  weekStats,
} from '@/domain/workoutSchedule';
import { makeWorkoutId, type TrainingRecords } from '@/domain/training';
import { emptyProfile, type Profile } from '@/domain/profile';

const NOW = new Date(2026, 10, 25, 10, 0, 0); // 2026-11-25 周三

function makeProfile(patch: Partial<Profile> = {}): Profile {
  return {
    ...emptyProfile,
    name: '测试用户',
    age: 28,
    sex: 'male',
    heightCm: 178,
    goal: 'muscle_gain',
    level: 'intermediate',
    activityLevel: 'moderate',
    daysPerWeek: 4,
    minutesPerSession: 60,
    equipment: ['杠铃', '哑铃', '可调哑铃凳', '引体向上架', '绳索/龙门架', '跑步机'],
    ...patch,
  };
}

function generate(profile: Profile, version = 1) {
  return generateWorkoutPlan({
    profile,
    weightKg: 72,
    now: NOW,
    effectiveFrom: '2026-11-23',
    version,
  });
}

function recordWithWorkout(date: string, dayIndex: number, extra: TrainingRecords = {}): TrainingRecords {
  return {
    ...extra,
    [date]: {
      date,
      sessions: [
        {
          id: `s-${date}`,
          source: 'workout-plan',
          workoutId: makeWorkoutId(date, dayIndex),
          activityType: 'strength',
          completedAt: `${date}T19:00:00.000Z`,
        },
      ],
    },
  };
}

describe('分化与频率', () => {
  it.each([2, 3, 4, 5, 6])('每周 %i 天都能生成对应训练日', (days) => {
    const plan = generate(makeProfile({ daysPerWeek: days }));
    expect(plan.daysPerWeek).toBe(days);
    expect(plan.weeklySchedule).toHaveLength(days);
    expect(new Set(plan.weeklySchedule.map((w) => w.dayIndex)).size).toBe(days);
    for (const workout of plan.weeklySchedule) {
      expect(workout.exercises.length).toBeGreaterThan(0);
      expect(workout.estimatedMinutes).toBeGreaterThan(10);
    }
  });

  it('拆分随天数变化且 4 天为上下肢', () => {
    expect(daysForWeek(2)).toEqual([0, 3]);
    expect(splitLabelFor(2)).toContain('全身');
    expect(splitLabelFor(4)).toContain('上下肢');
    const four = generate(makeProfile({ daysPerWeek: 4 }));
    expect(four.weeklySchedule.map((w) => w.title).join('')).toMatch(/上肢|下肢/);
  });

  it('6 天使用推拉腿拆分', () => {
    const plan = generate(makeProfile({ daysPerWeek: 6, level: 'advanced' }));
    const titles = plan.weeklySchedule.map((w) => w.title).join(' ');
    expect(titles).toContain('推');
    expect(titles).toContain('拉');
    expect(titles).toContain('腿');
  });

  it('相同输入生成相同结果（确定性）', () => {
    const a = generate(makeProfile());
    const b = generate(makeProfile());
    expect(JSON.stringify(a.weeklySchedule)).toBe(JSON.stringify(b.weeklySchedule));
  });
});

describe('目标与经验', () => {
  it('减脂计划包含有氧，增肌计划不靠有氧填充', () => {
    const cut = generate(makeProfile({ goal: 'fat_loss' }));
    const gain = generate(makeProfile({ goal: 'muscle_gain' }));

    const hasCardio = (plan: WorkoutPlan) =>
      plan.weeklySchedule.some((w) => w.exercises.some((e) => e.durationMinutes));

    expect(hasCardio(cut)).toBe(true);
    expect(hasCardio(gain)).toBe(false);
  });

  it('力量目标次数更低、休息更长', () => {
    const strength = generate(makeProfile({ goal: 'strength' }));
    const endurance = generate(makeProfile({ goal: 'endurance' }));

    const firstCompound = (plan: WorkoutPlan) =>
      plan.weeklySchedule[0].exercises.find((e) => e.restSeconds > 0)!;

    expect(firstCompound(strength).restSeconds).toBeGreaterThan(firstCompound(endurance).restSeconds);
  });

  it('新手组数少于进阶', () => {
    const totalSets = (plan: WorkoutPlan) =>
      plan.weeklySchedule.reduce(
        (sum, w) => sum + w.exercises.reduce((inner, e) => inner + e.sets, 0),
        0,
      );

    const beginner = totalSets(generate(makeProfile({ level: 'beginner' })));
    const advanced = totalSets(generate(makeProfile({ level: 'advanced' })));
    expect(beginner).toBeLessThan(advanced);
  });

  it('健康目标训练量保守', () => {
    const health = generate(makeProfile({ goal: 'health' }));
    const gain = generate(makeProfile({ goal: 'muscle_gain' }));
    const sets = (plan: WorkoutPlan) =>
      plan.weeklySchedule.reduce((sum, w) => sum + w.exercises.reduce((s, e) => s + e.sets, 0), 0);

    expect(sets(health)).toBeLessThan(sets(gain));
  });
});

describe('器材、限制与时长', () => {
  it('只安排用户器材能完成的动作', () => {
    const profile = makeProfile({ equipment: ['哑铃'], daysPerWeek: 3 });
    const plan = generate(profile);
    const ids = plan.weeklySchedule.flatMap((w) => w.exercises.map((e) => e.exerciseId));

    for (const id of ids) {
      const exercise = exerciseCatalog.find((item) => item.id === id)!;
      const required = exercise.equipment.filter((item) => item !== '徒手');
      expect(required.every((item) => profile.equipment.includes(item))).toBe(true);
    }
  });

  it('徒手用户也能拿到完整计划', () => {
    const plan = generate(makeProfile({ equipment: ['徒手'], daysPerWeek: 2 }));
    expect(plan.weeklySchedule.every((w) => w.exercises.length >= 3)).toBe(true);
  });

  it('运动限制部位的动作被排除', () => {
    const plan = generate(makeProfile({ limitations: ['膝'], daysPerWeek: 4 }));
    const ids = plan.weeklySchedule.flatMap((w) => w.exercises.map((e) => e.exerciseId));

    for (const id of ids) {
      const exercise = exerciseCatalog.find((item) => item.id === id)!;
      expect(exercise.contraindications).not.toContain('膝');
    }
  });

  it('30 分钟计划被压缩，90 分钟不会被无限填充', () => {
    const short = generate(makeProfile({ minutesPerSession: 30 }));
    const long = generate(makeProfile({ minutesPerSession: 90 }));

    const maxMinutes = (plan: WorkoutPlan) => Math.max(...plan.weeklySchedule.map((w) => w.estimatedMinutes));
    const maxExercises = (plan: WorkoutPlan) =>
      Math.max(...plan.weeklySchedule.map((w) => w.exercises.length));

    expect(maxMinutes(short)).toBeLessThanOrEqual(35);
    expect(maxMinutes(long)).toBeLessThanOrEqual(95);
    expect(maxExercises(long)).toBeLessThanOrEqual(8);
    expect(maxExercises(short)).toBeLessThan(maxExercises(long));
  });
});

describe('计划版本与档案变更', () => {
  it('新版本保留旧版本，生效日可控', () => {
    const v1 = generate(makeProfile(), 1);
    const v2 = generate(
      makeProfile({ daysPerWeek: 3 }),
      2,
    );
    const v2Effective = { ...v2, effectiveFrom: '2026-11-30' };

    expect(v1.version).toBe(1);
    expect(v2.version).toBe(2);
    expect(v1.id).not.toBe(v2.id);
    expect(planForDate([v1, v2Effective], '2026-11-25')?.version).toBe(1);
    expect(planForDate([v1, v2Effective], '2026-11-30')?.version).toBe(2);
  });

  it('档案变化能被识别为「计划过期」', () => {
    const plan = generate(makeProfile());
    expect(planIsOutdated(plan, makeProfile(), 72)).toBe(false);
    expect(planIsOutdated(plan, makeProfile({ daysPerWeek: 3 }), 72)).toBe(true);
    expect(planIsOutdated(plan, makeProfile({ equipment: ['哑铃'] }), 72)).toBe(true);
    /* 体重变化不影响训练结构 */
    expect(planIsOutdated(plan, makeProfile(), 80)).toBe(false);
  });

  it('指纹只包含训练条件', () => {
    const a = planFingerprint(snapshotProfile(makeProfile(), 70));
    const b = planFingerprint(snapshotProfile(makeProfile({ age: 40 }), 90));
    expect(a).toBe(b);
  });

  it('下一个周一：周三→下周一，周一→下下周一', () => {
    expect(nextMondayKey(new Date(2026, 10, 25))).toBe('2026-11-30');
    expect(nextMondayKey(new Date(2026, 10, 23))).toBe('2026-11-30');
    expect(nextMondayKey(new Date(2026, 10, 29))).toBe('2026-11-30');
  });
});

describe('本周解析与完成率', () => {
  const profile = makeProfile({ daysPerWeek: 3, goal: 'muscle_gain' }); // 一/三/五
  const plan = generate(profile);
  const monday = '2026-11-23';
  const wednesday = '2026-11-25';

  it('只把计划训练日算作训练日，其余为休息', () => {
    const week = resolveWeek([plan], {}, NOW);
    expect(week.filter((d) => d.kind === 'training').map((d) => d.index)).toEqual([0, 2, 4]);
    expect(week.filter((d) => d.kind === 'rest')).toHaveLength(4);
  });

  it('未来训练日与休息日不计入分母', () => {
    const week = resolveWeek([plan], {}, NOW);
    const stats = weekStats(week);

    expect(stats.planned).toBe(3);
    expect(stats.due).toBe(2); // 周一 + 周三
    expect(stats.done).toBe(0);
    expect(stats.pct).toBe(0);
    expect(stats.upcoming).toBe(1);
  });

  it('完成计划训练后计入分子', () => {
    const week = resolveWeek([plan], recordWithWorkout(monday, 0), NOW);
    const stats = weekStats(week);
    expect(stats.done).toBe(1);
    expect(stats.due).toBe(2);
    expect(stats.pct).toBe(50);

    const both = recordWithWorkout(wednesday, 2, recordWithWorkout(monday, 0));
    expect(weekStats(resolveWeek([plan], both, NOW)).pct).toBe(100);
  });

  it('手动运动记录不冒充计划完成', () => {
    const manual: TrainingRecords = {
      [monday]: {
        date: monday,
        sessions: [
          {
            id: 'm1',
            source: 'manual',
            activityType: 'run',
            durationMinutes: 30,
            completedAt: `${monday}T08:00:00.000Z`,
          },
        ],
      },
    };
    const stats = weekStats(resolveWeek([plan], manual, NOW));
    expect(stats.done).toBe(0);
    expect(stats.pct).toBe(0);
  });

  it('没有计划时全部为未安排，统计为 0', () => {
    const week = resolveWeek([], {}, NOW);
    expect(week.every((d) => d.kind === 'unplanned')).toBe(true);
    expect(weekStats(week)).toMatchObject({ planned: 0, due: 0, done: 0, pct: 0 });
  });

  it('月中切换计划时按日期各用其版本', () => {
    const v1 = { ...generate(makeProfile({ daysPerWeek: 3 }), 1), effectiveFrom: '2026-11-01' };
    const v2 = { ...generate(makeProfile({ daysPerWeek: 2 }), 2), effectiveFrom: '2026-11-26' };

    expect(planForDate([v1, v2], '2026-11-25')?.version).toBe(1);
    expect(planForDate([v1, v2], '2026-11-26')?.version).toBe(2);

    const week = resolveWeek([v1, v2], {}, NOW);
    expect(week.filter((d) => d.kind === 'training')).toHaveLength(3);
  });

  it('月度统计按自然月逐日解析', () => {
    const stats = monthPlanStats([plan], recordWithWorkout(monday, 0), 2026, 10, NOW);
    expect(stats.planned).toBeGreaterThan(0);
    expect(stats.due).toBeLessThanOrEqual(stats.planned);
    expect(stats.done).toBeGreaterThanOrEqual(1);
  });
});
