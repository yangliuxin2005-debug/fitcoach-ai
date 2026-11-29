# FitPilot AI

私人 AI 健身教练 + 饮食管理 + 数据追踪（Web）。

当前状态：**Phase 3A.2 完成 —— 教练页具备当前会话多轮记忆，并可在逐项授权后携带个人数据上下文；训练计划由规则引擎按档案生成，支持版本管理与真实完成率；档案 / 身体数据 / 饮食 / 训练全部本地持久化，支持 JSON 导出与恢复。**

技术栈：Vite 8 · React 19 · TypeScript 6 · Tailwind 4 · React Router 7 · Recharts 3 · Lucide · Radix Dialog · Zustand · Express（本地 Node API）。

## 文档

- [PROJECT_PLAN.md](./PROJECT_PLAN.md) — 架构、页面、数据模型、AI 模块、API、安全边界、阶段与验收标准
- [TASKS.md](./TASKS.md) — 任务状态与当前进度

## 开发命令

```bash
npm install
npm run dev        # 前端：http://localhost:5173
npm run server     # 本地 AI API：http://127.0.0.1:3001
npm run build      # tsc --noEmit && vite build
npm run check      # tsc --noEmit && eslint .
```

## AI 教练（本地 Node API）

前端**只**调用本机 Node 服务，DeepSeek Key 只存在于 `server/.env`，React 代码里没有任何 Key，也不使用 `VITE_` 前缀。

```bash
# 终端 1
npm run dev        # http://localhost:5173

# 终端 2
npm run server     # http://127.0.0.1:3001
```

首次配置：

1. 复制 `server/.env.example` 为 `server/.env`
2. 填入 `DEEPSEEK_API_KEY=...`
3. 重启 `npm run server`，打开 `/coach` 应显示「本地 AI 已连接」

| 接口 | 说明 |
| --- | --- |
| `GET /api/health` | `{ ok, apiKeyConfigured }`，前端用来显示连接状态 |
| `POST /api/ai/chat` | 入参 `{ message, history?, context?, contextCategories? }`，返回 `{ answer, model }` |
| `POST /api/ai/workout-plan` | 入参同上，返回 `{ recommendation, model }`；只给训练参数建议，不返回可执行计划 |

- Node 的 CORS 只允许 `http://localhost:5173`，请用这个地址打开页面（不要用 `127.0.0.1:5173`）。
- 前端统一走 `src/services/aiClient.ts`：70 秒超时、错误分类（网络 / 超时 / HTTP / 空响应）、响应校验。
- 多轮记忆：前端把最近 10 轮（user/assistant）作为 `history` 发送，Node 负责拼接 system + 历史 + 当前问题；客户端无法传入 system 角色。
- 数据授权：五类数据（档案 / 训练 / 身体 / 饮食 / 运动限制）默认全部关闭，逐项授权，首次开启有明确说明；发送前会展示本次附带的数据摘要，确认后才发送。
- 隐私：姓名、备注、过敏/忌口、完整食物列表与完整历史都不会发送；撤销授权后下一次请求立即停止携带该类数据。
- 授权偏好默认只在本次会话有效；只有主动勾选「记住我的选择」才会写入 `fitpilot:coach`。
- 服务未启动时，教练页会显示「本地服务未连接」，发送后提示 `npm run server`。
- **AI 训练规划**：AI 只输出结构化建议（目标 / 天数 / 时长 / 重点肌群 / 理由 / 恢复 / 安全提示），服务端用 Zod 校验；最终计划由 `workoutPlan.ts` 规则引擎生成，保存前还会做器材、限制、时长、新手强度与实例 ID 检查。AI 不会自动写入计划或档案。
- `npm run test:coach` / `npm run test:aiplan` 使用 Playwright 拦截请求（Mock Provider），不消耗真实额度。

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
npm run test:server       # Node API：角色 / 轮数 / 上下文白名单 / 体积 / Origin
npm run test:coach        # 教练页：多轮记忆 / 授权 / 预览 / 错误 / 375px（Mock Provider）
npm run test:aiplan       # AI 训练规划：建议 / 参数确认 / 规则引擎 / 安全检查 / 版本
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
| `fitpilot:coach` | 教练授权偏好（仅在主动勾选「记住我的选择」时写入） |

每个 store 独立 `schemaVersion` 与迁移；写入失败或数据损坏时有兜底（原始数据会另存到 `fitpilot:corrupt:*`）。
完整数据可在「档案 → 数据管理」导出/导入 JSON。

脚本通过 Playwright 驱动本机已安装的 Edge（`channel: 'msedge'`），不需要额外下载浏览器。
截图输出到 `../.shots/`（不在仓库内）。

## 目录约定

- `src/domain/` — 纯函数领域层：`profile` / `bodyMetrics` / `nutrition` / `training` / `backup` / `dateKey` / `exerciseCatalog` / `workoutPlan` / `workoutSchedule`，不依赖 React 与存储。
- `src/stores/` — Zustand + persist，每个业务模块一个 store，独立 storage key 与 schemaVersion。
- `src/lib/storage/` — 持久化基础设施：容错存储、损坏数据隔离、hydration hook。
- `src/services/` — 前端唯一的外部通信层（`aiClient.ts`），不保存任何密钥。
- `src/domain/aiContext.ts` — 个人数据白名单构建器；`src/domain/chatHistory.ts` — 多轮历史裁剪。
- `server/` — 本地 Node API（Express），`server/.env` 存放 DeepSeek Key，已被 git 忽略。
- `src/mocks/` — 仅剩图表占位；训练计划、动作库、档案、饮食、身体数据、教练对话均已接入真实数据。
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
