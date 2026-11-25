import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Scale, TrendingUp } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { WeightChart } from '@/features/progress/WeightChart';
import { VolumeChart } from '@/features/progress/VolumeChart';
import { MetricEntryDialog } from '@/features/metrics/MetricEntryDialog';
import {
  changeSinceDays,
  dailyLatestWeights,
  filterByRange,
  latestMeasurements,
  latestWeight,
  weightChange,
  withSevenDayAverage,
  type BodyMetricEntry,
  type WeightRange,
} from '@/domain/bodyMetrics';
import { formatCN } from '@/lib/date';
import { parseDateKey } from '@/domain/dateKey';
import { monthStats, weeklyTrainingStats } from '@/domain/training';
import { monthPlanStats, resolveWeek, weekStats } from '@/domain/workoutSchedule';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useTrainingStore } from '@/stores/trainingStore';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';
import { cn } from '@/lib/cn';

const rangeItems: { value: WeightRange; label: string }[] = [
  { value: '7', label: '7 天' },
  { value: '30', label: '30 天' },
  { value: '90', label: '90 天' },
  { value: 'all', label: '全部' },
];

const rangeLabel: Record<WeightRange, string> = {
  '7': '近 7 天',
  '30': '近 30 天',
  '90': '近 90 天',
  all: '全部记录',
};

export default function ProgressPage() {
  const entries = useBodyMetricsStore((state) => state.entries);
  const records = useTrainingStore((state) => state.records);
  const plans = useWorkoutPlanStore((state) => state.plans);
  const [searchParams, setSearchParams] = useSearchParams();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BodyMetricEntry | null>(null);

  const rangeParam = searchParams.get('range');
  const range: WeightRange =
    rangeParam === '7' || rangeParam === '90' || rangeParam === 'all' ? rangeParam : '30';
  const setRange = (next: WeightRange) => {
    setSearchParams(next === '30' ? {} : { range: next }, { replace: true });
  };

  const dailyPoints = useMemo(() => dailyLatestWeights(entries), [entries]);
  const points = useMemo(() => filterByRange(dailyPoints, range), [dailyPoints, range]);
  const trend = useMemo(() => withSevenDayAverage(points), [points]);
  const latest = useMemo(() => latestWeight(entries), [entries]);
  const change = weightChange(points);
  const change30 = changeSinceDays(entries, 30);
  const measurements = useMemo(() => latestMeasurements(entries), [entries]);
  const hasAverage = trend.some((point) => point.average !== null);

  const week = useMemo(() => weekStats(resolveWeek(plans, records)), [plans, records]);
  const planMonth = useMemo(() => {
    const now = new Date();
    return monthPlanStats(plans, records, now.getFullYear(), now.getMonth());
  }, [plans, records]);
  const month = useMemo(() => {
    const now = new Date();
    return monthStats(records, now.getFullYear(), now.getMonth());
  }, [records]);
  const weekly = useMemo(() => weeklyTrainingStats(records, 4), [records]);
  const hasTraining = weekly.some((item) => item.sessions > 0);

  const recent = [...entries]
    .sort((a, b) => (a.date === b.date ? b.recordedAt.localeCompare(a.recordedAt) : b.date.localeCompare(a.date)))
    .slice(0, 6);

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (entry: BodyMetricEntry) => {
    setEditing(entry);
    setDialogOpen(true);
  };

  const weightTable = (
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
      <tbody>
        {trend.map((point) => (
          <tr key={point.date} className="border-b border-line last:border-0">
            <td className="py-1.5 text-muted">{formatCN(parseDateKey(point.date), 'M/d')}</td>
            <td className="tabular py-1.5 text-right text-ink">{point.value.toFixed(1)}</td>
            <td className="tabular py-1.5 text-right text-muted">
              {point.average === null ? '—' : point.average.toFixed(1)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div>
      <PageHeader
        title="进展"
        description="体重看趋势不看单日；围度看变化不看单次；训练看完成率不看某一天的完美。"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl label="时间范围" items={rangeItems} value={range} onChange={setRange} />
            <Button variant="primary" onClick={openAdd}>
              <Scale size={15} strokeWidth={1.9} aria-hidden />
              记录数据
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          {
            label: '当前体重',
            value: latest ? latest.value.toFixed(1) : '未记录',
            unit: latest ? 'kg' : '',
            note: latest ? `记录于 ${formatCN(parseDateKey(latest.date), 'M月d日')}` : '去「记录数据」添加',
            tone: 'neutral',
          },
          {
            label: `${rangeLabel[range]}变化`,
            value: change === null ? '—' : `${change > 0 ? '+' : ''}${change.toFixed(1)}`,
            unit: change === null ? '' : 'kg',
            note: change === null ? '至少需要 2 天数据' : `30 天 ${change30 === null ? '—' : `${change30 > 0 ? '+' : ''}${change30}`} kg`,
            tone: change !== null && change < 0 ? 'signal' : 'neutral',
          },
          {
            label: '本周训练',
            value: `${week.done}`,
            unit: `/ ${week.due} 次`,
            note: `计划 ${week.planned} 次 · 完成率 ${week.pct}%`,
            tone: 'neutral',
          },
          {
            label: '本月训练',
            value: `${month.days}`,
            unit: '天',
            note: `${month.sessions} 次训练`,
            tone: 'neutral',
          },
        ].map((item) => (
          <div key={item.label} className="rounded-panel border border-line bg-surface p-3.5">
            <p className="text-[11px] text-muted">{item.label}</p>
            <p className="mt-1.5 flex items-baseline gap-1">
              <span className="display-number text-[22px] leading-none text-ink">{item.value}</span>
              {item.unit ? <span className="text-[11px] text-muted">{item.unit}</span> : null}
            </p>
            <p className={cn('mt-1.5 text-[11px]', item.tone === 'signal' ? 'text-signal' : 'text-muted')}>
              {item.note}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2 lg:items-start">
        <ChartFrame
          title="体重趋势"
          meta={
            points.length === 0
              ? '还没有体重记录'
              : `${rangeLabel[range]} · ${points.length} 天有记录${hasAverage ? ' · 虚线为 7 日均线' : ''}`
          }
          legend={
            points.length > 0
              ? [
                  { label: '每日体重', className: 'bg-signal' },
                  ...(hasAverage ? [{ label: '7 日均线', className: 'bg-ink' }] : []),
                ]
              : undefined
          }
          table={weightTable}
        >
          {points.length >= 2 ? (
            <WeightChart data={trend.map((point) => ({ ...point, label: formatCN(parseDateKey(point.date), 'M/d') }))} showAverage={hasAverage} />
          ) : (
            <div className="flex h-[220px] flex-col items-center justify-center gap-2 rounded-tight border border-dashed border-line text-center">
              <TrendingUp size={20} strokeWidth={1.6} aria-hidden className="text-muted" />
              <p className="text-[12.5px] text-body">
                {points.length === 0 ? '还没有体重数据' : '至少记录 2 天才画得出趋势'}
              </p>
              <p className="text-[11px] text-muted">数据只来自你的记录，不会生成推测曲线。</p>
              <Button variant="secondary" size="sm" onClick={openAdd} className="mt-1">
                记录体重
              </Button>
            </div>
          )}
        </ChartFrame>

        <div className="space-y-5">
          <ChartFrame
            title="每周训练时长"
            meta="来自打卡记录的训练时长合计"
            table={
              <table className="w-full text-[11.5px]">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th scope="col" className="py-1.5 text-left font-normal">周起始</th>
                    <th scope="col" className="py-1.5 text-right font-normal">时长</th>
                    <th scope="col" className="py-1.5 text-right font-normal">次数</th>
                  </tr>
                </thead>
                <tbody>
                  {weekly.map((item) => (
                    <tr key={item.label} className="border-b border-line last:border-0">
                      <td className="py-1.5 text-muted">{item.label}</td>
                      <td className="tabular py-1.5 text-right text-ink">{item.minutes} 分</td>
                      <td className="tabular py-1.5 text-right text-muted">{item.sessions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            }
          >
            {hasTraining ? (
              <VolumeChart data={weekly} />
            ) : (
              <div className="flex h-[220px] flex-col items-center justify-center gap-2 rounded-tight border border-dashed border-line text-center">
                <p className="text-[12.5px] text-body">最近 4 周还没有训练记录</p>
                <p className="text-[11px] text-muted">完成一次训练后，这里会出现每周时长。</p>
              </div>
            )}
          </ChartFrame>

          <section className="rounded-panel border border-line bg-surface p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[13px] font-semibold text-ink">训练完成率</h2>
              <Badge tone="neutral">本周</Badge>
            </div>
            <div className="mt-3 space-y-3">
              {[
                {
                  label: '本周计划完成',
                  value: `${week.done}/${week.due}`,
                  pct: week.pct,
                },
                {
                  label: '本月计划完成',
                  value: `${planMonth.done}/${planMonth.due}`,
                  pct: planMonth.pct,
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[12px] text-body">{item.label}</span>
                    <span className="tabular text-[11.5px] text-muted">{item.value}</span>
                  </div>
                  <Progress
                    className="mt-1.5"
                    value={item.pct}
                    max={100}
                    label={`${item.label} ${item.value}`}
                  />
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-line pt-2.5 text-[11px] leading-relaxed text-muted">
              分母为截至今天应完成的计划训练日；未来训练日与休息日不计入。
            </p>
          </section>
        </div>
      </div>

      <section className="mt-6">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[13px] font-semibold text-ink">体围记录</h2>
          <span className="text-[11.5px] text-muted">取每项最新一次测量</span>
        </div>
        {measurements.length > 0 ? (
          <div className="rounded-panel border border-line bg-surface">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-line text-left text-[11px] text-muted">
                  <th scope="col" className="px-4 py-2.5 font-normal">部位</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-normal">最新</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-normal">较上次</th>
                </tr>
              </thead>
              <tbody>
                {measurements.map((item) => (
                  <tr key={item.key} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5 text-body">{item.label}</td>
                    <td className="tabular px-4 py-2.5 text-right text-ink">
                      {item.value.toFixed(1)} {item.unit}
                    </td>
                    <td
                      className={cn(
                        'tabular px-4 py-2.5 text-right',
                        item.delta === null ? 'text-muted' : item.delta > 0 ? 'text-signal' : 'text-warn',
                      )}
                    >
                      {item.delta === null ? '—' : `${item.delta > 0 ? '+' : ''}${item.delta.toFixed(1)} ${item.unit}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-panel border border-dashed border-line px-4 py-8 text-center">
            <p className="text-[12.5px] text-body">还没有围度记录</p>
            <p className="mt-1 text-[11px] text-muted">记录腰围、臀围等数据后，这里会显示变化。</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={openAdd}>
              记录围度
            </Button>
          </div>
        )}
      </section>

      <section className="mt-6">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[13px] font-semibold text-ink">最近记录</h2>
          <span className="text-[11.5px] text-muted">点击编辑或删除</span>
        </div>
        {recent.length > 0 ? (
          <ul className="rounded-panel border border-line bg-surface">
            {recent.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0"
              >
                <span className="w-16 shrink-0 text-[11.5px] text-muted">
                  {formatCN(parseDateKey(entry.date), 'M月d日')}
                </span>
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">
                  {[
                    entry.weightKg ? `${entry.weightKg} kg` : null,
                    entry.waistCm ? `腰 ${entry.waistCm}` : null,
                    entry.hipCm ? `臀 ${entry.hipCm}` : null,
                    entry.chestCm ? `胸 ${entry.chestCm}` : null,
                    entry.armCm ? `臂 ${entry.armCm}` : null,
                    entry.thighCm ? `腿 ${entry.thighCm}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '仅记录了备注'}
                </span>
                <button
                  type="button"
                  onClick={() => openEdit(entry)}
                  className="shrink-0 rounded-tight px-2 py-1 text-[11.5px] text-muted hover:bg-sunken hover:text-ink"
                >
                  编辑
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-panel border border-dashed border-line px-4 py-6 text-center text-[12px] text-muted">
            还没有任何身体数据记录。
          </div>
        )}
      </section>

      <MetricEntryDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        entry={editing}
      />
    </div>
  );
}
