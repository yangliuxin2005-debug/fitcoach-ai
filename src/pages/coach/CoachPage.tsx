import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, CircleAlert, RefreshCw, Server, ShieldAlert, Sparkles, WifiOff } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { quickPrompts } from '@/mocks/coach';
import { AIClientError, checkAIService, sendToAI } from '@/services/aiClient';
import { cn } from '@/lib/cn';
import { formatCN } from '@/lib/date';

type ServiceState = 'checking' | 'online' | 'offline' | 'no-key';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
  model?: string;
  error?: boolean;
  retryText?: string;
}

const serviceMeta: Record<ServiceState, { label: string; tone: string; dot: string }> = {
  checking: { label: '检测本地服务…', tone: 'text-muted', dot: 'bg-line-strong' },
  online: { label: '本地 AI 已连接', tone: 'text-signal', dot: 'bg-signal' },
  'no-key': { label: '服务未配置 Key', tone: 'text-warn', dot: 'bg-warn' },
  offline: { label: '本地服务未连接', tone: 'text-danger', dot: 'bg-danger' },
};

export default function CoachPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [service, setService] = useState<ServiceState>('checking');
  const [lastModel, setLastModel] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const counter = useRef(0);

  const nextId = (prefix: string) => {
    counter.current += 1;
    return `${prefix}-${counter.current}`;
  };

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    endRef.current?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [messages, thinking]);

  useEffect(() => {
    let active = true;
    checkAIService().then((health) => {
      if (!active) return;
      if (!health) setService('offline');
      else if (!health.apiKeyConfigured) setService('no-key');
      else setService('online');
    });
    return () => {
      active = false;
    };
  }, []);

  const runRequest = async (value: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setThinking(true);

    try {
      const response = await sendToAI(value);
      setMessages((prev) => [
        ...prev,
        {
          id: nextId('a'),
          role: 'assistant',
          content: response.answer,
          time: formatCN(new Date(), 'HH:mm'),
          model: response.model,
        },
      ]);
      if (response.model) setLastModel(response.model);
      setService('online');
    } catch (error) {
      const message =
        error instanceof AIClientError ? error.message : '发送失败，请稍后重试';
      if (error instanceof AIClientError && error.code === 'network') {
        setService('offline');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: nextId('e'),
          role: 'assistant',
          content: message,
          time: formatCN(new Date(), 'HH:mm'),
          error: true,
          retryText: value,
        },
      ]);
    } finally {
      setThinking(false);
      inFlight.current = false;
    }
  };

  const send = (text: string) => {
    const value = text.trim();
    if (!value || thinking || inFlight.current) return;

    setMessages((prev) => [
      ...prev,
      { id: nextId('u'), role: 'user', content: value, time: formatCN(new Date(), 'HH:mm') },
    ]);
    setInput('');
    void runRequest(value);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(input);
  };

  const status = serviceMeta[service];

  return (
    <div>
      <PageHeader
        meta="本地 Node API · DeepSeek"
        title="教练"
        description="回答由本机 Node 服务转发给模型生成，不经过第三方服务器。涉及疼痛、伤病或用药的问题只会给出就医建议，不做诊断。"
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:gap-8">
        <section className="flex min-w-0 flex-col rounded-panel border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-pill bg-ink text-lime"
              >
                <Sparkles size={15} strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-ink">FitPilot 教练</p>
                <p className="flex items-center gap-1.5 text-[10.5px] text-muted">
                  <span aria-hidden className={cn('size-1.5 rounded-pill', status.dot)} />
                  <span className={cn('truncate', status.tone)}>{status.label}</span>
                </p>
              </div>
            </div>
            <Badge tone="neutral" className="shrink-0">
              非医疗建议
            </Badge>
          </div>

          <div
            role="log"
            className="max-h-[38vh] min-h-[260px] flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:max-h-[52vh] sm:px-5"
            aria-live="polite"
            aria-relevant="additions"
            aria-busy={thinking}
            tabIndex={0}
            aria-label="对话记录"
          >
            {messages.length === 0 && !thinking ? (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                <span
                  aria-hidden
                  className="grid size-9 place-items-center rounded-pill bg-signal-soft text-signal"
                >
                  <Sparkles size={16} strokeWidth={1.9} />
                </span>
                <p className="text-[13px] font-medium text-ink">有什么想问教练的？</p>
                <p className="max-w-[42ch] text-[11.5px] leading-relaxed text-muted">
                  回答由本地 Node 服务调用模型生成。本轮不会自动读取你的档案、训练和饮食数据。
                </p>
              </div>
            ) : null}

            {messages.map((message) =>
              message.role === 'user' ? (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-panel rounded-br-tight bg-ink px-3.5 py-2.5 text-[13px] leading-relaxed text-ondark">
                    {message.content}
                  </div>
                </div>
              ) : (
                <div key={message.id} className="flex gap-2.5">
                  <span
                    aria-hidden
                    className={cn(
                      'mt-0.5 grid size-7 shrink-0 place-items-center rounded-pill',
                      message.error
                        ? 'bg-danger-soft text-danger'
                        : 'bg-signal-soft text-signal',
                    )}
                  >
                    {message.error ? (
                      <CircleAlert size={13} strokeWidth={2} />
                    ) : (
                      <Sparkles size={13} strokeWidth={2} />
                    )}
                  </span>
                  <div className="min-w-0 max-w-[88%]">
                    <div
                      role={message.error ? 'alert' : undefined}
                      className={cn(
                        'rounded-panel rounded-tl-tight px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap',
                        message.error
                          ? 'border border-danger/25 bg-danger-soft text-danger'
                          : 'bg-sunken text-body',
                      )}
                    >
                      {message.error ? (
                        <p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium">
                          <WifiOff size={12} strokeWidth={2} aria-hidden />
                          发送失败
                        </p>
                      ) : null}
                      {message.content}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <p className="text-[10px] text-muted">{message.time}</p>
                      {message.model ? (
                        <p className="text-[10px] text-muted">· {message.model}</p>
                      ) : null}
                      {message.error && message.retryText ? (
                        <button
                          type="button"
                          onClick={() => void runRequest(message.retryText ?? '')}
                          disabled={thinking}
                          className="inline-flex items-center gap-1 rounded-pill border border-line px-2 py-0.5 text-[10.5px] text-muted transition-colors hover:border-ink/25 hover:text-ink disabled:opacity-40"
                        >
                          <RefreshCw size={10} strokeWidth={2} aria-hidden />
                          重试
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ),
            )}

            {thinking ? (
              <div className="flex items-center gap-2 text-[11.5px] text-muted">
                <span className="flex gap-1" aria-hidden>
                  <span className="size-1.5 animate-bounce rounded-pill bg-line-strong [animation-delay:0ms]" />
                  <span className="size-1.5 animate-bounce rounded-pill bg-line-strong [animation-delay:120ms]" />
                  <span className="size-1.5 animate-bounce rounded-pill bg-line-strong [animation-delay:240ms]" />
                </span>
                教练正在思考…
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          <div className="border-t border-line p-3 sm:p-4">
            <ul className="mb-2.5 flex flex-wrap gap-1.5">
              {quickPrompts.map((prompt) => (
                <li key={prompt}>
                  <button
                    type="button"
                    onClick={() => send(prompt)}
                    disabled={thinking}
                    className="rounded-pill border border-line px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:border-ink/25 hover:text-ink disabled:opacity-40"
                  >
                    {prompt}
                  </button>
                </li>
              ))}
            </ul>

            <form onSubmit={onSubmit} className="flex items-end gap-2">
              <label htmlFor="coach-input" className="sr-only">
                给教练发消息
              </label>
              <textarea
                id="coach-input"
                name="message"
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    send(input);
                  }
                }}
                placeholder="例如：这周蛋白质不够…"
                className="max-h-32 min-h-11 flex-1 resize-none rounded-tight border border-line-strong bg-surface px-3 py-2.5 text-[13px] text-ink placeholder:text-muted/70 focus:border-signal"
              />
              <button
                type="submit"
                disabled={!input.trim() || thinking}
                aria-label="发送"
                className="grid size-11 shrink-0 place-items-center rounded-tight bg-ink text-ondark transition-colors hover:bg-ink-raised disabled:opacity-40"
              >
                <ArrowUp size={17} strokeWidth={2} aria-hidden />
              </button>
            </form>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              回答由本机 Node 服务（127.0.0.1:3001）转发模型生成。若提示无法连接，请先在另一个终端运行
              npm run server。
            </p>
          </div>
        </section>

        <aside className="min-w-0 space-y-5">
          <section className="rounded-panel border border-line bg-surface p-4">
            <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
              <Server size={13} strokeWidth={2} aria-hidden className="text-muted" />
              本地 AI 服务
            </h2>
            <dl className="mt-3 space-y-2.5 text-[12.5px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">状态</dt>
                <dd className={cn('text-right font-medium', status.tone)}>{status.label}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">接口</dt>
                <dd className="text-right text-ink">127.0.0.1:3001</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">模型</dt>
                <dd className="text-right text-ink">{lastModel || '由服务端配置'}</dd>
              </div>
            </dl>
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
              本轮只发送你输入的这句话，不发送姓名、档案、训练或饮食数据。API Key 只保存在服务端的
              server/.env，前端无法访问。
            </p>
          </section>

          <section className="rounded-panel border border-line bg-surface p-4">
            <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
              <ShieldAlert size={13} strokeWidth={2} aria-hidden className="text-warn" />
              安全边界
            </h2>
            <ul className="mt-2.5 space-y-2 text-[11.5px] leading-relaxed text-muted">
              <li>不做伤病诊断，不给药物与补剂剂量。</li>
              <li>出现疼痛、眩晕、胸闷时，先停止训练并就医。</li>
              <li>极端减重、断食、脱水称重等请求会被拒绝。</li>
              <li>未满 18 岁不提供热量缺口方案。</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
