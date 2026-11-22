import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({ title, description, meta, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-8',
        className,
      )}
    >
      <div className="min-w-0">
        {meta ? <div className="mb-1.5 text-[12px] text-muted">{meta}</div> : null}
        <h1 className="text-[24px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[28px] lg:text-[30px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-[58ch] text-[13.5px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
