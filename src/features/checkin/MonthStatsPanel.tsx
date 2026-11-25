import { CalendarCheck } from 'lucide-react';
import { Progress } from '@/components/ui/Progress';
import { monthLabel, monthStats, type TrainingRecords } from '@/domain/training';

type MonthStatsPanelProps = {
  year: number;
  month: number;
  records: TrainingRecords;
  goalDays: number;
};

export function MonthStatsPanel({ year, month, records, goalDays }: MonthStatsPanelProps) {
  const stats = monthStats(records, year, month);
  const pct = goalDays === 0 ? 0 : Math.min(100, Math.round((stats.days / goalDays) * 100));

  return (
    <section className="rounded-panel border border-line bg-surface p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-ink">本月统计</h2>
        <span className="text-[11px] text-muted">{monthLabel(year, month)}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-tight bg-sunken px-3 py-2.5">
          <p className="text-[10.5px] text-muted">训练天数</p>
          <p
            data-testid="stat-days"
            className="display-number mt-0.5 text-[24px] leading-none text-ink"
          >
            {stats.days}
            <span className="ml-0.5 text-[11px] font-normal text-muted">天</span>
          </p>
        </div>
        <div className="rounded-tight bg-sunken px-3 py-2.5">
          <p className="text-[10.5px] text-muted">训练总次数</p>
          <p
            data-testid="stat-sessions"
            className="display-number mt-0.5 text-[24px] leading-none text-ink"
          >
            {stats.sessions}
            <span className="ml-0.5 text-[11px] font-normal text-muted">次</span>
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11.5px] text-muted">月度目标</span>
          <span className="tabular text-[11.5px] text-ink">
            {stats.days} / {goalDays} 天
          </span>
        </div>
        <Progress
          className="mt-1.5"
          value={stats.days}
          max={goalDays}
          label={`本月训练 ${stats.days} / ${goalDays} 天`}
        />
        <p className="mt-2 text-[11px] text-muted">
          {pct >= 100
            ? '本月目标已完成，接下来保持节奏即可。'
            : `还差 ${Math.max(0, goalDays - stats.days)} 天达成目标。`}
        </p>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <h3 className="text-[11.5px] font-medium text-ink">图例</h3>
        <ul className="mt-2 space-y-1.5 text-[11px] text-muted">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-[3px] bg-signal" />
            深绿色：训练完成
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-[3px] border border-line-strong bg-surface" />
            普通背景：未打卡
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-[3px] border border-lime bg-surface ring-2 ring-lime/60" />
            荧光绿描边：今天
          </li>
        </ul>
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
        <CalendarCheck size={12} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0 text-signal" />
        训练日的完成记录会自动同步到这里，不需要重复打卡。
      </p>
    </section>
  );
}
