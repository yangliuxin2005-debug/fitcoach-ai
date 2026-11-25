import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { Progress } from '@/components/ui/Progress';
import { monthStats, type TrainingRecords } from '@/domain/training';
import { useProfileStore } from '@/stores/profileStore';

export function TrainingOverview({ records }: { records: TrainingRecords }) {
  const daysPerWeek = useProfileStore((state) => state.profile.daysPerWeek);
  const now = new Date();
  const stats = monthStats(records, now.getFullYear(), now.getMonth());
  const goal = Math.max(1, (daysPerWeek || 3) * 4);
  const pct = Math.min(100, Math.round((stats.days / goal) * 100));

  return (
    <section className="border-t border-line pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
          <CalendarDays size={12} strokeWidth={2} aria-hidden className="text-muted" />
          本月训练
        </h2>
        <Link
          to="/training?view=calendar"
          className="rounded-tight text-[11.5px] font-medium text-signal hover:underline"
        >
          查看训练日历
        </Link>
      </div>

      <dl className="mt-2.5 flex items-end gap-6">
        <div>
          <dt className="text-[10.5px] text-muted">训练天数</dt>
          <dd className="display-number mt-0.5 text-[22px] leading-none text-ink">
            {stats.days}
            <span className="ml-0.5 text-[11px] font-normal text-muted">天</span>
          </dd>
        </div>
        <div>
          <dt className="text-[10.5px] text-muted">总次数</dt>
          <dd className="display-number mt-0.5 text-[22px] leading-none text-ink">
            {stats.sessions}
            <span className="ml-0.5 text-[11px] font-normal text-muted">次</span>
          </dd>
        </div>
      </dl>

      <Progress
        className="mt-3"
        value={stats.days}
        max={goal}
        label={`本月训练 ${stats.days} / ${goal} 天`}
      />
      <p className="mt-1.5 text-[11px] text-muted">
        月度目标 {goal} 天 · 已完成 {pct}%
      </p>
    </section>
  );
}
