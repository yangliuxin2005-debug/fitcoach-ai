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
import { buildWeek, todayDay, weekStats } from '@/mocks/selectors';
import { meals } from '@/mocks/nutrition';
import { planMeta } from '@/mocks/plan';
import { formatFullDate } from '@/lib/date';
import { monthStats } from '@/domain/training';
import { changeSinceDays, dailyLatestWeights, latestWeight } from '@/domain/bodyMetrics';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useTrainingStore } from '@/stores/trainingStore';
import type { MealMock } from '@/mocks/types';

export default function DashboardPage() {
  const records = useTrainingStore((state) => state.records);
  const entries = useBodyMetricsStore((state) => state.entries);
  const week = useMemo(() => buildWeek(undefined, records), [records]);
  const today = todayDay(week);
  const stats = weekStats(week);

  const [waterMl, setWaterMl] = useState(1400);
  const [loggedSlots, setLoggedSlots] = useState<Set<MealMock['slot']>>(
    () => new Set(meals.filter((meal) => meal.logged).map((meal) => meal.slot)),
  );
  const [weightOpen, setWeightOpen] = useState(false);

  const consumed = meals.filter((meal) => loggedSlots.has(meal.slot));
  const kcal = consumed.reduce((sum, meal) => sum + meal.kcal, 0);
  const protein = consumed.reduce((sum, meal) => sum + meal.protein, 0);

  const latest = useMemo(() => latestWeight(entries), [entries]);
  const weightDelta = useMemo(() => changeSinceDays(entries, 30), [entries]);
  const weightSpark = useMemo(
    () => dailyLatestWeights(entries).slice(-21).map((point) => point.value),
    [entries],
  );

  const logMeal = (slot: MealMock['slot']) => {
    setLoggedSlots((prev) => new Set(prev).add(slot));
  };

  const openWeight = () => setWeightOpen(true);

  const title = today.kind === 'rest' ? '恢复日' : today.title;
  const monthNow = new Date();
  const month = monthStats(records, monthNow.getFullYear(), monthNow.getMonth());

  return (
    <div>
      <PageHeader
        meta={formatFullDate(today.date)}
        title={title}
        description={`增肌四分化第 ${planMeta.week} 周，本周已完成 ${stats.done}/${stats.planned} 次训练。`}
        actions={
          <div className="hidden items-center gap-4 text-[12px] text-muted sm:flex">
            <span>
              本周完成 <span className="font-medium text-ink">{stats.done}</span> / {stats.planned}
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
            kcal={kcal}
            protein={protein}
            waterMl={waterMl}
            weight={latest ? latest.value : null}
            weightDelta={weightDelta}
            weightSeries={weightSpark}
            onWater={(delta) => setWaterMl((prev) => Math.min(4000, Math.max(0, prev + delta)))}
            onOpenWeight={openWeight}
          />
          <QuickActions onWeight={openWeight} />
        </div>

        <div className="min-w-0 lg:col-span-7">
          <MealsPanel loggedSlots={loggedSlots} onLog={logMeal} />
        </div>

        <div className="min-w-0 lg:col-span-5">
          <div className="flex flex-col gap-5">
            <TrainingOverview records={records} />
            <WeekStats done={stats.done} planned={stats.planned} />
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
