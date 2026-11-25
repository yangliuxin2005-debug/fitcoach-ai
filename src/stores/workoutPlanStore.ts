import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isDateKey } from '@/domain/dateKey';
import type { WorkoutPlan } from '@/domain/workoutPlan';
import { STORAGE_PREFIX, createResilientStorage, isRecord, quarantineRaw } from '@/lib/storage';

export const WORKOUT_PLAN_STORAGE_KEY = `${STORAGE_PREFIX}:workout-plans`;
const SCHEMA_VERSION = 1;

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function sanitizePlan(input: unknown): WorkoutPlan | null {
  if (!isRecord(input)) return null;
  if (typeof input.id !== 'string' || input.id.length === 0) return null;
  if (!isNumber(input.version) || input.version < 1) return null;
  if (!isDateKey(input.effectiveFrom)) return null;
  if (!Array.isArray(input.weeklySchedule) || input.weeklySchedule.length === 0) return null;

  const weeklySchedule = input.weeklySchedule
    .filter(
      (workout): workout is Record<string, unknown> =>
        isRecord(workout) &&
        isNumber(workout.dayIndex) &&
        workout.dayIndex >= 0 &&
        workout.dayIndex <= 6 &&
        Array.isArray(workout.exercises),
    )
    .map((workout) => ({
      id: typeof workout.id === 'string' ? workout.id : `d${workout.dayIndex}`,
      dayIndex: Number(workout.dayIndex),
      weekday: Number(workout.dayIndex) + 1,
      title: typeof workout.title === 'string' ? workout.title : '训练',
      trainingType: (typeof workout.trainingType === 'string'
        ? workout.trainingType
        : 'full_body') as WorkoutPlan['weeklySchedule'][number]['trainingType'],
      muscleGroups: Array.isArray(workout.muscleGroups)
        ? workout.muscleGroups.filter((item): item is string => typeof item === 'string')
        : [],
      estimatedMinutes: isNumber(workout.estimatedMinutes) ? workout.estimatedMinutes : 45,
      exercises: (workout.exercises as unknown[])
        .filter(
          (exercise): exercise is Record<string, unknown> =>
            isRecord(exercise) && typeof exercise.exerciseId === 'string',
        )
        .map((exercise) => ({
          exerciseId: String(exercise.exerciseId),
          sets: isNumber(exercise.sets) ? exercise.sets : 3,
          reps: typeof exercise.reps === 'string' ? exercise.reps : '10',
          restSeconds: isNumber(exercise.restSeconds) ? exercise.restSeconds : 90,
          rpe: Array.isArray(exercise.rpe) && exercise.rpe.length === 2
            ? ([Number(exercise.rpe[0]), Number(exercise.rpe[1])] as [number, number])
            : ([7, 8] as [number, number]),
          loadHint: (typeof exercise.loadHint === 'string'
            ? exercise.loadHint
            : 'moderate') as WorkoutPlan['weeklySchedule'][number]['exercises'][number]['loadHint'],
          durationMinutes: isNumber(exercise.durationMinutes) ? exercise.durationMinutes : undefined,
          notes: typeof exercise.notes === 'string' ? exercise.notes : undefined,
        })),
    }));

  if (weeklySchedule.length === 0) return null;

  return {
    id: input.id,
    version: input.version,
    createdAt: typeof input.createdAt === 'string' ? input.createdAt : new Date().toISOString(),
    effectiveFrom: input.effectiveFrom,
    goal: input.goal as WorkoutPlan['goal'],
    level: input.level as WorkoutPlan['level'],
    daysPerWeek: isNumber(input.daysPerWeek) ? input.daysPerWeek : weeklySchedule.length,
    minutesPerSession: isNumber(input.minutesPerSession) ? input.minutesPerSession : 60,
    split: typeof input.split === 'string' ? input.split : '自定义',
    rationale: typeof input.rationale === 'string' ? input.rationale : '',
    profileSnapshot: isRecord(input.profileSnapshot)
      ? (input.profileSnapshot as unknown as WorkoutPlan['profileSnapshot'])
      : {
          goal: 'health',
          level: 'beginner',
          activityLevel: 'moderate',
          daysPerWeek: weeklySchedule.length,
          minutesPerSession: 60,
          equipment: [],
          limitations: [],
          age: null,
          heightCm: null,
          weightKg: null,
        },
    weeklySchedule,
    source: 'rule_engine',
  };
}

export function sanitizePlans(input: unknown): WorkoutPlan[] {
  if (!Array.isArray(input)) return [];
  const plans = input
    .map(sanitizePlan)
    .filter((plan): plan is WorkoutPlan => plan !== null)
    .sort((a, b) => a.version - b.version);

  /* 版本号去重：同版本只保留最后一个 */
  const byVersion = new Map<number, WorkoutPlan>();
  for (const plan of plans) byVersion.set(plan.version, plan);
  return [...byVersion.values()].sort((a, b) => a.version - b.version);
}

interface WorkoutPlanStore {
  plans: WorkoutPlan[];
  /** 保存并启用一个新版本（同 id 覆盖） */
  savePlan: (plan: WorkoutPlan) => void;
  replace: (plans: WorkoutPlan[]) => void;
  reset: () => void;
}

export const useWorkoutPlanStore = create<WorkoutPlanStore>()(
  persist(
    (set, get) => ({
      plans: [],

      savePlan: (plan) => {
        const others = get().plans.filter((item) => item.id !== plan.id && item.version !== plan.version);
        set({ plans: [...others, plan].sort((a, b) => a.version - b.version) });
      },

      replace: (plans) => set({ plans: sanitizePlans(plans) }),

      reset: () => set({ plans: [] }),
    }),
    {
      name: WORKOUT_PLAN_STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(createResilientStorage),
      partialize: (state) => ({ plans: state.plans }),
      migrate: (persisted, version) => {
        if (version < 1) {
          return { plans: sanitizePlans((persisted as { plans?: unknown })?.plans) };
        }
        if (!isRecord(persisted) || !Array.isArray(persisted.plans)) {
          quarantineRaw('workout-plans', persisted);
          return { plans: [] };
        }
        return { plans: sanitizePlans(persisted.plans) };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) quarantineRaw('workout-plans', error);
        if (state) state.plans = sanitizePlans(state.plans);
      },
    },
  ),
);
