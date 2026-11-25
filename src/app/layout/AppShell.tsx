import { Suspense } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { MobileTabBar } from './MobileTabBar';
import { SideNav } from './SideNav';
import { Toaster } from '@/components/ui/Toaster';
import { profile } from '@/mocks/profile';

function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur-md md:hidden">
      <Link to="/" className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-[8px] bg-ink text-[13px] font-bold text-lime">
          F
        </span>
        <span className="text-[14px] font-semibold tracking-tight text-ink">FitPilot</span>
      </Link>
      <Link
        to="/profile"
        aria-label={`${profile.initials}的个人档案`}
        className="grid size-9 place-items-center rounded-pill bg-sunken text-[12px] font-semibold text-ink"
      >
        {profile.initials}
      </Link>
    </header>
  );
}

function PageFallback() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-3 w-24 rounded-pill bg-sunken" />
      <div className="h-8 w-56 rounded-tight bg-sunken" />
      <div className="h-40 rounded-panel bg-sunken" />
    </div>
  );
}

export function AppShell() {
  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 focus:rounded-tight focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-ondark"
      >
        跳到主内容
      </a>
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main
          id="main"
          className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-5 pb-28 sm:px-6 md:pt-8 md:pb-12 lg:px-10"
        >
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileTabBar />
      <Toaster />
    </div>
  );
}
