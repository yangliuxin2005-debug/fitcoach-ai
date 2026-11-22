import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-tight font-medium whitespace-nowrap transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        primary: 'bg-ink text-ondark hover:bg-ink-raised',
        signal: 'bg-signal text-white hover:bg-signal-deep',
        lime: 'bg-lime text-ink hover:bg-[#bbe357]',
        secondary: 'border border-line-strong text-ink hover:border-ink/30 hover:bg-sunken',
        ghost: 'text-body hover:bg-sunken hover:text-ink',
        onInk: 'border border-white/16 text-ondark hover:bg-white/10',
        danger: 'bg-danger text-white hover:bg-[#8f2319]',
      },
      size: {
        /* 移动端保证 44px 触控高度，桌面端才收紧 */
        sm: 'h-11 px-3 text-[13px] sm:h-9',
        md: 'h-11 px-4 text-sm',
        lg: 'h-12 px-5 text-[15px]',
        icon: 'size-11 sm:size-10',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}

export { buttonVariants };
