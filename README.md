# FitPilot AI

私人 AI 健身教练 + 饮食管理 + 数据追踪（Web）。

当前状态：**Phase 2C 完成 —— 训练计划由规则引擎按档案生成，支持版本管理与真实完成率；档案 / 身体数据 / 饮食 / 训练全部本地持久化，支持 JSON 导出与恢复；尚无真实 AI 与后端。**

技术栈：Vite 8 · React 19 · TypeScript 6 · Tailwind 4 · React Router 7 · Recharts 3 · Lucide · Radix Dialog · Zustand。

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
npm run test:unit         # vitest：领域层纯函数（日期/统计/规则/校验）
npm run test:profile      # 档案：校验 / 持久化 / 清空 / 损坏恢复
npm run test:metrics      # 身体数据：增删改 / 同日多次 / 图表 / 范围
npm run test:nutrition    # 饮食：目标 / 食物 CRUD / 汇总 / 饮水 / 日期隔离
npm run test:plan         # 训练计划：生成 / 预览 / 版本 / 完成率 / 375px
npm run test:checkin      # 训练打卡：跨周实例 / 撤销 / 375px
npm run test:backup       # 导出 / 导入 / 非法文件 / 版本拒绝
npm run test:persistence  # 迁移 / 损坏数据 / 配额异常 / 存储键隔离
npm run test:smoke        # 10 条路由 × 3 种视口：溢出检测 + 控制台错误
npm run test:ui           # Phase 1 交互回归：22 条断言
npm run test:a11y         # axe-core：WCAG 2.1 A/AA，8 条路由 × 2 种视口
```

## 本地数据

| 键 | 内容 |
| --- | --- |
| `fitpilot:profile` | 个人档案（不含体重） |
| `fitpilot:metrics` | 体重与围度记录 |
| `fitpilot:nutrition` | 每日目标 + 餐食/饮水 |
| `fitpilot:training` | 训练打卡记录 |
| `fitpilot:workout-plans` | 训练计划（含历史版本） |

每个 store 独立 `schemaVersion` 与迁移；写入失败或数据损坏时有兜底（原始数据会另存到 `fitpilot:corrupt:*`）。
完整数据可在「档案 → 数据管理」导出/导入 JSON。

脚本通过 Playwright 驱动本机已安装的 Edge（`channel: 'msedge'`），不需要额外下载浏览器。
截图输出到 `../.shots/`（不在仓库内）。

## 目录约定

- `src/domain/` — 纯函数领域层：`profile` / `bodyMetrics` / `nutrition` / `training` / `backup` / `dateKey` / `exerciseCatalog` / `workoutPlan` / `workoutSchedule`，不依赖 React 与存储。
- `src/stores/` — Zustand + persist，每个业务模块一个 store，独立 storage key 与 schemaVersion。
- `src/lib/storage/` — 持久化基础设施：容错存储、损坏数据隔离、hydration hook。
- `src/mocks/` — 仅剩教练演示对话与图表占位；训练计划、动作库、档案、饮食、身体数据均已迁移到 domain / store。
- `src/features/*` — 页面私有组合件，跨页复用才上移到 `src/components/`。

## Git 与远端

```bash
# 本机访问 GitHub 需要走代理，否则 push 会卡在连接阶段
$env:HTTPS_PROXY='http://127.0.0.1:7897'; $env:HTTP_PROXY='http://127.0.0.1:7897'
git push
```

- 远端：`https://github.com/yangliuxin2005-debug/fitcoach-ai`
- 分支：`master`（跟踪 `origin/master`）
- 回滚点：`git tag pre-phase-2b`

## Agent Skills

项目级 Skills 位于 `.agents/skills/`，由 `skills-lock.json` 锁定版本：

```bash
npx skills experimental_install   # 按 lock 文件恢复（需要网络）
```
