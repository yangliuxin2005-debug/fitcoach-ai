import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { WEEKDAY_CN } from '@/lib/date';
import type { DayStatus, WeekDay } from '@/domain/workoutSchedule';

const statusText: Record<DayStatus, string> = {
  done: '已完成',
  missed: '未完成',
  skipped: '已跳过',
  today: '今天',
  upcoming: '未开始',
  rest: '休息日',
  unplanned: '未安排',
};

function barTone(day: WeekDay) {
  if (day.completed) return day.status === 'today' ? 'bg-lime' : 'bg-signal';
  if (day.status === 'missed') return 'bg-warn/50';
  if (day.status === 'upcoming') return 'bg-line-strong';
  if (day.status === 'today') return 'bg-ink';
  return 'bg-line';
}

export function WeekStrip({ week }: { week: WeekDay[] }) {
  return (
    <nav aria-label="本周训练安排" className="mb-6 md:mb-8">
      <ol className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {week.map((day) => {
          const isToday = day.status === 'today';
          const isRest = day.kind !== 'training';
          const dateNumber = day.date.getDate();
          const label = day.kind === 'rest' ? '恢复' : day.kind === 'unplanned' ? '未安排' : day.title;
          return (
            <li key={day.index}>
              <Link
                to={`/training/day/${day.index}`}
                aria-current={isToday ? 'date' : undefined}
                className="group flex h-[76px] flex-col items-center justify-center gap-1 rounded-tight transition-colors hover:bg-white focus-visible:bg-white"
              >
                <span className="text-[10.5px] leading-none text-muted">
                  {WEEKDAY_CN[day.index]}
                </span>
                <span
                  className={cn(
                    'display-number grid size-7 place-items-center rounded-pill text-[15px] leading-none',
                    isToday
                      ? 'bg-ink text-lime'
                      : day.completed
                        ? 'bg-signal text-white'
                        : isRest
                          ? 'text-muted'
                          : 'text-ink',
                  )}
                >
                  {dateNumber}
                </span>
                <span
                  className={cn(
                    'hidden max-w-full truncate text-[10.5px] leading-none sm:block',
                    isRest ? 'text-muted' : 'text-muted',
                  )}
                >
                  {label}
                </span>
                <span className="sr-only">
                  {`，周${WEEKDAY_CN[day.index]} ${dateNumber} 日，${
                    day.kind === 'rest'
                      ? '休息日'
                      : day.kind === 'unplanned'
                        ? '未安排'
                        : day.title
                  }，${day.completed ? '已完成' : statusText[day.status]}`}
                </span>
                <span
                  aria-hidden
                  className={cn('mt-0.5 h-[3px] w-6 rounded-pill', barTone(day))}
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
