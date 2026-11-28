/**
 * 前端 → 本地 Node API 的唯一出口。
 * - 只访问 127.0.0.1:3001，不直接访问 DeepSeek，也不接触任何 API Key
 * - 统一超时、错误分类与响应校验，供 UI 直接展示中文提示
 */

export const AI_API_ORIGIN = 'http://127.0.0.1:3001';
export const AI_CHAT_ENDPOINT = `${AI_API_ORIGIN}/api/ai/chat`;
export const AI_HEALTH_ENDPOINT = `${AI_API_ORIGIN}/api/health`;

/** 前端界面地址（Node 服务的 CORS 只允许这一个来源） */
export const WEB_ORIGIN = 'http://localhost:5173';

const DEFAULT_TIMEOUT_MS = 70_000;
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

export interface SendToAIOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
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

/**
 * 发送一条消息给本地 Node 服务，返回 AI 回答。
 * 所有失败都会抛出 AIClientError，message 可直接展示给用户。
 */
export async function sendToAI(message: string, options: SendToAIOptions = {}): Promise<AIResponse> {
  const text = message.trim();
  if (!text) {
    throw new AIClientError('invalid-response', '请先输入问题再发送');
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const response = await fetch(AI_CHAT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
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

    const answer = isRecord(data) && typeof data.answer === 'string' ? data.answer.trim() : '';
    if (!answer) {
      throw new AIClientError('invalid-response', 'AI 返回了空内容，请重试一次');
    }

    const model = isRecord(data) && typeof data.model === 'string' ? data.model : '';

    return { answer, model };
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
