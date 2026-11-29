import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Loader2, Sparkles, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { CONTEXT_CATEGORIES, buildAIContext, describeCategories, type ContextCategory } from '@/domain/aiContext';
import {
  FOCUS_LABELS,
  diffParameters,
  focusLabels,
  validateGeneratedPlan,
  validateRecommendation,
  withRecommendation,
  type AIWorkoutRecommendation,
} from '@/domain/aiWorkoutPlan';
import { GOAL_LABELS } from '@/domain/profile';
import { isProfileComplete, validateProfile } from '@/domain/profile';
import { latestWeight } from '@/domain/bodyMetrics';
import { todayKey } from '@/domain/dateKey';
import { generateWorkoutPlan, nextMondayKey, type WorkoutPlan } from '@/domain/workoutPlan';
import { AIClientError, requestWorkoutPlan } from '@/services/aiClient';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useCoachPrefsStore } from '@/stores/coachPrefsStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { useProfileStore } from '@/stores/profileStore';
import { useToastStore } from '@/stores/toastStore';
import { useTrainingStore } from '@/stores/trainingStore';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';
import { formatCN } from '@/lib/date';
import { parseDateKey } from '@/domain/dateKey';
import { cn } from '@/lib/cn';
import { PlanPreviewDialog } from './PlanPreviewDialog';

const QUICK_PROMPTS = [
  '我想制定一份增肌计划。',
  '我想制定一份减脂训练计划。',
  '我想加强胸部和背部。',
  '我只有哑铃和瑜伽垫。',
  '我每次只能训练30分钟。',
  '我想优化当前的训练计划。',
  '我想要一份适合健身新手的计划。',
];

type Step = 'describe' | 'review';

const FIELD_LABELS: Record<string, string> = {
  name: '称呼',
  age: '年龄',
  heightCm: '身高',
};

export function AiPlanDialog({
  onOpenChange,
  initialPrompt = '',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPrompt?: string;
}) {
  const profile = useProfileStore((state) => state.profile);
  const saveProfile = useProfileStore((state) => state.save);
  const plans = useWorkoutPlanStore((state) => state.plans);
  const savePlan = useWorkoutPlanStore((state) => state.savePlan);
  const records = useTrainingStore((state) => state.records);
  const entries = useBodyMetricsStore((state) => state.entries);
  const targets = useNutritionStore((state) => state.targets);
  const days = useNutritionStore((state) => state.days);
  const showToast = useToastStore((state) => state.show);

  const savedCategories = useCoachPrefsStore((state) => state.savedCategories);
  const savedRemember = useCoachPrefsStore((state) => state.remember);
  const consentAt = useCoachPrefsStore((state) => state.consentAt);
  const acceptConsent = useCoachPrefsStore((state) => state.acceptConsent);

  const [step, setStep] = useState<Step>('describe');
  const [text, setText] = useState(initialPrompt);
  const [enabled, setEnabled] = useState<ContextCategory[]>(() =>
    savedRemember ? savedCategories : [],
  );
  const [agreed, setAgreed] = useState(consentAt !== null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [recommendation, setRecommendation] = useState<AIWorkoutRecommendation | null>(null);
  const [model, setModel] = useState('');
  const [adopt, setAdopt] = useState(false);
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const profileReady = isProfileComplete(profile);
  const profileErrors = validateProfile(profile);
  const missingFields = Object.keys(profileErrors).map((key) => FIELD_LABELS[key] ?? key);

  const diffs = useMemo(
    () => (recommendation ? diffParameters(profile, recommendation) : []),
    [recommendation, profile],
  );
  const hasChanges = diffs.some((diff) => diff.changed);

  const effectiveProfile = useMemo(
    () => (recommendation && adopt ? withRecommendation(profile, recommendation) : profile),
    [recommendation, adopt, profile],
  );

  const contextPreview = useMemo(() => {
    if (enabled.length === 0) return null;
    return buildAIContext({
      profile,
      plans,
      records,
      metrics: entries,
      targets,
      days,
      categories: enabled,
    });
  }, [enabled, profile, plans, records, entries, targets, days]);

  const toggleCategory = (category: ContextCategory) => {
    setEnabled((prev) =>
      prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category],
    );
  };

  const generateRecommendation = async () => {
    if (!text.trim() || loading) return;
    setLoading(true);
    setError('');

    try {
      const built = enabled.length > 0 ? contextPreview : null;
      const response = await requestWorkoutPlan(text, {
        context: built?.context,
        contextCategories: enabled.length > 0 ? enabled : undefined,
      });

      const checked = validateRecommendation(response.recommendation);
      if (!checked.ok || !checked.value) {
        setError(checked.errors[0] ?? 'AI 返回的训练建议格式不正确，请重试');
        return;
      }

      if (enabled.length > 0 && !consentAt) acceptConsent();

      setRecommendation(checked.value);
      setModel(response.model);
      setAdopt(diffParameters(profile, checked.value).some((diff) => diff.changed));
      setStep('review');
    } catch (err) {
      setError(err instanceof AIClientError ? err.message : '生成训练建议失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const buildPlan = () => {
    if (!recommendation) return;
    setError('');

    const version = plans.length ? Math.max(...plans.map((item) => item.version)) + 1 : 1;
    const effectiveFrom = plans.length ? nextMondayKey() : todayKey();

    const draft = generateWorkoutPlan({
      profile: effectiveProfile,
      weightKg: latestWeight(entries)?.value ?? null,
      version,
      effectiveFrom,
    });

    const check = validateGeneratedPlan(draft, {
      profile: effectiveProfile,
      daysPerWeek: effectiveProfile.daysPerWeek,
      minutesPerSession: effectiveProfile.minutesPerSession,
    });

    if (!check.ok) {
      setError(`计划未通过安全检查：${check.issues[0]}（未保存任何内容）`);
      return;
    }

    setPlan(draft);
    setPreviewOpen(true);
  };

  const confirmPlan = (draft: WorkoutPlan, immediate: boolean) => {
    const finalPlan = immediate ? { ...draft, effectiveFrom: todayKey() } : draft;

    if (adopt && recommendation) {
      saveProfile({
        ...profile,
        goal: effectiveProfile.goal,
        daysPerWeek: effectiveProfile.daysPerWeek,
        minutesPerSession: effectiveProfile.minutesPerSession,
      });
    }

    savePlan(finalPlan);
    setPreviewOpen(false);
    showToast(
      finalPlan.version === 1
        ? 'AI 定制计划已生成'
        : `已启用第 ${finalPlan.version} 版计划，${formatCN(parseDateKey(finalPlan.effectiveFrom), 'M月d日')}生效`,
    );
    onOpenChange(false);
  };

  if (!profileReady) {
    return (
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent
          title="先完善个人档案"
          description="AI 需要你的目标、经验、每周时间与器材才能给出建议。"
        >
          <p className="text-[12.5px] leading-relaxed text-body">
            还缺少：{missingFields.length > 0 ? missingFields.join('、') : '必要信息'}。
          </p>
          <a
            href="/profile"
            className="mt-4 inline-flex h-11 items-center rounded-tight bg-ink px-4 text-sm font-medium text-ondark"
          >
            去完善档案
          </a>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent
          title="AI 定制训练计划"
          description="AI 只给出训练参数建议，最终计划仍由 FitPilot 规则引擎生成并逐项校验。"
          footer={
            step === 'describe' ? (
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" onClick={() => onOpenChange(false)}>
                  取消
                </Button>
                <Button
                  variant="primary"
                  onClick={() => void generateRecommendation()}
                  disabled={
                    !text.trim() || loading || (enabled.length > 0 && !agreed)
                  }
                >
                  {loading ? 'AI 正在分析…' : '生成训练建议'}
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={() => setStep('describe')}>
                  <ArrowLeft size={14} strokeWidth={2} aria-hidden />
                  返回修改
                </Button>
                <Button variant="primary" onClick={buildPlan}>
                  生成计划并预览
                </Button>
              </div>
            )
          }
        >
          {step === 'describe' ? (
            <div className="space-y-4">
              <div>
                <p className="text-[12px] text-body">用一句话描述你的目标或当前困扰：</p>
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={4}
                  maxLength={500}
                  aria-label="训练需求描述"
                  placeholder="例如：我每周能练 3 次，每次 45 分钟，只有哑铃和瑜伽垫，想先把胸背练起来。"
                  className="mt-2 w-full resize-none rounded-tight border border-line-strong bg-surface px-3 py-2.5 text-[13px] text-ink placeholder:text-muted/70 focus:border-signal"
                />
                <p className="mt-1 text-right text-[10.5px] text-muted">{text.length} / 500</p>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] text-muted">快捷描述</p>
                <ul className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <li key={prompt}>
                      <button
                        type="button"
                        onClick={() => setText(prompt)}
                        className="rounded-pill border border-line px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:border-ink/25 hover:text-ink"
                      >
                        {prompt.replace(/。$/, '')}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-tight border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-medium text-ink">本次可用的个人数据</p>
                  <span className="text-[10.5px] text-muted">默认不发送</span>
                </div>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {CONTEXT_CATEGORIES.map((item) => (
                    <li key={item.key}>
                      <label className="flex items-center gap-2 text-[11.5px] text-body">
                        <input
                          type="checkbox"
                          checked={enabled.includes(item.key)}
                          onChange={() => toggleCategory(item.key)}
                          aria-label={`规划时使用${item.label}`}
                          className="size-4 accent-[#1B7A4B]"
                        />
                        {item.label}
                        {item.sensitive ? <Badge tone="warn">敏感</Badge> : null}
                      </label>
                    </li>
                  ))}
                </ul>

                {enabled.length > 0 ? (
                  <div className="mt-2.5 space-y-2">
                    <p className="text-[11px] leading-relaxed text-muted">
                      将发送：{describeCategories(enabled)}（不含姓名、备注与完整历史）。
                    </p>
                    <label
                      className={cn(
                        'flex items-start gap-2 rounded-tight px-2.5 py-2 text-[11px] leading-relaxed',
                        agreed ? 'bg-signal-soft text-signal-deep' : 'bg-warn-soft text-warn',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={agreed}
                        onChange={(event) => setAgreed(event.target.checked)}
                        aria-label="我了解这些数据会经本地 Node 服务发送给 DeepSeek"
                        className="mt-0.5 size-4 accent-[#1B7A4B]"
                      />
                      {agreed
                        ? '已确认：以上类别会随本次请求发送，仅用于生成训练建议。'
                        : '我了解这些数据会经本地 Node 服务发送给 DeepSeek，仅用于生成本次建议。'}
                    </label>
                  </div>
                ) : (
                  <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
                    未选择个人数据：只根据你这段描述生成建议，不会读取档案与训练记录。
                  </p>
                )}
              </div>

              {error ? (
                <p role="alert" className="rounded-tight bg-danger-soft px-3 py-2 text-[11.5px] text-danger">
                  {error}
                </p>
              ) : null}
            </div>
          ) : recommendation ? (
            <div className="space-y-4">
              <div className="rounded-tight bg-signal-soft px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-signal-deep">
                  <Sparkles size={12} strokeWidth={2} aria-hidden />
                  AI 规划摘要
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-body">{recommendation.summary}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  训练思路：{recommendation.trainingApproach}
                </p>
                {model ? <p className="mt-1 text-[10px] text-muted">模型：{model}</p> : null}
              </div>

              {recommendation.focusGroups.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted">重点肌群：</span>
                  {focusLabels(recommendation.focusGroups).map((label) => (
                    <Badge key={label} tone="outline">
                      {label}
                    </Badge>
                  ))}
                </div>
              ) : null}

              {diffs.length > 0 ? (
                <div className="rounded-tight border border-line">
                  <p className="border-b border-line px-3 py-2 text-[11.5px] font-medium text-ink">
                    参数对比
                  </p>
                  <ul className="divide-y divide-line">
                    {diffs.map((diff) => (
                      <li
                        key={diff.key}
                        className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-[11.5px]"
                      >
                        <span className="text-muted">{diff.label}</span>
                        <span className="flex items-center gap-2">
                          <span className={cn(diff.changed ? 'text-muted line-through' : 'text-ink')}>
                            {diff.current}
                          </span>
                          {diff.changed ? (
                            <>
                              <span aria-hidden className="text-muted">
                                →
                              </span>
                              <span className="font-medium text-signal">{diff.recommended}</span>
                            </>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {hasChanges ? (
                <fieldset className="rounded-tight border border-line px-3 py-2.5">
                  <legend className="px-1 text-[11px] text-muted">参数选择</legend>
                  <div className="flex flex-col gap-2">
                    <label className="flex items-start gap-2 text-[12px] text-body">
                      <input
                        type="radio"
                        name="adopt"
                        checked={adopt}
                        onChange={() => setAdopt(true)}
                        className="mt-0.5 size-4 accent-[#1B7A4B]"
                      />
                      采用 AI 推荐设置（确认计划时才写入档案）
                    </label>
                    <label className="flex items-start gap-2 text-[12px] text-body">
                      <input
                        type="radio"
                        name="adopt"
                        checked={!adopt}
                        onChange={() => setAdopt(false)}
                        className="mt-0.5 size-4 accent-[#1B7A4B]"
                      />
                      保留当前档案设置
                    </label>
                  </div>
                </fieldset>
              ) : (
                <p className="text-[11.5px] text-muted">AI 建议的参数与你当前档案一致。</p>
              )}

              {recommendation.reasons.length > 0 ? (
                <div>
                  <p className="text-[11.5px] font-medium text-ink">推荐理由</p>
                  <ul className="mt-1 space-y-1 text-[11.5px] leading-relaxed text-muted">
                    {recommendation.reasons.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {recommendation.recoveryAdvice.length > 0 ? (
                <div>
                  <p className="text-[11.5px] font-medium text-ink">恢复建议</p>
                  <ul className="mt-1 space-y-1 text-[11.5px] leading-relaxed text-muted">
                    {recommendation.recoveryAdvice.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {recommendation.safetyWarnings.length > 0 ? (
                <div className="rounded-tight bg-warn-soft px-3 py-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-warn">
                    <TriangleAlert size={12} strokeWidth={2} aria-hidden />
                    安全提示
                  </p>
                  <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-warn">
                    {recommendation.safetyWarnings.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {recommendation.followUpQuestions.length > 0 ? (
                <div className="text-[11px] leading-relaxed text-muted">
                  <p className="font-medium text-ink">还需要确认</p>
                  <ul className="mt-1 space-y-1">
                    {recommendation.followUpQuestions.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p className="border-t border-line pt-2.5 text-[10.5px] leading-relaxed text-muted">
                以上为 AI 建议；实际动作、组数与安排将由 FitPilot 规则引擎按
                {adopt && hasChanges ? '推荐参数' : '当前档案'}生成，并在保存前做器材、限制、时长与新手强度检查。
                {enabled.length > 0 ? ` 本次使用数据：${describeCategories(enabled)}。` : ' 本次未使用个人数据。'}
              </p>

              {error ? (
                <p role="alert" className="rounded-tight bg-danger-soft px-3 py-2 text-[11.5px] text-danger">
                  {error}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-[12px] text-muted">
              <Loader2 size={14} className="animate-spin" aria-hidden />
              正在准备建议…
            </p>
          )}
        </DialogContent>
      </Dialog>

      <PlanPreviewDialog
        open={previewOpen}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewOpen(false);
            setStep('review');
          }
        }}
        plan={plan}
        mode="create"
        allowImmediate={plans.length > 0}
        onConfirm={confirmPlan}
        insight={
          recommendation ? (
            <div className="space-y-2 rounded-tight border border-signal/30 bg-signal-soft px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-signal-deep">
                <Check size={12} strokeWidth={2.5} aria-hidden />
                AI 规划摘要（建议，不是最终处方）
              </p>
              <p className="text-[12px] leading-relaxed text-body">{recommendation.summary}</p>
              <p className="text-[11px] leading-relaxed text-muted">
                目标：{GOAL_LABELS[effectiveProfile.goal]} · 每周 {effectiveProfile.daysPerWeek} 练 ·{' '}
                {effectiveProfile.minutesPerSession} 分钟
                {recommendation.focusGroups.length > 0
                  ? ` · 重点：${recommendation.focusGroups.map((group) => FOCUS_LABELS[group]).join('、')}`
                  : ''}
              </p>
              {recommendation.safetyWarnings.length > 0 ? (
                <p className="text-[11px] leading-relaxed text-warn">
                  安全提示：{recommendation.safetyWarnings[0]}
                </p>
              ) : null}
              <p className="text-[10.5px] text-muted">
                本次使用数据：{enabled.length > 0 ? describeCategories(enabled) : '无'}
              </p>
            </div>
          ) : null
        }
      />
    </>
  );
}
