import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/app/layout/PageHeader';
import { buttonVariants } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { CalendarView } from '@/features/checkin/CalendarView';
import { PlanView } from '@/features/training/PlanView';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';

type View = 'plan' | 'calendar';

const VIEWS: { value: View; label: string }[] = [
  { value: 'plan', label: '训练计划' },
  { value: 'calendar', label: '打卡日历' },
];

export default function TrainingPlanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view: View = searchParams.get('view') === 'calendar' ? 'calendar' : 'plan';
  const plans = useWorkoutPlanStore((state) => state.plans);

  const latest = plans.length
    ? [...plans].sort((a, b) => a.version - b.version)[plans.length - 1]
    : null;

  const setView = (next: View) => {
    setSearchParams(next === 'plan' ? {} : { view: next }, { replace: true });
  };

  return (
    <div>
      <PageHeader
        meta={view === 'plan' && latest ? `第 ${latest.version} 版 · ${latest.effectiveFrom} 生效` : undefined}
        title={view === 'plan' ? (latest?.split ?? '训练计划') : '打卡日历'}
        description={
          view === 'plan'
            ? (latest?.rationale ??
              '还没有训练计划。补全档案后，系统会按你的条件生成一份可执行的周计划。')
            : '每天都能记录是否完成训练；在训练日页面完成的训练会自动同步到这里。'
        }
        actions={
          view === 'plan' && latest ? (
            <Link to="/coach" className={buttonVariants({ variant: 'secondary' })}>
              让教练调整
            </Link>
          ) : undefined
        }
      />

      <Tabs
        idBase="training"
        ariaLabel="训练页面视图"
        items={VIEWS}
        value={view}
        onChange={setView}
        className="mb-6"
      />

      <div role="tabpanel" id={`training-panel-${view}`} aria-labelledby={`training-tab-${view}`}>
        {view === 'plan' ? <PlanView /> : <CalendarView />}
      </div>
    </div>
  );
}
