import { describe, expect, it } from 'vitest';
import {
  addMetricEntry,
  changeSinceDays,
  dailyLatestWeights,
  filterByRange,
  latestMeasurements,
  latestWeight,
  removeMetricEntry,
  updateMetricEntry,
  validateMetricInput,
  weightChange,
  withSevenDayAverage,
  type BodyMetricEntry,
} from '@/domain/bodyMetrics';
import { weeklyTrainingStats } from '@/domain/training';
import { sanitizeEntries } from '@/stores/bodyMetricsStore';

const NOW = new Date(2026, 10, 25, 9, 0, 0); // 2026-11-25

function entry(date: string, recordedAt: string, weightKg: number): BodyMetricEntry {
  return { id: `${date}-${recordedAt}`, date, recordedAt, weightKg };
}

describe('身体指标校验', () => {
  it('拒绝未来日期', () => {
    const errors = validateMetricInput({ date: '2026-11-26', weightKg: 70 }, NOW);
    expect(errors.date).toContain('未来');
  });

  it('至少要填一项指标', () => {
    expect(validateMetricInput({ date: '2026-11-25' }, NOW).weightKg).toContain('至少');
  });

  it('超出合理范围会报错', () => {
    const errors = validateMetricInput({ date: '2026-11-25', weightKg: 500, waistCm: 10 }, NOW);
    expect(errors.weightKg).toBeTruthy();
    expect(errors.waistCm).toBeTruthy();
  });

  it('合法输入可以写入', () => {
    const result = addMetricEntry([], { date: '2026-11-25', weightKg: 72.4 }, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].weightKg).toBe(72.4);
  });
});

describe('同日多次测量', () => {
  const sameDay: BodyMetricEntry[] = [
    entry('2026-11-25', '2026-11-25T07:00:00.000Z', 72.6),
    entry('2026-11-25', '2026-11-25T20:00:00.000Z', 72.1),
    entry('2026-11-24', '2026-11-24T07:00:00.000Z', 72.8),
  ];

  it('趋势取每天最后一次测量', () => {
    const points = dailyLatestWeights(sameDay);
    expect(points).toHaveLength(2);
    expect(points[1]).toEqual({ date: '2026-11-25', value: 72.1, recordedAt: '2026-11-25T20:00:00.000Z' });
  });

  it('当前体重取最新一天的最后一次', () => {
    expect(latestWeight(sameDay)?.value).toBe(72.1);
  });

  it('没有体重记录时返回 null，不编造', () => {
    expect(latestWeight([])).toBeNull();
    expect(latestWeight([{ id: 'a', date: '2026-11-25', recordedAt: NOW.toISOString(), waistCm: 80 }])).toBeNull();
  });
});

describe('时间范围与趋势', () => {
  const points = [
    { date: '2026-09-01', value: 75, recordedAt: '2026-09-01T07:00:00Z' },
    { date: '2026-11-01', value: 73, recordedAt: '2026-11-01T07:00:00Z' },
    { date: '2026-11-20', value: 72.5, recordedAt: '2026-11-20T07:00:00Z' },
    { date: '2026-11-25', value: 72.1, recordedAt: '2026-11-25T07:00:00Z' },
  ];

  it('7 / 30 / 90 天范围筛选正确', () => {
    expect(filterByRange(points, '7', NOW).map((p) => p.date)).toEqual(['2026-11-20', '2026-11-25']);
    expect(filterByRange(points, '30', NOW)).toHaveLength(3);
    expect(filterByRange(points, '90', NOW)).toHaveLength(4);
    expect(filterByRange(points, 'all', NOW)).toHaveLength(4);
  });

  it('区间变化 = 首尾差', () => {
    expect(weightChange(filterByRange(points, '30', NOW))).toBe(-0.9);
    expect(weightChange([points[0]])).toBeNull();
  });

  it('30 天变化 = 近 30 天窗口内的首尾差', () => {
    const asEntries: BodyMetricEntry[] = points.map((point) => ({
      id: point.date,
      date: point.date,
      recordedAt: point.recordedAt,
      weightKg: point.value,
    }));
    expect(changeSinceDays(asEntries, 30, NOW)).toBe(-0.9);
    expect(changeSinceDays(asEntries.slice(0, 1), 30, NOW)).toBeNull();
  });

  it('7 日均线在数据不足时返回 null，足够时给出均值', () => {
    const sparse = withSevenDayAverage(points.slice(-2));
    expect(sparse.every((point) => point.average === null)).toBe(true);

    const dense = ['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'].map(
      (date, index) => ({
        date,
        value: 72 + index * 0.1,
        recordedAt: `${date}T07:00:00Z`,
      }),
    );
    const averaged = withSevenDayAverage(dense);
    expect(averaged[averaged.length - 1].average).not.toBeNull();
  });
});

describe('围度与编辑删除', () => {
  it('围度取最新值并给出与上次的差值', () => {
    const entries: BodyMetricEntry[] = [
      { id: '1', date: '2026-11-01', recordedAt: '2026-11-01T07:00:00Z', waistCm: 80 },
      { id: '2', date: '2026-11-20', recordedAt: '2026-11-20T07:00:00Z', waistCm: 78.5 },
    ];
    const rows = latestMeasurements(entries);
    expect(rows).toHaveLength(1);
    expect(rows[0].value).toBe(78.5);
    expect(rows[0].delta).toBe(-1.5);
  });

  it('编辑后数值更新，删除后记录消失', () => {
    const added = addMetricEntry([], { date: '2026-11-24', weightKg: 72.8 }, NOW);
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    const updated = updateMetricEntry(added.entries, added.entry.id, { date: '2026-11-24', weightKg: 72.2 }, NOW);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.entries[0].weightKg).toBe(72.2);

    expect(removeMetricEntry(updated.entries, added.entry.id)).toHaveLength(0);
  });
});

describe('持久化清洗', () => {
  it('过滤掉结构不合法的记录', () => {
    const cleaned = sanitizeEntries([
      { id: 'a', date: '2026-11-25', recordedAt: '2026-11-25T07:00:00Z', weightKg: 72 },
      { id: 'b', date: 'not-a-date', recordedAt: 'x' },
      { id: 3, date: '2026-11-25', recordedAt: 'x' },
      'garbage',
    ]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].id).toBe('a');
  });

  it('非数组输入返回空列表', () => {
    expect(sanitizeEntries(null)).toEqual([]);
    expect(sanitizeEntries({})).toEqual([]);
  });
});

describe('每周训练统计', () => {
  it('按自然周汇总时长与次数', () => {
    const records = {
      '2026-11-23': {
        date: '2026-11-23',
        sessions: [
          { id: '1', source: 'manual' as const, activityType: 'strength' as const, durationMinutes: 40, completedAt: '2026-11-23T10:00:00Z' },
          { id: '2', source: 'manual' as const, activityType: 'run' as const, durationMinutes: 20, completedAt: '2026-11-23T18:00:00Z' },
        ],
      },
      '2026-11-25': {
        date: '2026-11-25',
        sessions: [
          { id: '3', source: 'manual' as const, activityType: 'strength' as const, durationMinutes: 50, completedAt: '2026-11-25T10:00:00Z' },
        ],
      },
    };

    const weeks = weeklyTrainingStats(records, 4, NOW);
    expect(weeks).toHaveLength(4);
    const current = weeks[weeks.length - 1];
    expect(current.sessions).toBe(3);
    expect(current.minutes).toBe(110);
    expect(current.days).toBe(2);
  });
});
