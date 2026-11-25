import { describe, expect, it } from 'vitest';
import {
  addSession,
  buildMonthMatrix,
  daysInMonth,
  findSessionByWorkoutId,
  isFutureDate,
  monthStats,
  parseDateKey,
  removeSession,
  removeWorkoutSession,
  toDateKey,
  updateSession,
  type TrainingRecords,
} from '@/domain/training';

const NOW = new Date(2026, 10, 25, 20, 0, 0); // 本地时间 2026-11-25 20:00

describe('日期键', () => {
  it('使用本地时区，不会因 UTC 截断而偏移一天', () => {
    expect(toDateKey(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
    expect(toDateKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('能安全解析回本地零点', () => {
    const date = parseDateKey('2026-03-01');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(2);
    expect(date.getDate()).toBe(1);
    expect(date.getHours()).toBe(0);
  });

  it('未来日期判定按本地当天比较', () => {
    expect(isFutureDate('2026-11-26', NOW)).toBe(true);
    expect(isFutureDate('2026-11-25', NOW)).toBe(false);
    expect(isFutureDate('2026-11-24', NOW)).toBe(false);
  });
});

describe('月份天数与网格', () => {
  it('闰年二月为 29 天，平年 28 天', () => {
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(daysInMonth(2027, 1)).toBe(28);
    expect(daysInMonth(2026, 10)).toBe(30);
  });

  it('网格按周一起始，且每周恰好 7 天', () => {
    const weeks = buildMonthMatrix(2028, 1); // 2028-02
    expect(weeks.every((week) => week.length === 7)).toBe(true);

    const flat = weeks.flat();
    expect(flat.filter((cell) => cell.inMonth)).toHaveLength(29);
    expect(parseDateKey(flat[0].key).getDay()).toBe(1); // 周一
  });

  it('补位日期来自上/下个月，且状态不会串月', () => {
    const weeks = buildMonthMatrix(2026, 10); // 2026-11-01 是周日
    const flat = weeks.flat();
    expect(flat[0].inMonth).toBe(false);
    expect(flat[0].key).toBe('2026-10-26');
    expect(flat[flat.length - 1].inMonth).toBe(false);
    expect(flat[flat.length - 1].key.startsWith('2026-12')).toBe(true);
  });
});

describe('月度统计', () => {
  it('同一天多场训练：天数 +1，次数 +2', () => {
    let records: TrainingRecords = {};
    records = addSession(records, '2026-11-20', { activityType: 'strength' }, NOW).records;
    records = addSession(records, '2026-11-20', { activityType: 'run' }, NOW).records;
    records = addSession(records, '2026-11-21', { activityType: 'ball' }, NOW).records;

    const stats = monthStats(records, 2026, 10);
    expect(stats.days).toBe(2);
    expect(stats.sessions).toBe(3);
  });

  it('跨年不会混月', () => {
    let records: TrainingRecords = {};
    records = addSession(records, '2025-12-31', { activityType: 'strength' }, NOW).records;
    records = addSession(records, '2026-01-01', { activityType: 'strength' }, NOW).records;

    expect(monthStats(records, 2025, 11).days).toBe(1);
    expect(monthStats(records, 2026, 0).days).toBe(1);
    expect(monthStats(records, 2026, 10).days).toBe(0);
  });

  it('按来源区分计划训练与手动打卡', () => {
    let records: TrainingRecords = {};
    records = addSession(
      records,
      '2026-11-22',
      { activityType: 'strength', source: 'workout-plan', workoutId: 'plan-1' },
      NOW,
    ).records;
    records = addSession(records, '2026-11-22', { activityType: 'run' }, NOW).records;

    const stats = monthStats(records, 2026, 10);
    expect(stats.planSessions).toBe(1);
    expect(stats.manualSessions).toBe(1);
  });
});

describe('写操作规则', () => {
  it('禁止给未来日期打卡', () => {
    const result = addSession({}, '2026-11-30', { activityType: 'strength' }, NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('future_date');
    expect(Object.keys(result.records)).toHaveLength(0);
  });

  it('允许补充历史日期', () => {
    const result = addSession({}, '2026-09-01', { activityType: 'run' }, NOW);
    expect(result.ok).toBe(true);
    expect(result.records['2026-09-01'].sessions).toHaveLength(1);
  });

  it('同一个 workoutId 不会重复导入', () => {
    const first = addSession(
      {},
      '2026-11-20',
      { activityType: 'strength', source: 'workout-plan', workoutId: 'plan-x' },
      NOW,
    );
    expect(first.ok).toBe(true);

    const second = addSession(
      first.records,
      '2026-11-20',
      { activityType: 'strength', source: 'workout-plan', workoutId: 'plan-x' },
      NOW,
    );
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe('duplicate_workout');
    expect(second.records['2026-11-20'].sessions).toHaveLength(1);
  });

  it('日历不能删除训练计划记录，但训练日可以撤销', () => {
    const added = addSession(
      {},
      '2026-11-20',
      { activityType: 'strength', source: 'workout-plan', workoutId: 'plan-y' },
      NOW,
    );
    const sessionId = added.ok ? added.session!.id : '';

    const blocked = removeSession(added.records, '2026-11-20', sessionId);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe('plan_linked');

    const removed = removeWorkoutSession(added.records, '2026-11-20', 'plan-y');
    expect(removed.ok).toBe(true);
    expect(removed.records['2026-11-20']).toBeUndefined();
  });

  it('手动记录可以编辑与删除，删除最后一场后当天记录消失', () => {
    const added = addSession(
      {},
      '2026-11-18',
      { activityType: 'strength', activityName: '胸推', durationMinutes: 40 },
      NOW,
    );
    const sessionId = added.ok ? added.session!.id : '';

    const edited = updateSession(added.records, '2026-11-18', sessionId, {
      activityName: '胸推 + 三头',
      durationMinutes: 55,
      note: '状态不错',
    });
    expect(edited.ok).toBe(true);
    const session = edited.records['2026-11-18'].sessions[0];
    expect(session.activityName).toBe('胸推 + 三头');
    expect(session.durationMinutes).toBe(55);
    expect(session.note).toBe('状态不错');

    const removed = removeSession(edited.records, '2026-11-18', sessionId);
    expect(removed.ok).toBe(true);
    expect(removed.records['2026-11-18']).toBeUndefined();
  });

  it('能按 workoutId 反查所属日期', () => {
    const added = addSession(
      {},
      '2026-11-19',
      { activityType: 'strength', source: 'workout-plan', workoutId: 'plan-z' },
      NOW,
    );
    const found = findSessionByWorkoutId(added.records, 'plan-z');
    expect(found?.date).toBe('2026-11-19');
    expect(findSessionByWorkoutId(added.records, 'missing')).toBeNull();
  });
});
