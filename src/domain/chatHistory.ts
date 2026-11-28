/**
 * 当前会话的多轮记忆：把消息列表裁剪成可发送的 history。
 * 只保留 user / assistant，限制轮数、单条长度与总长度；不落盘、不上传。
 */

export type ChatTurnRole = 'user' | 'assistant';

export interface ChatTurn {
  role: ChatTurnRole;
  content: string;
}

export const MAX_HISTORY_TURNS = 10;
export const MAX_HISTORY_ITEMS = MAX_HISTORY_TURNS * 2;
export const MAX_TURN_CHARS = 2000;
export const MAX_HISTORY_CHARS = 6000;

export interface BuildHistoryOptions {
  maxTurns?: number;
  maxTurnChars?: number;
  maxTotalChars?: number;
  /** 当前问题：如果消息列表里已经包含它，会被排除，避免重复发送 */
  exclude?: string;
}

function isTurn(value: unknown): value is ChatTurn {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as { role?: unknown; content?: unknown };
  return (
    (item.role === 'user' || item.role === 'assistant') &&
    typeof item.content === 'string' &&
    item.content.trim().length > 0
  );
}

function clip(content: string, maxChars: number): string {
  const text = content.trim();
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

/**
 * 从完整消息列表构造 history（不含当前问题）。
 * - 只保留最近 N 轮
 * - 丢掉开头孤立的 assistant，保证以 user 开始
 * - 超长内容截断，超总预算时丢弃更早的消息
 */
export function buildHistory(
  messages: { role: string; content: string }[],
  options: BuildHistoryOptions = {},
): ChatTurn[] {
  const maxTurns = options.maxTurns ?? MAX_HISTORY_TURNS;
  const maxTurnChars = options.maxTurnChars ?? MAX_TURN_CHARS;
  const maxTotalChars = options.maxTotalChars ?? MAX_HISTORY_CHARS;

  const turns: ChatTurn[] = messages
    .filter(isTurn)
    .map((message) => ({ role: message.role, content: clip(message.content, maxTurnChars) }));

  if (options.exclude) {
    const target = options.exclude.trim();
    while (turns.length > 0) {
      const last = turns[turns.length - 1];
      if (last.role === 'user' && last.content === target) turns.pop();
      else break;
    }
  }

  /* 只保留最近 maxTurns 轮（按 user 消息计数） */
  let userCount = 0;
  let start = turns.length;
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    if (turns[index].role === 'user') {
      userCount += 1;
      if (userCount > maxTurns) break;
    }
    start = index;
  }
  let slice = turns.slice(start);

  while (slice.length > 0 && slice[0].role === 'assistant') slice.shift();

  /* 总长度超预算时，从最早的消息开始丢弃 */
  let total = slice.reduce((sum, turn) => sum + turn.content.length, 0);
  while (slice.length > 0 && total > maxTotalChars) {
    total -= slice[0].content.length;
    slice = slice.slice(1);
  }
  while (slice.length > 0 && slice[0].role === 'assistant') slice.shift();

  return slice;
}

/** 供 UI 显示的「当前会话轮数」 */
export function countTurns(messages: { role: string; content: string }[]): number {
  return messages.filter((message) => message.role === 'user' && message.content.trim()).length;
}
