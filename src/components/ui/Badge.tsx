import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-[11px] leading-none font-medium tracking-wide',
  {
    variants: {
      tone: {
        neutral: 'bg-sunken text-body',
        signal: 'bg-signal-soft text-signal-deep',
        lime: 'bg-lime text-ink',
        outline: 'border border-line-strong text-muted',
        warn: 'bg-warn-soft text-warn',
        danger: 'bg-danger-soft text-danger',
        onInk: 'bg-white/10 text-ondark',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

type BadgeProps = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
