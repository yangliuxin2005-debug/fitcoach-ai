import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type ToggleChipProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  className?: string;
};

export function ToggleChip({ checked, onChange, children, className }: ToggleChipProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-pill border px-3 text-[12.5px] transition-colors',
        checked
          ? 'border-ink bg-ink text-ondark'
          : 'border-line-strong bg-surface text-body hover:border-ink/30 hover:text-ink',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-1.5 rounded-pill',
          checked ? 'bg-lime' : 'bg-line-strong',
        )}
      />
      {children}
    </button>
  );
}
