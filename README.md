# FitPilot AI

私人 AI 健身教练 + 饮食管理 + 数据追踪（Web）。

当前状态：**Phase 0 规划完成，尚未开始编码。**

## 文档

- [PROJECT_PLAN.md](./PROJECT_PLAN.md) — 架构、页面、数据模型、AI 模块、API、安全边界、阶段与验收标准
- [TASKS.md](./TASKS.md) — 任务状态与当前进度

## Agent Skills

项目级 Skills 位于 `.agents/skills/`，由 `skills-lock.json` 锁定版本：

```bash
npx skills experimental_install   # 按 lock 文件恢复（需要网络）
```

## 开发命令

Phase 1A 初始化后生效：

```bash
npm run dev      # 本地开发
npm run build    # 生产构建
npm run check    # tsc + eslint
npm run test     # vitest
npm run e2e      # playwright
```
