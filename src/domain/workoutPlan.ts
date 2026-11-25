/**
 * 规则驱动的训练计划生成器。
 * 相同输入 → 相同输出（无随机）；所有规则可单元测试。
 */
import type { GoalKey, Level, Profile, ActivityLevel } from './profile';
import {
  GROUP_LABELS,
  exerciseCatalog,
  type CatalogExercise,
  type ExerciseGroup,
  type ExercisePattern,
} from './exerciseCatalog';

export type TrainingType =
  | 'full_body'
  | 'upper'
  | 'lower'
  | 'push'
  | 'pull'
  | 'legs'
  | 'mixed';

export interface ProfileSnapshot {
  goal: GoalKey;
  level: Level;
  activityLevel: ActivityLevel;
  daysPerWeek: number;
  minutesPerSession: number;
  equipment: string[];
  limitations: string[];
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
}

export interface PlannedExercise {
  exerciseId: string;
  sets: number;
  reps: string;
  restSeconds: number;
  rpe: [number, number];
  loadHint: 'bodyweight' | 'light' | 'moderate' | 'heavy';
  /** 有氧动作的时长（分钟）；力量动作为空 */
  durationMinutes?: number;
  notes?: string;
}

export interface PlannedWorkout {
  id: string;
  /** 0 = 周一 … 6 = 周日 */
  dayIndex: number;
  /** 1 = 周一 … 7 = 周日 */
  weekday: number;
  title: string;
  trainingType: TrainingType;
  muscleGroups: string[];
  estimatedMinutes: number;
  exercises: PlannedExercise[];
}

export interface WorkoutPlan {
  id: string;
  version: number;
  createdAt: string;
  effectiveFrom: string;
  goal: GoalKey;
  level: Level;
  daysPerWeek: number;
  minutesPerSession: number;
  /** 例如「上下肢四分化」 */
  split: string;
  rationale: string;
  profileSnapshot: ProfileSnapshot;
  weeklySchedule: PlannedWorkout[];
  source: 'rule_engine';
}

/* ── 训练日模板 ─────────────────────────────────────────────── */

interface Slot {
  groups: ExerciseGroup[];
  pattern?: ExercisePattern;
  category: 'compound' | 'accessory' | 'core' | 'cardio';
}

interface DayTemplate {
  title: string;
  type: TrainingType;
  slots: Slot[];
}

const SLOT = {
  squat: { groups: ['quads', 'glutes'] as ExerciseGroup[], pattern: 'squat' as ExercisePattern, category: 'compound' as const },
  hinge: { groups: ['hamstrings', 'glutes'] as ExerciseGroup[], pattern: 'hinge' as ExercisePattern, category: 'compound' as const },
  pushH: { groups: ['chest'] as ExerciseGroup[], pattern: 'push_h' as ExercisePattern, category: 'compound' as const },
  pushV: { groups: ['shoulders'] as ExerciseGroup[], pattern: 'push_v' as ExercisePattern, category: 'compound' as const },
  pullH: { groups: ['back'] as ExerciseGroup[], pattern: 'pull_h' as ExercisePattern, category: 'compound' as const },
  pullV: { groups: ['back'] as ExerciseGroup[], pattern: 'pull_v' as ExercisePattern, category: 'compound' as const },
  chestAcc: { groups: ['chest'] as ExerciseGroup[], category: 'accessory' as const },
  backAcc: { groups: ['back'] as ExerciseGroup[], category: 'accessory' as const },
  shoulderAcc: { groups: ['shoulders'] as ExerciseGroup[], category: 'accessory' as const },
  bicepsAcc: { groups: ['biceps'] as ExerciseGroup[], category: 'accessory' as const },
  tricepsAcc: { groups: ['triceps'] as ExerciseGroup[], category: 'accessory' as const },
  gluteAcc: { groups: ['glutes'] as ExerciseGroup[], category: 'accessory' as const },
  quadAcc: { groups: ['quads'] as ExerciseGroup[], category: 'accessory' as const },
  hamAcc: { groups: ['hamstrings'] as ExerciseGroup[], category: 'accessory' as const },
  calfAcc: { groups: ['calves'] as ExerciseGroup[], category: 'accessory' as const },
  core: { groups: ['abs'] as ExerciseGroup[], pattern: 'core' as ExercisePattern, category: 'core' as const },
  cardio: { groups: ['cardio'] as ExerciseGroup[], pattern: 'cardio' as ExercisePattern, category: 'cardio' as const },
};

const FULL_A: DayTemplate = {
  title: '全身 A · 蹲主导',
  type: 'full_body',
  slots: [SLOT.squat, SLOT.pushH, SLOT.pullH, SLOT.core],
};

const FULL_B: DayTemplate = {
  title: '全身 B · 髋主导',
  type: 'full_body',
  slots: [SLOT.hinge, SLOT.pushV, { groups: ['back'], category: 'compound' }, SLOT.core],
};

const FULL_C: DayTemplate = {
  title: '全身 C · 单侧与核心',
  type: 'full_body',
  slots: [
    { groups: ['quads', 'glutes'], pattern: 'squat', category: 'compound' },
    SLOT.pushH,
    SLOT.backAcc,
    SLOT.core,
  ],
};

const UPPER_PUSH: DayTemplate = {
  title: '上肢推',
  type: 'upper',
  slots: [SLOT.pushH, SLOT.pushV, SLOT.chestAcc, SLOT.tricepsAcc, SLOT.core],
};

const UPPER_PULL: DayTemplate = {
  title: '上肢拉',
  type: 'upper',
  slots: [SLOT.pullV, SLOT.pullH, SLOT.shoulderAcc, SLOT.bicepsAcc, SLOT.core],
};

const LOWER_A: DayTemplate = {
  title: '下肢 A · 蹲',
  type: 'lower',
  slots: [SLOT.squat, SLOT.hinge, SLOT.quadAcc, SLOT.core],
};

const LOWER_B: DayTemplate = {
  title: '下肢 B · 髋',
  type: 'lower',
  slots: [SLOT.hinge, SLOT.squat, SLOT.gluteAcc, SLOT.calfAcc, SLOT.core],
};

const PUSH_DAY: DayTemplate = {
  title: '推 · 胸肩三头',
  type: 'push',
  slots: [SLOT.pushH, SLOT.pushV, SLOT.chestAcc, SLOT.tricepsAcc, SLOT.core],
};

const PULL_DAY: DayTemplate = {
  title: '拉 · 背二头',
  type: 'pull',
  slots: [SLOT.pullV, SLOT.pullH, SLOT.shoulderAcc, SLOT.bicepsAcc, SLOT.core],
};

const LEGS_DAY: DayTemplate = {
  title: '腿 · 蹲髋小腿',
  type: 'legs',
  slots: [SLOT.squat, SLOT.hinge, SLOT.quadAcc, SLOT.calfAcc, SLOT.core],
};

interface SplitDefinition {
  label: string;
  days: number[];
  templates: DayTemplate[];
}

const SPLITS: Record<number, SplitDefinition> = {
  2: { label: '全身两分化', days: [0, 3], templates: [FULL_A, FULL_B] },
  3: { label: '全身三分化', days: [0, 2, 4], templates: [FULL_A, FULL_B, FULL_C] },
  4: { label: '上下肢四分化', days: [0, 1, 3, 4], templates: [UPPER_PUSH, LOWER_A, UPPER_PULL, LOWER_B] },
  5: {
    label: '上下肢 + 全身',
    days: [0, 1, 3, 4, 5],
    templates: [UPPER_PUSH, LOWER_A, UPPER_PULL, LOWER_B, FULL_C],
  },
  6: {
    label: '推拉腿六分化',
    days: [0, 1, 2, 4, 5, 6],
    templates: [PUSH_DAY, PULL_DAY, LEGS_DAY, PUSH_DAY, PULL_DAY, LEGS_DAY],
  },
};

/* ── 处方（组数/次数/休息） ───────────────────────────────────── */

interface Prescription {
  sets: number;
  reps: string;
  restSeconds: number;
  rpe: [number, number];
  loadHint: PlannedExercise['loadHint'];
}

function prescriptionFor(
  goal: GoalKey,
  level: Level,
  slot: Slot,
  minutesPerSession = 60,
): Prescription {
  const beginner = level === 'beginner';

  let base: Prescription;
  switch (goal) {
    case 'strength':
      base =
        slot.category === 'compound'
          ? { sets: 5, reps: '3–5', restSeconds: 180, rpe: [7, 8.5], loadHint: 'heavy' }
          : { sets: 3, reps: '6–8', restSeconds: 120, rpe: [7, 8], loadHint: 'moderate' };
      break;
    case 'muscle_gain':
      base =
        slot.category === 'compound'
          ? { sets: 4, reps: '6–10', restSeconds: 150, rpe: [7, 8], loadHint: 'heavy' }
          : { sets: 3, reps: '10–15', restSeconds: 90, rpe: [8, 9], loadHint: 'moderate' };
      break;
    case 'recomp':
      base =
        slot.category === 'compound'
          ? { sets: 4, reps: '8–10', restSeconds: 120, rpe: [7, 8], loadHint: 'moderate' }
          : { sets: 3, reps: '10–12', restSeconds: 75, rpe: [8, 9], loadHint: 'light' };
      break;
    case 'fat_loss':
      base =
        slot.category === 'compound'
          ? { sets: 3, reps: '8–12', restSeconds: 90, rpe: [7, 8], loadHint: 'moderate' }
          : { sets: 3, reps: '12–15', restSeconds: 60, rpe: [8, 9], loadHint: 'light' };
      break;
    case 'endurance':
      base =
        slot.category === 'compound'
          ? { sets: 3, reps: '12–15', restSeconds: 60, rpe: [6, 7], loadHint: 'light' }
          : { sets: 2, reps: '15–20', restSeconds: 45, rpe: [7, 8], loadHint: 'light' };
      break;
    case 'health':
    default:
      base =
        slot.category === 'compound'
          ? { sets: 2, reps: '10–12', restSeconds: 90, rpe: [6, 7], loadHint: 'moderate' }
          : { sets: 2, reps: '12–15', restSeconds: 60, rpe: [6, 7], loadHint: 'light' };
      break;
  }

  if (slot.category === 'core') {
    return { sets: beginner ? 2 : 3, reps: '30–45 秒', restSeconds: 45, rpe: [6, 7], loadHint: 'bodyweight' };
  }

  let result = base;

  if (beginner) {
    /* 新手：减少组数、延长休息、降低强度上限 */
    result = {
      ...base,
      sets: Math.max(2, base.sets - 1),
      restSeconds: base.restSeconds + 15,
      rpe: [Math.max(5, base.rpe[0] - 1), Math.max(6, base.rpe[1] - 0.5)],
      loadHint: base.loadHint === 'heavy' ? 'moderate' : base.loadHint,
    };
  }

  /* 时间紧：压缩组数与组间休息，而不是硬塞动作 */
  if (minutesPerSession <= 35) {
    result = {
      ...result,
      sets: Math.min(result.sets, 3),
      restSeconds: Math.min(result.restSeconds, 90),
    };
  }
  if (minutesPerSession <= 25) {
    result = {
      ...result,
      sets: Math.min(result.sets, 2),
      restSeconds: Math.min(result.restSeconds, 60),
    };
  }

  return result;
}

/* ── 动作筛选与打分 ─────────────────────────────────────────── */

export function isEquipmentAvailable(exercise: CatalogExercise, equipment: string[]): boolean {
  const required = exercise.equipment.filter((item) => item !== '徒手');
  return required.every((item) => equipment.includes(item));
}

export function isContraindicated(exercise: CatalogExercise, limitations: string[]): boolean {
  return exercise.contraindications.some((item) => limitations.includes(item));
}

function levelAllowed(exercise: CatalogExercise, level: Level): boolean {
  if (level === 'advanced') return true;
  if (level === 'beginner') return exercise.level !== 'advanced';
  return exercise.level !== 'advanced' || exercise.kind === 'compound';
}

function scoreExercise(exercise: CatalogExercise, goal: GoalKey, level: Level, weeklyUse: number): number {
  let score = 0;
  if (exercise.kind === 'compound') score += 30;
  else if (exercise.kind === 'isolation') score += 10;
  else if (exercise.kind === 'core') score += 6;
  else if (exercise.kind === 'cardio') score += 8;

  if (exercise.goals.includes(goal)) score += 20;
  if (exercise.level === 'beginner' && level === 'beginner') score += 8;
  if (exercise.level === level) score += 5;
  score -= weeklyUse * 6;
  return score;
}

function estimateExerciseMinutes(exercise: PlannedExercise): number {
  if (exercise.durationMinutes) return exercise.durationMinutes;
  const setSeconds = 45;
  return (exercise.sets * (setSeconds + exercise.restSeconds)) / 60;
}

/* ── 生成 ──────────────────────────────────────────────────── */

export interface GeneratePlanInput {
  profile: Profile;
  weightKg: number | null;
  now?: Date;
  effectiveFrom?: string;
  version?: number;
  planId?: string;
}

export function snapshotProfile(profile: Profile, weightKg: number | null): ProfileSnapshot {
  return {
    goal: profile.goal,
    level: profile.level,
    activityLevel: profile.activityLevel,
    daysPerWeek: profile.daysPerWeek,
    minutesPerSession: profile.minutesPerSession,
    equipment: [...profile.equipment].sort(),
    limitations: [...profile.limitations].sort(),
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg,
  };
}

/** 训练条件的指纹：用于判断「档案变了，计划是否需要重新生成」 */
export function planFingerprint(snapshot: ProfileSnapshot): string {
  return [
    snapshot.goal,
    snapshot.level,
    snapshot.daysPerWeek,
    snapshot.minutesPerSession,
    snapshot.equipment.join('|'),
    snapshot.limitations.join('|'),
  ].join('::');
}

export function daysForWeek(daysPerWeek: number): number[] {
  const normalized = Math.min(6, Math.max(2, Math.round(daysPerWeek)));
  return SPLITS[normalized].days;
}

export function splitLabelFor(daysPerWeek: number): string {
  const normalized = Math.min(6, Math.max(2, Math.round(daysPerWeek)));
  return SPLITS[normalized].label;
}

function pickExercise(
  slot: Slot,
  candidates: CatalogExercise[],
  used: Set<string>,
  usage: Map<string, number>,
  goal: GoalKey,
  level: Level,
): CatalogExercise | null {
  const pool = candidates.filter((exercise) => {
    if (used.has(exercise.id)) return false;
    if (slot.category === 'core') return exercise.kind === 'core';
    if (slot.category === 'cardio') return exercise.kind === 'cardio';
    if (exercise.kind === 'cardio' || exercise.kind === 'core') return false;
    if (slot.pattern && exercise.pattern !== slot.pattern) return false;
    if (!slot.groups.includes(exercise.group)) return false;
    return true;
  });

  if (pool.length === 0) return null;

  const sorted = [...pool].sort((a, b) => {
    const scoreDiff =
      scoreExercise(b, goal, level, usage.get(b.id) ?? 0) -
      scoreExercise(a, goal, level, usage.get(a.id) ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return a.id.localeCompare(b.id);
  });

  return sorted[0];
}

function cardioMinutesFor(goal: GoalKey): number {
  switch (goal) {
    case 'fat_loss':
      return 20;
    case 'endurance':
      return 25;
    case 'health':
      return 15;
    case 'recomp':
      return 12;
    default:
      return 0;
  }
}

function buildWorkout(
  template: DayTemplate,
  dayIndex: number,
  available: CatalogExercise[],
  usage: Map<string, number>,
  profile: Profile,
  planId: string,
): PlannedWorkout {
  const budget = Math.max(15, profile.minutesPerSession);
  const warmup = 8;
  const used = new Set<string>();
  const exercises: PlannedExercise[] = [];
  let minutes = warmup;

  const cardioBlock = cardioMinutesFor(profile.goal);

  for (const slot of template.slots) {
    if (minutes >= budget * 0.95) break;
    const exercise = pickExercise(slot, available, used, usage, profile.goal, profile.level);
    if (!exercise) continue;

    const prescription = prescriptionFor(profile.goal, profile.level, slot, budget);
    const planned: PlannedExercise = {
      exerciseId: exercise.id,
      sets: prescription.sets,
      reps: prescription.reps,
      restSeconds: prescription.restSeconds,
      rpe: prescription.rpe,
      loadHint: prescription.loadHint,
    };

    const estimate = estimateExerciseMinutes(planned);
    if (minutes + estimate > budget * 1.02 && exercises.length >= 3) continue;

    exercises.push(planned);
    used.add(exercise.id);
    usage.set(exercise.id, (usage.get(exercise.id) ?? 0) + 1);
    minutes += estimate;
  }

  /* 有氧收尾：按目标决定是否安排，且必须留出时间 */
  if (cardioBlock > 0 && minutes + cardioBlock <= budget * 1.05) {
    const cardio = pickExercise(SLOT.cardio, available, used, usage, profile.goal, profile.level);
    if (cardio) {
      exercises.push({
        exerciseId: cardio.id,
        sets: 1,
        reps: `${cardioBlock} 分钟`,
        restSeconds: 0,
        rpe: [5, 6],
        loadHint: 'bodyweight',
        durationMinutes: cardioBlock,
      });
      used.add(cardio.id);
      usage.set(cardio.id, (usage.get(cardio.id) ?? 0) + 1);
      minutes += cardioBlock;
    }
  }

  /* 兜底：时间极短时也要有核心内容 */
  if (exercises.every((exercise) => exercise.durationMinutes)) {
    const fallback = pickExercise(SLOT.core, available, used, usage, profile.goal, profile.level);
    if (fallback) {
      const prescription = prescriptionFor(profile.goal, profile.level, SLOT.core, budget);
      exercises.push({
        exerciseId: fallback.id,
        sets: prescription.sets,
        reps: prescription.reps,
        restSeconds: prescription.restSeconds,
        rpe: prescription.rpe,
        loadHint: prescription.loadHint,
      });
      minutes += estimateExerciseMinutes(exercises[exercises.length - 1]);
    }
  }

  /* 兜底：器材受限导致动作过少时，补足到 3 个力量动作 */
  let strengthCount = exercises.filter((exercise) => !exercise.durationMinutes).length;
  if (strengthCount < 3) {
    const extras = available
      .filter(
        (exercise) =>
          !used.has(exercise.id) && exercise.kind !== 'cardio' && exercise.kind !== 'isolation',
      )
      .sort((a, b) => {
        const diff =
          scoreExercise(b, profile.goal, profile.level, usage.get(b.id) ?? 0) -
          scoreExercise(a, profile.goal, profile.level, usage.get(a.id) ?? 0);
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
      });

    for (const extra of extras) {
      if (strengthCount >= 3) break;
      const prescription = prescriptionFor(profile.goal, profile.level, {
        groups: [extra.group],
        category: extra.kind === 'core' ? 'core' : 'compound',
      }, budget);
      exercises.push({
        exerciseId: extra.id,
        sets: prescription.sets,
        reps: prescription.reps,
        restSeconds: prescription.restSeconds,
        rpe: prescription.rpe,
        loadHint: prescription.loadHint,
      });
      used.add(extra.id);
      usage.set(extra.id, (usage.get(extra.id) ?? 0) + 1);
      minutes += estimateExerciseMinutes(exercises[exercises.length - 1]);
      strengthCount += 1;
    }
  }

  const groups = new Set<string>();
  for (const planned of exercises) {
    const exercise = exerciseCatalog.find((item) => item.id === planned.exerciseId);
    if (exercise && exercise.group !== 'cardio') groups.add(exercise.group);
  }

  return {
    id: `${planId}-d${dayIndex}`,
    dayIndex,
    weekday: dayIndex + 1,
    title: template.title,
    trainingType: template.type,
    muscleGroups: [...groups].map((group) => groupLabel(group)),
    estimatedMinutes: Math.round(minutes),
    exercises,
  };
}

const GROUP_CN = GROUP_LABELS;

function groupLabel(group: string): string {
  return GROUP_CN[group as ExerciseGroup] ?? group;
}

function rationaleFor(profile: Profile, split: string, days: number): string {
  const goalText: Record<GoalKey, string> = {
    fat_loss: '保留抗阻训练并搭配有氧，避免只做有氧导致肌肉流失',
    muscle_gain: '以抗阻训练为主，主项留足组间休息，关注渐进负荷',
    recomp: '力量与有氧结合，优先保证主要肌群的训练频率',
    strength: '主项低次数、长休息，围绕深蹲/卧推/硬拉类动作',
    endurance: '中低强度、多次数，配合稳态有氧',
    health: '训练量保守，覆盖全身主要动作模式，优先可持续',
  };

  return `${split}：每周 ${days} 练，${
    profile.minutesPerSession
  } 分钟一次。${goalText[profile.goal]}。动作已按你的器材与运动限制筛选。`;
}

export function generateWorkoutPlan(input: GeneratePlanInput): WorkoutPlan {
  const profile = input.profile;
  const now = input.now ?? new Date();
  const days = Math.min(6, Math.max(2, Math.round(profile.daysPerWeek)));
  const split = SPLITS[days];
  const effectiveFrom = input.effectiveFrom ?? toKey(now);
  const version = input.version ?? 1;

  const available = exerciseCatalog.filter(
    (exercise) =>
      isEquipmentAvailable(exercise, profile.equipment) &&
      !isContraindicated(exercise, profile.limitations) &&
      levelAllowed(exercise, profile.level),
  );

  /* id 由生效日 + 版本决定，重复生成同一天同一版本会得到相同 id */
  const planId = input.planId ?? `plan-${effectiveFrom}-v${version}`;
  const usage = new Map<string, number>();

  const weeklySchedule = split.days.map((dayIndex, index) =>
    buildWorkout(split.templates[index], dayIndex, available, usage, profile, planId),
  );

  return {
    id: planId,
    version,
    createdAt: now.toISOString(),
    effectiveFrom,
    goal: profile.goal,
    level: profile.level,
    daysPerWeek: days,
    minutesPerSession: profile.minutesPerSession,
    split: split.label,
    rationale: rationaleFor(profile, split.label, days),
    profileSnapshot: snapshotProfile(profile, input.weightKg),
    weeklySchedule,
    source: 'rule_engine',
  };
}

function toKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 下一个周一（今天是周一则取下周一），用于新版本默认生效日 */
export function nextMondayKey(now: Date = new Date()): string {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = date.getDay(); // 0=周日
  const delta = day === 1 ? 7 : (8 - day) % 7;
  date.setDate(date.getDate() + delta);
  return toKey(date);
}

export function planIsOutdated(plan: WorkoutPlan, profile: Profile, weightKg: number | null): boolean {
  return planFingerprint(plan.profileSnapshot) !== planFingerprint(snapshotProfile(profile, weightKg));
}

export function totalSets(plan: WorkoutPlan): number {
  return plan.weeklySchedule.reduce(
    (sum, day) => sum + day.exercises.reduce((inner, exercise) => inner + exercise.sets, 0),
    0,
  );
}

export function planEquipment(plan: WorkoutPlan): string[] {
  const ids = new Set(plan.weeklySchedule.flatMap((day) => day.exercises.map((item) => item.exerciseId)));
  const equipment = new Set<string>();
  for (const id of ids) {
    const exercise = exerciseCatalog.find((item) => item.id === id);
    exercise?.equipment.filter((item) => item !== '徒手').forEach((item) => equipment.add(item));
  }
  return [...equipment].sort();
}
