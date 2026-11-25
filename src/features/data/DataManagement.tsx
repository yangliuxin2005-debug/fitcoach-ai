import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  BACKUP_VERSION,
  backupFileName,
  buildBackup,
  validateBackup,
  type BackupPackage,
  type BackupSummary,
} from '@/domain/backup';
import { emptyProfile } from '@/domain/profile';
import { formatCN } from '@/lib/date';
import { useBodyMetricsStore } from '@/stores/bodyMetricsStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { useProfileStore } from '@/stores/profileStore';
import { useToastStore } from '@/stores/toastStore';
import { useTrainingStore } from '@/stores/trainingStore';
import { useWorkoutPlanStore } from '@/stores/workoutPlanStore';

function downloadJson(data: unknown, name: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function DataManagement() {
  const profile = useProfileStore((state) => state.profile);
  const replaceProfile = useProfileStore((state) => state.replace);
  const entries = useBodyMetricsStore((state) => state.entries);
  const replaceEntries = useBodyMetricsStore((state) => state.replace);
  const targets = useNutritionStore((state) => state.targets);
  const days = useNutritionStore((state) => state.days);
  const replaceNutrition = useNutritionStore((state) => state.replace);
  const records = useTrainingStore((state) => state.records);
  const replaceTraining = useTrainingStore((state) => state.replace);
  const plans = useWorkoutPlanStore((state) => state.plans);
  const replacePlans = useWorkoutPlanStore((state) => state.replace);
  const showToast = useToastStore((state) => state.show);

  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupPackage | null>(null);
  const [summary, setSummary] = useState<BackupSummary | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const currentBackup = () =>
    buildBackup({ profile, entries, targets, days, records, plans });

  const exportNow = () => {
    downloadJson(currentBackup(), backupFileName());
    showToast('数据已导出');
  };

  const resetPending = () => {
    setPending(null);
    setSummary(null);
    setErrors([]);
    if (fileRef.current) fileRef.current.value = '';
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setErrors([]);
    setPending(null);
    setSummary(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setErrors(['文件不是有效的 JSON']);
      return;
    }

    const result = validateBackup(parsed);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setPending(result.data);
    setSummary(result.summary);
  };

  const applyImport = () => {
    if (!pending) return;

    /* 事务式：数据已完整校验，这里只是一次性写入各 store */
    replaceProfile(pending.profile ?? { ...emptyProfile });
    replaceEntries(pending.bodyMetrics.entries);
    replaceNutrition({
      targets: pending.nutrition.targets,
      days: pending.nutrition.days,
    });
    replaceTraining(pending.training.records);
    /* 旧数据包没有 workoutPlans 字段时，保留当前计划不动 */
    if (pending.workoutPlans) replacePlans(pending.workoutPlans);

    showToast('数据已恢复');
    resetPending();
  };

  return (
    <section className="mt-8 rounded-panel border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-semibold text-ink">数据管理</h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            导出包含档案、身体数据、饮食与训练记录的完整 JSON，可在其他设备恢复。
            数据只保存在本机浏览器，清理浏览器数据前请先导出。
          </p>
        </div>
        <Badge tone="outline">schema v{BACKUP_VERSION}</Badge>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={exportNow}>
          <Download size={15} strokeWidth={1.8} aria-hidden />
          导出全部数据
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <Upload size={15} strokeWidth={1.8} aria-hidden />
          导入 JSON 备份
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="选择备份文件"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </div>

      {errors.length > 0 ? (
        <div
          role="alert"
          className="mt-4 rounded-tight bg-danger-soft px-3 py-2.5 text-[12px] leading-relaxed text-danger"
        >
          <p className="font-medium">无法导入这个文件：</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
          <p className="mt-1.5">当前数据没有被修改。</p>
        </div>
      ) : null}

      {pending && summary ? (
        <div className="mt-4 rounded-tight border border-line p-3">
          <p className="text-[12.5px] font-medium text-ink">即将导入的数据</p>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px] sm:grid-cols-3">
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-muted">导出时间</dt>
              <dd className="text-ink">
                {formatCN(new Date(summary.exportedAt), 'yyyy-MM-dd HH:mm')}
              </dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-muted">个人档案</dt>
              <dd className="text-ink">{summary.hasProfile ? '有' : '无'}</dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-muted">身体数据</dt>
              <dd className="text-ink">{summary.metricEntries} 条</dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-muted">饮食记录</dt>
              <dd className="text-ink">
                {summary.nutritionDays} 天 / {summary.nutritionItems} 项
              </dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-muted">训练记录</dt>
              <dd className="text-ink">
                {summary.trainingDays} 天 / {summary.trainingSessions} 次
              </dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-muted">训练计划</dt>
              <dd className="text-ink">{summary.workoutPlans} 个版本</dd>
            </div>
          </dl>

          <div className="mt-3 rounded-tight bg-warn-soft px-3 py-2 text-[11.5px] leading-relaxed text-warn">
            导入会覆盖当前全部数据。建议先导出一份当前数据再继续。
          </div>

          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={resetPending}>
              取消
            </Button>
            <Button variant="secondary" onClick={exportNow}>
              先备份当前数据
            </Button>
            <Button variant="danger" onClick={applyImport}>
              确认导入并覆盖
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
