import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { cn } from '@/lib/cn';
import { WEEKDAY_CN, formatMonthDay } from '@/lib/date';
import { buildWeek, weekStats } from '@/mocks/selectors';
import { exercises } from '@/mocks/exercises';
import { planMeta } from '@/mocks/plan';
import type { WeekDay } from '@/mocks/selectors';

const statusLabel: Record<WeekDay['status'], string> = {
  done: '已完成',
  skipped: '已跳过',
  today: '今天',
  upcoming: '未开始',
  rest: '休息',
};

const groupOf: Record<string, string> = {
  股四头肌: '腿',
  腘绳肌: '腿',
  臀大肌: '腿',
  背阔肌: '背',
  大圆肌: '背',
  菱形肌: '背',
  斜方肌中束: '背',
  斜方肌中下束: '背',
  竖脊肌: '背',
  胸大肌: '胸',
  胸大肌上部: '胸',
  三角肌前束: '肩',
  三角肌中束: '肩',
  三角肌后束: '肩',
  肱三头肌: '手臂',
  肱二头肌: '手臂',
  肱肌: '手臂',
  肱桡肌: '手臂',
  腹横肌: '核心',
  腹直肌: '核心',
  心肺: '心肺',
};

function volumeByGroup(week: WeekDay[]) {
  const map = new Map<string, number>();
  for (const day of week) {
    for (const block of day.blocks) {
      const exercise = exercises[block.exerciseId];
      const primary = exercise?.primary[0];
      if (!primary) continue;
      const group = groupOf[primary] ?? '其他';
      map.set(group, (map.get(group) ?? 0) + block.sets);
    }
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

export default function TrainingPlanPage() {
  const week = useMemo(() => buildWeek(), []);
  const stats = weekStats(week);
  const volume = useMemo(() => volumeByGroup(week), [week]);
  const maxVolume = Math.max(...volume.map(([, sets]) => sets), 1);

  return (
    <div>
      <PageHeader
        meta={`第 ${planMeta.week} / ${planMeta.totalWeeks} 周`}
        title="增肌四分化"
        description={planMeta.rationale}
        actions={
          <Link to="/coach" className={buttonVariants({ variant: 'secondary' })}>
            让教练调整
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:gap-8">
        <section className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-ink">本周安排</h2>
            <span className="text-[11.5px] text-muted">
              已完成 {stats.done} / {stats.planned} 次
            </span>
          </div>

          <ul className="border-t border-line">
            {week.map((day) => {
              const isRest = day.kind === 'rest';
              const sets = day.blocks.reduce((sum, block) => sum + block.sets, 0);
              return (
                <li key={day.index} className="border-b border-line">
                  <Link
                    to={`/training/day/${day.index}`}
                    className={cn(
                      'group flex items-center gap-3 py-3.5 transition-colors sm:gap-5 sm:px-2 sm:hover:bg-white',
                      day.status === 'today' && 'sm:bg-white',
                    )}
                  >
                    <span className="flex w-11 shrink-0 flex-col items-center">
                      <span className="text-[10.5px] text-muted">周{WEEKDAY_CN[day.index]}</span>
                      <span
                        className={cn(
                          'display-number mt-0.5 text-[16px] leading-none',
                          day.status === 'today' ? 'text-signal' : 'text-ink',
                        )}
                      >
                        {day.date.getDate()}
                      </span>
                    </span>

                    <span aria-hidden className="h-8 w-px shrink-0 bg-line" />

                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[14px] font-medium text-ink">
                        {isRest ? '休息' : day.title}
                        {day.status === 'today' ? (
                          <Badge tone="signal" className="shrink-0">
                            今天
                          </Badge>
                        ) : null}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-muted">
                        {isRest
                          ? '散步、活动度与睡眠'
                          : `${day.focus.join(' · ')}，${sets} 组，约 ${day.estMinutes} 分钟`}
                      </p>
                    </div>

                    {day.status === 'done' ? (
                      <Badge tone="neutral" className="hidden shrink-0 sm:inline-flex">
                        RPE {day.rpe}
                      </Badge>
                    ) : null}

                    <span className="hidden w-14 shrink-0 text-right text-[11.5px] text-muted sm:block">
                      {statusLabel[day.status]}
                    </span>

                    <ChevronRight
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden
                      className="shrink-0 text-line-strong transition-colors group-hover:text-muted"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>

          <p className="mt-4 text-[11.5px] text-muted">
            日期按本周一至周日计算：{formatMonthDay(week[0].date)} – {formatMonthDay(week[6].date)}
          </p>
        </section>

        <aside className="min-w-0 space-y-6">
          <section className="rounded-panel border border-line bg-surface p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[13px] font-semibold text-ink">本周容量</h2>
              <span className="text-[11px] text-muted">按主练肌群计</span>
            </div>
            <ul className="mt-4 space-y-3">
              {volume.map(([group, sets]) => (
                <li key={group}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[12px] text-body">{group}</span>
                    <span className="tabular text-[11.5px] text-muted">{sets} 组</span>
                  </div>
                  <Progress
                    className="mt-1.5"
                    value={sets}
                    max={maxVolume}
                    label={`${group} 每周 ${sets} 组`}
                  />
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-panel border border-line bg-surface p-4">
            <h2 className="text-[13px] font-semibold text-ink">周期安排</h2>
            <dl className="mt-3 space-y-3 text-[12.5px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">当前周</dt>
                <dd className="text-ink">
                  {planMeta.week} / {planMeta.totalWeeks}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">下次减载</dt>
                <dd className="text-ink">第 5 周</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">生成方式</dt>
                <dd className="text-ink">规则引擎</dd>
              </div>
            </dl>
            <p className="mt-3 border-t border-line pt-3 text-[11.5px] leading-relaxed text-muted">
              每次训练后记录难度反馈，连续两次「太轻松」会自动上调下一周的主项重量。
            </p>
          </section>

          <p className="text-[11.5px] leading-relaxed text-muted">
            计划由规则引擎按你的器材、经验与每周天数生成；AI 只在调整环节参与，且必须通过安全校验。
          </p>
        </aside>
      </div>
    </div>
  );
}
