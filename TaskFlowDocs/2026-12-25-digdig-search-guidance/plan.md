# Plan — digdig 搜索路由修复
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers
- skills/digdig/SKILL.md；skills/digdig/references/SOP.md；README.md；README.zh-CN.md。

## Related Tasks
- TF-20261201-988b58 已完成；本任务按用户新要求调整其宿主优先选择。

## Skills / Tools Used
- [PRD] Declared `agent-skills:debugging-and-error-recovery` — purpose: 根因分析; outcome: 确认宿主优先规则; incorporated: Background / Confirmed Facts。
- [Plan] Unaided — considered: work breakdown; checked: available skills; outcome: 本次为单步文档修复。
- [Test] Unaided — considered: testing strategy; checked: available skills; outcome: 检查既有文档测试与文档一致性。

## Capability Contributions
- [PRD] `agent-skills:debugging-and-error-recovery` | prd.md#Acceptance Criteria | 验收要求消除冲突规则并覆盖实际网络限制。

## Preconditions
保留主工作区未提交的其他改动。

## Plan Review
- Verdict: sound
- Coverage: 覆盖触发、搜索路由、隔离环境、PowerShell 和双语文档。
- Verifiability: 检索旧规则，运行针对性验证并记录真实环境搜索结果。
- Layer ownership: 文档层解决 Agent 引导，不改 CLI 或用户配置。

## Approval
- Status: approved
- Approved by: user
- Approved at: 2026-12-25 11:39 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps
### Step 1 — 修改并验证
- Goal: 统一搜索路由与沙箱故障指引。
- Dependencies: 已验证真实环境调用。
- Files: skill、SOP、两份 README。
- Implementation checklist:
  - [x] 修改并对齐文档。
  - [x] 运行针对性验证。
- Acceptance: 路由一致，审批和失败回退明确。
- Verification: 检索文档并运行相关测试。
- Rollback: 恢复本任务涉及的文档改动。
- Status: done

## Checkpoints
修改完成后检查文档一致性。

## Verification / Review
命令表测试 12 项通过；git diff --check 通过；旧宿主优先语句未检出。真实环境 Parallel 和 SearXNG 各返回一条结果；SearXNG 在沙箱内搜索也成功。

## Change Log
- 2026-12-25 reopen — retrieved achieved task `2026-12-25-digdig-search-guidance` for new work; re-approval required before core changes
- v1: 建立任务。

## Follow-ups
安装或分发更新后的 skill 不属于本次改动。

## Version History
- v1 — planning.
