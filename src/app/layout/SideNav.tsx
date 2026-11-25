import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { primaryNav, secondaryNav, type NavItem } from '@/app/nav';
import { GOAL_LABELS } from '@/domain/profile';
import { useProfileStore } from '@/stores/profileStore';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';

function NavRow({ item, compact }: { item: NavItem; compact?: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <NavLink
        to={item.to}
        end={item.end}
        title={compact ? item.label : undefined}
        className={({ isActive }) =>
          cn(
            'group relative flex items-center rounded-tight text-[13px] transition-colors',
            'h-11 gap-3 pl-3 pr-2 lg:h-10',
            'justify-center lg:justify-start',
            isActive
              ? 'bg-white/[0.07] font-medium text-ondark'
              : 'text-ondark-muted hover:bg-white/[0.04] hover:text-ondark',
          )
        }
      >
        {({ isActive }) => (
          <>
            <span
              aria-hidden
              className={cn(
                'absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-pill bg-lime transition-opacity',
                isActive ? 'opacity-100' : 'opacity-0',
              )}
            />
            <Icon
              size={19}
              strokeWidth={isActive ? 2 : 1.7}
              aria-hidden
              className={cn('shrink-0', isActive && 'text-lime')}
            />
            <span className="hidden lg:block">{item.label}</span>
          </>
        )}
      </NavLink>
    </li>
  );
}

export function SideNav() {
  const profile = useProfileStore((state) => state.profile);
  const plans = useWorkoutPlanStore((state) => state.plans);
  const initials = profile.name.trim().slice(0, 1) || '你';
  const goalLabel = GOAL_LABELS[profile.goal];
  const planVersion = plans.length ? Math.max(...plans.map((plan) => plan.version)) : null;

  return (
    <aside className="on-ink sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-white/6 bg-ink px-3 py-5 md:flex lg:w-[232px] lg:px-4">
      <NavLink
        to="/"
        className="mb-8 flex h-10 items-center gap-2.5 px-1 focus-visible:rounded-tight lg:px-2"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-lime text-[15px] font-bold text-ink">
          F
        </span>
        <span className="hidden flex-col leading-none lg:flex">
          <span className="text-[15px] font-semibold tracking-tight text-ondark">FitPilot</span>
          <span className="mt-1 text-[10px] tracking-[0.14em] text-ondark-muted">AI COACH</span>
        </span>
      </NavLink>

      <nav aria-label="主导航">
        <ul className="flex flex-col gap-1">
          {primaryNav.map((item) => (
            <NavRow key={item.to} item={item} compact />
          ))}
        </ul>
      </nav>

      <div className="mt-auto flex flex-col gap-1">
        <nav aria-label="账户">
          <ul className="flex flex-col gap-1">
            {secondaryNav.map((item) => (
              <NavRow key={item.to} item={item} compact />
            ))}
          </ul>
        </nav>
        <div className="mt-3 flex items-center gap-2.5 border-t border-white/8 px-1 pt-3.5 lg:px-2">
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-pill bg-white/10 text-[13px] font-semibold text-lime"
          >
            {initials}
          </span>
          <span className="hidden min-w-0 flex-col leading-tight lg:flex">
            <span className="truncate text-[12.5px] font-medium text-ondark">
              {profile.name.trim() || '未设置档案'}
            </span>
            <span className="mt-0.5 truncate text-[10.5px] text-ondark-muted">
              {profile.updatedAt
                ? `${goalLabel}${planVersion ? ` · 计划 v${planVersion}` : ' · 未生成计划'}`
                : '前往档案页填写'}
            </span>
          </span>
        </div>
      </div>
    </aside>
  );
}
