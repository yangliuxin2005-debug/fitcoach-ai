import { useMemo, useState } from 'react';
import { PageHeader } from '@/app/layout/PageHeader';
import { WeekStrip } from '@/features/dashboard/WeekStrip';
import { TodayWorkoutPanel } from '@/features/dashboard/TodayWorkoutPanel';
import { DailySummaryPanel } from '@/features/dashboard/DailySummaryPanel';
import { MealsPanel } from '@/features/dashboard/MealsPanel';
import { CoachNote } from '@/features/dashboard/CoachNote';
import { WeekStats } from '@/features/dashboard/WeekStats';
import { TrainingOverview } from '@/features/dashboard/TrainingOverview';
import { QuickActions } from '@/features/dashboard/QuickActions';
import { MetricEntryDialog } from '@/features/metrics/MetricEntryDialog';
import { resolveWeek, todayDay, weekStats } from '@/domain/workoutSchedule';
import { latestPlan } from '@/domain/workoutSchedule';
import { formatFullDate } from '@/lib/date';
import { toDateKey } from '@/domain/dateKey';
import { monthStats } from '@/domain/training';
import { changeSinceDays, dailyLatestWeights, latestWeight } from '@/domain/bodyMetrics';
import { dayOf, dayTotals } from '@/domain/nutrition';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { useTrainingStore } from '@/stores/trainingStore';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';

export default function DashboardPage() {
  const records = useTrainingStore((state) => state.records);
  const entries = useBodyMetricsStore((state) => state.entries);
  const days = useNutritionStore((state) => state.days);
  const targets = useNutritionStore((state) => state.targets);
  const setWater = useNutritionStore((state) => state.setWater);
  const plans = useWorkoutPlanStore((state) => state.plans);

  const week = useMemo(() => resolveWeek(plans, records), [plans, records]);
  const today = todayDay(week);
  const stats = weekStats(week);
  const plan = useMemo(() => latestPlan(plans), [plans]);

  const todayDate = toDateKey(new Date());
  const day = dayOf(days, todayDate);
  const totals = useMemo(() => dayTotals(day), [day]);

  const [weightOpen, setWeightOpen] = useState(false);

  const latest = useMemo(() => latestWeight(entries), [entries]);
  const weightDelta = useMemo(() => changeSinceDays(entries, 30), [entries]);
  const weightSpark = useMemo(
    () => dailyLatestWeights(entries).slice(-21).map((point) => point.value),
    [entries],
  );

  const openWeight = () => setWeightOpen(true);

  const title = today.kind === 'rest' ? '恢复日' : today.title;
  const monthNow = new Date();
  const month = monthStats(records, monthNow.getFullYear(), monthNow.getMonth());

  return (
    <div>
      <PageHeader
        meta={formatFullDate(today.date)}
        title={title}
        description={
          plan
            ? `${plan.split} · 第 ${plan.version} 版 · 本周应完成 ${stats.due} 次，已完成 ${stats.done} 次。`
            : '还没有训练计划，去「训练」页按档案生成一份。'
        }
        actions={
          <div className="hidden items-center gap-4 text-[12px] text-muted sm:flex">
            <span>
              本周完成 <span className="font-medium text-ink">{stats.done}</span> / {stats.due}
            </span>
            <span aria-hidden className="h-3 w-px bg-line-strong" />
            <span>
              本月训练 <span className="font-medium text-ink">{month.days}</span> 天
            </span>
          </div>
        }
      />

      <WeekStrip week={week} />

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="min-w-0 lg:col-span-7">
          <TodayWorkoutPanel day={today} />
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          <DailySummaryPanel
            kcal={totals.kcal}
            protein={totals.proteinG}
            carbs={totals.carbsG}
            waterMl={day.waterMl}
            targets={targets}
            weight={latest ? latest.value : null}
            weightDelta={weightDelta}
            weightSeries={weightSpark}
            onWater={(delta) =>
              setWater(todayDate, Math.min(8000, Math.max(0, day.waterMl + delta)))
            }
            onOpenWeight={openWeight}
          />
          <QuickActions onWeight={openWeight} />
        </div>

        <div className="min-w-0 lg:col-span-7">
          <MealsPanel day={day} targets={targets} />
        </div>

        <div className="min-w-0 lg:col-span-5">
          <div className="flex flex-col gap-5">
            <TrainingOverview records={records} />
            <WeekStats done={stats.done} due={stats.due} planned={stats.planned} pct={stats.pct} />
            <CoachNote hasRecords={month.sessions > 0} />
          </div>
        </div>
      </div>

      <MetricEntryDialog
        open={weightOpen}
        onOpenChange={setWeightOpen}
        entry={null}
      />
    </div>
  );
}
