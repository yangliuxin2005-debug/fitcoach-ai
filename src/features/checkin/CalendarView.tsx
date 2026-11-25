import { useState } from 'react';
import { monthLabel, shiftMonth } from '@/domain/training';
import { CheckInDialog } from '@/features/checkin/CheckInDialog';
import { MonthCalendar } from '@/features/checkin/MonthCalendar';
import { MonthStatsPanel } from '@/features/checkin/MonthStatsPanel';
import { useProfileStore } from '@/stores/profileStore';
import { useTrainingStore } from '@/stores/trainingStore';

export function CalendarView() {
  const records = useTrainingStore((state) => state.records);
  const daysPerWeek = useProfileStore((state) => state.profile.daysPerWeek);
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<string | null>(null);

  const isCurrentMonth =
    cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const goalDays = Math.max(1, (daysPerWeek || 3) * 4);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,640px)_300px] xl:items-start xl:gap-6">
      <div className="min-w-0 max-w-[640px]">
        <MonthCalendar
          year={cursor.year}
          month={cursor.month}
          records={records}
          onSelectDate={setSelected}
          onShiftMonth={(delta) =>
            setCursor((prev) => shiftMonth(prev.year, prev.month, delta))
          }
          onResetMonth={() =>
            setCursor({ year: today.getFullYear(), month: today.getMonth() })
          }
          isCurrentMonth={isCurrentMonth}
        />
      </div>

      <MonthStatsPanel
        year={cursor.year}
        month={cursor.month}
        records={records}
        goalDays={goalDays}
      />

      <CheckInDialog
        dateKey={selected ?? ''}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />

      <p className="sr-only" aria-live="polite">
        {`当前显示 ${monthLabel(cursor.year, cursor.month)}`}
      </p>
    </div>
  );
}
