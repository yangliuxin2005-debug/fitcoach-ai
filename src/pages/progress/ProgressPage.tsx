import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/app/layout/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { Progress } from '@/components/ui/Progress';
import { WeightChart } from '@/features/progress/WeightChart';
import { VolumeChart } from '@/features/progress/VolumeChart';
import { formatCN } from '@/lib/date';
import {
  adherence,
  measurements,
  progressSummary,
  volumeSeries,
  weightSeries,
} from '@/mocks/progress';
import { cn } from '@/lib/cn';

type Range = '7' | '30' | '90';

const rangeItems = [
  { value: '7' as const, label: '7 天' },
  { value: '30' as const, label: '30 天' },
  { value: '90' as const, label: '90 天' },
];

/** 7 日移动平均，用于压掉单日水分波动 */
function withRollingAverage(points: { date: Date; value: number }[], window = 7) {
  return points.map((point, index) => {
    const slice = points.slice(Math.max(0, index - window + 1), index + 1);
    const avg = slice.reduce((sum, item) => sum + item.value, 0) / slice.length;
    return {
      date: point.date,
      label: formatCN(point.date, 'M/d'),
      value: point.value,
      avg: index === 0 ? null : Number(avg.toFixed(2)),
    };
  });
}

export default function ProgressPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rangeParam = searchParams.get('range');
  const range: Range = rangeParam === '7' || rangeParam === '90' ? rangeParam : '30';
  const setRange = (next: Range) => {
    setSearchParams(next === '30' ? {} : { range: next }, { replace: true });
  };

  const series = useMemo(() => withRollingAverage(weightSeries), []);
  const visible = useMemo(() => series.slice(-Number(range)), [series, range]);

  const first = visible[0]?.value ?? 0;
  const last = visible[visible.length - 1]?.value ?? 0;
  const delta = last - first;

  const tableRows = visible.map((point) => (
    <tr key={point.label} className="border-b border-line last:border-0">
      <td className="py-1.5 text-muted">{point.label}</td>
      <td className="tabular py-1.5 text-right text-ink">{point.value.toFixed(1)}</td>
      <td className="tabular py-1.5 text-right text-muted">
        {point.avg === null ? '—' : point.avg.toFixed(1)}
      </td>
    </tr>
  ));

  return (
    <div>
      <PageHeader
        title="进展"
        description="体重看趋势不看单日；训练量看周总量；执行率看是否持续，而不是某一天是否完美。"
        actions={
          <SegmentedControl
            label="时间范围"
            items={rangeItems}
            value={range}
            onChange={setRange}
          />
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          {
            label: '当前体重',
            value: last.toFixed(1),
            unit: 'kg',
            note: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} kg / ${range} 天`,
            tone: delta >= 0 ? 'signal' : 'warn',
          },
          {
            label: '体脂率',
            value: progressSummary.bodyFatPct.toFixed(1),
            unit: '%',
            note: '较上月 −0.2%',
            tone: 'neutral',
          },
          {
            label: '本月训练',
            value: String(adherence.monthlyDone),
            unit: `/ ${adherence.monthlyTarget} 次`,
            note: `本周 ${adherence.sessionsDone}/${adherence.sessionsPlanned}`,
            tone: 'neutral',
          },
          {
            label: '平均时长',
            value: String(progressSummary.avgSessionMinutes),
            unit: '分钟',
            note: `平均 RPE ${progressSummary.avgRpe}`,
            tone: 'neutral',
          },
        ].map((item) => (
          <div key={item.label} className="rounded-panel border border-line bg-surface p-3.5">
            <p className="text-[11px] text-muted">{item.label}</p>
            <p className="mt-1.5 flex items-baseline gap-1">
              <span className="display-number text-[22px] leading-none text-ink">{item.value}</span>
              <span className="text-[11px] text-muted">{item.unit}</span>
            </p>
            <p
              className={cn(
                'mt-1.5 text-[11px]',
                item.tone === 'signal' ? 'text-signal' : item.tone === 'warn' ? 'text-warn' : 'text-muted',
              )}
            >
              {item.note}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2 lg:items-start">
        <ChartFrame
          title="体重趋势"
          meta={`近 ${range} 天 · 虚线为 7 日均线`}
          legend={[
            { label: '每日体重', className: 'bg-signal' },
            { label: '7 日均线', className: 'bg-ink' },
          ]}
          table={
            <table className="w-full text-[11.5px]">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-1.5 text-left font-normal">
                    日期
                  </th>
                  <th scope="col" className="py-1.5 text-right font-normal">
                    体重 kg
                  </th>
                  <th scope="col" className="py-1.5 text-right font-normal">
                    7 日均线
                  </th>
                </tr>
              </thead>
              <tbody>{tableRows}</tbody>
            </table>
          }
        >
          <WeightChart data={visible} />
        </ChartFrame>

        <div className="space-y-5">
          <ChartFrame
            title="每周训练容量"
            meta="组数 × 次数 × 重量 的合计"
            table={
              <table className="w-full text-[11.5px]">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th scope="col" className="py-1.5 text-left font-normal">
                      周
                    </th>
                    <th scope="col" className="py-1.5 text-right font-normal">
                      总容量 kg
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {volumeSeries.map((week) => (
                    <tr key={week.label} className="border-b border-line last:border-0">
                      <td className="py-1.5 text-muted">{week.label}</td>
                      <td className="tabular py-1.5 text-right text-ink">
                        {week.kg.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            }
          >
            <VolumeChart data={volumeSeries} />
          </ChartFrame>

          <section className="rounded-panel border border-line bg-surface p-4 sm:p-5">
            <h2 className="text-[13px] font-semibold text-ink">执行率</h2>
            <div className="mt-3 space-y-3">
              {[
                ['训练完成', `${adherence.sessionsDone}/${adherence.sessionsPlanned}`, Math.round((adherence.sessionsDone / adherence.sessionsPlanned) * 100)],
                ['热量达标', `${adherence.caloriesPct}%`, adherence.caloriesPct],
                ['蛋白达标', `${adherence.proteinPct}%`, adherence.proteinPct],
                ['饮水达标', `${adherence.waterPct}%`, adherence.waterPct],
              ].map(([label, value, pct]) => (
                <div key={String(label)}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[12px] text-body">{label}</span>
                    <span className="tabular text-[11.5px] text-muted">{value}</span>
                  </div>
                  <Progress
                    className="mt-1.5"
                    value={Number(pct)}
                    max={100}
                    label={`${label} ${value}`}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <section className="mt-6">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[13px] font-semibold text-ink">体围记录</h2>
          <span className="text-[11.5px] text-muted">变化对比 4 周前</span>
        </div>
        <div className="rounded-panel border border-line bg-surface">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-line text-left text-[11px] text-muted">
                <th scope="col" className="px-4 py-2.5 font-normal">
                  部位
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-normal">
                  当前
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-normal">
                  变化
                </th>
              </tr>
            </thead>
            <tbody>
              {measurements.map((item) => (
                <tr key={item.label} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5 text-body">{item.label}</td>
                  <td className="tabular px-4 py-2.5 text-right text-ink">
                    {item.value.toFixed(1)} {item.unit}
                  </td>
                  <td
                    className={cn(
                      'tabular px-4 py-2.5 text-right',
                      item.delta > 0 ? 'text-signal' : item.delta < 0 ? 'text-warn' : 'text-muted',
                    )}
                  >
                    {item.delta > 0 ? '+' : ''}
                    {item.delta.toFixed(1)} {item.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11.5px] text-muted">
          体围受测量手法影响较大，建议固定时间、同一位置测量，每 2 周记录一次即可。
        </p>
      </section>
    </div>
  );
}
