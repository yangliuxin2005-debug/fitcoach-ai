import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { ToggleChip } from '@/components/ui/ToggleChip';
import {
  ACTIVITY_LABELS,
  ACTIVITY_TYPES,
  parseDateKey,
  sessionsOn,
  type ActivityType,
  type TrainingSession,
} from '@/domain/training';
import { formatCN, formatFullDate } from '@/lib/date';
import { useToastStore } from '@/stores/toastStore';
import { useTrainingStore } from '@/stores/trainingStore';

type CheckInDialogProps = {
  dateKey: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type FormState = {
  activityType: ActivityType;
  name: string;
  duration: string;
  note: string;
};

const emptyForm: FormState = { activityType: 'strength', name: '', duration: '', note: '' };

/** 内容组件在弹窗关闭时卸载，状态因此天然按「每次打开」重置 */
function CheckInBody({ dateKey, onClose }: { dateKey: string; onClose: () => void }) {
  const records = useTrainingStore((state) => state.records);
  const add = useTrainingStore((state) => state.add);
  const update = useTrainingStore((state) => state.update);
  const remove = useTrainingStore((state) => state.remove);
  const showToast = useToastStore((state) => state.show);

  const sessions = sessionsOn(records, dateKey);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TrainingSession | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const startAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setError(null);
    setFormOpen(true);
  };

  const startEdit = (session: TrainingSession) => {
    setEditing(session);
    setForm({
      activityType: session.activityType,
      name: session.activityName ?? '',
      duration: session.durationMinutes ? String(session.durationMinutes) : '',
      note: session.note ?? '',
    });
    setError(null);
    setFormOpen(true);
  };

  const handleFailure = (reason: string) => {
    if (reason === 'future_date') setError('不能给未来日期打卡');
    else if (reason === 'duplicate_workout') setError('这条训练计划记录已经存在，不会重复计入');
    else if (reason === 'plan_linked') setError('来自训练计划的记录，请到对应训练日页面撤销');
    else setError('保存失败，请重试');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const raw = form.duration.trim();
    const duration = raw === '' ? undefined : Number(raw);
    if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0 || duration > 600)) {
      setError('时长请填写 1–600 分钟');
      return;
    }

    if (editing) {
      const result = update(dateKey, editing.id, {
        activityType: form.activityType,
        activityName: form.name,
        durationMinutes: duration,
        note: form.note,
      });
      if (!result.ok) return handleFailure(result.reason);
      showToast('训练记录已更新');
    } else {
      const result = add(dateKey, {
        activityType: form.activityType,
        activityName: form.name,
        durationMinutes: duration,
        note: form.note,
      });
      if (!result.ok) return handleFailure(result.reason);
      showToast('训练打卡已记录');
    }

    onClose();
  };

  const quickCheckIn = () => {
    const result = add(dateKey, { activityType: form.activityType });
    if (!result.ok) return handleFailure(result.reason);
    showToast('训练打卡已记录');
    onClose();
  };

  const confirmRemove = (sessionId: string) => {
    const result = remove(dateKey, sessionId);
    setConfirmId(null);
    if (!result.ok) return handleFailure(result.reason);
    showToast('已取消这场训练');
    if (sessions.length <= 1) onClose();
  };

  if (formOpen) {
    return (
      <form onSubmit={submit} noValidate>
        <fieldset>
          <legend className="text-[13px] font-medium text-ink">训练类型</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ACTIVITY_TYPES.map((type) => (
              <ToggleChip
                key={type}
                checked={form.activityType === type}
                onChange={() => setForm((prev) => ({ ...prev, activityType: type }))}
              >
                {ACTIVITY_LABELS[type]}
              </ToggleChip>
            ))}
          </div>
        </fieldset>

        <div className="mt-4 grid gap-4">
          <Field id="activity-name" label="训练内容" optional hint="例如：卧推 4 组 + 绳索下压">
            <Input
              id="activity-name"
              name="activityName"
              autoComplete="off"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="这项训练练了什么…"
            />
          </Field>

          <Field id="duration" label="训练时长" optional hint="单位分钟">
            <div className="relative">
              <Input
                id="duration"
                name="duration"
                autoComplete="off"
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                value={form.duration}
                onChange={(event) => setForm((prev) => ({ ...prev, duration: event.target.value }))}
                className="pr-12"
                placeholder="45"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                分钟
              </span>
            </div>
          </Field>

          <Field id="note" label="备注" optional>
            <Textarea
              id="note"
              name="note"
              value={form.note}
              onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
              placeholder="状态、重量、感受…"
            />
          </Field>
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-[12px] text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {sessions.length > 0 ? (
            <Button
              variant="ghost"
              onClick={() => {
                setFormOpen(false);
                setEditing(null);
                setError(null);
              }}
            >
              返回记录
            </Button>
          ) : null}
          <span className="ml-auto flex gap-2">
            {!editing ? (
              <Button variant="secondary" onClick={quickCheckIn}>
                快速打卡
              </Button>
            ) : null}
            <Button type="submit" variant="primary">
              {editing ? '保存修改' : '保存打卡'}
            </Button>
          </span>
        </div>
      </form>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="py-3 text-center">
        <p className="text-[13px] text-body">这一天还没有训练记录。</p>
        <p className="mt-1 text-[11.5px] text-muted">可以只记一笔，也可以补充类型、时长和备注。</p>
        <Button variant="primary" onClick={startAdd} className="mt-4">
          <Plus size={15} strokeWidth={2} aria-hidden />
          完成训练打卡
        </Button>
      </div>
    );
  }

  return (
    <div>
      <ul className="divide-y divide-line border-y border-line">
        {sessions.map((session) => (
          <li key={session.id} className="py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] font-medium text-ink">
                    {session.activityName ?? ACTIVITY_LABELS[session.activityType]}
                  </span>
                  {session.source === 'workout-plan' ? <Badge tone="signal">训练计划</Badge> : null}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {ACTIVITY_LABELS[session.activityType]}
                  {session.durationMinutes ? ` · ${session.durationMinutes} 分钟` : ''}
                  {' · 完成于 '}
                  {formatCN(new Date(session.completedAt), 'HH:mm')}
                </p>
                {session.note ? (
                  <p className="mt-1.5 rounded-tight bg-sunken px-2.5 py-1.5 text-[11.5px] leading-relaxed text-body">
                    {session.note}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => startEdit(session)}
                  className="inline-flex h-9 items-center rounded-tight px-2 text-[11.5px] text-muted transition-colors hover:bg-sunken hover:text-ink"
                >
                  编辑
                </button>
                {session.source === 'manual' ? (
                  <button
                    type="button"
                    onClick={() => setConfirmId(session.id)}
                    aria-label="取消这场训练"
                    className="grid size-9 place-items-center rounded-tight text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 size={14} strokeWidth={1.8} aria-hidden />
                  </button>
                ) : null}
              </div>
            </div>

            {session.source === 'workout-plan' ? (
              <p className="mt-1.5 text-[11px] text-muted">
                由训练日页面的「完成训练」自动写入，需要撤销请回到对应训练日。
              </p>
            ) : null}

            {confirmId === session.id ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-tight bg-danger-soft px-3 py-2">
                <span className="text-[11.5px] text-danger">确认取消这场训练？</span>
                <span className="ml-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmId(null)}
                    className="inline-flex h-8 items-center rounded-tight px-2 text-[11.5px] text-body hover:bg-white"
                  >
                    保留
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmRemove(session.id)}
                    className="inline-flex h-8 items-center rounded-tight bg-danger px-2.5 text-[11.5px] font-medium text-white hover:bg-[#8f2319]"
                  >
                    确认取消
                  </button>
                </span>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {error ? (
        <p role="alert" className="mt-3 text-[12px] text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="secondary" onClick={startAdd}>
          再记一场
        </Button>
        <Button variant="ghost" onClick={onClose}>
          关闭
        </Button>
      </div>
    </div>
  );
}

export function CheckInDialog({ dateKey, open, onOpenChange }: CheckInDialogProps) {
  const records = useTrainingStore((state) => state.records);
  const count = sessionsOn(records, dateKey).length;
  const dateLabel = dateKey ? formatFullDate(parseDateKey(dateKey)) : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={count > 0 ? '训练记录' : '训练打卡'}
        description={count > 0 ? `${dateLabel} · 共 ${count} 场训练` : dateLabel}
      >
        <CheckInBody dateKey={dateKey} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
