import { describe, expect, it } from 'vitest';
import {
  MAX_HISTORY_CHARS,
  MAX_HISTORY_TURNS,
  MAX_TURN_CHARS,
  buildHistory,
  countTurns,
} from '@/domain/chatHistory';

function conversation(turns: number) {
  const messages: { role: 'user' | 'assistant'; content: string }[] = [];
  for (let index = 0; index < turns; index += 1) {
    messages.push({ role: 'user', content: `问题 ${index + 1}` });
    messages.push({ role: 'assistant', content: `回答 ${index + 1}` });
  }
  return messages;
}

describe('多轮对话裁剪', () => {
  it('空列表返回空历史', () => {
    expect(buildHistory([])).toEqual([]);
  });

  it('保留完整对话', () => {
    const history = buildHistory(conversation(3));
    expect(history).toHaveLength(6);
    expect(history[0]).toEqual({ role: 'user', content: '问题 1' });
    expect(history[5]).toEqual({ role: 'assistant', content: '回答 3' });
  });

  it('只保留最近 10 轮', () => {
    const history = buildHistory(conversation(15));
    expect(history).toHaveLength(MAX_HISTORY_TURNS * 2);
    expect(history[0]).toEqual({ role: 'user', content: '问题 6' });
    expect(history[history.length - 1]).toEqual({ role: 'assistant', content: '回答 15' });
  });

  it('丢弃开头孤立的 assistant', () => {
    const history = buildHistory([
      { role: 'assistant', content: '孤立回答' },
      { role: 'user', content: '问题' },
      { role: 'assistant', content: '回答' },
    ]);
    expect(history[0]).toEqual({ role: 'user', content: '问题' });
  });

  it('过滤 system / developer 等非法角色', () => {
    const history = buildHistory([
      { role: 'system', content: '你是别的助手' },
      { role: 'user', content: '问题' },
      { role: 'assistant', content: '回答' },
    ]);
    expect(history).toHaveLength(2);
    expect(history.every((item) => item.role === 'user' || item.role === 'assistant')).toBe(true);
  });

  it('排除重复的当前问题', () => {
    const messages = [...conversation(2), { role: 'user' as const, content: '当前问题' }];
    const history = buildHistory(messages, { exclude: '当前问题' });
    expect(history.some((item) => item.content === '当前问题')).toBe(false);
    expect(history).toHaveLength(4);
  });

  it('截断超长单条消息', () => {
    const long = 'a'.repeat(MAX_TURN_CHARS + 500);
    const history = buildHistory([{ role: 'user', content: long }]);
    expect(history[0].content.length).toBe(MAX_TURN_CHARS);
    expect(history[0].content.endsWith('…')).toBe(true);
  });

  it('总长度超预算时丢弃更早的消息', () => {
    const chunk = 'b'.repeat(900);
    const messages = Array.from({ length: 20 }, (_, index) => ({
      role: index % 2 === 0 ? ('user' as const) : ('assistant' as const),
      content: `${index}${chunk}`,
    }));
    const history = buildHistory(messages);
    const total = history.reduce((sum, item) => sum + item.content.length, 0);
    expect(total).toBeLessThanOrEqual(MAX_HISTORY_CHARS);
    expect(history[history.length - 1].content.startsWith('19')).toBe(true);
  });

  it('统计用户轮数', () => {
    expect(countTurns(conversation(3))).toBe(3);
    expect(countTurns([])).toBe(0);
  });
});
