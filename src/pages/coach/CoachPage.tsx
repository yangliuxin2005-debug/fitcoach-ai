import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUp,
  CircleAlert,
  Database,
  Dumbbell,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { quickPrompts } from '@/mocks/coach';
import { AIClientError, checkAIService, sendToAI } from '@/services/aiClient';
import {
  CONTEXT_CATEGORIES,
  buildAIContext,
  describeCategories,
  type ContextCategory,
} from '@/domain/aiContext';
import { buildHistory } from '@/domain/chatHistory';
import { AiPlanDialog } from '@/features/training/AiPlanDialog';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useCoachPrefsStore } from '@/stores/coachPrefsStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { useProfileStore } from '@/stores/profileStore';
import { useToastStore } from '@/stores/toastStore';
import { useTrainingStore } from '@/stores/trainingStore';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';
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
  contextCategories?: ContextCategory[];
  /** 用户这句需求像是在要训练计划时，提供一个进入规划流程的入口 */
  suggestPlan?: string;
}

const serviceMeta: Record<ServiceState, { label: string; tone: string; dot: string }> = {
  checking: { label: '检测本地服务…', tone: 'text-muted', dot: 'bg-line-strong' },
  online: { label: '本地 AI 已连接', tone: 'text-signal', dot: 'bg-signal' },
  'no-key': { label: '服务未配置 Key', tone: 'text-warn', dot: 'bg-warn' },
  offline: { label: '本地服务未连接', tone: 'text-danger', dot: 'bg-danger' },
};

export default function CoachPage() {
  const profile = useProfileStore((state) => state.profile);
  const plans = useWorkoutPlanStore((state) => state.plans);
  const records = useTrainingStore((state) => state.records);
  const entries = useBodyMetricsStore((state) => state.entries);
  const targets = useNutritionStore((state) => state.targets);
  const days = useNutritionStore((state) => state.days);
  const showToast = useToastStore((state) => state.show);

  const savedCategories = useCoachPrefsStore((state) => state.savedCategories);
  const savedRemember = useCoachPrefsStore((state) => state.remember);
  const consentAt = useCoachPrefsStore((state) => state.consentAt);
  const persistPreferences = useCoachPrefsStore((state) => state.persistPreferences);
  const forgetPreferences = useCoachPrefsStore((state) => state.forgetPreferences);
  const acceptConsent = useCoachPrefsStore((state) => state.acceptConsent);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [service, setService] = useState<ServiceState>('checking');
  const [lastModel, setLastModel] = useState('');

  const [enabled, setEnabled] = useState<ContextCategory[]>(() =>
    savedRemember ? savedCategories : [],
  );
  const [remember, setRemember] = useState(savedRemember);
  const [authOpen, setAuthOpen] = useState(false);
  const [consentFor, setConsentFor] = useState<ContextCategory | null>(null);
  const [previewFor, setPreviewFor] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [planPrompt, setPlanPrompt] = useState('');

  const endRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const counter = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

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

  const buildContext = (categories: ContextCategory[]) =>
    buildAIContext({
      profile,
      plans,
      records,
      metrics: entries,
      targets,
      days,
      categories: [...categories].sort(),
    });

  const request = async (value: string, categories: ContextCategory[]) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setThinking(true);
    abortRef.current = new AbortController();

    const history = buildHistory(
      messages.filter((message) => !message.error),
      { exclude: value },
    );
    const wantsPlan =
      /计划|安排|方案|分化|定制/.test(value) &&
      /帮我|给我|制定|做一份|安排|定制|重新|优化/.test(value);

    try {
      const withContext = categories.length > 0;
      const built = withContext ? buildContext(categories) : null;

      const response = await sendToAI(value, {
        history,
        context: built?.context,
        contextCategories: withContext ? categories : undefined,
        signal: abortRef.current.signal,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: nextId('a'),
          role: 'assistant',
          content: response.answer,
          time: formatCN(new Date(), 'HH:mm'),
          model: response.model,
          contextCategories: categories,
          suggestPlan: wantsPlan ? value : undefined,
        },
      ]);
      if (response.model) setLastModel(response.model);
      setService('online');
    } catch (error) {
      const isAbort = error instanceof AIClientError && error.code === 'aborted';

      if (!isAbort) {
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
            contextCategories: categories,
          },
        ]);
      }
    } finally {
      setThinking(false);
      inFlight.current = false;
      abortRef.current = null;
    }
  };

  const send = (text: string) => {
    const value = text.trim();
    if (!value || thinking || inFlight.current) return;

    if (enabled.length > 0) {
      setPreviewFor(value);
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: nextId('u'), role: 'user', content: value, time: formatCN(new Date(), 'HH:mm') },
    ]);
    setInput('');
    void request(value, []);
  };

  const confirmPreview = (withData: boolean) => {
    if (!previewFor) return;
    const value = previewFor;
    const categories = withData ? enabled : [];
    setPreviewFor(null);
    setMessages((prev) => [
      ...prev,
      {
        id: nextId('u'),
        role: 'user',
        content: value,
        time: formatCN(new Date(), 'HH:mm'),
        contextCategories: categories,
      },
    ]);
    setInput('');
    void request(value, categories);
  };

  const retry = (message: Message) => {
    if (!message.retryText || thinking) return;
    /* 只保留仍然被授权的类别：撤销后不得沿用旧上下文 */
    const categories = (message.contextCategories ?? []).filter((item) => enabled.includes(item));
    void request(message.retryText, categories);
  };

  const toggleCategory = (category: ContextCategory) => {
    const isOn = enabled.includes(category);

    if (isOn) {
      const next = enabled.filter((item) => item !== category);
      setEnabled(next);
      if (remember) persistPreferences(next);
      return;
    }

    if (!consentAt) {
      setConsentFor(category);
      return;
    }

    const next = [...enabled, category];
    setEnabled(next);
    if (remember) persistPreferences(next);
  };

  const acceptConsentAndEnable = () => {
    acceptConsent();
    if (consentFor) {
      const next = [...enabled, consentFor];
      setEnabled(next);
      if (remember) persistPreferences(next);
    }
    setConsentFor(null);
  };

  const toggleRemember = () => {
    if (remember) {
      forgetPreferences();
      setRemember(false);
      return;
    }
    setRemember(true);
    persistPreferences(enabled);
  };

  const clearConversation = () => {
    abortRef.current?.abort();
    setMessages([]);
    setClearOpen(false);
    showToast('当前会话已清空');
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(input);
  };

  const status = serviceMeta[service];
  const hasContext = enabled.length > 0;
  const preview = previewFor ? buildContext(enabled) : null;

  return (
    <div>
      <PageHeader
        meta="本地 Node API · DeepSeek"
        title="教练"
        description="回答由本机 Node 服务转发给模型生成。只有你明确授权的数据才会附带发送；涉及疼痛、伤病或用药的问题只会给出就医建议，不做诊断。"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setPlanPrompt('帮我制定一份适合我的训练计划');
                setPlanOpen(true);
              }}
            >
              <Dumbbell size={14} strokeWidth={1.9} aria-hidden />
              AI 定制训练计划
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setAuthOpen(true)}>
              <Database size={14} strokeWidth={1.9} aria-hidden />
              个人数据
              {hasContext ? <span className="tabular text-signal">{enabled.length}</span> : null}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setClearOpen(true)}
              disabled={messages.length === 0 && !thinking}
            >
              <Trash2 size={14} strokeWidth={1.9} aria-hidden />
              清空会话
            </Button>
          </div>
        }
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

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line bg-sunken px-4 py-2 text-[11px] sm:px-5">
            <span className="text-muted">当前会话</span>
            {hasContext ? (
              <span className="flex min-w-0 items-center gap-1.5 text-signal">
                <ShieldCheck size={12} strokeWidth={2} aria-hidden />
                <span className="truncate">已开启个人数据分析（{describeCategories(enabled)}）</span>
              </span>
            ) : (
              <span className="flex min-w-0 items-center gap-1.5 text-muted">
                <ShieldAlert size={12} strokeWidth={2} aria-hidden />
                <span className="truncate">普通对话，未附带个人健康数据</span>
              </span>
            )}
          </div>

          <div
            role="log"
            className="max-h-[38vh] min-h-[240px] flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:max-h-[48vh] sm:px-5"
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
                  默认是普通对话，不会附带任何个人数据。需要更贴合你的建议时，可以在「个人数据」里逐项授权。
                </p>
              </div>
            ) : null}

            {messages.map((message) =>
              message.role === 'user' ? (
                <div key={message.id} className="flex flex-col items-end gap-1">
                  <div className="max-w-[85%] rounded-panel rounded-br-tight bg-ink px-3.5 py-2.5 text-[13px] leading-relaxed text-ondark">
                    {message.content}
                  </div>
                  {message.contextCategories && message.contextCategories.length > 0 ? (
                    <p className="text-[10px] text-muted">
                      附带：{describeCategories(message.contextCategories)}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div key={message.id} className="flex gap-2.5">
                  <span
                    aria-hidden
                    className={cn(
                      'mt-0.5 grid size-7 shrink-0 place-items-center rounded-pill',
                      message.error ? 'bg-danger-soft text-danger' : 'bg-signal-soft text-signal',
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
                      {!message.error ? (
                        <p className="text-[10px] text-muted">
                          {message.contextCategories && message.contextCategories.length > 0
                            ? `· 本次参考：${describeCategories(message.contextCategories)}`
                            : '· 本次为普通对话'}
                        </p>
                      ) : null}
                      {message.error && message.retryText ? (
                        <button
                          type="button"
                          onClick={() => retry(message)}
                          disabled={thinking}
                          className="inline-flex items-center gap-1 rounded-pill border border-line px-2 py-0.5 text-[10.5px] text-muted transition-colors hover:border-ink/25 hover:text-ink disabled:opacity-40"
                        >
                          <RefreshCw size={10} strokeWidth={2} aria-hidden />
                          重试
                        </button>
                      ) : null}
                    </div>

                    {message.suggestPlan ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPlanPrompt(message.suggestPlan ?? '');
                          setPlanOpen(true);
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-tight border border-signal/40 bg-signal-soft px-3 py-1.5 text-[11.5px] font-medium text-signal-deep transition-colors hover:border-signal"
                      >
                        <Dumbbell size={12} strokeWidth={2} aria-hidden />
                        查看训练计划建议
                      </button>
                    ) : null}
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
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="ml-1 inline-flex items-center gap-1 rounded-pill border border-line px-2 py-0.5 text-[10.5px] text-muted transition-colors hover:border-ink/25 hover:text-ink"
                >
                  <Square size={9} strokeWidth={2.5} aria-hidden />
                  停止
                </button>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          <div className="border-t border-line p-3 sm:p-4">
            <ul className="mb-2.5 flex flex-wrap gap-1.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setPlanPrompt('帮我制定一份适合我的训练计划');
                    setPlanOpen(true);
                  }}
                  disabled={thinking}
                  className="rounded-pill border border-signal/40 bg-signal-soft px-2.5 py-1.5 text-[11.5px] font-medium text-signal-deep transition-colors hover:border-signal disabled:opacity-40"
                >
                  帮我制定专属训练计划
                </button>
              </li>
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
              {hasContext
                ? `发送前会展示将要附带的数据（${describeCategories(enabled)}），确认后才会发送。`
                : '当前为普通对话。回答由本机 Node 服务（127.0.0.1:3001）转发模型生成。'}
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
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">数据授权</dt>
                <dd className="text-right text-ink">
                  {hasContext ? `${enabled.length} 类` : '未授权'}
                </dd>
              </div>
            </dl>
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
              授权只影响后续请求；撤销后立即停止发送该类别。API Key 只保存在服务端的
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

      {/* 个人数据授权 */}
      <Dialog open={authOpen} onOpenChange={setAuthOpen}>
        <DialogContent
          title="个人数据授权"
          description="每类数据单独授权，默认全部关闭；随时可以撤销。"
        >
          <ul className="divide-y divide-line">
            {CONTEXT_CATEGORIES.map((item) => {
              const checked = enabled.includes(item.key);
              return (
                <li key={item.key} className="py-3">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(item.key)}
                      aria-label={`授权${item.label}`}
                      className="mt-0.5 size-4 shrink-0 accent-[#1B7A4B]"
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-ink">
                        {item.label}
                        {item.sensitive ? <Badge tone="warn">敏感</Badge> : null}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                        {item.description}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <label className="mt-3 flex items-start gap-2 rounded-tight border border-line px-3 py-2.5">
            <input
              type="checkbox"
              checked={remember}
              onChange={toggleRemember}
              className="mt-0.5 size-4 accent-[#1B7A4B]"
            />
            <span className="text-[11.5px] leading-relaxed text-body">
              记住我的选择（保存在本机，下次打开自动开启）
              <span className="mt-0.5 block text-[11px] text-muted">
                不勾选则只在本次会话有效，刷新后恢复为全部关闭。
              </span>
            </span>
          </label>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setEnabled([]);
                forgetPreferences();
                setRemember(false);
              }}
              className="text-[11.5px] text-muted underline decoration-line-strong underline-offset-4 hover:text-ink"
            >
              全部关闭并忘记选择
            </button>
            <Button variant="primary" onClick={() => setAuthOpen(false)}>
              完成
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 首次授权说明 */}
      <Dialog open={consentFor !== null} onOpenChange={(open) => !open && setConsentFor(null)}>
        <DialogContent title="发送前请确认" description="这一步需要你明确同意。">
          <p className="text-[12.5px] leading-relaxed text-body">
            为了提供个性化健身建议，FitPilot 可以将你选择的部分个人数据发送到 DeepSeek
            API。数据将离开当前浏览器，通过本地 Node.js 服务传输给模型服务，以用于回答你的问题。
          </p>
          <ul className="mt-3 space-y-1.5 text-[11.5px] leading-relaxed text-muted">
            <li>· 只发送你在「个人数据」里勾选的类别，未勾选的一律不发送。</li>
            <li>· 不会发送姓名、备注等身份识别信息。</li>
            <li>· 随时可以撤销，撤销后立即停止发送该类别。</li>
            <li>· 普通聊天不需要授权，也不受影响。</li>
          </ul>
          {consentFor ? (
            <p className="mt-3 rounded-tight bg-sunken px-3 py-2 text-[11.5px] text-body">
              即将开启：
              {CONTEXT_CATEGORIES.find((item) => item.key === consentFor)?.label}
            </p>
          ) : null}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConsentFor(null)}>
              取消
            </Button>
            <Button variant="primary" onClick={acceptConsentAndEnable}>
              同意并开启
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 发送前数据预览 */}
      <Dialog open={previewFor !== null} onOpenChange={(open) => !open && setPreviewFor(null)}>
        <DialogContent
          title="发送前确认"
          description="以下数据会随本次问题一起发送给 DeepSeek。"
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setPreviewFor(null)}>
                取消
              </Button>
              <Button variant="secondary" onClick={() => confirmPreview(false)}>
                不带数据发送
              </Button>
              <Button variant="primary" onClick={() => confirmPreview(true)}>
                确认发送
              </Button>
            </div>
          }
        >
          <p className="text-[12px] text-body">将向 DeepSeek 发送：</p>
          <ul className="mt-2 divide-y divide-line">
            {preview?.summary.map((item) => (
              <li key={`${item.category}-${item.label}`} className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="text-[11.5px] text-muted">{item.label}</span>
                <span className="text-right text-[12px] text-ink">{item.value}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            只包含以上字段，不含姓名、备注与完整食物列表。你可以先「不带数据发送」，或在「个人数据」里撤销授权。
          </p>
        </DialogContent>
      </Dialog>

      {/* 清空会话 */}
      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent
          title="清空当前会话？"
          description="会删除本次对话的全部消息与上下文记忆，不影响你的训练、饮食和档案数据。"
        >
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setClearOpen(false)}>
              取消
            </Button>
            <Button variant="danger" onClick={clearConversation}>
              确认清空
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {planOpen ? (
        <AiPlanDialog
          open
          initialPrompt={planPrompt}
          onOpenChange={() => setPlanOpen(false)}
        />
      ) : null}
    </div>
  );
}
