# Plan — digdig 搜索路由修复
> Task version: v2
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

## Version Inheritance

- prd.md:5 | revised | prd.md#Goal | 优先加载 skill，按供应商可用性选择路径。
- prd.md:14 | revised | prd.md#Requirements | 细化选择顺序。
- prd.md:15 | revised | prd.md#Requirements | 保留用户选择与更高优先级约束。
- prd.md:16 | retained | prd.md#Requirements
- prd.md:17 | retained | prd.md#Requirements
- prd.md:18 | retained | prd.md#Requirements
- prd.md:20 | revised | prd.md#Acceptance Criteria | 纳入 skill 优先和宿主结果导入。
- prd.md:21 | revised | prd.md#Acceptance Criteria | 更新搜索顺序并保留故障提示。
- prd.md:22 | retained | prd.md#Acceptance Criteria
- prd.md:28 | retained | prd.md#In Scope
- prd.md:31 | retained | prd.md#Out of Scope
- prd.md:34 | retained | prd.md#Risks / Deferred Items
- plan.md:38 | revised | plan.md#Step 1 — 修改并验证 | 按 v2 重做文档修正与验证。
- plan.md:43 | revised | plan.md#Step 1 — 修改并验证 | 对齐新策略。
- plan.md:44 | revised | plan.md#Step 1 — 修改并验证 | 重新验证。
- plan.md:45 | retained | plan.md#Step 1 — 修改并验证

## Plan Review
- Verdict: sound
- Coverage: 覆盖 skill 优先、已配置且有效的供应商优先、结果导入、隔离环境和双语文档。
- Verifiability: 检索旧规则，运行针对性验证并记录真实环境搜索结果。
- Layer ownership: 文档层解决 Agent 引导，不改 CLI 或用户配置。

## Approval
- Status: approved
- Approved by: user
- Approved at: 2026-12-25 12:16 +0800
- Approved version: v2
- Approved scope: PRD / Plan

## Steps
### Step 1 — 修改并验证
- Goal: 纠正 skill 与供应商优先级，统一搜索路由与沙箱故障指引。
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
v2 命令表测试 12 项通过，git diff --check 通过；核对 skill、SOP 和双语 README 的路由说明。

## Change Log
- 2026-12-28 reopen — retrieved achieved task `2026-12-25-digdig-search-guidance` for new work; re-approval required before core changes
- 2026-12-25 reopen — retrieved achieved task `2026-12-25-digdig-search-guidance` for new work; re-approval required before core changes
- v2: 根据用户纠正，先加载 skill，已配置且有效的供应商优先 dg，保留宿主结果导入。
- v1: 建立任务。

## Follow-ups
安装或分发更新后的 skill 不属于本次改动。

## Version History
- v1 — planning.
