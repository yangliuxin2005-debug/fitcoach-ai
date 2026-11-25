import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/Button';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { MEAL_LABELS, dayTotals, type DayLog, type NutritionTargets } from '@/domain/nutrition';

export function MealsPanel({ day, targets }: { day: DayLog; targets: NutritionTargets | null }) {
  const totals = dayTotals(day);
  const hasAny = totals.items > 0;

  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader
        title="今日饮食"
        meta={hasAny ? `已记录 ${Math.round(totals.kcal)} kcal` : '还没有记录'}
        action={
          <Link
            to="/nutrition"
            className="rounded-tight text-[12px] font-medium text-signal hover:underline"
          >
            记录饮食
          </Link>
        }
      />

      {hasAny ? (
        <ul className="divide-y divide-line">
          {day.meals.map((meal) => {
            const kcal = meal.items.reduce((sum, item) => sum + item.kcal, 0);
            const protein = meal.items.reduce((sum, item) => sum + item.proteinG, 0);

            return (
              <li key={meal.slot} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="w-9 shrink-0 text-[11.5px] text-muted">{MEAL_LABELS[meal.slot]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] text-ink">
                    {meal.items.length > 0
                      ? meal.items.map((item) => item.name).join('、')
                      : '未记录'}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    {meal.items.length > 0
                      ? `${meal.items.length} 项 · 蛋白 ${Math.round(protein)} g`
                      : '这一餐还没有记录'}
                  </p>
                </div>
                <span className="tabular shrink-0 text-[12px] text-body">{Math.round(kcal)} kcal</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
          <p className="text-[13px] text-ink">今天还没有饮食记录</p>
          <p className="text-[11.5px] text-muted">记录之后，这里会显示每餐的热量与蛋白。</p>
          <Link to="/nutrition" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            去记录第一餐
          </Link>
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 sm:px-5">
        <span className="text-[11.5px] text-muted">
          {targets
            ? `目标 ${targets.kcal} kcal · 蛋白 ${targets.proteinG} g`
            : '尚未设置每日目标'}
        </span>
        <Link
          to="/nutrition"
          className="inline-flex h-11 items-center text-[11.5px] text-muted underline decoration-line-strong underline-offset-4 hover:text-ink sm:h-8"
        >
          查看饮食页
        </Link>
      </div>
    </Panel>
  );
}
