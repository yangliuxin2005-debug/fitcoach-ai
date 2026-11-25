import { Minus, Plus } from 'lucide-react';
import { Panel } from '@/components/ui/Panel';
import { Progress } from '@/components/ui/Progress';
import { Sparkline } from '@/components/charts/Sparkline';
import { targets } from '@/mocks/nutrition';

type DailySummaryPanelProps = {
  kcal: number;
  protein: number;
  waterMl: number;
  weight: number | null;
  weightDelta: number | null;
  weightSeries: number[];
  onWater: (delta: number) => void;
  onOpenWeight: () => void;
};

function Row({
  label,
  value,
  max,
  unit,
  tone,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  tone?: 'signal' | 'ink';
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12px] text-muted">{label}</span>
        <span className="tabular text-[12px] text-ink">
          {Math.round(value)}
          <span className="text-muted">
            {' '}
            / {max} {unit}
          </span>
        </span>
      </div>
      <Progress
        className="mt-1.5"
        value={value}
        max={max}
        label={`${label} ${Math.round(value)} / ${max} ${unit}`}
        tone={tone}
      />
    </div>
  );
}

export function DailySummaryPanel({
  kcal,
  protein,
  waterMl,
  weight,
  weightDelta,
  weightSeries,
  onWater,
  onOpenWeight,
}: DailySummaryPanelProps) {
  const remaining = Math.max(0, targets.kcal - kcal);

  return (
    <Panel className="flex h-full flex-col">
      <div className="p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[13px] font-semibold text-ink">今日目标</h2>
          <span className="text-[11.5px] text-muted">剩 {remaining.toLocaleString()} kcal</span>
        </div>

        <div className="mt-2 flex items-end gap-1.5">
          <span className="display-number text-[34px] leading-none text-ink">
            {kcal.toLocaleString()}
          </span>
          <span className="pb-1 text-[12px] text-muted">/ {targets.kcal.toLocaleString()} kcal</span>
        </div>
        <Progress
          className="mt-2.5"
          value={kcal}
          max={targets.kcal}
          label={`热量 ${kcal} / ${targets.kcal} 千卡`}
        />

        <div className="mt-4 space-y-3">
          <Row label="蛋白" value={protein} max={targets.protein} unit="g" />
          <Row label="碳水" value={182} max={targets.carbs} unit="g" />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
          <div>
            <p className="text-[12px] text-muted">饮水</p>
            <p className="mt-0.5 tabular text-[13px] text-ink">
              {(waterMl / 1000).toFixed(1)}
              <span className="text-muted"> / {(targets.waterMl / 1000).toFixed(1)} L</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onWater(-250)}
              disabled={waterMl <= 0}
              aria-label="减少 250 毫升饮水"
              className="grid size-9 place-items-center rounded-tight border border-line-strong text-muted transition-colors hover:border-ink/30 hover:text-ink disabled:opacity-40"
            >
              <Minus size={15} strokeWidth={2} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => onWater(250)}
              aria-label="添加饮水 250 ml"
              className="grid h-9 place-items-center gap-1 rounded-tight border border-line-strong px-2.5 text-[12px] font-medium text-ink transition-colors hover:border-ink/30 hover:bg-sunken"
            >
              <Plus size={14} strokeWidth={2} aria-hidden />
              250 ml
            </button>
          </div>
        </div>
      </div>

      <div className="mt-auto border-t border-line p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[13px] font-semibold text-ink">体重</h2>
          <button
            type="button"
            onClick={onOpenWeight}
            className="-mr-2 inline-flex h-11 items-center rounded-tight px-2 text-[12px] font-medium text-signal hover:underline sm:h-8"
          >
            记录
          </button>
        </div>
        <div className="mt-1.5 flex items-end justify-between gap-4">
          <div>
            {weight === null ? (
              <>
                <p className="display-number text-[22px] leading-none text-muted">未记录</p>
                <p className="mt-1.5 text-[11.5px] text-muted">还没有体重数据，先在「数据」页记录一次。</p>
              </>
            ) : (
              <>
                <p className="flex items-baseline gap-1">
                  <span className="display-number text-[26px] leading-none text-ink">
                    {weight.toFixed(1)}
                  </span>
                  <span className="text-[12px] text-muted">kg</span>
                </p>
                <p className="mt-1.5 text-[11.5px] text-muted">
                  {weightDelta === null ? (
                    '还没有 30 天前的记录可对比'
                  ) : (
                    <>
                      近 30 天{' '}
                      <span
                        className={
                          weightDelta > 0 ? 'font-medium text-signal' : 'font-medium text-warn'
                        }
                      >
                        {weightDelta > 0 ? '+' : ''}
                        {weightDelta.toFixed(1)} kg
                      </span>
                    </>
                  )}
                </p>
              </>
            )}
          </div>
          {weightSeries.length >= 2 ? (
            <Sparkline values={weightSeries} label="近 3 周体重趋势" className="h-11 w-24 shrink-0" />
          ) : null}
        </div>
      </div>
    </Panel>
  );
}
