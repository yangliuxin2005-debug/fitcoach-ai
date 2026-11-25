# FitPilot AI

私人 AI 健身教练 + 饮食管理 + 数据追踪（Web）。

当前状态：**Phase 2.1 完成 —— 7 个页面 + 训练打卡系统（本地持久化），尚无真实 AI 与后端。**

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
npm run test:unit     # vitest：领域层纯函数（日期/统计/规则）
npm run test:checkin  # 打卡系统 E2E：33 条断言
npm run test:smoke    # 10 条路由 × 3 种视口：溢出检测 + 控制台错误
npm run test:ui       # Phase 1 交互回归：21 条断言
npm run test:a11y     # axe-core：WCAG 2.1 A/AA，8 条路由 × 2 种视口
```

脚本通过 Playwright 驱动本机已安装的 Edge（`channel: 'msedge'`），不需要额外下载浏览器。
截图输出到 `../.shots/`（不在仓库内）。

## 目录约定

- `src/domain/` — 纯函数领域层（`training.ts` 为打卡系统的全部规则），不依赖 React 与存储。
- `src/stores/` — Zustand + persist（`trainingStore` 持久化到 `fitpilot:training`，schemaVersion 1）。
- `src/mocks/` — 未接入真实数据的演示内容（计划模板、餐单、历史图表）；打卡数据已不再是 mock。
- `src/features/*` — 页面私有组合件，跨页复用才上移到 `src/components/`。

## Agent Skills

项目级 Skills 位于 `.agents/skills/`，由 `skills-lock.json` 锁定版本：

```bash
npx skills experimental_install   # 按 lock 文件恢复（需要网络）
```
