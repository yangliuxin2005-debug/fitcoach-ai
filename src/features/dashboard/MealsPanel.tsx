import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { meals, targets } from '@/mocks/nutrition';
import type { MealMock } from '@/mocks/types';

export function MealsPanel({
  loggedSlots,
  onLog,
}: {
  loggedSlots: Set<MealMock['slot']>;
  onLog: (slot: MealMock['slot']) => void;
}) {
  const kcal = meals
    .filter((meal) => loggedSlots.has(meal.slot))
    .reduce((sum, meal) => sum + meal.kcal, 0);

  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader
        title="今日饮食"
        meta={`已记录 ${kcal.toLocaleString()} / ${targets.kcal.toLocaleString()} kcal`}
        action={
          <Link
            to="/nutrition"
            className="rounded-tight text-[12px] font-medium text-signal hover:underline"
          >
            查看计划
          </Link>
        }
      />
      <ul className="divide-y divide-line">
        {meals.map((meal) => {
          const logged = loggedSlots.has(meal.slot);
          return (
            <li key={meal.slot} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <span className="w-10 shrink-0 tabular text-[11.5px] text-muted">{meal.time}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] text-ink">{meal.title}</p>
                <p className="mt-0.5 truncate text-[11.5px] text-muted">{meal.items.join(' · ')}</p>
              </div>
              <span className="hidden shrink-0 tabular text-[12px] text-body sm:block">
                {meal.kcal} kcal
              </span>
              {logged ? (
                <Badge tone="signal" className="shrink-0">
                  已记录
                </Badge>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onLog(meal.slot)}
                  className="shrink-0"
                  aria-label={`记录${meal.title}`}
                >
                  记录
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 sm:px-5">
        <span className="text-[11.5px] text-muted">目标蛋白 158 g</span>
        <Link
          to="/nutrition"
          className="inline-flex h-11 items-center text-[11.5px] text-muted underline decoration-line-strong underline-offset-4 hover:text-ink sm:h-8"
        >
          食物替换
        </Link>
      </div>
    </Panel>
  );
}
