import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChevronRight, CircleCheck, Info } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Textarea } from '@/components/ui/Field';
import { ExerciseDetailDialog } from '@/features/workout/ExerciseDetailDialog';
import { cn } from '@/lib/cn';
import { WEEKDAY_CN, formatMonthDay } from '@/lib/date';
import { findSessionByWorkoutId, makeWorkoutId, toDateKey, todayKey } from '@/domain/training';
import { resolveWeek } from '@/domain/workoutSchedule';
import { exercises } from '@/domain/exerciseCatalog';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';
import { useToastStore } from '@/stores/toastStore';
import { useTrainingStore } from '@/stores/trainingStore';

const difficultyOptions = [
  { value: 'too_easy', label: '太轻松' },
  { value: 'right', label: '刚好' },
  { value: 'too_hard', label: '太吃力' },
] as const;

type Difficulty = (typeof difficultyOptions)[number]['value'];

export default function WorkoutDayPage() {
  const { dayIndex } = useParams();
  const records = useTrainingStore((state) => state.records);
  const addSession = useTrainingStore((state) => state.add);
  const removeByWorkout = useTrainingStore((state) => state.removeByWorkout);
  const plans = useWorkoutPlanStore((state) => state.plans);
  const showToast = useToastStore((state) => state.show);

  const week = useMemo(() => resolveWeek(plans, records), [plans, records]);
  const day = week.find((item) => item.index === Number(dayIndex));

  const [done, setDone] = useState<Set<string>>(new Set());
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [detailIndex, setDetailIndex] = useState<number | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>('right');
  const [notes, setNotes] = useState('');

  const dateKey = day ? toDateKey(day.date) : '';
  const workoutId = day ? makeWorkoutId(dateKey, day.index) : '';
  const completed = day ? Boolean(findSessionByWorkoutId(records, workoutId)) : false;
  const isFuture = Boolean(day) && dateKey > todayKey();

  const handleFinish = () => {
    if (!day) return;
    const difficultyLabel = difficultyOptions.find((item) => item.value === difficulty)?.label;
    const note = [`难度：${difficultyLabel}`, notes.trim()].filter(Boolean).join('；');

    const result = addSession(dateKey, {
      source: 'workout-plan',
      workoutId,
      activityType: 'strength',
      activityName: day.title,
      durationMinutes: day.estMinutes,
      note,
    });

    setFinishOpen(false);
    if (!result.ok) {
      showToast(result.reason === 'duplicate_workout' ? '这次训练已经记录过了' : '记录失败，请重试');
      return;
    }
    showToast('训练已记录，并同步到打卡日历');
  };

  const handleUndo = () => {
    const result = removeByWorkout(workoutId);
    if (result.ok) showToast('已撤销完成记录');
  };

  if (!day) {
    return (
      <section>
        <PageHeader title="找不到这一天" description="训练日的编号应为 0–6（周一至周日）。" />
        <Link to="/training" className={buttonVariants({ variant: 'primary' })}>
          返回训练计划
        </Link>
      </section>
    );
  }

  if (day.kind === 'unplanned') {
    return (
      <div>
        <PageHeader
          meta={`周${WEEKDAY_CN[day.index]} · ${formatMonthDay(day.date)}`}
          title="这一天还没有训练安排"
          description="生成训练计划后，每个训练日都会自动出现在这里。"
        />
        <Link to="/training" className={buttonVariants({ variant: 'primary' })}>
          去生成训练计划
        </Link>
      </div>
    );
  }

  if (day.kind === 'rest') {
    return (
      <div>
        <PageHeader
          meta={`${WEEKDAY_CN[day.index]} · ${formatMonthDay(day.date)}`}
          title="恢复日"
          description="今天没有安排训练。散步、活动度练习和睡眠比额外加练更有价值。"
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <section className="min-w-0">
            <h2 className="text-[13px] font-semibold text-ink">今天的建议</h2>
            <ul className="mt-3 border-t border-line">
              {[
                ['散步', '20–30 分钟，饭后走一走'],
                ['活动度', '髋关节绕环、胸椎旋转各 2 组'],
                ['睡眠', '目标 7 小时以上，睡前 1 小时不看屏幕'],
              ].map(([title, desc]) => (
                <li key={title} className="flex items-baseline gap-4 border-b border-line py-3.5">
                  <span className="w-16 shrink-0 text-[12.5px] font-medium text-ink">{title}</span>
                  <span className="text-[12.5px] text-muted">{desc}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/training"
              className={cn(buttonVariants({ variant: 'secondary' }), 'mt-5')}
            >
              查看本周安排
            </Link>
          </section>
          <aside className="text-[12px] leading-relaxed text-muted">
            <p className="border-l-2 border-lime pl-4">
              连续训练超过 6 天会降低动作质量与恢复速度。恢复日不是「浪费」，它是计划的一部分。
            </p>
          </aside>
        </div>
      </div>
    );
  }

  if (isFuture) {
    return (
      <div>
        <PageHeader
          meta={`周${WEEKDAY_CN[day.index]} · ${formatMonthDay(day.date)}`}
          title="还没到这一天"
          description="未来的日期不能提前打卡。到当天再回来完成这次训练，记录会自动同步到打卡日历。"
        />
        <Link to="/training" className={buttonVariants({ variant: 'primary' })}>
          返回训练计划
        </Link>
      </div>
    );
  }

  const total = day.blocks.length;
  const doneCount = done.size;
  const totalSets = day.blocks.reduce((sum, block) => sum + block.sets, 0);
  const currentBlock = detailIndex === null ? null : day.blocks[detailIndex];
  const currentId = currentBlock ? (swaps[currentBlock.exerciseId] ?? currentBlock.exerciseId) : null;
  const currentExercise = currentId ? exercises[currentId] : undefined;

  const toggleDone = (id: string) => {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div>
      <PageHeader
        meta={`周${WEEKDAY_CN[day.index]} · ${formatMonthDay(day.date)}`}
        title={day.title}
        description={`${day.focus.join(' · ')}，${totalSets} 组，约 ${day.estMinutes} 分钟`}
        actions={
          <Link to="/training" className={buttonVariants({ variant: 'secondary' })}>
            返回计划
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
        <section className="min-w-0">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-ink">动作清单</h2>
            <span className="text-[11.5px] text-muted">点动作名查看要点与替换</span>
          </div>

          <ul className="border-t border-line">
            {day.blocks.map((block, index) => {
              const swappedId = swaps[block.exerciseId];
              const exercise = exercises[swappedId ?? block.exerciseId];
              const isDone = done.has(block.exerciseId);
              return (
                <li
                  key={block.exerciseId}
                  className="flex items-center gap-3 border-b border-line py-3 sm:gap-4"
                >
                  <button
                    type="button"
                    onClick={() => toggleDone(block.exerciseId)}
                    aria-pressed={isDone}
                    aria-label={`标记 ${exercise?.name ?? '动作'} 已完成`}
                    className={cn(
                      'grid size-11 shrink-0 place-items-center rounded-pill border transition-colors sm:size-9',
                      isDone
                        ? 'border-signal bg-signal text-white'
                        : 'border-line-strong text-transparent hover:border-ink/40',
                    )}
                  >
                    <Check size={16} strokeWidth={2.5} aria-hidden />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailIndex(index)}
                    className="group flex min-w-0 flex-1 items-center gap-3 text-left sm:gap-4"
                  >
                    <span className="w-4 shrink-0 tabular text-[11px] text-muted">
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            'truncate text-[14px] font-medium',
                            isDone ? 'text-muted line-through' : 'text-ink',
                          )}
                        >
                          {exercise?.name ?? block.exerciseId}
                        </span>
                        {swappedId ? (
                          <Badge tone="outline" className="shrink-0">
                            已替换
                          </Badge>
                        ) : null}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11.5px] text-muted">
                        <span>
                          {block.sets} × {block.reps}
                        </span>
                        <span>休息 {block.restSec > 0 ? `${block.restSec}s` : '—'}</span>
                        <span>
                          RPE {block.rpe[0]}–{block.rpe[1]}
                        </span>
                        {block.note ? <span className="truncate">{block.note}</span> : null}
                      </span>
                    </div>

                    <ChevronRight
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden
                      className="shrink-0 text-line-strong transition-colors group-hover:text-muted"
                    />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
            <Info size={13} strokeWidth={1.8} aria-hidden className="mt-0.5 shrink-0" />
            <p>
              组间休息用手机计时；如果某个动作出现疼痛，先跳过并换成同等动作，不要在疼痛中完成组数。
            </p>
          </div>
        </section>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-8 lg:self-start">
          <section className="rounded-panel border border-line bg-surface p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[13px] font-semibold text-ink">本次概览</h2>
              {completed ? <Badge tone="signal">已完成</Badge> : null}
            </div>

            <p className="display-number mt-2 text-[32px] leading-none text-ink">
              {doneCount}
              <span className="text-[15px] font-normal text-muted"> / {total} 动作</span>
            </p>
            <Progress
              className="mt-2.5"
              value={doneCount}
              max={total}
              label={`已完成 ${doneCount} / ${total} 个动作`}
            />

            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3.5 text-center">
              <div>
                <dt className="text-[10.5px] text-muted">总组数</dt>
                <dd className="tabular mt-1 text-[14px] text-ink">{totalSets}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] text-muted">预计</dt>
                <dd className="tabular mt-1 text-[14px] text-ink">{day.estMinutes} 分</dd>
              </div>
              <div>
                <dt className="text-[10.5px] text-muted">主项 RPE</dt>
                <dd className="tabular mt-1 text-[14px] text-ink">
                  {day.blocks[0]?.rpe[0]}–{day.blocks[0]?.rpe[1]}
                </dd>
              </div>
            </dl>

            {completed ? (
              <div className="mt-4 rounded-tight bg-signal-soft p-3">
                <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-signal-deep">
                  <CircleCheck size={14} strokeWidth={2} aria-hidden />
                  训练已记录，并同步到打卡日历
                </p>
                <button
                  type="button"
                  onClick={handleUndo}
                  className="mt-1.5 text-[11.5px] text-signal-deep underline underline-offset-4"
                >
                  撤销完成
                </button>
              </div>
            ) : (
              <Button
                variant="primary"
                className="mt-4 w-full"
                onClick={() => setFinishOpen(true)}
                disabled={doneCount === 0}
              >
                {doneCount === 0 ? '先打卡至少一个动作' : '完成训练'}
              </Button>
            )}

            {!completed && doneCount > 0 && doneCount < total ? (
              <p className="mt-2 text-[11px] text-muted">
                还有 {total - doneCount} 个动作没打卡，仍可以提前结束。
              </p>
            ) : null}
          </section>

          <section className="rounded-panel border border-line bg-surface p-4">
            <h2 className="text-[13px] font-semibold text-ink">今天的主项</h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-body">
              {exercises[day.blocks[0].exerciseId]?.name} 是今天的第一个动作，状态最好时先做它。
              第一组用较轻重量热身 8–10 次，再进入正式组。
            </p>
          </section>
        </aside>
      </div>

      <ExerciseDetailDialog
        open={detailIndex !== null}
        onOpenChange={(open) => {
          if (!open) setDetailIndex(null);
        }}
        block={currentBlock}
        currentExercise={currentExercise}
        swapped={Boolean(currentBlock && swaps[currentBlock.exerciseId])}
        onSwap={(exerciseId) => {
          if (!currentBlock) return;
          setSwaps((prev) => ({ ...prev, [currentBlock.exerciseId]: exerciseId }));
        }}
        onUnswap={() => {
          if (!currentBlock) return;
          setSwaps((prev) => {
            const next = { ...prev };
            delete next[currentBlock.exerciseId];
            return next;
          });
        }}
      />

      <Dialog open={finishOpen} onOpenChange={setFinishOpen}>
        <DialogContent title="记录本次训练" description="难度反馈会用于调整下一周的强度。">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleFinish();
            }}
          >
            <fieldset>
              <legend className="text-[13px] font-medium text-ink">这次练得怎么样</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {difficultyOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={difficulty === option.value}
                    onClick={() => setDifficulty(option.value)}
                    className={cn(
                      'h-11 rounded-tight border text-[13px] transition-colors',
                      difficulty === option.value
                        ? 'border-ink bg-ink text-ondark'
                        : 'border-line-strong text-body hover:border-ink/30',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="mt-4">
              <label htmlFor="session-notes" className="text-[13px] font-medium text-ink">
                备注
                <span className="ml-1.5 text-[11px] font-normal text-muted">选填</span>
              </label>
              <Textarea
                id="session-notes"
                name="notes"
                className="mt-1.5"
                placeholder="例如：引体最后一组只能做 4 次…"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setFinishOpen(false)}>
                取消
              </Button>
              <Button type="submit" variant="primary">
                保存记录
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
