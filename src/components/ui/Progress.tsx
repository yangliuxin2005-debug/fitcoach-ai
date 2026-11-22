import { cn } from '@/lib/cn';

type ProgressProps = {
  value: number;
  max: number;
  label: string;
  tone?: 'signal' | 'lime' | 'ink';
  className?: string;
  /** 在深色面上显示 */
  inverse?: boolean;
};

export function Progress({ value, max, label, tone = 'signal', className, inverse }: ProgressProps) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  const track = inverse ? 'bg-white/12' : 'bg-sunken';
  const bar =
    tone === 'lime' ? 'bg-lime' : tone === 'ink' ? 'bg-ink' : inverse ? 'bg-[#8fd9ac]' : 'bg-signal';

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      aria-valuetext={`${Math.round(value)} / ${Math.round(max)}`}
      className={cn('h-1.5 w-full overflow-hidden rounded-pill', track, className)}
    >
      <div
        className={cn('h-full rounded-pill transition-[width] duration-500', bar)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
