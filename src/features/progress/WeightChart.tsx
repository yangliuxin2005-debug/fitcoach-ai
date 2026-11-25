import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface WeightChartPoint {
  label: string;
  value: number;
  average: number | null;
}

type WeightChartProps = {
  data: WeightChartPoint[];
  showAverage: boolean;
};

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { dataKey?: string | number; value?: number | string }[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  const value = payload.find((item) => item.dataKey === 'value')?.value;
  const average = payload.find((item) => item.dataKey === 'average')?.value;

  return (
    <div className="rounded-tight border border-line bg-surface px-3 py-2 text-[11.5px] shadow-lift">
      <p className="text-muted">{label}</p>
      <p className="mt-1 text-ink">
        体重 <span className="tabular font-medium">{Number(value).toFixed(1)}</span> kg
      </p>
      {typeof average === 'number' ? (
        <p className="mt-0.5 text-muted">
          7 日均线 <span className="tabular">{average.toFixed(1)}</span> kg
        </p>
      ) : null}
    </div>
  );
}

export function WeightChart({ data, showAverage }: WeightChartProps) {
  const values = data.map((point) => point.value);
  const lo = Math.floor(Math.min(...values));
  const hiRaw = Math.ceil(Math.max(...values));
  const hi = hiRaw - lo < 1 ? lo + 1 : hiRaw;
  const ticks: number[] = [];
  for (let value = lo; value <= hi + 0.001; value += 0.5) {
    ticks.push(Number(value.toFixed(1)));
  }

  return (
    <div className="h-[260px] w-full" role="img" aria-label="体重趋势折线图">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="2 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            minTickGap={40}
            tick={{ fontSize: 10.5, fill: 'var(--color-muted)' }}
          />
          <YAxis
            domain={[lo, hi]}
            ticks={ticks}
            tickLine={false}
            axisLine={false}
            width={44}
            tick={{ fontSize: 10.5, fill: 'var(--color-muted)' }}
            tickFormatter={(value: number) => value.toFixed(1)}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--color-line-strong)' }} />
          {showAverage ? (
            <Line
              type="monotone"
              dataKey="average"
              stroke="var(--color-ink)"
              strokeWidth={1.25}
              strokeDasharray="4 4"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          ) : null}
          <Line
            type="monotone"
            dataKey="value"
            stroke="var(--color-signal)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
