import type {
  ActivityLevel,
  DietPreference,
  GoalKey,
  Level,
  Profile,
  Sex,
} from '@/domain/profile';
import { emptyProfile } from '@/domain/profile';

/** 表单层的字符串状态：输入框保持字符串，提交时再转成领域类型 */
export interface ProfileFormState {
  name: string;
  age: string;
  sex: Sex;
  heightCm: string;
  goal: GoalKey;
  level: Level;
  activityLevel: ActivityLevel;
  daysPerWeek: string;
  minutesPerSession: string;
  equipment: string[];
  diet: DietPreference;
  dailyBudget: string;
  allergies: string[];
  dislikeInput: string;
  dislikes: string[];
  limitations: string[];
}

export function profileToForm(profile: Profile): ProfileFormState {
  return {
    name: profile.name,
    age: profile.age === null ? '' : String(profile.age),
    sex: profile.sex,
    heightCm: profile.heightCm === null ? '' : String(profile.heightCm),
    goal: profile.goal,
    level: profile.level,
    activityLevel: profile.activityLevel,
    daysPerWeek: String(profile.daysPerWeek),
    minutesPerSession: String(profile.minutesPerSession),
    equipment: profile.equipment,
    diet: profile.diet,
    dailyBudget: profile.dailyBudget === null ? '' : String(profile.dailyBudget),
    allergies: profile.allergies,
    dislikeInput: '',
    dislikes: profile.dislikes,
    limitations: profile.limitations,
  };
}

export const emptyProfileForm: ProfileFormState = profileToForm(emptyProfile);
