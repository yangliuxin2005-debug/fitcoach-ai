import { Check } from 'lucide-react';
import { useToastStore } from '@/stores/toastStore';

export function Toaster() {
  const items = useToastStore((state) => state.items);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6"
    >
      {items.map((item) => (
        <div
          key={item.id}
          className="pointer-events-auto flex items-center gap-2 rounded-pill bg-ink px-4 py-2.5 text-[12.5px] text-ondark shadow-lift"
        >
          <span className="grid size-4 shrink-0 place-items-center rounded-pill bg-lime/20">
            <Check size={11} strokeWidth={3} aria-hidden className="text-lime" />
          </span>
          {item.message}
        </div>
      ))}
    </div>
  );
}
