import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/app/layout/PageHeader';
import { buttonVariants } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { CalendarView } from '@/features/checkin/CalendarView';
import { PlanView } from '@/features/training/PlanView';
import { planMeta } from '@/mocks/plan';

type View = 'plan' | 'calendar';

const VIEWS: { value: View; label: string }[] = [
  { value: 'plan', label: '训练计划' },
  { value: 'calendar', label: '打卡日历' },
];

export default function TrainingPlanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view: View = searchParams.get('view') === 'calendar' ? 'calendar' : 'plan';

  const setView = (next: View) => {
    setSearchParams(next === 'plan' ? {} : { view: next }, { replace: true });
  };

  return (
    <div>
      <PageHeader
        meta={view === 'plan' ? `第 ${planMeta.week} / ${planMeta.totalWeeks} 周` : undefined}
        title={view === 'plan' ? '增肌四分化' : '打卡日历'}
        description={
          view === 'plan'
            ? planMeta.rationale
            : '每天都能记录是否完成训练；在训练日页面完成的训练会自动同步到这里。'
        }
        actions={
          view === 'plan' ? (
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

      <div
        role="tabpanel"
        id={`training-panel-${view}`}
        aria-labelledby={`training-tab-${view}`}
      >
        {view === 'plan' ? <PlanView /> : <CalendarView />}
      </div>
    </div>
  );
}
