/** 仅供 Phase 1 使用的 Mock 类型。正式领域模型见 PROJECT_PLAN.md §6，Phase 2 落到 src/domain/types.ts。 */

export type Sex = 'male' | 'female';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type GoalKey = 'fat_loss' | 'muscle_gain' | 'recomp' | 'strength';

export interface UserProfileMock {
  name: string;
  initials: string;
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  bodyFatPct: number;
  goal: GoalKey;
  goalLabel: string;
  level: Level;
  levelLabel: string;
  daysPerWeek: number;
  minutesPerSession: number;
  startedWeeks: number;
  activityLabel: string;
  equipment: string[];
  dietLabel: string;
  allergies: string[];
  dislikes: string[];
  injuries: string[];
  weeklyWeightChangeKg: number;
}

export type Pattern = 'squat' | 'hinge' | 'push_h' | 'push_v' | 'pull_h' | 'pull_v' | 'core' | 'cardio';

export interface ExerciseMock {
  id: string;
  name: string;
  en: string;
  pattern: Pattern;
  patternLabel: string;
  primary: string[];
  equipment: string[];
  level: Level;
  tempo: string;
  cues: string[];
  mistakes: string[];
  altIds: string[];
}

export type DayKind = 'training' | 'rest' | 'active_recovery';

export interface PlanBlockMock {
  exerciseId: string;
  sets: number;
  reps: string;
  restSec: number;
  rpe: [number, number];
  loadHint: 'bodyweight' | 'light' | 'moderate' | 'heavy';
  note?: string;
}

export interface PlanDayMock {
  /** 0 = 周一 … 6 = 周日 */
  index: number;
  kind: DayKind;
  title: string;
  focus: string[];
  estMinutes: number;
  blocks: PlanBlockMock[];
}

export type LogStatus = 'done' | 'skipped' | 'today' | 'upcoming' | 'rest';

export interface DayLogMock {
  index: number;
  status: LogStatus;
  rpe?: number;
  minutes?: number;
}

export interface MealMock {
  slot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  time: string;
  title: string;
  items: string[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  logged: boolean;
}

export interface NutritionTargetsMock {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  waterMl: number;
}

export interface PointMock {
  date: Date;
  value: number;
}

export interface MeasurementMock {
  label: string;
  value: number;
  unit: string;
  delta: number;
}
