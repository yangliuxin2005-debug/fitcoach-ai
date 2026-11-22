import { useState, type ReactNode } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { cn } from '@/lib/cn';

type ChartFrameProps = {
  title: string;
  meta?: string;
  legend?: { label: string; className: string }[];
  children: ReactNode;
  table: ReactNode;
};

export function ChartFrame({ title, meta, legend, children, table }: ChartFrameProps) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="rounded-panel border border-line bg-surface p-4 sm:p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
          {meta ? <p className="mt-0.5 text-[11.5px] text-muted">{meta}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-tight border border-line px-2.5 text-[11.5px] text-muted transition-colors hover:border-ink/25 hover:text-ink"
          aria-pressed={showTable}
        >
          {showTable ? (
            <BarChart3 size={13} strokeWidth={1.8} aria-hidden />
          ) : (
            <Table2 size={13} strokeWidth={1.8} aria-hidden />
          )}
          {showTable ? '看图表' : '看数据'}
        </button>
      </header>

      {legend ? (
        <ul className="mt-3 flex flex-wrap items-center gap-4">
          {legend.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5 text-[11px] text-muted">
              <span aria-hidden className={cn('h-[2px] w-5 rounded-pill', item.className)} />
              {item.label}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3">{showTable ? table : children}</div>
    </section>
  );
}
