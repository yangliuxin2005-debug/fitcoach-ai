import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Droplets, Plus, Sparkles } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { Progress } from '@/components/ui/Progress';
import { FoodDialog } from '@/features/nutrition/FoodDialog';
import { addDaysToKey, parseDateKey, toDateKey } from '@/domain/dateKey';
import { estimateNutritionTargets } from '@/domain/profile';
import { latestWeight } from '@/domain/bodyMetrics';
import {
  MEAL_LABELS,
  MEAL_SLOTS,
  MEAL_TIME_HINT,
  addWater,
  dayOf,
  dayTotals,
  isDayEmpty,
  ratio,
  type FoodEntry,
  type MealSlot,
  type NutritionTargets,
} from '@/domain/nutrition';
import { formatCN } from '@/lib/date';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { useProfileStore } from '@/stores/profileStore';
import { useToastStore } from '@/stores/toastStore';
import { cn } from '@/lib/cn';

type TargetsDraft = { kcal: string; proteinG: string; carbsG: string; fatG: string; waterMl: string };

function TargetsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const targets = useNutritionStore((state) => state.targets);
  const setTargets = useNutritionStore((state) => state.setTargets);
  const showToast = useToastStore((state) => state.show);

  const [draft, setDraft] = useState<TargetsDraft>({
    kcal: targets ? String(targets.kcal) : '',
    proteinG: targets ? String(targets.proteinG) : '',
    carbsG: targets ? String(targets.carbsG) : '',
    fatG: targets ? String(targets.fatG) : '',
    waterMl: targets ? String(targets.waterMl) : '',
  });

  const submit = () => {
    const next: NutritionTargets = {
      kcal: Number(draft.kcal || 0),
      proteinG: Number(draft.proteinG || 0),
      carbsG: Number(draft.carbsG || 0),
      fatG: Number(draft.fatG || 0),
      waterMl: Number(draft.waterMl || 0),
      source: 'manual',
      updatedAt: null,
    };
    if (next.kcal <= 0) return;
    setTargets(next);
    showToast('每日目标已保存');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="设置每日目标" description="手动填写每日热量与三大营养素目标。">
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['kcal', '热量', 'kcal'],
              ['proteinG', '蛋白质', 'g'],
              ['carbsG', '碳水', 'g'],
              ['fatG', '脂肪', 'g'],
              ['waterMl', '饮水', 'ml'],
            ] as const
          ).map(([key, label, unit]) => (
            <Field key={key} id={`target-${key}`} label={label}>
              <div className="relative">
                <Input
                  id={`target-${key}`}
                  name={key}
                  autoComplete="off"
                  type="number"
                  inputMode="numeric"
                  value={draft[key]}
                  onChange={(event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }))}
                  className="pr-12"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                  {unit}
                </span>
              </div>
            </Field>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="primary" onClick={submit} disabled={!draft.kcal}>
            保存目标
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function NutritionPage() {
  const days = useNutritionStore((state) => state.days);
  const targets = useNutritionStore((state) => state.targets);
  const applyEstimate = useNutritionStore((state) => state.applyEstimate);
  const setWaterValue = useNutritionStore((state) => state.setWater);
  const profile = useProfileStore((state) => state.profile);
  const entries = useBodyMetricsStore((state) => state.entries);
  const showToast = useToastStore((state) => state.show);

  const today = toDateKey(new Date());
  const [date, setDate] = useState(today);
  const [foodDialog, setFoodDialog] = useState<{ slot: MealSlot; entry: FoodEntry | null } | null>(null);
  const [targetsOpen, setTargetsOpen] = useState(false);

  const day = dayOf(days, date);
  const totals = useMemo(() => dayTotals(day), [day]);
  const latestWeightValue = latestWeight(entries)?.value ?? null;
  const estimate = useMemo(
    () => estimateNutritionTargets(profile, latestWeightValue),
    [profile, latestWeightValue],
  );

  const isToday = date === today;
  const shiftDate = (delta: number) => setDate((prev) => addDaysToKey(prev, delta));

  const dateLabel = isToday ? '今天' : formatCN(parseDateKey(date), 'M月d日 EEEE');

  const bars = targets
    ? [
        ['热量', totals.kcal, targets.kcal, 'kcal'],
        ['蛋白质', totals.proteinG, targets.proteinG, 'g'],
        ['碳水', totals.carbsG, targets.carbsG, 'g'],
        ['脂肪', totals.fatG, targets.fatG, 'g'],
      ] as const
    : [];

  return (
    <div>
      <PageHeader
        title="今日饮食"
        description="只记录你真正吃下的东西；营养数值按包装或实际份量填写，应用不做估算。"
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => shiftDate(-1)} aria-label="前一天">
              <ChevronLeft size={15} strokeWidth={2} aria-hidden />
            </Button>
            <span className="min-w-24 text-center text-[12.5px] text-ink">{dateLabel}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => shiftDate(1)}
              disabled={date >= today}
              aria-label="后一天"
            >
              <ChevronRight size={15} strokeWidth={2} aria-hidden />
            </Button>
            {!isToday ? (
              <Button variant="ghost" size="sm" onClick={() => setDate(today)}>
                回到今天
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:gap-8">
        <section className="min-w-0">
          {targets ? (
            <div className="rounded-panel border border-line bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-[11.5px] text-muted">
                    已摄入 / 目标
                    <Badge tone={targets.source === 'estimated' ? 'outline' : 'neutral'}>
                      {targets.source === 'estimated' ? '建议值' : '自定义'}
                    </Badge>
                  </p>
                  <p className="mt-1 flex items-baseline gap-1.5">
                    <span
                      data-testid="kcal-total"
                      className="display-number text-[32px] leading-none text-ink"
                    >
                      {Math.round(totals.kcal).toLocaleString()}
                    </span>
                    <span className="text-[12px] text-muted">
                      / {targets.kcal.toLocaleString()} kcal
                    </span>
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setTargetsOpen(true)}>
                  调整目标
                </Button>
              </div>

              <Progress
                className="mt-4"
                value={totals.kcal}
                max={targets.kcal}
                label={`已摄入 ${Math.round(totals.kcal)} / ${targets.kcal} 千卡`}
              />

              <div className="mt-4 grid grid-cols-3 gap-3">
                {bars.slice(1).map(([label, value, target, unit]) => (
                  <div key={label}>
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-[11px] text-muted">{label}</span>
                      <span className="tabular text-[11px] text-ink">
                        {Math.round(value)}
                        <span className="text-muted">
                          {' '}
                          / {target} {unit}
                        </span>
                      </span>
                    </div>
                    <Progress
                      className="mt-1.5"
                      value={value}
                      max={target}
                      label={`${label} ${Math.round(value)} / ${target} ${unit}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-panel border border-dashed border-line bg-surface px-4 py-6 text-center">
              <Sparkles size={20} strokeWidth={1.6} aria-hidden className="mx-auto text-muted" />
              <p className="mt-2 text-[13px] text-ink">还没有设置每日营养目标</p>
              <p className="mt-1 text-[11.5px] text-muted">
                可以按档案与最新体重估算一个建议值，也可以手动填写。
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!estimate}
                  onClick={() => {
                    if (!estimate) return;
                    applyEstimate({
                      kcal: estimate.kcal,
                      proteinG: estimate.proteinG,
                      carbsG: estimate.carbsG,
                      fatG: estimate.fatG,
                      waterMl: estimate.waterMl,
                    });
                    showToast('已按档案生成建议目标');
                  }}
                >
                  按档案估算
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setTargetsOpen(true)}>
                  手动设置
                </Button>
              </div>
              {!estimate ? (
                <p className="mt-2 text-[11px] text-warn">
                  需要先填写档案中的年龄/身高，并在「数据」页记录一次体重。
                </p>
              ) : null}
            </div>
          )}

          <div className="mt-6 space-y-4">
            {MEAL_SLOTS.map((slot) => {
              const meal = day.meals.find((item) => item.slot === slot) ?? { slot, items: [], id: slot };
              const kcal = meal.items.reduce((sum, item) => sum + item.kcal, 0);

              return (
                <section key={slot} className="rounded-panel border border-line bg-surface">
                  <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                    <div className="flex items-baseline gap-2">
                      <h2 className="text-[13px] font-semibold text-ink">{MEAL_LABELS[slot]}</h2>
                      <span className="text-[10.5px] text-muted">{MEAL_TIME_HINT[slot]}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular text-[11.5px] text-muted">{Math.round(kcal)} kcal</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFoodDialog({ slot, entry: null })}
                      >
                        <Plus size={14} strokeWidth={2} aria-hidden />
                        添加
                      </Button>
                    </div>
                  </header>

                  {meal.items.length === 0 ? (
                    <p className="px-4 py-4 text-[12px] text-muted">还没有记录这一餐。</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {meal.items.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setFoodDialog({ slot, entry: item })}
                            className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-sunken"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] text-ink">{item.name}</span>
                              <span className="mt-0.5 block text-[11px] text-muted">
                                {item.amount}
                                {item.unit} · 蛋白 {item.proteinG}g · 碳水 {item.carbsG}g · 脂肪{' '}
                                {item.fatG}g
                              </span>
                            </span>
                            <span className="tabular shrink-0 text-[12px] text-body">
                              {Math.round(item.kcal)} kcal
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          {isDayEmpty(day) ? (
            <p className="mt-4 text-center text-[11.5px] text-muted">
              这一天还没有任何饮食记录。点上方「添加」开始记录第一餐。
            </p>
          ) : null}
        </section>

        <aside className="min-w-0 space-y-5">
          <section className="rounded-panel border border-line bg-surface p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <Droplets size={13} strokeWidth={2} aria-hidden className="text-muted" />
                饮水
              </h2>
              <span className="tabular text-[12px] text-ink">
                {(day.waterMl / 1000).toFixed(1)}
                <span className="text-muted"> / {targets ? (targets.waterMl / 1000).toFixed(1) : '—'} L</span>
              </span>
            </div>
            {targets ? (
              <Progress
                className="mt-2.5"
                value={day.waterMl}
                max={targets.waterMl}
                label={`饮水 ${day.waterMl} / ${targets.waterMl} 毫升`}
              />
            ) : null}
            <div className="mt-3 flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setWaterValue(date, addWater(day, -250).waterMl)}
                disabled={day.waterMl <= 0}
                aria-label="减少 250 毫升饮水"
              >
                −250
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setWaterValue(date, addWater(day, 250).waterMl)}
                aria-label="添加饮水 250 ml"
              >
                +250 ml
              </Button>
              <span data-testid="water-total" className="ml-auto text-[11px] text-muted">
                {day.waterMl} ml
              </span>
            </div>
          </section>

          {targets ? (
            <section className="rounded-panel border border-line bg-surface p-4">
              <h2 className="text-[13px] font-semibold text-ink">今日完成度</h2>
              <ul className="mt-3 space-y-2 text-[12px]">
                {[
                  { label: '热量', value: ratio(totals.kcal, targets.kcal) },
                  { label: '蛋白质', value: ratio(totals.proteinG, targets.proteinG) },
                  { label: '饮水', value: ratio(day.waterMl, targets.waterMl) },
                ].map((item) => (
                  <li key={item.label} className="flex items-baseline justify-between">
                    <span className="text-muted">{item.label}</span>
                    <span
                      className={cn('tabular', (item.value ?? 0) >= 100 ? 'text-signal' : 'text-ink')}
                    >
                      {item.value === null ? '—' : `${item.value}%`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                {targets.source === 'estimated'
                  ? '目标按你的档案与最新体重估算，属于通用建议值，不是营养诊断。'
                  : '目标为手动设置。'}
              </p>
            </section>
          ) : null}

          <p className="text-[11.5px] leading-relaxed text-muted">
            不同日期的记录互相独立；删除或修改食物后，当日汇总会立即重算。
          </p>
        </aside>
      </div>

      {foodDialog ? (
        <FoodDialog
          open
          onOpenChange={(open) => {
            if (!open) setFoodDialog(null);
          }}
          date={date}
          slot={foodDialog.slot}
          entry={foodDialog.entry}
        />
      ) : null}

      <TargetsDialog open={targetsOpen} onOpenChange={setTargetsOpen} />
    </div>
  );
}
