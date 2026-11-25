import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field, Input, Select } from '@/components/ui/Field';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { ProfileSummary } from '@/features/profile/ProfileSummary';
import { DataManagement } from '@/features/data/DataManagement';
import {
  ACTIVITY_LABELS,
  DIET_LABELS,
  GOAL_LABELS,
  LEVEL_LABELS,
  emptyProfile,
  type ActivityLevel,
  type DietPreference,
  type GoalKey,
  type Level,
  type Profile,
  type ProfileErrors,
  type Sex,
} from '@/domain/profile';
import { profileToForm, type ProfileFormState } from '@/features/profile/formState';
import { usePersistHydrated } from '@/lib/storage/usePersistHydrated';
import { useProfileStore } from '@/stores/profileStore';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { latestWeight } from '@/domain/bodyMetrics';
import { useToastStore } from '@/stores/toastStore';
import { cn } from '@/lib/cn';

const equipmentOptions = [
  '杠铃',
  '哑铃',
  '可调哑铃凳',
  '引体向上架',
  '绳索/龙门架',
  '跑步机',
  '腿举机',
  '动感单车',
  '壶铃',
  '弹力带',
  '徒手',
];

const limitationOptions = ['膝', '下背', '肩', '腕', '肘', '髋', '踝', '颈'];
const allergenOptions = ['无', '花生', '坚果', '乳制品', '海鲜', '麸质', '鸡蛋'];

const sexItems: { value: Sex; label: string }[] = [
  { value: 'male', label: '男' },
  { value: 'female', label: '女' },
  { value: 'unspecified', label: '不透露' },
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-line py-6 first:border-t-0 first:pt-0">
      <div className="mb-4">
        <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-[12px] text-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export default function ProfilePage() {
  const profile = useProfileStore((state) => state.profile);
  const save = useProfileStore((state) => state.save);
  const resetProfile = useProfileStore((state) => state.reset);
  const hydrated = usePersistHydrated(useProfileStore);
  const showToast = useToastStore((state) => state.show);
  const entries = useBodyMetricsStore((state) => state.entries);
  const currentWeight = latestWeight(entries)?.value ?? 0;

  const [form, setForm] = useState<ProfileFormState>(() => profileToForm(profile));
  const [baseline, setBaseline] = useState<ProfileFormState>(() => profileToForm(profile));
  const [syncedProfile, setSyncedProfile] = useState(profile);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [status, setStatus] = useState<'idle' | 'saved'>('idle');
  const [resetOpen, setResetOpen] = useState(false);

  /* 外部数据变化（首次 hydration / 导入）时同步表单。
     React 官方推荐的「渲染期调整 state」写法，避免 effect 级联渲染。 */
  if (profile !== syncedProfile) {
    const next = profileToForm(profile);
    setSyncedProfile(profile);
    setForm(next);
    setBaseline(next);
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const set = <K extends keyof ProfileFormState>(key: K, value: ProfileFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatus('idle');
  };

  const toggleIn = (key: 'equipment' | 'limitations', value: string) => {
    setForm((prev) => {
      const list = prev[key];
      return {
        ...prev,
        [key]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value],
      };
    });
    setStatus('idle');
  };

  const toggleAllergy = (value: string) => {
    setForm((prev) => {
      if (value === '无') return { ...prev, allergies: ['无'] };
      const without = prev.allergies.filter((item) => item !== '无');
      return {
        ...prev,
        allergies: without.includes(value)
          ? without.filter((item) => item !== value)
          : [...without, value],
      };
    });
    setStatus('idle');
  };

  const addDislike = () => {
    const value = form.dislikeInput.trim();
    if (!value || form.dislikes.includes(value)) return;
    setForm((prev) => ({ ...prev, dislikes: [...prev.dislikes, value], dislikeInput: '' }));
    setStatus('idle');
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next: Profile = {
      name: form.name.trim(),
      age: form.age === '' ? null : Number(form.age),
      sex: form.sex,
      heightCm: form.heightCm === '' ? null : Number(form.heightCm),
      goal: form.goal,
      level: form.level,
      activityLevel: form.activityLevel,
      daysPerWeek: Number(form.daysPerWeek),
      minutesPerSession: Number(form.minutesPerSession),
      equipment: form.equipment,
      diet: form.diet,
      dailyBudget: form.dailyBudget === '' ? null : Number(form.dailyBudget),
      allergies: form.allergies,
      dislikes: form.dislikes,
      limitations: form.limitations,
      updatedAt: null,
    };

    const result = save(next);
    if (!result.ok) {
      setErrors(result.errors);
      const first = Object.keys(result.errors)[0];
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    setStatus('saved');
    showToast('个人档案已保存');
  };

  const onReset = () => {
    resetProfile();
    const fresh = profileToForm(emptyProfile);
    setForm(fresh);
    setBaseline(fresh);
    setErrors({});
    setStatus('idle');
    setResetOpen(false);
    showToast('档案已清空');
  };

  if (!hydrated) {
    return (
      <div className="animate-pulse space-y-4" aria-busy="true">
        <div className="h-3 w-24 rounded-pill bg-sunken" />
        <div className="h-8 w-56 rounded-tight bg-sunken" />
        <div className="h-64 rounded-panel bg-sunken" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="我的档案"
        description="这些信息决定训练容量与每日热量目标。体重不在这里填写，统一来自「身体数据」。"
      />

      <div className="grid gap-6 lg:grid-cols-[300px_1fr] lg:gap-10">
        <ProfileSummary
          name={form.name}
          age={Number(form.age) || 0}
          sex={form.sex}
          heightCm={Number(form.heightCm) || 0}
          weightKg={currentWeight}
          goalLabel={GOAL_LABELS[form.goal]}
          levelLabel={LEVEL_LABELS[form.level]}
          dirty={dirty}
        />

        <form onSubmit={onSubmit} noValidate className="min-w-0">
          <Section title="基本信息" description="用于估算基础代谢与训练强度，只收集计算必需的信息。">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="name" label="称呼" error={errors.name}>
                <Input
                  id="name"
                  name="name"
                  autoComplete="off"
                  value={form.name}
                  invalid={Boolean(errors.name)}
                  onChange={(event) => set('name', event.target.value)}
                />
              </Field>
              <Field id="age" label="年龄" hint="未满 18 岁会自动启用更保守的建议" error={errors.age}>
                <Input
                  id="age"
                  name="age"
                  autoComplete="off"
                  type="number"
                  inputMode="numeric"
                  value={form.age}
                  invalid={Boolean(errors.age)}
                  onChange={(event) => set('age', event.target.value)}
                />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-ink">生理性别</span>
                <SegmentedControl
                  label="生理性别"
                  value={form.sex}
                  onChange={(value) => set('sex', value)}
                  items={sexItems}
                  className="w-fit"
                />
                <p className="text-[11px] text-muted">不填也可以，估算会取男女均值。</p>
              </div>
              <Field id="heightCm" label="身高" error={errors.heightCm}>
                <div className="relative">
                  <Input
                    id="heightCm"
                    name="heightCm"
                    autoComplete="off"
                    type="number"
                    inputMode="decimal"
                    value={form.heightCm}
                    invalid={Boolean(errors.heightCm)}
                    onChange={(event) => set('heightCm', event.target.value)}
                    className="pr-9"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                    cm
                  </span>
                </div>
              </Field>
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
              体重请在「身体数据」中记录，档案页不再单独保存一份体重，避免两处数字不一致。
            </p>
          </Section>

          <Section title="目标与训练经验" description="决定分化方式、每周组数与强度区间。">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="goal" label="主要目标">
                <Select
                  id="goal"
                  value={form.goal}
                  onChange={(event) => set('goal', event.target.value as GoalKey)}
                >
                  {Object.entries(GOAL_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="level" label="训练经验">
                <Select
                  id="level"
                  value={form.level}
                  onChange={(event) => set('level', event.target.value as Level)}
                >
                  <option value="beginner">初学者（不到 1 年）</option>
                  <option value="intermediate">进阶（1–3 年）</option>
                  <option value="advanced">高级（3 年以上）</option>
                </Select>
              </Field>
              <Field id="activityLevel" label="日常活动水平" hint="影响每日热量估算，不含训练本身">
                <Select
                  id="activityLevel"
                  value={form.activityLevel}
                  onChange={(event) => set('activityLevel', event.target.value as ActivityLevel)}
                >
                  {Object.entries(ACTIVITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="daysPerWeek" label="每周训练天数" hint="初学者建议 3–4 天">
                <Select
                  id="daysPerWeek"
                  value={form.daysPerWeek}
                  onChange={(event) => set('daysPerWeek', event.target.value)}
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      每周 {n} 天
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="minutesPerSession" label="单次训练时长">
                <Select
                  id="minutesPerSession"
                  value={form.minutesPerSession}
                  onChange={(event) => set('minutesPerSession', event.target.value)}
                >
                  {[30, 45, 60, 75, 90].map((n) => (
                    <option key={n} value={n}>
                      {n} 分钟
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Section>

          <Section title="可用器材" description="计划只会安排你实际能做的动作。">
            <div className="flex flex-wrap gap-2">
              {equipmentOptions.map((item) => (
                <ToggleChip
                  key={item}
                  checked={form.equipment.includes(item)}
                  onChange={() => toggleIn('equipment', item)}
                >
                  {item}
                </ToggleChip>
              ))}
            </div>
          </Section>

          <Section title="饮食偏好与预算" description="用于估算热量目标与日常采购，不做医疗建议。">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="diet" label="饮食方式">
                <Select
                  id="diet"
                  value={form.diet}
                  onChange={(event) => set('diet', event.target.value as DietPreference)}
                >
                  {Object.entries(DIET_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="dailyBudget" label="每日饮食预算" optional error={errors.dailyBudget}>
                <div className="relative">
                  <Input
                    id="dailyBudget"
                    name="dailyBudget"
                    autoComplete="off"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={form.dailyBudget}
                    invalid={Boolean(errors.dailyBudget)}
                    onChange={(event) => set('dailyBudget', event.target.value)}
                    className="pr-10"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                    元
                  </span>
                </div>
              </Field>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-[13px] font-medium text-ink">过敏与忌口</span>
                <div className="flex flex-wrap gap-2">
                  {allergenOptions.map((item) => (
                    <ToggleChip
                      key={item}
                      checked={form.allergies.includes(item)}
                      onChange={() => toggleAllergy(item)}
                    >
                      {item}
                    </ToggleChip>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <Field id="dislike" label="不想吃的食材" hint="按回车或点右侧加号添加">
                <div className="flex gap-2">
                  <Input
                    id="dislike"
                    name="dislike"
                    autoComplete="off"
                    value={form.dislikeInput}
                    placeholder="例如：香菜、洋葱…"
                    onChange={(event) => set('dislikeInput', event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addDislike();
                      }
                    }}
                  />
                  <Button
                    variant="secondary"
                    onClick={addDislike}
                    aria-label="添加食材"
                    className="shrink-0 px-3"
                  >
                    <Plus size={16} strokeWidth={2} aria-hidden />
                  </Button>
                </div>
              </Field>
              {form.dislikes.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {form.dislikes.map((item) => (
                    <li key={item}>
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-pill bg-sunken pr-2 pl-3 text-[12px] text-body">
                        {item}
                        <button
                          type="button"
                          aria-label={`移除 ${item}`}
                          onClick={() =>
                            set('dislikes', form.dislikes.filter((entry) => entry !== item))
                          }
                          className="grid size-5 place-items-center rounded-pill text-muted hover:bg-white hover:text-ink"
                        >
                          <X size={12} strokeWidth={2} aria-hidden />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </Section>

          <Section title="运动限制" description="选中后，计划会排除会加重该部位负担的动作。">
            <div className="flex flex-wrap gap-2">
              {limitationOptions.map((item) => (
                <ToggleChip
                  key={item}
                  checked={form.limitations.includes(item)}
                  onChange={() => toggleIn('limitations', item)}
                >
                  {item}
                </ToggleChip>
              ))}
            </div>
            {form.limitations.length > 0 ? (
              <p className="mt-3 flex items-start gap-2 rounded-tight bg-warn-soft px-3 py-2.5 text-[12px] leading-relaxed text-warn">
                有疼痛或伤病时，建议先咨询医生或康复师。这里只用于规避动作，不做诊断。
              </p>
            ) : null}
          </Section>

          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p
              className={cn('text-[12px]', status === 'saved' ? 'text-signal' : 'text-muted')}
              role="status"
              aria-live="polite"
            >
              {status === 'saved'
                ? '档案已保存到本机'
                : dirty
                  ? '有未保存的修改'
                  : profile.updatedAt
                    ? '档案已同步'
                    : '还没有填写档案'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setResetOpen(true)}
                className="text-danger hover:bg-danger-soft"
              >
                <Trash2 size={15} strokeWidth={1.8} aria-hidden />
                清空档案
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setForm(baseline);
                  setErrors({});
                  setStatus('idle');
                }}
                disabled={!dirty}
                className="flex-1 sm:flex-none"
              >
                <RotateCcw size={15} strokeWidth={1.8} aria-hidden />
                撤销
              </Button>
              <Button type="submit" variant="primary" disabled={!dirty} className="flex-1 sm:flex-none">
                保存档案
              </Button>
            </div>
          </div>
        </form>
      </div>

      <DataManagement />

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent
          title="清空个人档案？"
          description="会删除姓名、身高、目标、器材与偏好等全部档案信息，训练打卡和身体数据不受影响。此操作无法撤销。"
        >
          <div className="rounded-tight bg-warn-soft px-3 py-2.5 text-[12px] leading-relaxed text-warn">
            清空后每日营养目标需要重新估算，现有训练计划不会再自动匹配你的条件。
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              取消
            </Button>
            <Button variant="danger" onClick={onReset}>
              确认清空
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

