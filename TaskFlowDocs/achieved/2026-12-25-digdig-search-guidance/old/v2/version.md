# Archived Version v2 — Plan — digdig 搜索路由修复
> Task: 2026-12-25-digdig-search-guidance
> Version: v2
> Status: superseded
> Archived: 2026-12-28 11:49 +0800
> Superseded by: v3
> Archive mode: file

## Change Summary
保留 v2 搜索路由和既有证据，细化疑似沙箱限网时的条件性审批重试及验收标准。

## Archived Materials
- prd.md

## Restore
Read the archived v2 core docs from a new temporary restore root. Do not overwrite the current task root.

## Inheritance Baseline

- prd.md:5 | ## Goal
- prd.md:14 | ## Requirements
- prd.md:15 | - 先加载 digdig skill；已配置的 dg 供应商确认可用且适合任务时优先通过 dg 搜索以节省上下文 token；配置不等于有效。尊重用户指定与宿主更高优先级约束。
- prd.md:16 | - 网络受限时按宿主审批机制在真实环境重试；仍失败时区分后端故障并使用允许的替代工具。
- prd.md:17 | - Windows PowerShell 执行策略阻止 dg.ps1 时使用 dg.cmd，不修改执行策略。
- prd.md:18 | - 中英文 README 和 SOP 保持一致；外部结果导入同一会话。
- prd.md:20 | ## Acceptance Criteria
- prd.md:21 | - 描述 skill 优先而非无条件 CLI 优先；有效供应商优先 dg；宿主搜索和结果导入保留；说明后端不可用、审批拒绝和 Windows 调用。
- prd.md:22 | - 检查相关文档和既有命令表测试；不修改安装在 Agent 配置目录内的 skill。
- prd.md:28 | ## In Scope
- prd.md:31 | ## Out of Scope
- prd.md:34 | ## Risks / Deferred Items
- plan.md:57 | ### Step 1 — 修改并验证 [done]
- plan.md:62 |   - [x] 修改并对齐文档。
- plan.md:63 |   - [x] 运行针对性验证。
- plan.md:64 | - Acceptance: 路由一致，审批和失败回退明确。
