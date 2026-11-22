import { useId } from 'react';
import { cn } from '@/lib/cn';

type SparklineProps = {
  values: number[];
  className?: string;
  label: string;
  stroke?: string;
  showArea?: boolean;
};

export function Sparkline({
  values,
  className,
  label,
  stroke = 'var(--color-signal)',
  showArea = true,
}: SparklineProps) {
  const gradientId = useId();
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values.map((value, i) => {
    const x = (i / (values.length - 1)) * 100;
    const y = 88 - ((value - min) / range) * 76;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  const line = `M${points.join(' L')}`;
  const area = `${line} L100,100 L0,100 Z`;
  const last = points[points.length - 1].split(',');

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      className={cn('overflow-visible', className)}
    >
      {showArea ? (
        <>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.16" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gradientId})`} />
        </>
      ) : null}
      <path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last[0]} cy={last[1]} r={2} fill={stroke} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
