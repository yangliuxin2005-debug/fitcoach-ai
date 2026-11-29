import { useState, type ReactNode } from 'react';
import { CalendarClock, Repeat } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { exercises } from '@/domain/exerciseCatalog';
import { WEEKDAY_CN, formatCN } from '@/lib/date';
import { parseDateKey } from '@/domain/dateKey';
import { planEquipment, totalSets, type WorkoutPlan } from '@/domain/workoutPlan';

type PlanPreviewDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: WorkoutPlan | null;
  mode: 'create' | 'view';
  onConfirm?: (plan: WorkoutPlan, immediate: boolean) => void;
  allowImmediate?: boolean;
  /** AI 规划建议等附加内容，渲染在实际训练内容之前 */
  insight?: ReactNode;
};

export function PlanPreviewDialog({
  open,
  onOpenChange,
  plan,
  mode,
  onConfirm,
  allowImmediate = false,
  insight,
}: PlanPreviewDialogProps) {
  const [immediate, setImmediate] = useState(false);

  if (!plan) return null;

  const equipment = planEquipment(plan);
  const sets = totalSets(plan);
  const effectiveLabel = formatCN(parseDateKey(plan.effectiveFrom), 'M月d日 EEEE');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={mode === 'create' ? '训练计划预览' : `第 ${plan.version} 版计划`}
        description={
          mode === 'create'
            ? '确认后才保存，不会覆盖当前计划。'
            : `生成于 ${formatCN(new Date(plan.createdAt), 'yyyy-MM-dd HH:mm')}`
        }
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              {mode === 'create' ? '取消' : '关闭'}
            </Button>
            {mode === 'create' ? (
              <Button variant="primary" onClick={() => onConfirm?.(plan, immediate)}>
                确认启用
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="space-y-4">
          {insight}
          <div className="grid grid-cols-2 gap-3 rounded-tight bg-sunken px-4 py-3 sm:grid-cols-4">
            {[
              ['频率', `每周 ${plan.daysPerWeek} 练`],
              ['单次', `约 ${plan.minutesPerSession} 分钟`],
              ['拆分', plan.split],
              ['总组数', `${sets} 组`],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-[10.5px] text-muted">{label}</p>
                <p className="mt-0.5 text-[12.5px] font-medium text-ink">{value}</p>
              </div>
            ))}
          </div>

          <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-muted">
            <CalendarClock size={13} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0" />
            {mode === 'create' && allowImmediate && immediate
              ? '确认后立即生效：本周剩余的训练日按新计划执行，已完成的历史记录不受影响。'
              : `生效日期：${effectiveLabel}${mode === 'create' && plan.daysPerWeek > 0 && !immediate ? '（推荐从周一开始，避免打断本周安排）' : ''}`}
          </p>

          <ul className="space-y-2">
            {plan.weeklySchedule.map((workout) => (
              <li key={workout.id} className="rounded-tight border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                    周{WEEKDAY_CN[workout.dayIndex]} · {workout.title}
                    <Badge tone="outline">{workout.muscleGroups.join(' / ')}</Badge>
                  </p>
                  <span className="text-[11px] text-muted">约 {workout.estimatedMinutes} 分钟</span>
                </div>
                <ul className="mt-2 space-y-1">
                  {workout.exercises.map((item) => {
                    const exercise = exercises[item.exerciseId];
                    return (
                      <li
                        key={`${workout.id}-${item.exerciseId}`}
                        className="flex items-baseline justify-between gap-2 text-[11.5px]"
                      >
                        <span className="min-w-0 truncate text-body">
                          {exercise?.name ?? item.exerciseId}
                        </span>
                        <span className="tabular shrink-0 text-muted">
                          {item.sets} × {item.reps}
                          {item.restSeconds > 0 ? ` · 休 ${item.restSeconds}s` : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
            <Repeat size={13} strokeWidth={2} aria-hidden />
            所需器材：
            {equipment.length > 0 ? equipment.join(' / ') : '徒手'}
          </div>

          <p className="rounded-tight bg-signal-soft px-3 py-2 text-[11.5px] leading-relaxed text-signal-deep">
            {plan.rationale}
          </p>

          {mode === 'create' && allowImmediate ? (
            <label className="flex items-start gap-2 rounded-tight border border-line px-3 py-2.5">
              <input
                type="checkbox"
                checked={immediate}
                onChange={(event) => setImmediate(event.target.checked)}
                className="mt-0.5 size-4 accent-[#1B7A4B]"
              />
              <span className="text-[11.5px] leading-relaxed text-body">
                立即生效（覆盖本周剩余训练安排）
                <span className="mt-0.5 block text-[11px] text-muted">
                  默认从下一个周一开始，这样不会把本周已排好的训练打乱。
                </span>
              </span>
            </label>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
