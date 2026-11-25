import { useMemo, useState, type FormEvent } from 'react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { WeekStrip } from '@/features/dashboard/WeekStrip';
import { TodayWorkoutPanel } from '@/features/dashboard/TodayWorkoutPanel';
import { DailySummaryPanel } from '@/features/dashboard/DailySummaryPanel';
import { MealsPanel } from '@/features/dashboard/MealsPanel';
import { CoachNote } from '@/features/dashboard/CoachNote';
import { WeekStats } from '@/features/dashboard/WeekStats';
import { TrainingOverview } from '@/features/dashboard/TrainingOverview';
import { QuickActions } from '@/features/dashboard/QuickActions';
import { buildWeek, todayDay, weekStats } from '@/mocks/selectors';
import { meals } from '@/mocks/nutrition';
import { planMeta } from '@/mocks/plan';
import { formatFullDate } from '@/lib/date';
import { monthStats } from '@/domain/training';
import { useTrainingStore } from '@/stores/trainingStore';
import type { MealMock } from '@/mocks/types';

export default function DashboardPage() {
  const records = useTrainingStore((state) => state.records);
  const week = useMemo(() => buildWeek(undefined, records), [records]);
  const today = todayDay(week);
  const stats = weekStats(week);

  const [waterMl, setWaterMl] = useState(1400);
  const [weight, setWeight] = useState(72.4);
  const [loggedSlots, setLoggedSlots] = useState<Set<MealMock['slot']>>(
    () => new Set(meals.filter((meal) => meal.logged).map((meal) => meal.slot)),
  );
  const [weightOpen, setWeightOpen] = useState(false);
  const [draftWeight, setDraftWeight] = useState('72.4');
  const [weightError, setWeightError] = useState<string | null>(null);

  const consumed = meals.filter((meal) => loggedSlots.has(meal.slot));
  const kcal = consumed.reduce((sum, meal) => sum + meal.kcal, 0);
  const protein = consumed.reduce((sum, meal) => sum + meal.protein, 0);

  const logMeal = (slot: MealMock['slot']) => {
    setLoggedSlots((prev) => new Set(prev).add(slot));
  };

  const openWeight = () => {
    setDraftWeight(weight.toFixed(1));
    setWeightError(null);
    setWeightOpen(true);
  };

  const submitWeight = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number(draftWeight);
    if (!Number.isFinite(parsed)) {
      setWeightError('请输入数字');
      return;
    }
    if (parsed < 30 || parsed > 250) {
      setWeightError('请输入 30–250 kg 之间的数值');
      return;
    }
    setWeight(Number(parsed.toFixed(1)));
    setWeightOpen(false);
  };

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
            weight={weight}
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

      <Dialog open={weightOpen} onOpenChange={setWeightOpen}>
        <DialogContent
          title="记录体重"
          description="先记下来。Phase 2 会把这条记录写入身体数据历史，并重算趋势。"
        >
          <form onSubmit={submitWeight} noValidate>
            <Field
              id="weight-input"
              label="今天的体重"
              hint="单位 kg，保留一位小数。建议固定在早晨空腹时称重。"
              error={weightError ?? undefined}
            >
              <Input
                id="weight-input"
                name="weight"
                autoComplete="off"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={30}
                max={250}
                value={draftWeight}
                invalid={Boolean(weightError)}
                onChange={(event) => {
                  setDraftWeight(event.target.value);
                  setWeightError(null);
                }}
                aria-describedby={weightError ? 'weight-input-error' : 'weight-input-hint'}
              />
            </Field>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setWeightOpen(false)}>
                取消
              </Button>
              <Button type="submit" variant="primary">
                保存
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
