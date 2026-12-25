# 修复 digdig 搜索路由
> Task version: v1
> Status: completed

## Goal
让 Agent 在允许的情况下优先通过 dg 搜索，并正确处理隔离环境和后端故障。

## Task Kind
- Kind: defect

## Background / Confirmed Facts
项目 skill 和研究 SOP 明确要求交互研究先调用宿主搜索，导致 dg 被降级。真实环境下 Parallel 实测搜索成功；用户更新后 SearXNG 搜索也成功（收到 44 条）；PowerShell 的脚本执行策略可能阻止 dg.ps1。

## Requirements
- 项目 skill 的触发描述和操作流程优先使用 dg，尊重用户指定与宿主更高优先级约束。
- 网络受限时按宿主审批机制在真实环境重试；仍失败时区分后端故障并使用允许的替代工具。
- Windows PowerShell 执行策略阻止 dg.ps1 时使用 dg.cmd，不修改执行策略。
- 中英文 README 和 SOP 保持一致；外部结果导入同一会话。

## Acceptance Criteria
- 文档不再要求交互搜索优先宿主工具；说明后端不可用、审批拒绝和 Windows 调用。
- 检查相关文档和既有命令表测试；不修改安装在 Agent 配置目录内的 skill。

## External Facts
- Depends on external facts: no
- Why not: 本次只修改项目内部路由约定，依据 `skills/digdig/SKILL.md` 与 `skills/digdig/references/SOP.md`；环境差异来自本机实测。

## In Scope
项目 skill、研究 SOP、中英文 README。

## Out of Scope
代码行为、已安装 skill、用户本机配置、发布。

## Risks / Deferred Items
宿主更高优先级指令可能覆盖 skill；已安装 skill 更新后才生效。

## Open Questions
无。