import { profile } from '@/mocks/profile';

function bmi(heightCm: number, weightKg: number) {
  const m = heightCm / 100;
  return m > 0 ? weightKg / (m * m) : 0;
}

export function ProfileSummary({
  name,
  age,
  sex,
  heightCm,
  weightKg,
  goalLabel,
  levelLabel,
  dirty,
}: {
  name: string;
  age: number;
  sex: string;
  heightCm: number;
  weightKg: number;
  goalLabel: string;
  levelLabel: string;
  dirty: boolean;
}) {
  const value = bmi(heightCm, weightKg);

  return (
    <aside className="lg:sticky lg:top-8 lg:self-start">
      <div className="rounded-panel border border-line bg-surface p-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-12 place-items-center rounded-pill bg-ink text-[17px] font-semibold text-lime"
          >
            {profile.initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-semibold text-ink">{name || '未命名'}</p>
            <p className="mt-0.5 truncate text-[12px] text-muted">
              {age} 岁 · {sex === 'male' ? '男' : '女'} · {levelLabel}
            </p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-line pt-4">
          <div>
            <dt className="text-[11px] text-muted">身高</dt>
            <dd className="display-number mt-0.5 text-[19px] text-ink">
              {heightCm}
              <span className="ml-0.5 text-[11px] font-normal text-muted">cm</span>
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted">体重</dt>
            <dd className="display-number mt-0.5 text-[19px] text-ink">
              {weightKg.toFixed(1)}
              <span className="ml-0.5 text-[11px] font-normal text-muted">kg</span>
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted">BMI</dt>
            <dd className="display-number mt-0.5 text-[19px] text-ink">{value.toFixed(1)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted">目标</dt>
            <dd className="mt-1 text-[13px] font-medium text-signal">{goalLabel}</dd>
          </div>
        </dl>

        <div className="mt-4 rounded-tight bg-signal-soft px-3 py-2.5">
          <p className="text-[11.5px] leading-relaxed text-signal-deep">
            {dirty
              ? '有未保存的修改。保存后训练与饮食目标会重新计算。'
              : '档案变更会影响训练容量与每日热量目标。'}
          </p>
        </div>
      </div>
    </aside>
  );
}
