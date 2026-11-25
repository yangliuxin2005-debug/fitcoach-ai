import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface TrainingWeekPoint {
  label: string;
  minutes: number;
  sessions: number;
}

function VolumeTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload?: TrainingWeekPoint }[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-tight border border-line bg-surface px-3 py-2 text-[11.5px] shadow-lift">
      <p className="text-muted">{label}</p>
      <p className="mt-1 text-ink">
        训练时长 <span className="tabular font-medium">{point.minutes}</span> 分钟
      </p>
      <p className="mt-0.5 text-muted">
        {point.sessions} 次训练
      </p>
    </div>
  );
}

export function VolumeChart({ data }: { data: TrainingWeekPoint[] }) {
  return (
    <div className="h-[220px] w-full" role="img" aria-label="每周训练时长柱状图">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="2 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 10.5, fill: 'var(--color-muted)' }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={38}
            tick={{ fontSize: 10.5, fill: 'var(--color-muted)' }}
            tickFormatter={(value: number) => `${value}`}
          />
          <Tooltip content={<VolumeTooltip />} cursor={{ fill: 'var(--color-sunken)' }} />
          <Bar
            dataKey="minutes"
            fill="var(--color-signal)"
            radius={[4, 4, 0, 0]}
            barSize={36}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
