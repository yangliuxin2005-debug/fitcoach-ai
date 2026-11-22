import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type VolumeChartProps = {
  data: { label: string; kg: number }[];
};

function VolumeTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value?: number | string }[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-tight border border-line bg-surface px-3 py-2 text-[11.5px] shadow-lift">
      <p className="text-muted">{label}</p>
      <p className="mt-1 text-ink">
        总容量 <span className="tabular font-medium">{Number(payload[0]?.value).toLocaleString()}</span> kg
      </p>
    </div>
  );
}

export function VolumeChart({ data }: VolumeChartProps) {
  return (
    <div className="h-[220px] w-full" role="img" aria-label="每周训练总容量柱状图">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: -14 }}>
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
            width={40}
            tick={{ fontSize: 10.5, fill: 'var(--color-muted)' }}
            tickFormatter={(value: number) => `${Math.round(value / 1000)}k`}
          />
          <Tooltip content={<VolumeTooltip />} cursor={{ fill: 'var(--color-sunken)' }} />
          <Bar
            dataKey="kg"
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
