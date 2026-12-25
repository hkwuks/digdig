# Archived Version v1 — Plan — digdig 搜索路由修复
> Task: 2026-12-25-digdig-search-guidance
> Version: v1
> Status: superseded
> Archived: 2026-12-25 12:11 +0800
> Superseded by: v2
> Archive mode: file

## Change Summary
(Agent: summarize what changed between v1 and v2.)

## Archived Materials
- prd.md

## Restore
Read the archived v1 core docs from a new temporary restore root. Do not overwrite the current task root.

## Inheritance Baseline

- prd.md:5 | ## Goal
- prd.md:14 | ## Requirements
- prd.md:15 | - 项目 skill 的触发描述和操作流程优先使用 dg，尊重用户指定与宿主更高优先级约束。
- prd.md:16 | - 网络受限时按宿主审批机制在真实环境重试；仍失败时区分后端故障并使用允许的替代工具。
- prd.md:17 | - Windows PowerShell 执行策略阻止 dg.ps1 时使用 dg.cmd，不修改执行策略。
- prd.md:18 | - 中英文 README 和 SOP 保持一致；外部结果导入同一会话。
- prd.md:20 | ## Acceptance Criteria
- prd.md:21 | - 文档不再要求交互搜索优先宿主工具；说明后端不可用、审批拒绝和 Windows 调用。
- prd.md:22 | - 检查相关文档和既有命令表测试；不修改安装在 Agent 配置目录内的 skill。
- prd.md:28 | ## In Scope
- prd.md:31 | ## Out of Scope
- prd.md:34 | ## Risks / Deferred Items
- plan.md:38 | ### Step 1 — 修改并验证 [done]
- plan.md:43 |   - [x] 修改并对齐文档。
- plan.md:44 |   - [x] 运行针对性验证。
- plan.md:45 | - Acceptance: 路由一致，审批和失败回退明确。
