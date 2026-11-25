import { Link } from 'react-router-dom';
import { CalendarDays, Dumbbell } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { exercises } from '@/domain/exerciseCatalog';
import type { WeekDay } from '@/domain/workoutSchedule';

function totalSets(day: WeekDay) {
  return day.blocks.reduce((sum, block) => sum + block.sets, 0);
}

export function TodayWorkoutPanel({ day }: { day: WeekDay }) {
  if (day.kind === 'unplanned') {
    return (
      <section className="on-ink flex flex-col justify-between overflow-hidden rounded-panel bg-ink p-6 text-ondark sm:p-7">
        <div>
          <div className="flex items-center gap-2 text-[11.5px] text-ondark-muted">
            <CalendarDays size={13} aria-hidden />
            还没有训练计划
          </div>
          <h2 className="mt-3 text-[26px] font-semibold text-ondark sm:text-[30px]">先生成一份</h2>
          <p className="mt-2 max-w-[38ch] text-[13px] leading-relaxed text-ondark-muted">
            根据你的档案、器材与每周时间，自动排出一份可执行的训练计划。计划可以随时重新生成，旧版本会保留。
          </p>
        </div>
        <Link to="/training" className={cn(buttonVariants({ variant: 'lime' }), 'mt-6 self-start')}>
          去生成训练计划
        </Link>
      </section>
    );
  }

  if (day.kind === 'rest') {
    return (
      <section className="on-ink flex flex-col justify-between overflow-hidden rounded-panel bg-ink p-6 text-ondark sm:p-7">
        <div>
          <div className="flex items-center gap-2 text-[11.5px] text-ondark-muted">
            <CalendarDays size={13} aria-hidden />
            今天休息
          </div>
          <h2 className="mt-3 text-[26px] font-semibold text-ondark sm:text-[30px]">恢复日</h2>
          <p className="mt-2 max-w-[38ch] text-[13px] leading-relaxed text-ondark-muted">
            休息也是计划的一部分。保持 20 分钟散步、做些髋部与胸椎的活动度练习，睡眠尽量超过 7
            小时。
          </p>
        </div>
        <ul className="mt-6 space-y-2.5 text-[13px] text-ondark">
          <li className="flex items-center justify-between border-b border-white/8 pb-2.5">
            <span>散步</span>
            <span className="text-ondark-muted">20–30 分钟</span>
          </li>
          <li className="flex items-center justify-between border-b border-white/8 pb-2.5">
            <span>活动度</span>
            <span className="text-ondark-muted">髋 · 胸椎 · 肩</span>
          </li>
          <li className="flex items-center justify-between">
            <span>睡眠</span>
            <span className="text-ondark-muted">≥ 7 小时</span>
          </li>
        </ul>
        <Link to="/training" className={cn(buttonVariants({ variant: 'onInk' }), 'mt-6 self-start')}>
          查看本周安排
        </Link>
      </section>
    );
  }

  const visible = day.blocks.slice(0, 4);
  const rest = day.blocks.length - visible.length;
  const mainLift = day.blocks[0];

  return (
    <section className="on-ink relative overflow-hidden rounded-panel bg-ink p-5 text-ondark sm:p-6 lg:p-7">
      <div className="relative">
        <div className="flex items-center gap-2 text-[11.5px] text-ondark-muted">
          <span className="inline-flex items-center gap-1.5">
            <Dumbbell size={13} aria-hidden />
            今日训练
          </span>
          <span aria-hidden className="h-3 w-px bg-white/16" />
          <span className="truncate">计划第 {day.planVersion} 版</span>
        </div>

        <div className="mt-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[26px] leading-tight font-semibold text-ondark sm:text-[30px]">
              {day.title}
            </h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[12.5px] text-ondark-muted">
              <span>{day.focus.join(' · ')}</span>
              <span>{totalSets(day)} 组</span>
              <span>约 {day.estMinutes} 分钟</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {day.completed ? (
              <span className="rounded-pill bg-signal px-2.5 py-1 text-[11px] text-white">
                今日已完成
              </span>
            ) : null}
            <span className="rounded-pill border border-white/16 px-2.5 py-1 text-[11px] text-ondark">
              RPE {mainLift?.rpe[0]}–{mainLift?.rpe[1]}
            </span>
          </div>
        </div>

        <ul className="mt-5 border-t border-white/8">
          {visible.map((block, i) => {
            const exercise = exercises[block.exerciseId];
            return (
              <li
                key={block.exerciseId}
                className="flex items-center gap-3 border-b border-white/8 py-2.5"
              >
                <span className="w-4 shrink-0 tabular text-[11px] text-ondark-muted">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] text-ondark">
                  {exercise?.name ?? block.exerciseId}
                </span>
                <span className="shrink-0 tabular text-[12px] text-ondark-muted">
                  {block.sets} × {block.reps}
                </span>
                {block.restSec > 0 ? (
                  <span className="hidden w-16 shrink-0 text-right tabular text-[11.5px] text-ondark-muted sm:block">
                    休 {block.restSec}s
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>

        {rest > 0 ? (
          <p className="mt-2 text-[11.5px] text-ondark-muted">还有 {rest} 个动作</p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Link
            to={`/training/day/${day.index}`}
            className={buttonVariants({ variant: 'lime', size: 'lg' })}
          >
            开始训练
          </Link>
          <Link to="/training" className={buttonVariants({ variant: 'onInk', size: 'lg' })}>
            整周安排
          </Link>
        </div>
      </div>
    </section>
  );
}
