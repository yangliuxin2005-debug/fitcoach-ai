import { ArrowLeftRight, Check } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { exercises, type CatalogExercise } from '@/domain/exerciseCatalog';
import type { ScheduleBlock } from '@/domain/workoutSchedule';

type ExerciseDetailDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  block: ScheduleBlock | null;
  currentExercise: CatalogExercise | undefined;
  swapped: boolean;
  onSwap: (exerciseId: string) => void;
  onUnswap: () => void;
};

export function ExerciseDetailDialog({
  open,
  onOpenChange,
  block,
  currentExercise,
  swapped,
  onSwap,
  onUnswap,
}: ExerciseDetailDialogProps) {
  if (!block || !currentExercise) return null;

  const alternatives = currentExercise.altIds
    .map((id) => exercises[id])
    .filter((item): item is CatalogExercise => Boolean(item));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={currentExercise.name}
        description={`${currentExercise.en} · ${currentExercise.patternLabel} · ${currentExercise.equipment.join(' / ')}`}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3 rounded-tight bg-sunken px-4 py-3">
            <div>
              <p className="text-[10.5px] text-muted">组数</p>
              <p className="display-number mt-0.5 text-[16px] text-ink">{block.sets}</p>
            </div>
            <div>
              <p className="text-[10.5px] text-muted">次数</p>
              <p className="display-number mt-0.5 text-[16px] text-ink">{block.reps}</p>
            </div>
            <div>
              <p className="text-[10.5px] text-muted">组间休息</p>
              <p className="display-number mt-0.5 text-[16px] text-ink">
                {block.restSec > 0 ? `${block.restSec}s` : '—'}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold text-ink">动作要点</h3>
            <ul className="mt-2 space-y-1.5">
              {currentExercise.cues.map((cue) => (
                <li key={cue} className="flex gap-2 text-[13px] leading-relaxed text-body">
                  <Check size={14} strokeWidth={2} aria-hidden className="mt-1 shrink-0 text-signal" />
                  {cue}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold text-ink">常见错误</h3>
            <ul className="mt-2 space-y-1.5">
              {currentExercise.mistakes.map((mistake) => (
                <li
                  key={mistake}
                  className="flex gap-2 text-[13px] leading-relaxed text-body before:mt-[7px] before:size-1 before:shrink-0 before:rounded-pill before:bg-warn before:content-['']"
                >
                  {mistake}
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-line pt-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                <ArrowLeftRight size={13} strokeWidth={2} aria-hidden />
                换成同等动作
              </h3>
              {swapped ? (
                <button
                  type="button"
                  onClick={onUnswap}
                  className="text-[11.5px] font-medium text-signal hover:underline"
                >
                  恢复原动作
                </button>
              ) : null}
            </div>
            {alternatives.length > 0 ? (
              <ul className="mt-2.5 space-y-1.5">
                {alternatives.map((alt) => (
                  <li key={alt.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSwap(alt.id);
                        onOpenChange(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-tight border border-line px-3 py-2.5 text-left transition-colors hover:border-ink/25 hover:bg-sunken"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] text-ink">{alt.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted">
                          {alt.equipment.join(' / ')} · {alt.patternLabel}
                        </span>
                      </span>
                      <ArrowLeftRight size={14} strokeWidth={1.8} aria-hidden className="shrink-0 text-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[12px] text-muted">这个动作暂时没有预设的替换选项。</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
