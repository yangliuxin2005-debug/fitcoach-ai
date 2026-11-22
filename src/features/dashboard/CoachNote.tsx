import { Link } from 'react-router-dom';

export function CoachNote() {
  return (
    <aside className="border-l-2 border-lime pl-4 lg:pl-5">
      <p className="text-[11px] font-medium text-muted">教练提示</p>
      <p className="mt-1.5 max-w-[46ch] text-[13.5px] leading-relaxed text-body">
        本周训练量比上周高 5.2%，从 RPE 看恢复没问题。但蛋白只到目标的
        74%——先把晚餐那份三文鱼吃完，比再加一顿加餐更有效。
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
