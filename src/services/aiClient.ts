/**
 * 前端 → 本地 Node API 的唯一出口。
 * - 只访问 127.0.0.1:3001，不直接访问 DeepSeek，也不接触任何 API Key
 * - 统一超时、错误分类与响应校验，供 UI 直接展示中文提示
 */

export const AI_API_ORIGIN = 'http://127.0.0.1:3001';
export const AI_CHAT_ENDPOINT = `${AI_API_ORIGIN}/api/ai/chat`;
export const AI_HEALTH_ENDPOINT = `${AI_API_ORIGIN}/api/health`;
export const AI_PLAN_ENDPOINT = `${AI_API_ORIGIN}/api/ai/workout-plan`;

/** 前端界面地址（Node 服务的 CORS 只允许这一个来源） */
export const WEB_ORIGIN = 'http://localhost:5173';

const DEFAULT_TIMEOUT_MS = 70_000;
const PLAN_TIMEOUT_MS = 75_000;
const HEALTH_TIMEOUT_MS = 3_000;

export type AIErrorCode = 'network' | 'timeout' | 'aborted' | 'http' | 'invalid-response';

export class AIClientError extends Error {
  readonly code: AIErrorCode;
  readonly status?: number;

  constructor(code: AIErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'AIClientError';
    this.code = code;
    this.status = status;
  }
}

export interface AIResponse {
  answer: string;
  model: string;
}

export interface AIHealth {
  ok: boolean;
  apiKeyConfigured: boolean;
}

/** 只允许这两种角色；system / developer 永远不会从客户端发出 */
export type AIRole = 'user' | 'assistant';

export interface AIHistoryItem {
  role: AIRole;
  content: string;
}

export interface SendToAIOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  /** 当前问题之前的多轮对话（由调用方裁剪，服务端会再次校验） */
  history?: AIHistoryItem[];
  /** 经白名单构建的个人数据上下文 */
  context?: unknown;
  /** 本次实际授权并附带的类别 */
  contextCategories?: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function buildPayload(message: string, options: SendToAIOptions): Record<string, unknown> {
  const payload: Record<string, unknown> = { message };

  if (options.history && options.history.length > 0) {
    payload.history = options.history
      .filter(
        (item) =>
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.content === 'string' &&
          item.content.trim().length > 0,
      )
      .map((item) => ({ role: item.role, content: item.content.trim() }));
  }

  const categories = options.contextCategories ?? [];
  const hasContext =
    typeof options.context === 'object' &&
    options.context !== null &&
    Object.keys(options.context as Record<string, unknown>).length > 0;

  if (hasContext && categories.length > 0) {
    payload.context = options.context;
    payload.contextCategories = categories;
  }

  return payload;
}

async function runAIRequest(
  endpoint: string,
  payload: Record<string, unknown>,
  options: SendToAIOptions,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await readJson(response);

    if (!response.ok) {
      const serverMessage =
        isRecord(data) && typeof data.error === 'string' ? data.error.trim() : '';
      throw new AIClientError(
        'http',
        serverMessage || `AI 服务返回错误（HTTP ${response.status}），请稍后重试`,
        response.status,
      );
    }

    return data;
  } catch (error) {
    if (error instanceof AIClientError) throw error;

    if (isAbortError(error)) {
      if (timedOut) {
        throw new AIClientError(
          'timeout',
          `等待 AI 回复超过 ${Math.round(timeoutMs / 1000)} 秒，请稍后重试`,
        );
      }
      throw new AIClientError('aborted', '请求已取消');
    }

    throw new AIClientError(
      'network',
      '无法连接本地 AI 服务，请先在另一个终端运行 npm run server，并确认页面是通过 http://localhost:5173 打开的',
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * 发送一条消息给本地 Node 服务，返回 AI 回答。
 * 所有失败都会抛出 AIClientError，message 可直接展示给用户。
 */
export async function sendToAI(message: string, options: SendToAIOptions = {}): Promise<AIResponse> {
  const text = message.trim();
  if (!text) throw new AIClientError('invalid-response', '请先输入问题再发送');

  const data = await runAIRequest(
    AI_CHAT_ENDPOINT,
    buildPayload(text, options),
    options,
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );

  const answer = isRecord(data) && typeof data.answer === 'string' ? data.answer.trim() : '';
  if (!answer) throw new AIClientError('invalid-response', 'AI 返回了空内容，请重试一次');

  const model = isRecord(data) && typeof data.model === 'string' ? data.model : '';

  return { answer, model };
}

/**
 * 请求 AI 训练建议。返回原始 recommendation，交由 domain 层做结构校验。
 * 生成时间比普通对话长，单独使用更长的超时。
 */
export async function requestWorkoutPlan(
  message: string,
  options: SendToAIOptions = {},
): Promise<{ recommendation: unknown; model: string }> {
  const text = message.trim();
  if (!text) throw new AIClientError('invalid-response', '请先描述你的训练需求');

  const data = await runAIRequest(
    AI_PLAN_ENDPOINT,
    buildPayload(text, options),
    options,
    options.timeoutMs ?? PLAN_TIMEOUT_MS,
  );

  if (!isRecord(data) || data.recommendation === undefined) {
    throw new AIClientError('invalid-response', 'AI 没有返回训练建议，请重试');
  }

  return {
    recommendation: data.recommendation,
    model: typeof data.model === 'string' ? data.model : '',
  };
}
/**
 * 探测本地 Node 服务是否可用。返回 null 表示连不上。
 * 只读健康检查，不发送任何用户内容。
 */
export async function checkAIService(timeoutMs = HEALTH_TIMEOUT_MS): Promise<AIHealth | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(AI_HEALTH_ENDPOINT, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response.ok) return null;

    const data = await readJson(response);
    if (!isRecord(data)) return null;

    return {
      ok: data.ok === true,
      apiKeyConfigured: data.apiKeyConfigured === true,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
