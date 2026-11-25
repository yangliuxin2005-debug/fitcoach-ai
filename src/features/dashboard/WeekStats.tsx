export function WeekStats({
  done,
  due,
  planned,
  pct,
}: {
  done: number;
  due: number;
  planned: number;
  pct: number;
}) {
  return (
    <section className="border-t border-line pt-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[12px] font-semibold text-ink">本周执行</h2>
        <span className="text-[11px] text-muted">截至今天</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3">
        {[
          { label: '完成', value: `${done}/${due}` },
          { label: '完成率', value: `${pct}%` },
          { label: '本周计划', value: `${planned} 次` },
        ].map((item) => (
          <div key={item.label}>
            <dt className="text-[10.5px] text-muted">{item.label}</dt>
            <dd className="display-number mt-0.5 text-[16px] leading-none text-ink">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
        分母只统计「截至今天应完成」的计划训练日，休息日与未来训练日不计入。
      </p>
    </section>
  );
}
