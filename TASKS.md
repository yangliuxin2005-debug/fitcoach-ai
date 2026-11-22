# TASKS · FitPilot AI

> 任务状态表，与 `PROJECT_PLAN.md` §11/§12 一一对应。
> 状态：`[ ]` 未开始 · `[~]` 进行中 · `[x]` 完成 · `[!]` 阻塞
> 规则：一个阶段全部完成后才把该阶段标为完成；不允许把未验证的任务标 `[x]`。

---

## 当前状态

| 项 | 值 |
| --- | --- |
| 当前阶段 | **Phase 0 已完成，等待确认** |
| 下一阶段 | Phase 1A · 工程与设计系统 |
| 最近更新 | 2026-11-22 |
| 阻塞项 | 等待用户确认 `PROJECT_PLAN.md` §13.2 的 6 个问题 |

---

## Phase 0 · 项目规划

- [x] 检查工作区（无应用代码、空 git 仓库、缺 `.gitignore`）
- [x] 核查 4 个 Skills 是否安装并可用
- [x] 检查工具链（Node 22.22.2 / npm 10.9.7 / Python 3.13.15）
- [x] 用 `ui-ux-pro-max` 采集设计依据并记录偏离原因
- [x] 输出 `PROJECT_PLAN.md`（架构 / 页面 / 技术栈 / 目录 / 数据模型 / AI 模块 / API / 安全 / 阶段 / 验收）
- [x] 输出 `TASKS.md`
- [ ] 用户确认规划

---

## Phase 1A · 工程与设计系统（预计 1 天）

- [ ] P1A-01 初始化 Vite 7 + React 19 + TS（strict），确认目录非空时的初始化策略
- [ ] P1A-02 接入 Tailwind 4 与 `@theme` token（§10.1 全部变量）
- [ ] P1A-03 初始化 shadcn/ui（components.json、`cn()`），按需添加首批组件
- [ ] P1A-04 配置 eslint + prettier + `npm run check`（tsc + eslint）
- [ ] P1A-05 配置 vitest（jsdom）与最小示例测试
- [ ] P1A-06 编写 `.gitignore`（node_modules / dist / .env* / *.local）
- [ ] P1A-07 字体策略：拉丁可变量字体 + 中文系统栈，验证首屏无 FOIT
- [ ] P1A-08 `AppShell` 三态导航（≥1024 侧栏 / 768–1023 图标栏 / <768 底栏）
- [ ] P1A-09 路由表 + 懒加载 + 404 + 路由守卫占位
- [ ] P1A-10 `PageHeader` 与统一页面节奏（间距/最大宽度）
- [ ] P1A-11 无障碍骨架：Skip link、`main/nav` 语义、`aria-current`
- [ ] P1A-12 响应式走查 375/768/1024/1440 并截图记录
- [ ] P1A-13 阶段提交：`phase-1a: app shell and design tokens`

**验收**：见 `PROJECT_PLAN.md` §12 Phase 1A 全部勾选。

---

## Phase 1B · 页面 UI（预计 2–3 天）

- [ ] P1B-01 `data/seed.ts` 只读 mock 数据（覆盖所有页面所需形状）
- [ ] P1B-02 图表封装 `LineTrend` / `BarSeries` / `RingGauge` / `ChartFrame`（含数据表切换）
- [ ] P1B-03 三态组件：`EmptyState` / `ErrorState` / `Loading`
- [ ] P1B-04 Dashboard 页面（含周条签名元素）
- [ ] P1B-05 Onboarding 4 步页面
- [ ] P1B-06 Profile 页面（分区块表单布局）
- [ ] P1B-07 Training Plan 页面
- [ ] P1B-08 Workout Day 页面（动作列表/组次/休息/替换入口）
- [ ] P1B-09 Nutrition 页面（目标环/三餐时间线/替换）
- [ ] P1B-10 Progress 页面（4 类图表 + 围度表）
- [ ] P1B-11 Coach 页面（对话流/快捷指令/引用卡）
- [ ] P1B-12 Settings 页面（占位逻辑）
- [ ] P1B-13 反模板自查：逐条比对 §10.2「避免」清单
- [ ] P1B-14 375px / 1440px 全页走查（无横向滚动、触控 ≥44px）
- [ ] P1B-15 阶段提交：`phase-1b: page ui with mock data`

**验收**：§12 Phase 1B 全部勾选。

---

## Phase 2A · 表单、状态与本地数据（预计 2 天）

- [ ] P2A-01 `domain/types.ts` 落地 §6.1 全部类型
- [ ] P2A-02 `domain/metrics.ts`（BMR/TDEE/BMI）+ 单测
- [ ] P2A-03 `domain/nutrition.ts`（目标与配餐）+ 单测
- [ ] P2A-04 `domain/safety.ts`（§9.1 护栏 + §9.2 信号）+ 单测
- [ ] P2A-05 `domain/planner.ts`（§7.2 算法）+ 单测
- [ ] P2A-06 `domain/validation.ts`（§7.6 校验器）+ 单测
- [ ] P2A-07 种子数据：`exercises.ts` 60+ / `foods.ts` 100+
- [ ] P2A-08 Zustand stores + persist + `schemaVersion` + migrate
- [ ] P2A-09 Onboarding 表单（RHF + Zod，逐步校验，草稿保存）
- [ ] P2A-10 Profile 编辑与重算提示
- [ ] P2A-11 规则引擎生成训练/饮食计划的最小闭环
- [ ] P2A-12 数据迁移验证（手工构造 v0 数据）
- [ ] P2A-13 阶段提交：`phase-2a: profile, domain engines and local persistence`

---

## Phase 2B · 打卡、记录与图表（预计 2 天）

- [ ] P2B-01 训练打卡：组数/重量/RPE/完成判定
- [ ] P2B-02 难度反馈与动作替换（保留原组次）
- [ ] P2B-03 训练计时器与恢复计时
- [ ] P2B-04 饮食记录：食物搜索/份量/餐次/饮水
- [ ] P2B-05 体重与围度录入 + 趋势重算
- [ ] P2B-06 周完成率、训练量、达标率聚合
- [ ] P2B-07 图表接真实数据（替换 mock）
- [ ] P2B-08 边界：跨周、跳过、补记、删除与撤销
- [ ] P2B-09 阶段提交：`phase-2b: logging, tracking and real charts`

---

## Phase 3 · AI 能力（预计 3 天）

- [ ] P3A-01 `AiProvider` 接口 + MockProvider（无 key 全站可用）
- [ ] P3A-02 `/api/ai/*` 代理（密钥不入前端包）
- [ ] P3A-03 zod schema → JSON Schema 与解析器
- [ ] P3A-04 提示词与上下文构建（脱敏、反注入）
- [ ] P3A-05 修复循环（≤2 次）+ 规则引擎降级
- [ ] P3A-06 档案分析
- [ ] P3A-07 训练计划生成与微调（过校验器）
- [ ] P3A-08 饮食计划生成与替换
- [ ] P3A-09 周复盘
- [ ] P3A-10 教练对话（SSE 流式 + 引用卡）
- [ ] P3A-11 `SAFETY_BLOCKED` 与保守模式接线
- [ ] P3A-12 20 组随机档案压测校验器
- [ ] P3A-13 阶段提交：`phase-3: ai coach with validated structured output`

---

## Phase 4 · 后端与云端（预计 3–4 天）

- [ ] P4-01 认证（Session Cookie + CSRF）
- [ ] P4-02 数据库 schema 与迁移
- [ ] P4-03 `HttpRepository` 实现并替换 Local（接口不变）
- [ ] P4-04 本地 → 云端一次性导入（幂等）
- [ ] P4-05 限流与审计
- [ ] P4-06 导出 / 注销删除
- [ ] P4-07 阶段提交：`phase-4: backend auth and sync`

---

## Phase 5 · 测试与优化（预计 2 天）

- [ ] P5-01 领域层单测补齐（重点保障 safety/nutrition/planner，行覆盖 ≥80%）
- [ ] P5-02 Playwright 主流程 × 2 视口
- [ ] P5-03 `web-design-guidelines` 全量审查并修复
- [ ] P5-04 Lighthouse 性能/可访问性达标
- [ ] P5-05 包体优化（主 chunk <300KB gzip，图表懒加载）
- [ ] P5-06 安全清单逐条复核（§9）
- [ ] P5-07 发布提交与版本号

---

## 待办：用户确认项（`PROJECT_PLAN.md` §13.2）

- [ ] 界面语言（中文 / 中英混排）
- [ ] 视觉基调（深绿+柠檬绿 / 墨底+荧光绿）
- [ ] AI 提供商与 API key 是否就绪
- [ ] 是否需要账号体系（Phase 4 范围）
- [ ] 是否需要 PWA
- [ ] 食物营养数据来源与精度

---

## 变更记录

| 日期 | 变更 |
| --- | --- |
| 2026-11-22 | 创建文档；Phase 0 完成，等待确认 |
