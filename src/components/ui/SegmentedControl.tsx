import { cn } from '@/lib/cn';

type Item<T extends string> = { value: T; label: string };

type SegmentedControlProps<T extends string> = {
  items: Item<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
};

export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex rounded-pill border border-line bg-surface p-1', className)}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'h-9 min-w-11 rounded-pill px-3 text-[12px] font-medium transition-colors',
              active ? 'bg-ink text-ondark' : 'text-muted hover:text-ink',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
