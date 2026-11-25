import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import {
  MEAL_LABELS,
  UNIT_OPTIONS,
  type FoodEntry,
  type FoodErrors,
  type MealSlot,
} from '@/domain/nutrition';
import { useNutritionStore } from '@/stores/nutritionStore';
import { useToastStore } from '@/stores/toastStore';

type FoodDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  slot: MealSlot;
  entry?: FoodEntry | null;
};

type FormState = {
  name: string;
  amount: string;
  unit: string;
  kcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  note: string;
};

const emptyForm: FormState = {
  name: '',
  amount: '100',
  unit: 'g',
  kcal: '',
  proteinG: '',
  carbsG: '',
  fatG: '',
  note: '',
};

function toForm(entry?: FoodEntry | null): FormState {
  if (!entry) return emptyForm;
  return {
    name: entry.name,
    amount: String(entry.amount),
    unit: entry.unit,
    kcal: String(entry.kcal),
    proteinG: String(entry.proteinG),
    carbsG: String(entry.carbsG),
    fatG: String(entry.fatG),
    note: entry.note ?? '',
  };
}

function Body({
  date,
  slot,
  entry,
  onClose,
}: {
  date: string;
  slot: MealSlot;
  entry?: FoodEntry | null;
  onClose: () => void;
}) {
  const addFood = useNutritionStore((state) => state.addFood);
  const updateFood = useNutritionStore((state) => state.updateFood);
  const removeFood = useNutritionStore((state) => state.removeFood);
  const showToast = useToastStore((state) => state.show);

  const [form, setForm] = useState<FormState>(() => toForm(entry));
  const [errors, setErrors] = useState<FoodErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = {
      name: form.name,
      amount: Number(form.amount),
      unit: form.unit,
      kcal: Number(form.kcal || 0),
      proteinG: Number(form.proteinG || 0),
      carbsG: Number(form.carbsG || 0),
      fatG: Number(form.fatG || 0),
      note: form.note,
    };

    const result = entry ? updateFood(date, entry.id, input) : addFood(date, slot, input);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    showToast(entry ? '食物已更新' : `已加入${MEAL_LABELS[slot]}`);
    onClose();
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-4">
        <Field id="food-name" label="食物名称" error={errors.name}>
          <Input
            id="food-name"
            name="name"
            autoComplete="off"
            value={form.name}
            invalid={Boolean(errors.name)}
            onChange={(event) => set('name', event.target.value)}
            placeholder="例如：鸡胸肉、米饭…"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field id="food-amount" label="数量" error={errors.amount}>
            <Input
              id="food-amount"
              name="amount"
              autoComplete="off"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={form.amount}
              invalid={Boolean(errors.amount)}
              onChange={(event) => set('amount', event.target.value)}
            />
          </Field>
          <Field id="food-unit" label="单位">
            <Select
              id="food-unit"
              value={form.unit}
              onChange={(event) => set('unit', event.target.value)}
            >
              {UNIT_OPTIONS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field id="food-kcal" label="热量" error={errors.kcal}>
            <div className="relative">
              <Input
                id="food-kcal"
                name="kcal"
                autoComplete="off"
                type="number"
                inputMode="numeric"
                value={form.kcal}
                invalid={Boolean(errors.kcal)}
                onChange={(event) => set('kcal', event.target.value)}
                className="pr-10"
                placeholder="0"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                kcal
              </span>
            </div>
          </Field>
          <Field id="food-protein" label="蛋白质" error={errors.proteinG}>
            <div className="relative">
              <Input
                id="food-protein"
                name="proteinG"
                autoComplete="off"
                type="number"
                inputMode="decimal"
                value={form.proteinG}
                invalid={Boolean(errors.proteinG)}
                onChange={(event) => set('proteinG', event.target.value)}
                className="pr-7"
                placeholder="0"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                g
              </span>
            </div>
          </Field>
          <Field id="food-carbs" label="碳水" error={errors.carbsG}>
            <div className="relative">
              <Input
                id="food-carbs"
                name="carbsG"
                autoComplete="off"
                type="number"
                inputMode="decimal"
                value={form.carbsG}
                invalid={Boolean(errors.carbsG)}
                onChange={(event) => set('carbsG', event.target.value)}
                className="pr-7"
                placeholder="0"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                g
              </span>
            </div>
          </Field>
          <Field id="food-fat" label="脂肪" error={errors.fatG}>
            <div className="relative">
              <Input
                id="food-fat"
                name="fatG"
                autoComplete="off"
                type="number"
                inputMode="decimal"
                value={form.fatG}
                invalid={Boolean(errors.fatG)}
                onChange={(event) => set('fatG', event.target.value)}
                className="pr-7"
                placeholder="0"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted">
                g
              </span>
            </div>
          </Field>
        </div>

        <Field id="food-note" label="备注" optional>
          <Textarea
            id="food-note"
            name="note"
            value={form.note}
            onChange={(event) => set('note', event.target.value)}
            placeholder="例如：少油、外卖…"
          />
        </Field>
      </div>

      <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
        营养数值请按包装或实际份量填写，应用不做估算，避免给出虚假的精确数字。
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        {entry ? (
          confirmDelete ? (
            <span className="flex items-center gap-2">
              <span className="text-[11.5px] text-danger">确认删除这条食物？</span>
              <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>
                保留
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  removeFood(date, entry.id);
                  showToast('食物已删除');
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
            {entry ? '保存修改' : '添加'}
          </Button>
        </span>
      </div>
    </form>
  );
}

export function FoodDialog({ open, onOpenChange, date, slot, entry }: FoodDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={entry ? '编辑食物' : `${MEAL_LABELS[slot]} · 添加食物`}
        description={entry ? '修改后当日营养汇总会立即重算。' : '记录实际吃的内容，营养数据按包装或份量填写。'}
      >
        <Body
          date={date}
          slot={slot}
          entry={entry}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
