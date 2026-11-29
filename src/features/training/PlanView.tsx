import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, History, RefreshCw, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Progress } from '@/components/ui/Progress';
import { cn } from '@/lib/cn';
import { WEEKDAY_CN, formatCN, formatMonthDay } from '@/lib/date';
import { parseDateKey, toDateKey } from '@/domain/dateKey';
import { exerciseCatalog } from '@/domain/exerciseCatalog';
import {
  generateWorkoutPlan,
  nextMondayKey,
  planEquipment,
  planIsOutdated,
  type WorkoutPlan,
} from '@/domain/workoutPlan';
import {
  planForDate,
  resolveWeek,
  weekStats,
  type WeekDay,
} from '@/domain/workoutSchedule';
import { isProfileComplete } from '@/domain/profile';
import { latestWeight } from '@/domain/bodyMetrics';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useProfileStore } from '@/stores/profileStore';
import { useToastStore } from '@/stores/toastStore';
import { useTrainingStore } from '@/stores/trainingStore';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';
import { PlanPreviewDialog } from './PlanPreviewDialog';
import { AiPlanDialog } from './AiPlanDialog';

const statusLabel: Record<WeekDay['status'], string> = {
  done: '已完成',
  missed: '未完成',
  skipped: '已跳过',
  today: '今天',
  upcoming: '未开始',
  rest: '休息',
  unplanned: '未安排',
};

const GROUP_CN: Record<string, string> = {
  chest: '胸',
  back: '背',
  shoulders: '肩',
  biceps: '手臂',
  triceps: '手臂',
  abs: '核心',
  quads: '腿',
  hamstrings: '腿',
  glutes: '腿',
  calves: '小腿',
  cardio: '心肺',
};

function volumeByGroup(week: WeekDay[]) {
  const map = new Map<string, number>();
  for (const day of week) {
    for (const block of day.blocks) {
      const exercise = exerciseCatalog.find((item) => item.id === block.exerciseId);
      if (!exercise) continue;
      const label = GROUP_CN[exercise.group] ?? exercise.group;
      map.set(label, (map.get(label) ?? 0) + block.sets);
    }
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

export function PlanView() {
  const plans = useWorkoutPlanStore((state) => state.plans);
  const savePlan = useWorkoutPlanStore((state) => state.savePlan);
  const records = useTrainingStore((state) => state.records);
  const profile = useProfileStore((state) => state.profile);
  const entries = useBodyMetricsStore((state) => state.entries);
  const showToast = useToastStore((state) => state.show);

  const [preview, setPreview] = useState<{ plan: WorkoutPlan; mode: 'create' | 'view' } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const weightKg = latestWeight(entries)?.value ?? null;
  const today = toDateKey(new Date());

  const plan = useMemo(
    () => (plans.length ? [...plans].sort((a, b) => a.version - b.version)[plans.length - 1] : null),
    [plans],
  );
  const activePlan = useMemo(() => planForDate(plans, today), [plans, today]);
  const week = useMemo(() => resolveWeek(plans, records), [plans, records]);
  const stats = weekStats(week);
  const volume = useMemo(() => volumeByGroup(week), [week]);
  const maxVolume = Math.max(...volume.map(([, sets]) => sets), 1);
  const outdated = plan ? planIsOutdated(plan, profile, weightKg) : false;
  const profileReady = isProfileComplete(profile);

  const buildPreview = () => {
    const nextVersion = plans.length ? Math.max(...plans.map((item) => item.version)) + 1 : 1;
    const effectiveFrom = plans.length ? nextMondayKey() : today;
    const draft = generateWorkoutPlan({ profile, weightKg, version: nextVersion, effectiveFrom });
    setPreview({ plan: draft, mode: 'create' });
  };

  const confirmPlan = (draft: WorkoutPlan, immediate: boolean) => {
    const finalPlan: WorkoutPlan = immediate ? { ...draft, effectiveFrom: today } : draft;
    savePlan(finalPlan);
    setPreview(null);
    showToast(
      finalPlan.version === 1
        ? '训练计划已生成'
        : `已启用第 ${finalPlan.version} 版计划，${formatCN(parseDateKey(finalPlan.effectiveFrom), 'M月d日')}生效`,
    );
  };

  if (!plan) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:gap-8">
        <section className="rounded-panel border border-line bg-surface p-6 sm:p-8">
          <span className="grid size-10 place-items-center rounded-pill bg-signal-soft text-signal">
            <Sparkles size={18} strokeWidth={1.8} aria-hidden />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold text-ink">你还没有专属训练计划</h2>
          <p className="mt-2 max-w-[52ch] text-[13px] leading-relaxed text-muted">
            FitPilot 会根据你的档案、训练目标、每周可训练时间与可用器材，生成一份可执行的周计划。
            训练日与打卡日历会自动对应，之后也可以随时重新生成。
          </p>
          <ul className="mt-4 space-y-1.5 text-[12.5px] text-body">
            <li>· 按每周天数自动选择分化方式（2–6 天）</li>
            <li>· 只安排你现有器材能完成的动作</li>
            <li>· 自动避开你标记的运动限制部位</li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            {profileReady ? (
              <>
                <Button variant="primary" onClick={buildPreview}>
                  生成我的训练计划
                </Button>
                <Button variant="secondary" onClick={() => setAiOpen(true)}>
                  <Sparkles size={15} strokeWidth={1.9} aria-hidden />
                  让 AI 帮我定制
                </Button>
              </>
            ) : (
              <Link
                to="/profile"
                className="inline-flex h-11 items-center rounded-tight bg-ink px-4 text-sm font-medium text-ondark"
              >
                先去完善个人档案
              </Link>
            )}
          </div>
          {!profileReady ? (
            <p className="mt-2 text-[11.5px] text-warn">
              需要先填写称呼、年龄与身高，计划才能按你的条件生成。
            </p>
          ) : null}
        </section>

        <aside className="space-y-5 text-[12px] leading-relaxed text-muted">
          <p className="border-l-2 border-lime pl-4">
            生成的计划不会立刻覆盖任何东西——先预览，确认后才保存。历史版本会保留，已完成训练记录永远不受影响。
          </p>
        </aside>

        <PlanPreviewDialog
          open={preview !== null}
          onOpenChange={(open) => !open && setPreview(null)}
          plan={preview?.plan ?? null}
          mode="create"
          onConfirm={confirmPlan}
        />

        {aiOpen ? <AiPlanDialog open onOpenChange={() => setAiOpen(false)} /> : null}
      </div>
    );
  }

  const pending = !activePlan || activePlan.version !== plan.version;
  const displayPlan = activePlan ?? plan;
  const equipment = planEquipment(displayPlan);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:gap-8">
      <section className="min-w-0">
        {outdated ? (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-tight border border-warn/30 bg-warn-soft px-3.5 py-2.5">
            <AlertTriangle size={15} strokeWidth={2} aria-hidden className="shrink-0 text-warn" />
            <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-warn">
              检测到你的训练条件（目标 / 天数 / 时长 / 器材 / 限制）发生变化，当前计划可能不再匹配。
            </p>
            <span className="flex shrink-0 gap-2">
              <Button variant="secondary" size="sm" onClick={buildPreview}>
                生成新版本
              </Button>
            </span>
          </div>
        ) : null}

        {pending ? (
          <div className="mb-4 rounded-tight border border-line bg-surface px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
            第 {plan.version} 版计划将于 {formatCN(parseDateKey(plan.effectiveFrom), 'M月d日')} 生效；
            {activePlan
              ? `本周仍按第 ${activePlan.version} 版执行。`
              : '本周还没有生效计划。'}
          </div>
        ) : null}

        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-ink">本周安排</h2>
          <span className="text-[11.5px] text-muted">
            计划 {stats.planned} 次 · 应完成 {stats.due} 次 · 已完成 {stats.done} 次（{stats.pct}%）
          </span>
        </div>

        <ul className="border-t border-line">
          {week.map((day) => {
            const isTraining = day.kind === 'training';
            const sets = day.blocks.reduce((sum, block) => sum + block.sets, 0);
            return (
              <li key={day.index} className="border-b border-line">
                <Link
                  to={`/training/day/${day.index}`}
                  className={cn(
                    'group flex items-center gap-3 py-3.5 transition-colors sm:gap-5 sm:px-2 sm:hover:bg-white',
                    day.status === 'today' && 'sm:bg-white',
                  )}
                >
                  <span className="flex w-11 shrink-0 flex-col items-center">
                    <span className="text-[10.5px] text-muted">周{WEEKDAY_CN[day.index]}</span>
                    <span
                      className={cn(
                        'display-number mt-0.5 text-[16px] leading-none',
                        day.status === 'today' ? 'text-signal' : 'text-ink',
                      )}
                    >
                      {day.date.getDate()}
                    </span>
                  </span>

                  <span aria-hidden className="h-8 w-px shrink-0 bg-line" />

                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-ink">
                      {isTraining ? day.title : day.kind === 'rest' ? '休息' : '未安排'}
                      {day.status === 'today' ? (
                        <Badge tone="signal" className="shrink-0">
                          今天
                        </Badge>
                      ) : null}
                      {day.completed ? (
                        <Badge tone="neutral" className="shrink-0">
                          已完成
                        </Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 truncate text-[11.5px] text-muted">
                      {isTraining
                        ? `${day.focus.join(' · ')}，${sets} 组，约 ${day.estMinutes} 分钟`
                        : day.kind === 'rest'
                          ? '散步、活动度与睡眠'
                          : '生成计划后自动安排'}
                    </p>
                  </div>

                  <span className="hidden w-14 shrink-0 text-right text-[11.5px] text-muted sm:block">
                    {statusLabel[day.status]}
                  </span>

                  <ChevronRight
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden
                    className="shrink-0 text-line-strong transition-colors group-hover:text-muted"
                  />
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-[11.5px] text-muted">
            本周按 {formatMonthDay(week[0].date)} – {formatMonthDay(week[6].date)} 计算
          </span>
          <span className="ml-auto flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => setAiOpen(true)}>
              <Sparkles size={14} strokeWidth={1.9} aria-hidden />
              AI 定制
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)}>
              <History size={14} strokeWidth={1.9} aria-hidden />
              历史版本
            </Button>
            <Button variant="secondary" size="sm" onClick={buildPreview}>
              <RefreshCw size={14} strokeWidth={1.9} aria-hidden />
              重新生成
            </Button>
          </span>
        </div>
      </section>

      <aside className="min-w-0 space-y-6">
        <section className="rounded-panel border border-line bg-surface p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-ink">本周容量</h2>
            <span className="text-[11px] text-muted">按动作主肌群计</span>
          </div>
          {volume.length > 0 ? (
            <ul className="mt-4 space-y-3">
              {volume.map(([group, sets]) => (
                <li key={group}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[12px] text-body">{group}</span>
                    <span className="tabular text-[11.5px] text-muted">{sets} 组</span>
                  </div>
                  <Progress className="mt-1.5" value={sets} max={maxVolume} label={`${group} 每周 ${sets} 组`} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[11.5px] text-muted">本周还没有可统计的训练内容。</p>
          )}
        </section>

        <section className="rounded-panel border border-line bg-surface p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-ink">当前计划</h2>
            <Badge tone="outline">第 {displayPlan.version} 版</Badge>
          </div>
          <dl className="mt-3 space-y-2.5 text-[12.5px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">拆分方式</dt>
              <dd className="text-ink">{displayPlan.split}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">频率</dt>
              <dd className="text-ink">每周 {displayPlan.daysPerWeek} 练</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">生效日期</dt>
              <dd className="text-ink">{formatCN(parseDateKey(displayPlan.effectiveFrom), 'yyyy-MM-dd')}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">器材</dt>
              <dd className="max-w-[60%] text-right text-ink">
                {equipment.length > 0 ? equipment.join(' / ') : '徒手'}
              </dd>
            </div>
          </dl>
          <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
            {displayPlan.rationale}
          </p>
        </section>

        <p className="text-[11.5px] leading-relaxed text-muted">
          计划由规则引擎生成：相同档案会得到相同结果。修改档案后不会自动覆盖，需要你确认生成新版本。
        </p>
      </aside>

      <PlanPreviewDialog
        open={preview?.mode === 'create'}
        onOpenChange={(open) => !open && setPreview(null)}
        plan={preview?.mode === 'create' ? preview.plan : null}
        mode="create"
        onConfirm={confirmPlan}
        allowImmediate={plans.length > 0}
      />

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent title="计划历史" description="历史版本只读，训练记录按当时生效的计划统计。">
          <ul className="divide-y divide-line">
            {[...plans]
              .sort((a, b) => b.version - a.version)
              .map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-ink">
                      第 {item.version} 版 · {item.split}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {formatCN(new Date(item.createdAt), 'yyyy-MM-dd HH:mm')} 生成 ·{' '}
                      {item.effectiveFrom} 生效 · 每周 {item.daysPerWeek} 练
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setHistoryOpen(false);
                      setPreview({ plan: item, mode: 'view' });
                    }}
                  >
                    查看
                  </Button>
                </li>
              ))}
          </ul>
        </DialogContent>
      </Dialog>

      {preview?.mode === 'view' ? (
        <PlanPreviewDialog
          open
          onOpenChange={(open) => !open && setPreview(null)}
          plan={preview.plan}
          mode="view"
        />
      ) : null}

      {aiOpen ? <AiPlanDialog open onOpenChange={() => setAiOpen(false)} /> : null}
    </div>
  );
}
