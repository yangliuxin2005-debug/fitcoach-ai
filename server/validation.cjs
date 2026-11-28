/**
 * 请求校验：只放行白名单字段，拒绝非法角色与超限内容。
 * 纯函数，不依赖 express，便于测试。
 */

const ROLES = new Set(['user', 'assistant']);

const CONTEXT_CATEGORIES = ['profile', 'training', 'metrics', 'nutrition', 'limitations'];

const CONTEXT_FIELDS = {
  profile: [
    'age',
    'heightCm',
    'sex',
    'goal',
    'level',
    'activityLevel',
    'daysPerWeek',
    'minutesPerSession',
    'equipment',
    'diet',
    'dailyBudget',
  ],
  training: [
    'split',
    'planVersion',
    'weeklySchedule',
    'sessions7d',
    'sessions30d',
    'monthDays',
    'completionRate',
  ],
  metrics: ['latestWeightKg', 'recentWeightChangeKg', 'bodyFatPct', 'waistCm'],
  nutrition: [
    'calorieTarget',
    'proteinTargetG',
    'carbsTargetG',
    'fatTargetG',
    'waterTargetMl',
    'averageKcal7d',
    'averageProteinG7d',
    'loggedDays7d',
  ],
  limitations: ['restrictedAreas'],
};

const LIMITS = {
  message: 4000,
  historyItems: 20,
  historyItem: 2000,
  historyTotal: 8000,
  contextString: 200,
  contextArray: 20,
  weeklySchedule: 7,
};

/* 每个上下文字段只接受一种类型 */
const FIELD_TYPES = {
  age: 'number',
  heightCm: 'number',
  sex: 'string',
  goal: 'string',
  level: 'string',
  activityLevel: 'string',
  daysPerWeek: 'number',
  minutesPerSession: 'number',
  equipment: 'string[]',
  diet: 'string',
  dailyBudget: 'number',
  split: 'string',
  planVersion: 'number',
  weeklySchedule: 'schedule',
  sessions7d: 'number',
  sessions30d: 'number',
  monthDays: 'number',
  completionRate: 'number',
  latestWeightKg: 'number',
  recentWeightChangeKg: 'number',
  bodyFatPct: 'number',
  waistCm: 'number',
  calorieTarget: 'number',
  proteinTargetG: 'number',
  carbsTargetG: 'number',
  fatTargetG: 'number',
  waterTargetMl: 'number',
  averageKcal7d: 'number',
  averageProteinG7d: 'number',
  loggedDays7d: 'number',
  restrictedAreas: 'string[]',
};

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(status, error) {
  return { ok: false, status, error };
}

function checkNumber(value, field, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    return `${field} 数值不合法`;
  }
  return null;
}

function checkStringArray(value, field) {
  if (!Array.isArray(value)) return `${field} 应为数组`;
  if (value.length > LIMITS.contextArray) return `${field} 条目过多`;
  for (const item of value) {
    if (typeof item !== 'string' || item.length > LIMITS.contextString) {
      return `${field} 含非法条目`;
    }
  }
  return null;
}

/** 训练安排：最多 7 天，只保留 weekday/title/minutes */
function sanitizeSchedule(value) {
  if (!Array.isArray(value) || value.length > LIMITS.weeklySchedule) {
    return { error: 'training.weeklySchedule 不合法' };
  }
  const schedule = [];
  for (const item of value) {
    if (!isPlainObject(item)) return { error: 'training.weeklySchedule 条目不合法' };
    const weekday = item.weekday;
    if (typeof weekday !== 'number' || !Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
      return { error: 'training.weeklySchedule.weekday 不合法' };
    }
    const title = typeof item.title === 'string' ? item.title.slice(0, 40) : '';
    const minutes =
      typeof item.minutes === 'number' && Number.isFinite(item.minutes) ? item.minutes : 0;
    schedule.push({ weekday, title, minutes });
  }
  return { schedule };
}

function sanitizeContext(raw) {
  if (!isPlainObject(raw)) return { error: 'context 应为对象' };

  const unknown = Object.keys(raw).filter((key) => !CONTEXT_CATEGORIES.includes(key));
  if (unknown.length > 0) return { error: `context 含未知类别：${unknown.join(', ')}` };

  const context = {};

  for (const category of CONTEXT_CATEGORIES) {
    if (raw[category] === undefined) continue;

    const value = raw[category];
    if (!isPlainObject(value)) return { error: `context.${category} 应为对象` };

    const allowed = CONTEXT_FIELDS[category];
    const unknownField = Object.keys(value).find((key) => !allowed.includes(key));
    if (unknownField) return { error: `context.${category}.${unknownField} 不是允许的字段` };

    const clean = {};
    for (const field of allowed) {
      if (value[field] === undefined) continue;
      const fieldValue = value[field];

      if (category === 'training' && field === 'weeklySchedule') {
        const result = sanitizeSchedule(fieldValue);
        if (result.error) return { error: result.error };
        clean.weeklySchedule = result.schedule;
        continue;
      }

      const expected = FIELD_TYPES[field];
      const actual = Array.isArray(fieldValue) ? 'array' : typeof fieldValue;
      const typeOk =
        expected === 'string[]'
          ? actual === 'array'
          : expected === 'number'
            ? actual === 'number'
            : actual === 'string';
      if (!typeOk) return { error: `context.${category}.${field} 类型不合法` };

      if (Array.isArray(fieldValue)) {
        const error = checkStringArray(fieldValue, `context.${category}.${field}`);
        if (error) return { error };
        clean[field] = fieldValue.map((item) => item.slice(0, LIMITS.contextString));
        continue;
      }

      if (typeof fieldValue === 'string') {
        if (fieldValue.length > LIMITS.contextString) {
          return { error: `context.${category}.${field} 过长` };
        }
        clean[field] = fieldValue;
        continue;
      }

      if (typeof fieldValue === 'number') {
        const bounds = {
          age: [10, 100],
          heightCm: [100, 250],
          daysPerWeek: [1, 7],
          minutesPerSession: [10, 240],
          dailyBudget: [0, 100000],
          planVersion: [1, 999],
          sessions7d: [0, 100],
          sessions30d: [0, 500],
          monthDays: [0, 31],
          completionRate: [0, 100],
          latestWeightKg: [20, 400],
          recentWeightChangeKg: [-100, 100],
          bodyFatPct: [1, 70],
          waistCm: [30, 250],
          calorieTarget: [800, 6000],
          proteinTargetG: [0, 500],
          carbsTargetG: [0, 1000],
          fatTargetG: [0, 400],
          waterTargetMl: [0, 10000],
          averageKcal7d: [0, 10000],
          averageProteinG7d: [0, 500],
          loggedDays7d: [0, 7],
        };
        const range = bounds[field];
        if (range) {
          const error = checkNumber(fieldValue, `context.${category}.${field}`, range[0], range[1]);
          if (error) return { error };
        }
        clean[field] = fieldValue;
        continue;
      }

      return { error: `context.${category}.${field} 类型不合法` };
    }

    context[category] = clean;
  }

  const size = JSON.stringify(context).length;
  if (size > 4000) return { error: 'context 内容过大' };

  return { context };
}

function sanitizeHistory(raw) {
  if (raw === undefined) return { history: [] };
  if (!Array.isArray(raw)) return { error: 'history 应为数组' };
  if (raw.length > LIMITS.historyItems) return { error: 'history 轮数过多' };

  const history = [];
  let total = 0;

  for (const item of raw) {
    if (!isPlainObject(item)) return { error: 'history 条目格式不合法' };
    if (!ROLES.has(item.role)) return { error: 'history 只允许 user / assistant 角色' };
    if (typeof item.content !== 'string') return { error: 'history 内容应为字符串' };

    const content = item.content.trim();
    if (!content) return { error: 'history 存在空消息' };
    if (content.length > LIMITS.historyItem) return { error: '单条历史消息过长' };

    total += content.length;
    if (total > LIMITS.historyTotal) return { error: 'history 总长度过长' };

    history.push({ role: item.role, content });
  }

  /* 去掉开头孤立的 assistant，保证对话从 user 开始 */
  while (history.length > 0 && history[0].role === 'assistant') history.shift();

  return { history };
}

function sanitizeCategories(raw) {
  if (raw === undefined) return { categories: [] };
  if (!Array.isArray(raw)) return { error: 'contextCategories 应为数组' };
  if (raw.length > CONTEXT_CATEGORIES.length) return { error: 'contextCategories 数量超出' };

  const categories = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !CONTEXT_CATEGORIES.includes(item)) {
      return { error: `contextCategories 含未知类别：${String(item)}` };
    }
    if (!categories.includes(item)) categories.push(item);
  }

  return { categories };
}

/* 上下文与授权类别必须一致，避免绕过前端多带数据 */
function checkContextCovered(context, categories) {
  const contextKeys = Object.keys(context ?? {});
  if (contextKeys.length === 0) return null;
  if (categories.length === 0) return '带 context 时必须同时声明 contextCategories';

  const missing = contextKeys.filter((key) => !categories.includes(key));
  if (missing.length > 0) return `context 含未授权类别：${missing.join(', ')}`;

  return null;
}

/**
 * 校验并清洗 /api/ai/chat 请求体。
 * @returns {{ok: true, value: {message, history, context, categories}} | {ok: false, status, error}}
 */
function sanitizeChatRequest(body) {
  if (!isPlainObject(body)) return fail(400, '请求体应为 JSON 对象');

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return fail(400, '请输入有效的问题');
  if (message.length > LIMITS.message) return fail(400, '问题最多 4000 字符');

  const historyResult = sanitizeHistory(body.history);
  if (historyResult.error) return fail(400, historyResult.error);

  let context = {};
  if (body.context !== undefined) {
    const contextResult = sanitizeContext(body.context);
    if (contextResult.error) return fail(400, contextResult.error);
    context = contextResult.context;
  }

  const categoriesResult = sanitizeCategories(body.contextCategories);
  if (categoriesResult.error) return fail(400, categoriesResult.error);

  const coverageError = checkContextCovered(context, categoriesResult.categories);
  if (coverageError) return fail(400, coverageError);

  return {
    ok: true,
    value: {
      message,
      history: historyResult.history,
      context,
      categories: categoriesResult.categories,
    },
  };
}

module.exports = {
  CONTEXT_CATEGORIES,
  CONTEXT_FIELDS,
  LIMITS,
  sanitizeChatRequest,
};
