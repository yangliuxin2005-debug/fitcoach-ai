import { Link } from 'react-router-dom';
import { MessageSquare, Scale, UtensilsCrossed } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

const itemClass = cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'justify-start');

export function QuickActions({ onWeight }: { onWeight: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onWeight} className={itemClass}>
        <Scale size={14} strokeWidth={1.8} aria-hidden />
        记录体重
      </button>
      <Link to="/nutrition" className={itemClass}>
        <UtensilsCrossed size={14} strokeWidth={1.8} aria-hidden />
        记录饮食
      </Link>
      <Link to="/coach" className={itemClass}>
        <MessageSquare size={14} strokeWidth={1.8} aria-hidden />
        问教练
      </Link>
    </div>
  );
}
