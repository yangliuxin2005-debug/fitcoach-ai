import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  buildMonthMatrix,
  monthLabel,
  parseDateKey,
  sessionsOn,
  toDateKey,
  type TrainingRecords,
} from '@/domain/training';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

type MonthCalendarProps = {
  year: number;
  month: number;
  records: TrainingRecords;
  onSelectDate: (date: string) => void;
  onShiftMonth: (delta: number) => void;
  onResetMonth: () => void;
  isCurrentMonth: boolean;
};

export function MonthCalendar({
  year,
  month,
  records,
  onSelectDate,
  onShiftMonth,
  onResetMonth,
  isCurrentMonth,
}: MonthCalendarProps) {
  const weeks = buildMonthMatrix(year, month);
  const today = toDateKey(new Date());

  return (
    <section className="rounded-panel border border-line bg-surface p-4 sm:p-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 data-testid="month-label" className="text-[16px] font-semibold text-ink">
            {monthLabel(year, month)}
          </h2>
          <p className="mt-0.5 text-[11.5px] text-muted">点击日期打卡或查看记录</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onShiftMonth(-1)}
            aria-label="上一个月"
            className="grid size-11 place-items-center rounded-tight border border-line text-muted transition-colors hover:border-ink/30 hover:text-ink"
          >
            <ChevronLeft size={16} strokeWidth={2} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onShiftMonth(1)}
            aria-label="下一个月"
            className="grid size-11 place-items-center rounded-tight border border-line text-muted transition-colors hover:border-ink/30 hover:text-ink"
          >
            <ChevronRight size={16} strokeWidth={2} aria-hidden />
          </button>
          <button
            type="button"
            onClick={onResetMonth}
            disabled={isCurrentMonth}
            className="ml-1 hidden h-11 items-center rounded-tight px-2.5 text-[11.5px] text-muted transition-colors hover:text-ink disabled:opacity-40 sm:inline-flex"
          >
            回到本月
          </button>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-7 gap-1" aria-hidden>
        {WEEKDAYS.map((day) => (
          <div key={day} className="pb-1 text-center text-[10.5px] text-muted">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weeks.flat().map((cell) => {
          const count = sessionsOn(records, cell.key).length;
          const isToday = cell.key === today;
          const isFuture = cell.key > today;
          const completed = count > 0;
          const weekdayLabel = WEEKDAYS[(parseDateKey(cell.key).getDay() + 6) % 7];

          const label = [
            `${cell.key} 周${weekdayLabel}`,
            completed ? `已完成 ${count} 次训练` : '未打卡',
            isToday ? '今天' : '',
            !cell.inMonth ? '非本月' : '',
            isFuture ? '未来日期，不可打卡' : '',
          ]
            .filter(Boolean)
            .join('，');

          return (
            <button
              key={cell.key}
              type="button"
              data-date={cell.key}
              disabled={isFuture}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => {
                if (!cell.inMonth) {
                  onShiftMonth(cell.key < toDateKey(new Date(year, month, 1)) ? -1 : 1);
                  return;
                }
                onSelectDate(cell.key);
              }}
              className={cn(
                'relative flex h-11 items-center justify-center rounded-tight border text-[13px] transition-colors sm:h-12',
                !cell.inMonth && 'border-transparent text-muted hover:bg-sunken',
                cell.inMonth && !completed && !isFuture && 'border-line text-ink hover:border-line-strong hover:bg-sunken',
                cell.inMonth && isFuture && 'border-line/60 text-muted/60',
                completed && 'border-signal bg-signal font-medium text-white hover:bg-signal-deep',
                isToday && 'ring-2 ring-lime ring-offset-2 ring-offset-surface',
              )}
            >
              <span className="display-number">{cell.day}</span>
              <span className="sr-only">{` ${label}`}</span>
              {count > 1 ? (
                <span
                  aria-hidden
                  className="absolute top-1.5 right-1.5 size-1.5 rounded-pill bg-white/80"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onResetMonth}
        disabled={isCurrentMonth}
        className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-tight border border-line text-[12px] text-muted transition-colors hover:text-ink disabled:hidden sm:hidden"
      >
        回到本月
      </button>
    </section>
  );
}
