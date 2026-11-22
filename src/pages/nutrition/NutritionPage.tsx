import { useMemo, useState } from 'react';
import { Check, UtensilsCrossed } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Progress } from '@/components/ui/Progress';
import { cn } from '@/lib/cn';
import { meals, nutritionMeta, swapPools, targets } from '@/mocks/nutrition';
import type { MealMock } from '@/mocks/types';

const slotLabel: Record<MealMock['slot'], string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};

type Override = { title: string; items: string[]; kcal: number; protein: number };

export default function NutritionPage() {
  const [logged, setLogged] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(meals.map((meal) => [meal.slot, meal.logged])),
  );
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [swapSlot, setSwapSlot] = useState<MealMock['slot'] | null>(null);

  const view = useMemo(
    () =>
      meals.map((meal) => {
        const override = overrides[meal.slot];
        return override ? { ...meal, ...override } : meal;
      }),
    [overrides],
  );

  const consumed = view.filter((meal) => logged[meal.slot]);
  const kcal = consumed.reduce((sum, meal) => sum + meal.kcal, 0);
  const protein = consumed.reduce((sum, meal) => sum + meal.protein, 0);
  const remaining = Math.max(0, targets.kcal - kcal);
  const swapMeal = view.find((meal) => meal.slot === swapSlot) ?? null;
  const swapOptions = swapSlot ? (swapPools[swapSlot] ?? []) : [];

  return (
    <div>
      <PageHeader
        meta={`第 3 周 · ${nutritionMeta.dietLabel}`}
        title="今日饮食"
        description={nutritionMeta.note}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:gap-8">
        <section className="min-w-0">
          <div className="rounded-panel border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p className="text-[11.5px] text-muted">已摄入 / 目标</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="display-number text-[32px] leading-none text-ink">
                    {kcal.toLocaleString()}
                  </span>
                  <span className="text-[12px] text-muted">
                    / {targets.kcal.toLocaleString()} kcal
                  </span>
                </p>
              </div>
              <div className="flex gap-6 text-center sm:gap-8">
                <div>
                  <p className="display-number text-[18px] text-ink">
                    {protein}
                    <span className="ml-0.5 text-[11px] font-normal text-muted">
                      {' '}
                      / {targets.protein} g
                    </span>
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">蛋白</p>
                </div>
                <div>
                  <p className="display-number text-[18px] text-ink">
                    182
                    <span className="ml-0.5 text-[11px] font-normal text-muted">
                      {' '}
                      / {targets.carbs} g
                    </span>
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">碳水</p>
                </div>
                <div>
                  <p className="display-number text-[18px] text-ink">
                    {remaining.toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">剩余 kcal</p>
                </div>
              </div>
            </div>

            <Progress
              className="mt-4"
              value={kcal}
              max={targets.kcal}
              label={`已摄入 ${kcal} / ${targets.kcal} 千卡`}
            />

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
              <span>饮水 1.4 / 2.8 L</span>
              <span aria-hidden className="hidden h-3 w-px bg-line-strong sm:block" />
              <span>纤维 22 / 35 g</span>
            </div>
          </div>

          <div className="mt-6 mb-2 flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-ink">今日餐单</h2>
            <span className="text-[11.5px] text-muted">共 {meals.length} 餐</span>
          </div>

          <ul className="border-t border-line">
            {view.map((meal) => {
              const isLogged = logged[meal.slot];
              const canSwap = Boolean(swapPools[meal.slot]?.length);
              return (
                <li key={meal.slot} className="flex gap-3 border-b border-line py-4 sm:gap-5">
                  <div className="w-11 shrink-0">
                    <p className="text-[10.5px] text-muted">{slotLabel[meal.slot]}</p>
                    <p className="tabular mt-0.5 text-[11.5px] text-body">{meal.time}</p>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-medium text-ink">{meal.title}</p>
                      {overrides[meal.slot] ? (
                        <Badge tone="outline" className="shrink-0">
                          已替换
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                      {meal.items.join(' · ')}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span className="tabular text-body">{meal.kcal} kcal</span>
                      <span>蛋白 {meal.protein} g</span>
                      <span>碳水 {meal.carbs} g</span>
                      <span>脂肪 {meal.fat} g</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setLogged((prev) => ({ ...prev, [meal.slot]: !prev[meal.slot] }))
                      }
                      aria-pressed={isLogged}
                      className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-pill border px-3 text-[11.5px] transition-colors',
                        isLogged
                          ? 'border-signal-soft bg-signal-soft text-signal-deep'
                          : 'border-line-strong text-body hover:border-ink/30 hover:text-ink',
                      )}
                    >
                      {isLogged ? <Check size={12} strokeWidth={2.5} aria-hidden /> : null}
                      {isLogged ? '已记录' : '记录'}
                    </button>
                    {canSwap ? (
                      <button
                        type="button"
                        onClick={() => setSwapSlot(meal.slot)}
                        className="inline-flex h-11 items-center text-[11.5px] text-muted underline decoration-line-strong underline-offset-4 hover:text-ink sm:h-8"
                      >
                        换一餐
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="min-w-0 space-y-5">
          <section className="rounded-panel border border-line bg-surface p-4">
            <h2 className="text-[13px] font-semibold text-ink">目标怎么来的</h2>
            <dl className="mt-3 space-y-2.5 text-[12.5px]">
              <div className="flex items-baseline justify-between">
                <dt className="text-muted">基础代谢 BMR</dt>
                <dd className="tabular text-ink">1,782 kcal</dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-muted">日常消耗 TDEE</dt>
                <dd className="tabular text-ink">2,320 kcal</dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-muted">增肌盈余</dt>
                <dd className="tabular text-signal">+7%</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-2.5">
                <dt className="font-medium text-ink">每日目标</dt>
                <dd className="tabular font-medium text-ink">{targets.kcal.toLocaleString()} kcal</dd>
              </div>
            </dl>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
              蛋白按 2.2 g/kg 体重设定；若连续两周体重不动，会先把热量上调 150 kcal。
            </p>
          </section>

          <section className="rounded-panel border border-line bg-surface p-4">
            <h2 className="text-[13px] font-semibold text-ink">本周执行</h2>
            <div className="mt-3 space-y-3">
              {[
                ['热量达标', 86],
                ['蛋白达标', 74],
                ['饮水达标', 62],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[12px] text-body">{label}</span>
                    <span className="tabular text-[11.5px] text-muted">{value}%</span>
                  </div>
                  <Progress
                    className="mt-1.5"
                    value={Number(value)}
                    max={100}
                    label={`${label} ${value}%`}
                  />
                </div>
              ))}
            </div>
          </section>

          <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
            <UtensilsCrossed size={13} strokeWidth={1.8} aria-hidden className="mt-0.5 shrink-0" />
            替换只会在热量差 15% 以内的同类食物之间进行，避免打乱当日目标。
          </p>
        </aside>
      </div>

      <Dialog open={swapSlot !== null} onOpenChange={(open) => !open && setSwapSlot(null)}>
        <DialogContent
          title={swapMeal ? `替换${slotLabel[swapMeal.slot]}` : '替换'}
          description="选择后当日热量与宏量会立即重算。"
        >
          {swapMeal ? (
            <div className="space-y-4">
              <div className="rounded-tight bg-sunken px-4 py-3">
                <p className="text-[12px] text-muted">当前</p>
                <p className="mt-0.5 text-[13.5px] text-ink">{swapMeal.title}</p>
                <p className="mt-1 text-[11.5px] text-muted">
                  {swapMeal.kcal} kcal · 蛋白 {swapMeal.protein} g
                </p>
              </div>

              <ul className="space-y-1.5">
                {swapOptions.map((option) => (
                  <li key={option.name}>
                    <button
                      type="button"
                      onClick={() => {
                        setOverrides((prev) => ({
                          ...prev,
                          [swapSlot as string]: {
                            title: option.name,
                            items: ['按同等热量配比替换'],
                            kcal: option.kcal,
                            protein: option.protein,
                          },
                        }));
                        setSwapSlot(null);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-tight border border-line px-3 py-3 text-left transition-colors hover:border-ink/25 hover:bg-sunken"
                    >
                      <span>
                        <span className="block text-[13px] text-ink">{option.name}</span>
                        <span className="mt-0.5 block text-[11px] text-muted">
                          {option.kcal} kcal · 蛋白 {option.protein} g
                        </span>
                      </span>
                      <span className="tabular shrink-0 text-[11px] text-muted">
                        {option.kcal - swapMeal.kcal > 0 ? '+' : ''}
                        {option.kcal - swapMeal.kcal} kcal
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {overrides[swapMeal.slot] ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setOverrides((prev) => {
                      const next = { ...prev };
                      delete next[swapMeal.slot];
                      return next;
                    });
                    setSwapSlot(null);
                  }}
                >
                  恢复原餐单
                </Button>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
