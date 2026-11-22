import {
  Dumbbell,
  LayoutDashboard,
  Sparkles,
  TrendingUp,
  User,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** 移动到侧栏底部区域 */
  secondary?: boolean;
};

export const primaryNav: NavItem[] = [
  { to: '/', label: '今日', icon: LayoutDashboard, end: true },
  { to: '/training', label: '训练', icon: Dumbbell },
  { to: '/nutrition', label: '饮食', icon: UtensilsCrossed },
  { to: '/progress', label: '数据', icon: TrendingUp },
  { to: '/coach', label: '教练', icon: Sparkles },
];

export const secondaryNav: NavItem[] = [{ to: '/profile', label: '档案', icon: User }];

/** 移动端底栏容纳 5 项，档案走顶部头像入口 */
export const mobileNav: NavItem[] = primaryNav;
