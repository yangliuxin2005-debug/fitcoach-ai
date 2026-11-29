# TASKS · FitPilot AI

> 任务状态表，与 `PROJECT_PLAN.md` §11/§12 一一对应。
> 状态：`[ ]` 未开始 · `[~]` 进行中 · `[x]` 完成 · `[!]` 阻塞
> 规则：一个阶段全部完成后才把该阶段标为完成；不允许把未验证的任务标 `[x]`。

---

## 当前状态

| 项 | 值 |
| --- | --- |
| 当前阶段 | **Phase 3B 完成（AI 个性化训练规划），等待验收** |
| 上一阶段 | Phase 3A.2 多轮记忆与个人数据上下文 |
| 下一阶段 | 待定：AI 复盘执行反馈 / 流式输出 / 会话持久化 |
| 最近更新 | 2026-11-29 |
| 阻塞项 | 无 |
| 回滚点 | git tag `pre-phase-2b`（4ab39d0）；Phase 2C 起点 `2583626`；Phase 3A 起点 `855b468`；Phase 3A.2 起点 `9cee407`；Phase 3B 起点 `b8011b3` |

---

## Phase 0 · 项目规划

- [x] 检查工作区（无应用代码、空 git 仓库、缺 `.gitignore`）
- [x] 核查 4 个 Skills 是否安装并可用
- [x] 检查工具链（Node 22.22.2 / npm 10.9.7 / Python 3.13.15）
- [x] 用 `ui-ux-pro-max` 采集设计依据并记录偏离原因
- [x] 输出 `PROJECT_PLAN.md`
- [x] 输出 `TASKS.md`
- [x] 用户确认规划（2026-11-22，进入 Phase 1）

---

## Phase 1A · 工程与设计系统

- [x] P1A-01 初始化 Vite 8 + React 19 + TS 6（strict），`@/*` 路径别名
- [x] P1A-02 接入 Tailwind 4 与 `@theme` token（颜色/圆角/字体/阴影）
- [x] P1A-03 组件基座：Button / Badge / Progress / Panel / Field / Dialog / SegmentedControl / ToggleChip（Radix Dialog + CVA，未跑 shadcn CLI）
- [x] P1A-04 配置 eslint 9 flat config + `npm run check`（tsc + eslint，0 error 0 warning）
- [x] P1A-05 配置 Playwright（复用本机 Edge，不额外下载浏览器）+ 3 套检查脚本
- [x] P1A-06 `.gitignore`（含 `.claude/`、`__pycache__`）
- [x] P1A-07 字体策略：Instrument Sans Variable（自托管）+ 中文系统栈，CJK 不加载字体包
- [x] P1A-08 `AppShell` 三态导航（≥1024 侧栏 / 768–1023 图标栏 / <768 底栏 + 顶栏）
- [x] P1A-09 路由表 + 懒加载 + 404
- [x] P1A-10 `PageHeader` 与统一页面节奏（1240px / 4-6-8-10 间距）
- [x] P1A-11 无障碍骨架：Skip link、`main/nav` 语义、`aria-current`
- [x] P1A-12 响应式走查 375 / 834 / 1440 并截图
- [x] P1A-13 阶段提交

**验收**：§12 Phase 1A 全部勾选（见下方「Phase 1 验收结果」）。

---

## Phase 1B · 页面 UI

- [x] P1B-01 `src/mocks/*` 只读演示数据（profile / plan / exercises / nutrition / progress / coach + selectors）
- [x] P1B-02 图表封装 `Sparkline` / `ChartFrame` / `WeightChart` / `VolumeChart`（含数据表切换）
- [~] P1B-03 三态组件：有 Loading（Suspense fallback）；EmptyState / ErrorState 未单独抽象 → 推迟到 Phase 2（真实空数据出现时再抽）
- [x] P1B-04 Dashboard（周条签名元素 + 今日训练 + 目标 + 饮食 + 执行/教练提示）
- [-] P1B-05 Onboarding 4 步页面 → **移出 Phase 1**，与 Phase 2A 表单/持久化一起做
- [x] P1B-06 Profile 页面（分区块表单 + 实时摘要 + 校验 + 保存态）
- [x] P1B-07 Training Plan 页面（本周列表 + 肌群容量 + 周期信息）
- [x] P1B-08 Workout Day 页面（动作清单 / 打卡 / 动作详情 / 替换 / 完成反馈）
- [x] P1B-09 Nutrition 页面（目标推导 / 餐单 / 记录切换 / 换一餐）
- [x] P1B-10 Progress 页面（体重折线 + 7 日均线 / 容量柱 / 执行率 / 体围表 / 范围切换）
- [x] P1B-11 Coach 页面（对话流 / 快捷问句 / 引用卡 / 安全回复 / 上下文面板）
- [-] P1B-12 Settings 页面 → 推迟（Phase 1 需求未包含）
- [x] P1B-13 反模板自查：无等大卡片阵列、无全大写 eyebrow、无 `→` 后缀链接
- [x] P1B-14 375 / 834 / 1440 全页走查（0 横向溢出）
- [x] P1B-15 阶段提交

---

## Phase 1 · 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过，0 error / 0 warning |
| 生产构建 | `npm run build` | 通过，首屏 JS gzip 101.6 kB，Progress 页懒加载 gzip 127.2 kB |
| 路由/溢出/控制台 | `npm run test:smoke` | 8 路由 × 3 视口全部 PASS，0 溢出、0 报错 |
| 交互 | `npm run test:ui` | 21/21 断言通过 |
| 无障碍 | `npm run test:a11y` | axe WCAG 2.1 A/AA，7 路由 × 2 视口 14/14 无违规 |

---

## Phase 2.1 · 训练打卡系统（2026-11-25 完成）

- [x] C-01 领域模型 `domain/training.ts`：日期键、月网格、统计、增删改规则（纯函数）
- [x] C-02 单元测试 15 条（闰年 2 月、跨年、同日多场、未来拦截、重复导入、权限）
- [x] C-03 Zustand + persist store（`fitpilot:training`，schemaVersion 1，migrate）
- [x] C-04 训练页双视图 Tabs（`?view=calendar`，键盘可切换）
- [x] C-05 月历组件：周一起始、上下月补位、今日荧光绿环、已完成深绿色
- [x] C-06 打卡弹窗：快速打卡 / 完整填写 / 编辑 / 取消（二次确认）
- [x] C-07 月度统计面板 + 图例（天数 / 次数 / 目标进度）
- [x] C-08 训练日联动：完成自动打卡、撤销、同源状态、防重复
- [x] C-09 Dashboard 月度摘要 + 日历入口
- [x] C-10 周视图/训练计划状态改为由记录派生（新增「未完成」态）
- [x] C-11 Toast 反馈（aria-live）
- [x] C-12 E2E 33 条断言（打卡/取消/刷新持久化/跨月/跨年/联动/375px）
- [x] C-13 回归：Phase 1 的 21 条交互断言 + smoke + a11y 全部通过

### Phase 2.1 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过，0 error / 0 warning |
| 生产构建 | `npm run build` | 通过，首屏 102.2 kB gzip |
| 领域单测 | `npm run test:unit` | 15/15 |
| 打卡 E2E | `npm run test:checkin` | 33/33 |
| Phase 1 交互回归 | `npm run test:ui` | 21/21 |
| 路由/溢出/控制台 | `npm run test:smoke` | 10 路由 × 3 视口 0 问题 |
| 无障碍 | `npm run test:a11y` | 8 路由 × 2 视口 16/16 无违规 |

---

## Phase 2.2 · 打卡系统定点审计：workoutId 唯一性（2026-11-25 完成）

- [x] A-01 审计 `domain/training.ts` / `stores/trainingStore.ts` / `WorkoutDayPage.tsx` 的 id 构造、去重与撤销路径
- [x] A-02 确认 id 为实例级（`plan-<date>-<slot>`），修复前 5 个验收场景已全部通过
- [x] A-03 收敛 id 构造到领域层 `makeWorkoutId(date, dayIndex)`
- [x] A-04 撤销改为按 workoutId 全局定位（消除「全局去重 + 按日期删除」的不一致）
- [x] A-05 单元测试 +6（共 21）
- [x] A-06 E2E +7（时钟固定 11-25 / 12-02，共 40）
- [x] A-07 全量回归

### Phase 2.2 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过，0 error / 0 warning |
| 生产构建 | `npm run build` | 通过 |
| 领域单测 | `npm run test:unit` | 21/21 |
| 打卡 E2E | `npm run test:checkin` | 40/40 |
| Phase 1 交互回归 | `npm run test:ui` | 21/21 |
| 路由/溢出/控制台 | `npm run test:smoke` | 10 路由 × 3 视口 0 问题 |
| 无障碍 | `npm run test:a11y` | 16/16 无违规 |

---

## Phase 2B.1 · 个人档案与持久化基础（2026-11-25 完成）

- [x] B1-01 检查现有代码与存储键，打标签 `pre-phase-2b` 作为回滚点
- [x] B1-02 `domain/profile.ts`：档案模型、校验、BMI、营养目标估算（纯函数）
- [x] B1-03 `lib/storage`：localStorage 不可用降级、配额异常、损坏数据隔离备份、hydration hook
- [x] B1-04 `stores/profileStore.ts`：`fitpilot:profile`，schemaVersion 1，sanitize + migrate
- [x] B1-05 Profile 页接 store：校验、保存 Toast、未保存提示、清空二次确认
- [x] B1-06 体重从档案中移除（改由身体数据派生），补 活动水平 / 饮食预算 / 性别可略过
- [x] B1-07 侧栏与移动端头像改读 store（空档案显示「未设置档案」）
- [x] B1-08 单测 +12（共 33），E2E `test:profile` 14 条
- [x] B1-09 验证：清空档案不影响 `fitpilot:training`

| 检查 | 结果 |
| --- | --- |
| `npm run check` | 通过 |
| `npm run test:unit` | 33/33 |
| `npm run test:profile` | 14/14 |
| `npm run test:ui` | 22/22 |
| `npm run test:checkin` | 40/40 |
| smoke / a11y | 通过 / 16 组无违规 |

---

## Phase 2B.2 · 身体数据中心（2026-11-25 完成）

- [x] B2-01 `domain/dateKey.ts` 抽取本地日期工具（training 改为再导出，不破坏现有 import）
- [x] B2-02 `domain/bodyMetrics.ts`：记录模型、校验、同日多次测量口径、7/30/90/全部筛选、7 日均线、围度差值
- [x] B2-03 `stores/bodyMetricsStore.ts`：`fitpilot:metrics` v1 + sanitize/migrate
- [x] B2-04 `MetricEntryDialog`：新增 / 编辑 / 删除（二次确认），日期不可未来
- [x] B2-05 Progress 页改为真实数据：KPI、趋势图、每周训练时长、完成率、围度表、最近记录
- [x] B2-06 仪表盘与档案页的体重改为从身体数据派生（档案不再存第二份体重）
- [x] B2-07 空态：无数据不画曲线、不显示虚假体重
- [x] B2-08 单测 +16（共 49），E2E `test:metrics` 15 条

| 检查 | 结果 |
| --- | --- |
| `npm run check` | 通过 |
| `npm run test:unit` | 49/49 |
| `npm run test:metrics` | 15/15 |
| `npm run test:profile` | 14/14 |
| `npm run test:checkin` | 40/40 |
| `npm run test:ui` | 22/22 |
| smoke / a11y | 通过 / 16 组无违规 |

---

## Phase 3B · AI 个性化训练规划（2026-11-29 完成）

- [x] C-01 `server/workoutRecommendation.cjs`：固定 system prompt + Zod Schema + JSON 解析（含代码块）
- [x] C-02 `POST /api/ai/workout-plan`：复用请求校验，只返回建议，不返回可执行计划
- [x] C-03 `domain/aiWorkoutPlan.ts`：建议运行时校验、参数差异、临时档案、保存前安全检查
- [x] C-04 `AiPlanDialog`：需求描述 + 快捷描述 + 数据授权 + AI 建议评审 + 参数选择 + 规则引擎预览
- [x] C-05 `PlanPreviewDialog` 新增 `insight` 槽位，复用同一套计划预览
- [x] C-06 训练页入口（空状态 + 当前计划）；Coach 页入口 + 意图识别 CTA
- [x] C-07 规则引擎仍是唯一计划生成器；保存前检查动作/器材/限制/时长/组数/实例 ID
- [x] C-08 确认后才写 Profile（仅采用推荐参数时）与 workoutPlanStore；取消/失败不改任何 Store
- [x] C-09 版本管理沿用 Phase 2C：已有计划时新版本默认下周一，历史保留
- [x] C-10 测试：单测 +20（143）、`test:server` 34、`test:aiplan` 42

### Phase 3B 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过 |
| 生产构建 | `npm run build` | 通过 |
| 领域单测 | `npm run test:unit` | **143/143** |
| Node API | `npm run test:server` | 34/34 |
| AI 训练规划 | `npm run test:aiplan` | 42/42 |
| 教练页 | `npm run test:coach` | 52/52 |
| plan / checkin / profile / metrics / nutrition / backup / persistence | 对应脚本 | 18 / 40 / 14 / 15 / 18 / 19 / 8 |
| Phase 1 回归 | `npm run test:ui` | 22/22 |
| 路由/溢出/控制台 | `npm run test:smoke` | 0 问题 |
| 无障碍 | `npm run test:a11y` | 无违规 |

---

## Phase 3A.2 · 多轮记忆与个人数据上下文（2026-11-28 完成）

- [x] B-01 `domain/chatHistory.ts`：最近 10 轮裁剪、角色白名单、单条/总长限制、排除当前问题
- [x] B-02 `aiClient.sendToAI` 支持 `history / context / contextCategories`，旧调用保持兼容
- [x] B-03 `server/validation.cjs`：历史与上下文校验、字段类型/范围、类别一致性、体积限制
- [x] B-04 `server/index.cjs`：system prompt 由服务端构造，历史按角色拼接，禁止客户端 system
- [x] B-05 `domain/aiContext.ts`：五类白名单上下文 + 发送前摘要，不含姓名/备注/食物明细
- [x] B-06 `stores/coachPrefsStore.ts`：`fitpilot:coach`，默认会话内有效，主动「记住」才持久化
- [x] B-07 Coach 页：授权弹窗、首次说明、逐项开关、状态栏、发送前预览、清空会话、每轮数据标识
- [x] B-08 撤销授权后立即停止附带；失败重试只沿用仍被授权的类别
- [x] B-09 Origin 白名单与 64kb 请求体限制；Node 日志不含用户内容
- [x] B-10 单测 +27（共 123）、`test:server` 22 条、`test:coach` 52 条

### Phase 3A.2 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过 |
| 生产构建 | `npm run build` | 通过 |
| 领域单测 | `npm run test:unit` | **123/123** |
| Node API 校验 | `npm run test:server` | 22/22 |
| 教练页 E2E | `npm run test:coach` | 52/52 |
| Phase 1 回归 | `npm run test:ui` | 22/22 |
| plan / checkin / profile / metrics / nutrition / backup / persistence | 对应脚本 | 18 / 40 / 14 / 15 / 18 / 19 / 8 |
| 路由/溢出/控制台 | `npm run test:smoke` | 0 问题 |
| 无障碍 | `npm run test:a11y` | 无违规 |

---

## Phase 3A · 教练接入本地 Node API（2026-11-28 完成）

- [x] A-01 `src/services/aiClient.ts`：唯一出口，70s 超时 + 错误分类 + 响应校验，不接触 Key
- [x] A-02 Coach 页接入真实请求，保留原有气泡 / 快捷问题 / 移动端布局
- [x] A-03 加载状态（`aria-busy`）、请求中禁止重复提交、失败气泡 + 重试
- [x] A-04 健康检查状态：已连接 / 未配置 Key / 未连接，并提示 `npm run server`
- [x] A-05 移除假的教练对话历史与「模拟回复」文案，空态明确说明本轮不读取数据
- [x] A-06 `server/.env.example` + `npm run server` 脚本 + README 双终端说明
- [x] A-07 Mock Provider E2E `test:coach` 26 条；`test:ui` 教练步骤改为拦截真实接口
- [x] A-08 无 API Key 进入前端：检查 React 源码与构建产物

### Phase 3A 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过 |
| 生产构建 | `npm run build` | 通过 |
| 教练接入 | `npm run test:coach` | 26/26 |
| Phase 1 回归 | `npm run test:ui` | 22/22 |
| 领域单测 | `npm run test:unit` | 96/96 |
| 其余功能套件 | plan / checkin / profile / metrics / nutrition / backup / persistence | 全绿 |
| 路由/溢出/控制台 | `npm run test:smoke` | 0 问题 |
| 无障碍 | `npm run test:a11y` | 无违规 |

---

## Phase 2C · 动态训练计划引擎（2026-11-25 完成）

- [x] C-01 `domain/exerciseCatalog.ts`：46 个动作的结构化动作库（部位/器材/难度/目标/限制/替换）
- [x] C-02 `domain/workoutPlan.ts`：规则引擎（2–6 天分化、目标处方、器材与限制过滤、时间预算）
- [x] C-03 `domain/workoutSchedule.ts`：按日期解析生效计划、本周视图、完成率与月度统计
- [x] C-04 `stores/workoutPlanStore.ts`：`fitpilot:workout-plans` v1 + 版本历史 + 迁移
- [x] C-05 训练页改造：空状态 → 预览 → 确认启用；当前计划、计划容量、历史版本
- [x] C-06 档案条件变化提示「是否重新生成」，默认从下周一生效，可勾选立即生效
- [x] C-07 Dashboard / Progress 改用真实计划分母（应完成 = 已到期训练日）
- [x] C-08 手动运动记录不再冒充计划完成（按 workoutId 精确匹配）
- [x] C-09 训练日页面兼容：继续使用 makeWorkoutId，打卡/撤销/日历逻辑未改动
- [x] C-10 JSON 备份兼容：新增 `workoutPlans` 分区，旧备份不覆盖现有计划
- [x] C-11 单测 +27（共 96），E2E `test:plan` 18 条

### Phase 2C 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过 |
| 生产构建 | `npm run build` | 通过 |
| 领域单测 | `npm run test:unit` | **96/96** |
| 训练计划 | `npm run test:plan` | 18/18 |
| 训练打卡 | `npm run test:checkin` | 40/40 |
| 档案 | `npm run test:profile` | 14/14 |
| 身体数据 | `npm run test:metrics` | 15/15 |
| 饮食 | `npm run test:nutrition` | 18/18 |
| 备份 | `npm run test:backup` | 19/19 |
| 持久化容错 | `npm run test:persistence` | 8/8 |
| Phase 1 回归 | `npm run test:ui` | 22/22 |
| 路由/溢出/控制台 | `npm run test:smoke` | 0 问题 |
| 无障碍 | `npm run test:a11y` | 16/16 无违规 |

---

## Phase 2B.3 · 饮食管理（2026-11-25 完成）

- [x] B3-01 `domain/nutrition.ts`：餐次/食物/目标模型、校验、汇总、饮水
- [x] B3-02 `stores/nutritionStore.ts`：`fitpilot:nutrition` v1 + sanitize/migrate
- [x] B3-03 `FoodDialog`：添加 / 编辑 / 删除（二次确认）
- [x] B3-04 Nutrition 页接真实数据：日期切换、四餐、目标（建议值/自定义）、饮水、完成度
- [x] B3-05 无目标时不显示虚假完成度，提供「按档案估算 / 手动设置」
- [x] B3-06 Dashboard 饮食与饮水改为真实数据，空态引导
- [x] B3-07 单测 +13（共 62），E2E `test:nutrition` 18 条

## Phase 2B.4 · 数据导出与恢复（2026-11-25 完成）

- [x] B4-01 `domain/backup.ts`：数据包 schema、构建、严格校验、摘要
- [x] B4-02 训练记录整表替换 `replace()`（带结构清洗，不重复不丢失）
- [x] B4-03 Profile 页新增「数据管理」：导出 JSON / 导入 JSON
- [x] B4-04 导入前展示摘要 + 建议先备份 + 明示覆盖
- [x] B4-05 事务式恢复：先校验全量，通过后才写入四个 store
- [x] B4-06 非法文件 / 高版本数据明确拒绝且不改动现有数据
- [x] B4-07 单测 +7（共 69），E2E `test:backup` 17 条 + `test:persistence` 8 条

### Phase 2B 验收结果（真实运行）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 + lint | `npm run check` | 通过，0 error / 0 warning |
| 生产构建 | `npm run build` | 通过 |
| 领域单测 | `npm run test:unit` | **69/69** |
| 档案 | `npm run test:profile` | 14/14 |
| 身体数据 | `npm run test:metrics` | 15/15 |
| 饮食 | `npm run test:nutrition` | 18/18 |
| 训练打卡 | `npm run test:checkin` | 40/40 |
| 导出/导入 | `npm run test:backup` | 17/17 |
| 持久化容错 | `npm run test:persistence` | 8/8 |
| Phase 1 回归 | `npm run test:ui` | 22/22 |
| 路由/溢出/控制台 | `npm run test:smoke` | 10 路由 × 3 视口 0 问题 |
| 无障碍 | `npm run test:a11y` | 16/16 无违规 |

---

## Phase 2A · 表单、状态与本地数据（下一步）

- [ ] P2A-01 `domain/types.ts` 落地正式领域类型（替换 `mocks/types.ts`）
- [ ] P2A-02 `domain/metrics.ts`（BMR/TDEE/BMI）+ 单测
- [ ] P2A-03 `domain/nutrition.ts`（目标与配餐）+ 单测
- [ ] P2A-04 `domain/safety.ts`（护栏 + 保守模式）+ 单测
- [ ] P2A-05 `domain/planner.ts`（分化/容量/强度）+ 单测
- [ ] P2A-06 `domain/validation.ts`（落库前校验器）+ 单测
- [ ] P2A-07 种子数据：`exercises.ts` 60+ / `foods.ts` 100+
- [ ] P2A-08 Zustand stores + persist + `schemaVersion` + migrate
- [ ] P2A-09 Onboarding 4 步（RHF + Zod）
- [ ] P2A-10 Profile 表单接真实 store（替换页面内 state）
- [ ] P2A-11 规则引擎生成训练/饮食计划的最小闭环
- [ ] P2A-12 迁移验证（手工构造 v0 数据）
- [ ] P2A-13 阶段提交

---

## Phase 2B 及之后

见 `PROJECT_PLAN.md` §11（Phase 2B 打卡与图表、Phase 3 AI、Phase 4 后端、Phase 5 测试优化）。本文件在进入对应阶段时展开为可勾选任务。

---

## 待确认

- [x] 界面语言：全中文
- [x] 视觉基调：深墨绿 + 柠檬绿高亮（按 brief）
- [ ] AI 提供商与 key（影响 Phase 3）
- [ ] 是否做账号体系（影响 Phase 4 范围）
- [ ] 是否 PWA
- [ ] 食物营养数据来源

---

## 变更记录

| 日期 | 变更 |
| --- | --- |
| 2026-11-22 | 创建文档；Phase 0 完成 |
| 2026-11-22 | Phase 1 完成：7 页 + 设计系统 + Mock + 3 套检查脚本；Onboarding/Settings 推迟 |
| 2026-11-25 | Phase 2.1 完成：训练打卡系统（日历 + 持久化 + 训练日联动 + Dashboard 摘要） |
| 2026-11-25 | Phase 2.2 完成：workoutId 唯一性定点审计，收敛 id 构造与撤销语义 |
| 2026-11-25 | Phase 2B.1 完成：档案 store + 统一存储基础设施 |
| 2026-11-25 | Phase 2B.2 完成：身体数据中心 + 真实数据进展页 |
| 2026-11-25 | Phase 2B.3 完成：饮食 store + 真实饮食页 |
| 2026-11-25 | Phase 2B.4 完成：数据导出/导入（事务式恢复）+ 持久化容错测试 |
| 2026-11-25 | Phase 2C 完成：规则驱动训练计划引擎 + 计划版本管理 + 完成率真实分母 |
| 2026-11-28 | Phase 3A 完成：教练页接入本地 Node API（DeepSeek），含错误/加载/重试与 Mock Provider 测试 |
| 2026-11-28 | Phase 3A.2 完成：多轮会话记忆 + 五类数据逐项授权 + 发送前预览 |
| 2026-11-29 | Phase 3B 完成：AI 训练建议 + 规则引擎生成 + 参数确认 + 保存前安全检查 |
