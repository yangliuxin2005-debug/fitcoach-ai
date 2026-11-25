import { Link } from 'react-router-dom';

export function CoachNote({ hasRecords }: { hasRecords: boolean }) {
  return (
    <aside className="border-l-2 border-lime pl-4 lg:pl-5">
      <p className="text-[11px] font-medium text-muted">教练提示</p>
      <p className="mt-1.5 max-w-[46ch] text-[13.5px] leading-relaxed text-body">
        {hasRecords
          ? '本周已经留下训练记录。把每次的时长和备注写清楚，周末复盘时才能看出是强度不够还是恢复不足。'
          : '还没有训练记录。今天先完成一次，哪怕只记一笔——打卡日历会从今天开始累积，月末才看得到趋势。'}
      </p>
      <Link
        to="/coach"
        className="mt-1.5 inline-flex h-11 items-center rounded-tight text-[12.5px] font-medium text-signal hover:underline sm:h-9"
      >
        和教练聊聊
      </Link>
    </aside>
  );
}
