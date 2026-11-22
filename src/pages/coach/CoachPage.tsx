import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, ShieldAlert, Sparkles } from 'lucide-react';
import { PageHeader } from '@/app/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { coachContext, coachMessages, quickPrompts, type CoachMessageMock } from '@/mocks/coach';
import { cn } from '@/lib/cn';
import { formatCN } from '@/lib/date';

type Message = CoachMessageMock & { safety?: boolean };

const safetyReply =
  '先别继续训练。疼痛不是「练到位」的信号，我也不会在这里判断伤情。请先停止会引发疼痛的动作，48 小时内冰敷、抬高、避免负重；如果疼痛持续、肿胀、影响走路或夜间痛醒，去看运动医学科或康复科。等医生排除问题后，我们再一起把训练改成不刺激该部位的动作。';

function replyFor(text: string): { content: string; safety?: boolean; refs?: Message['refs'] } {
  if (/疼|痛|伤|肿|麻/.test(text)) {
    return { content: safetyReply, safety: true };
  }
  if (/计划|调整|换|改/.test(text)) {
    return {
      content:
        '可以调。按你现在的数据，最值得改的是把周五的全身代谢换成一次纯有氧，把下肢的容量留给周三。这样本周力量训练的总组数从 16 降到 12，但主项强度不掉。需要我把调整后的周计划生成出来吗？',
      refs: [
        { label: '本周完成', value: '3 / 4 次' },
        { label: '下肢容量', value: '16 组' },
        { label: '平均 RPE', value: '7.3' },
      ],
    };
  }
  if (/吃|饮食|蛋白|热量/.test(text)) {
    return {
      content:
        '今天还剩 770 kcal 和 44 g 蛋白。晚餐的三文鱼红薯已经能覆盖 44 g 蛋白，不用额外加餐。如果晚上训练，练后 2 小时内吃完正餐即可，不需要立刻喝蛋白粉。',
      refs: [
        { label: '剩余热量', value: '770 kcal' },
        { label: '剩余蛋白', value: '44 g' },
      ],
    };
  }
  return {
    content:
      '看得出你在稳定执行，这比单次练到力竭更重要。当前计划第 3 周，训练量比第 1 周高 16.5%，恢复指标（RPE 7.3）还在合理范围。建议先保持两周，等第 5 周减载后再评估是否加量。',
    refs: [
      { label: '训练量增幅', value: '+16.5%' },
      { label: '平均 RPE', value: '7.3' },
    ],
  };
}

export default function CoachPage() {
  const [messages, setMessages] = useState<Message[]>(coachMessages);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    endRef.current?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [messages, thinking]);

  const send = (text: string) => {
    const value = text.trim();
    if (!value || thinking) return;
    const now = formatCN(new Date(), 'HH:mm');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: value, time: now },
    ]);
    setInput('');
    setThinking(true);
    window.setTimeout(() => {
      const reply = replyFor(value);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply.content,
          time: formatCN(new Date(), 'HH:mm'),
          refs: reply.refs,
          safety: reply.safety,
        },
      ]);
      setThinking(false);
    }, 600);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(input);
  };

  return (
    <div>
      <PageHeader
        meta="本地模拟回复"
        title="教练"
        description="回答基于你的档案与本周训练、饮食数据。涉及疼痛、伤病或用药的问题只会给出就医建议，不做诊断。"
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:gap-8">
        <section className="flex min-w-0 flex-col rounded-panel border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <span
                aria-hidden
                className="grid size-8 place-items-center rounded-pill bg-ink text-lime"
              >
                <Sparkles size={15} strokeWidth={1.9} />
              </span>
              <div>
                <p className="text-[12.5px] font-medium text-ink">FitPilot 教练</p>
                <p className="text-[10.5px] text-muted">基于第 3 周数据</p>
              </div>
            </div>
            <Badge tone="neutral">非医疗建议</Badge>
          </div>

          <div
            role="log"
            className="max-h-[40vh] min-h-[280px] flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:max-h-[52vh] sm:px-5"
            aria-live="polite"
            aria-relevant="additions"
            aria-busy={thinking}
            tabIndex={0}
            aria-label="对话记录"
          >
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
                    className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-pill bg-signal-soft text-signal"
                  >
                    <Sparkles size={13} strokeWidth={2} />
                  </span>
                  <div className="min-w-0 max-w-[88%]">
                    <div
                      className={cn(
                        'rounded-panel rounded-tl-tight px-3.5 py-2.5 text-[13px] leading-relaxed',
                        message.safety
                          ? 'border border-warn/30 bg-warn-soft text-[#6b3f07]'
                          : 'bg-sunken text-body',
                      )}
                    >
                      {message.safety ? (
                        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-warn">
                          <ShieldAlert size={12} strokeWidth={2} aria-hidden />
                          安全提示
                        </p>
                      ) : null}
                      {message.content}
                    </div>
                    {message.refs?.length ? (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {message.refs.map((ref) => (
                          <li
                            key={ref.label}
                            className="inline-flex items-center gap-1.5 rounded-pill border border-line px-2 py-1 text-[10.5px]"
                          >
                            <span className="text-muted">{ref.label}</span>
                            <span className="tabular text-ink">{ref.value}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <p className="mt-1 text-[10px] text-muted">{message.time}</p>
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
                教练正在看你的数据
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
                    className="rounded-pill border border-line px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:border-ink/25 hover:text-ink"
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
                placeholder="输入问题，例如「这周蛋白质总是不够」…"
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
            <p className="mt-2 text-[10.5px] text-muted">
              Phase 1 为本地模拟回复；Phase 3 接入模型后会流式输出并标注引用来源。
            </p>
          </div>
        </section>

        <aside className="min-w-0 space-y-5">
          <section className="rounded-panel border border-line bg-surface p-4">
            <h2 className="text-[13px] font-semibold text-ink">教练看到的上下文</h2>
            <dl className="mt-3 space-y-2.5 text-[12.5px]">
              {coachContext.map((item) => (
                <div key={item.label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{item.label}</dt>
                  <dd className="text-right text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
              只发送训练与饮食摘要，不发送姓名、生日与联系方式。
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
