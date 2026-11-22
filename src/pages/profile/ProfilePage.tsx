import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, RotateCcw, X } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { ProfileSummary } from '@/features/profile/ProfileSummary';
import { profile } from '@/mocks/profile';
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

const injuryOptions = ['膝', '下背', '肩', '腕', '肘', '髋', '踝', '颈'];
const allergenOptions = ['无', '花生', '坚果', '乳制品', '海鲜', '麸质', '鸡蛋'];

const goalLabels: Record<string, string> = {
  fat_loss: '减脂',
  muscle_gain: '增肌',
  recomp: '身体重组',
  strength: '力量提升',
};

const levelLabels: Record<string, string> = {
  beginner: '初学者',
  intermediate: '进阶',
  advanced: '高级',
};

type FormState = {
  name: string;
  age: string;
  sex: 'male' | 'female';
  heightCm: string;
  weightKg: string;
  goal: string;
  level: string;
  daysPerWeek: string;
  minutesPerSession: string;
  equipment: string[];
  diet: string;
  allergies: string[];
  dislikeInput: string;
  dislikes: string[];
  injuries: string[];
};

type Errors = Partial<Record<'name' | 'age' | 'heightCm' | 'weightKg', string>>;

const initial: FormState = {
  name: profile.name,
  age: String(profile.age),
  sex: profile.sex,
  heightCm: String(profile.heightCm),
  weightKg: String(profile.weightKg),
  goal: profile.goal,
  level: profile.level,
  daysPerWeek: String(profile.daysPerWeek),
  minutesPerSession: String(profile.minutesPerSession),
  equipment: profile.equipment,
  diet: profile.dietLabel,
  allergies: ['无'],
  dislikeInput: '',
  dislikes: profile.dislikes,
  injuries: [],
};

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
  const [form, setForm] = useState<FormState>(initial);
  const [saved, setSaved] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'saved'>('idle');

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  /* 有未保存修改时提醒离开 */
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatus('idle');
  };

  const toggleIn = (key: 'equipment' | 'injuries', value: string) => {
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
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!form.name.trim()) next.name = '请填写称呼';
    const age = Number(form.age);
    if (!Number.isFinite(age) || age < 14 || age > 90) next.age = '请输入 14–90 岁之间的年龄';
    const height = Number(form.heightCm);
    if (!Number.isFinite(height) || height < 120 || height > 230)
      next.heightCm = '请输入 120–230 cm 之间的身高';
    const weight = Number(form.weightKg);
    if (!Number.isFinite(weight) || weight < 30 || weight > 250)
      next.weightKg = '请输入 30–250 kg 之间的体重';
    return next;
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    const firstError = (Object.keys(next) as (keyof Errors)[])[0];
    if (firstError) {
      document.getElementById(firstError)?.focus();
      setStatus('idle');
      return;
    }
    setSaved(form);
    setStatus('saved');
  };

  const onReset = () => {
    setForm(saved);
    setErrors({});
    setStatus('idle');
  };

  return (
    <div>
      <PageHeader
        title="我的档案"
        description="这些信息决定训练容量与每日热量目标。改动保存后，旧计划会被标记为需要重新生成。"
      />

      <div className="grid gap-6 lg:grid-cols-[300px_1fr] lg:gap-10">
        <ProfileSummary
          name={form.name}
          age={Number(form.age) || 0}
          sex={form.sex}
          heightCm={Number(form.heightCm) || 0}
          weightKg={Number(form.weightKg) || 0}
          goalLabel={goalLabels[form.goal] ?? form.goal}
          levelLabel={`${levelLabels[form.level] ?? form.level} · 训练 3 年`}
          dirty={dirty}
        />

        <form onSubmit={onSubmit} noValidate className="min-w-0">
          <Section title="基本信息" description="用于计算基础代谢与训练强度。">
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
                  items={[
                    { value: 'male', label: '男' },
                    { value: 'female', label: '女' },
                  ]}
                  className="w-fit"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field id="height" label="身高" error={errors.heightCm}>
                  <div className="relative">
                    <Input
                      id="height"
                      name="height"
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
                <Field id="weight" label="体重" error={errors.weightKg}>
                  <div className="relative">
                    <Input
                      id="weight"
                      name="weight"
                      autoComplete="off"
                      type="number"
                      inputMode="decimal"
                      value={form.weightKg}
                      invalid={Boolean(errors.weightKg)}
                      onChange={(event) => set('weightKg', event.target.value)}
                      className="pr-8"
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                      kg
                    </span>
                  </div>
                </Field>
              </div>
            </div>
          </Section>

          <Section title="目标与训练经验" description="决定分化方式、每周组数与强度区间。">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="goal" label="主要目标">
                <Select
                  id="goal"
                  value={form.goal}
                  onChange={(event) => set('goal', event.target.value)}
                >
                  <option value="muscle_gain">增肌</option>
                  <option value="fat_loss">减脂</option>
                  <option value="recomp">身体重组</option>
                  <option value="strength">力量提升</option>
                </Select>
              </Field>
              <Field id="level" label="训练经验">
                <Select
                  id="level"
                  value={form.level}
                  onChange={(event) => set('level', event.target.value)}
                >
                  <option value="beginner">初学者（不到 1 年）</option>
                  <option value="intermediate">进阶（1–3 年）</option>
                  <option value="advanced">高级（3 年以上）</option>
                </Select>
              </Field>
              <Field id="days" label="每周训练天数" hint="初学者建议 3–4 天">
                <Select
                  id="days"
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
              <Field id="minutes" label="单次训练时长">
                <Select
                  id="minutes"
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

          <Section title="饮食偏好" description="用于生成每日餐单与替换方案。">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="diet" label="饮食方式">
                <Select
                  id="diet"
                  value={form.diet}
                  onChange={(event) => set('diet', event.target.value)}
                >
                  <option>无特殊限制</option>
                  <option>素食</option>
                  <option>蛋奶素</option>
                  <option>清真</option>
                  <option>低乳糖</option>
                  <option>无麸质</option>
                </Select>
              </Field>
              <div className="flex flex-col gap-1.5">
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
              {injuryOptions.map((item) => (
                <ToggleChip
                  key={item}
                  checked={form.injuries.includes(item)}
                  onChange={() => toggleIn('injuries', item)}
                >
                  {item}
                </ToggleChip>
              ))}
            </div>
            {form.injuries.length > 0 ? (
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
                ? '已保存（Phase 1 仅保存在页面状态中）'
                : dirty
                  ? '有未保存的修改'
                  : '档案已同步'}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={onReset} disabled={!dirty} className="flex-1 sm:flex-none">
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
    </div>
  );
}
