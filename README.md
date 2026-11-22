# FitPilot AI

私人 AI 健身教练 + 饮食管理 + 数据追踪（Web）。

当前状态：**Phase 1 完成 —— 7 个页面 + 设计系统 + Mock 数据，尚无真实 AI 与后端。**

技术栈：Vite 8 · React 19 · TypeScript 6 · Tailwind 4 · React Router 7 · Recharts 3 · Lucide · Radix Dialog。

## 文档

- [PROJECT_PLAN.md](./PROJECT_PLAN.md) — 架构、页面、数据模型、AI 模块、API、安全边界、阶段与验收标准
- [TASKS.md](./TASKS.md) — 任务状态与当前进度

## 开发命令

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit && vite build
npm run check      # tsc --noEmit && eslint .
```

## 质量检查（需先起 dev server）

```bash
npm run test:smoke  # 7 条路由 × 3 种视口：溢出检测 + 控制台错误
npm run test:ui     # 21 条交互断言：打卡 / 替换 / 记录 / 校验 / 键盘
npm run test:a11y   # axe-core：WCAG 2.1 A/AA，7 条路由 × 2 种视口
```

脚本通过 Playwright 驱动本机已安装的 Edge（`channel: 'msedge'`），不需要额外下载浏览器。
截图输出到 `../.shots/`（不在仓库内）。

## 目录约定

- `src/mocks/` — Phase 1 的只读演示数据，页面通过 `mocks/selectors.ts` 取派生值；Phase 2 会被 store/domain 替换，不进入正式逻辑。
- `src/domain/`、`src/stores/`、`src/services/` — Phase 2 起填充，目前为空目录约定（见 PROJECT_PLAN §5）。
- `src/features/*` — 页面私有组合件，跨页复用才上移到 `src/components/`。

## Agent Skills

项目级 Skills 位于 `.agents/skills/`，由 `skills-lock.json` 锁定版本：

```bash
npx skills experimental_install   # 按 lock 文件恢复（需要网络）
```
