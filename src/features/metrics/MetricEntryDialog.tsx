import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import {
  METRIC_META,
  MEASUREMENT_KEYS,
  type BodyMetricEntry,
  type BodyMetricKey,
  type MetricErrors,
} from '@/domain/bodyMetrics';
import { toDateKey } from '@/domain/dateKey';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useToastStore } from '@/stores/toastStore';

type MetricEntryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 传入则为编辑模式 */
  entry?: BodyMetricEntry | null;
};

const WEIGHT_FIELD: BodyMetricKey = 'weightKg';

type FormState = Record<BodyMetricKey, string> & { date: string; note: string };

function toForm(entry: BodyMetricEntry | null, defaultDate: string): FormState {
  const values = {} as Record<BodyMetricKey, string>;
  for (const key of Object.keys(METRIC_META) as BodyMetricKey[]) {
    values[key] = entry && typeof entry[key] === 'number' ? String(entry[key]) : '';
  }
  return { ...values, date: entry?.date ?? defaultDate, note: entry?.note ?? '' };
}

function Body({ entry, onClose }: { entry?: BodyMetricEntry | null; onClose: () => void }) {
  const add = useBodyMetricsStore((state) => state.add);
  const update = useBodyMetricsStore((state) => state.update);
  const remove = useBodyMetricsStore((state) => state.remove);
  const showToast = useToastStore((state) => state.show);

  const today = toDateKey(new Date());
  const [form, setForm] = useState<FormState>(() => toForm(entry ?? null, today));
  const [errors, setErrors] = useState<MetricErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();

    const input = {
      date: form.date,
      note: form.note,
      ...(Object.fromEntries(
        (Object.keys(METRIC_META) as BodyMetricKey[])
          .filter((key) => form[key].trim() !== '')
          .map((key) => [key, Number(form[key])]),
      ) as Partial<Record<BodyMetricKey, number>>),
    };

    const result = entry ? update(entry.id, input) : add(input);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    showToast(entry ? '身体数据已更新' : '身体数据已记录');
    onClose();
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="metric-date" label="测量日期" error={errors.date}>
          <Input
            id="metric-date"
            name="date"
            type="date"
            max={today}
            value={form.date}
            invalid={Boolean(errors.date)}
            onChange={(event) => set('date', event.target.value)}
          />
        </Field>
        <Field id="metric-weight" label="体重" optional error={errors.weightKg}>
          <div className="relative">
            <Input
              id="metric-weight"
              name="weightKg"
              autoComplete="off"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={form[WEIGHT_FIELD]}
              invalid={Boolean(errors.weightKg)}
              onChange={(event) => set(WEIGHT_FIELD, event.target.value)}
              className="pr-9"
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
              kg
            </span>
          </div>
        </Field>
        <Field id="metric-fat" label="体脂率" optional error={errors.bodyFatPct}>
          <div className="relative">
            <Input
              id="metric-fat"
              name="bodyFatPct"
              autoComplete="off"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={form.bodyFatPct}
              invalid={Boolean(errors.bodyFatPct)}
              onChange={(event) => set('bodyFatPct', event.target.value)}
              className="pr-8"
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
              %
            </span>
          </div>
        </Field>
        <div />
        {MEASUREMENT_KEYS.map((key) => (
          <Field
            key={key}
            id={`metric-${key}`}
            label={METRIC_META[key].label}
            optional
            error={errors[key]}
          >
            <div className="relative">
              <Input
                id={`metric-${key}`}
                name={key}
                autoComplete="off"
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form[key]}
                invalid={Boolean(errors[key])}
                onChange={(event) => set(key, event.target.value)}
                className="pr-9"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                cm
              </span>
            </div>
          </Field>
        ))}
      </div>

      <div className="mt-4">
        <Field id="metric-note" label="备注" optional>
          <Textarea
            id="metric-note"
            name="note"
            value={form.note}
            onChange={(event) => set('note', event.target.value)}
            placeholder="例如：早晨空腹、训练后测量…"
          />
        </Field>
      </div>

      <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
        同一天可以记录多次，趋势统计采用每天最后一次体重。
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        {entry ? (
          confirmDelete ? (
            <span className="flex items-center gap-2">
              <span className="text-[11.5px] text-danger">确认删除这条记录？</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDelete(false)}
              >
                保留
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  remove(entry.id);
                  showToast('记录已删除');
                  onClose();
                }}
              >
                确认删除
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="text-danger hover:bg-danger-soft"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={15} strokeWidth={1.8} aria-hidden />
              删除
            </Button>
          )
        ) : (
          <span />
        )}

        <span className="ml-auto flex gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" variant="primary">
            {entry ? '保存修改' : '保存记录'}
          </Button>
        </span>
      </div>
    </form>
  );
}

export function MetricEntryDialog({ open, onOpenChange, entry }: MetricEntryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={entry ? '编辑身体数据' : '记录身体数据'}
        description="只填写你实际测量过的项目，未填写的不会生成数据。"
      >
        <Body entry={entry} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
