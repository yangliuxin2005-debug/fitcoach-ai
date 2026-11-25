import { adherence } from '@/mocks/progress';

export function WeekStats({ done, planned }: { done: number; planned: number }) {
  const sessions = `${done}/${planned}`;

  return (
    <section className="border-t border-line pt-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[12px] font-semibold text-ink">本周执行</h2>
        <span className="text-[11px] text-muted">截至今天</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3">
        {[
          ['训练', sessions],
          ['热量', `${adherence.caloriesPct}%`],
          ['蛋白', `${adherence.proteinPct}%`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[10.5px] text-muted">{label}</dt>
            <dd className="display-number mt-0.5 text-[16px] leading-none text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
