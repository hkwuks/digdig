# Plan — digdig 搜索路由修复
> Task version: v3
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers
- skills/digdig/SKILL.md；skills/digdig/references/SOP.md；README.md；README.zh-CN.md。

## Related Tasks
- TF-20261201-988b58 已完成；本任务按用户新要求调整其宿主优先选择。

## Skills / Tools Used
- [PRD] Declared `agent-skills:debugging-and-error-recovery` — purpose: 根因分析; outcome: 确认宿主优先规则; incorporated: Background / Confirmed Facts。
- [Test] Unaided — considered: testing strategy; checked: available skills; outcome: 检查既有文档测试与文档一致性。


- [Plan] Declared `skill-creator` — purpose: 精简并约束 Skill 指引；outcome: 条件触发，尊重宿主审批。

## Capability Contributions
- [PRD] `agent-skills:debugging-and-error-recovery` | prd.md#Acceptance Criteria | 验收要求消除冲突规则并覆盖实际网络限制。
- [Plan] `skill-creator` | plan.md#Step 2 — 明确沙箱网络指引 | Applied focused, conditional guidance and host-approval boundaries.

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
- plan.md:57 | retained | plan.md#Step 1 — 修改并验证
- plan.md:62 | retained | plan.md#Step 1 — 修改并验证
- plan.md:63 | retained | plan.md#Step 1 — 修改并验证
- plan.md:64 | retained | plan.md#Step 1 — 修改并验证

## Plan Review
- Verdict: sound
- Coverage: Step 1 保留 v2 已完成的路由和文档；Step 2 覆盖沙箱限制、审批重试和其他网络故障。
- Verifiability: Skill 格式校验、语义检查和 git diff --check；既有 v2 搜索证据保留。
- Layer ownership: 项目 Skill 引导，不改 CLI、已安装 Skill 或用户配置。

- Risks: 网络错误可能另有原因；不绕过拒绝审批。

## Approval
- Status: approved
- Approved by: user
- Approved at: 2026-12-28 12:00 +0800
- Approved version: v3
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

### Step 2 — 明确沙箱网络指引
- Goal: 疑似沙箱限网时按宿主权限机制申请重试，保留既有路由。
- Dependencies: 用户批准 v3；已验证禁网沙箱失败而沙箱外搜索成功。
- Files: skills/digdig/SKILL.md；仅在存在冲突时调整关联文档。
- Implementation checklist:
  - [x] 精简现有指引，避免一律升级权限。
  - [x] 检查 frontmatter、正常搜索、权限拒绝和其他网络故障处理。
- Acceptance: 不误判其他网络故障、不绕过审批；不改安装目录或用户配置。
- Verification: Skill Creator 格式校验、语义核查、git diff --check。
- Rollback: 恢复本步骤涉及的项目文件。
- Status: done

## Checkpoints
修改完成后检查文档一致性；遵循 CONTRIBUTING.md 的独立分支与可复现验证要求，并遵守 CODE_STYLE.md 和 LICENSE。

## Verification / Review

- 2026-12-28 Step 2: Skill validator, semantic checks, and git diff --check passed.
v2 命令表测试 12 项通过，git diff --check 通过；核对 skill、SOP 和双语 README 的路由说明。

- v3: `quick_validate.py skills/digdig`（torch 环境的 PyYAML）通过；条件重试、误判、拒绝审批、用户指定供应商和正常路由的语义核查均通过；`git diff --check` 通过。默认 Python 缺少 PyYAML，未安装依赖。

- 2026-12-28 release preparation: build and type check passed; full Vitest with 2 workers: 87 files / 985 tests passed. Initial default-concurrency run: 3 timeouts / 982 passed; targeted rerun: 3 files / 60 passed. Skill Creator validator and git diff --check passed.

## Change Log
- v3: Clarify conditional network-permission retry and preserve existing routing.
- 2026-12-28 reopen — retrieved achieved task `2026-12-25-digdig-search-guidance` for new work; re-approval required before core changes
- 2026-12-25 reopen — retrieved achieved task `2026-12-25-digdig-search-guidance` for new work; re-approval required before core changes
- v2: 根据用户纠正，先加载 skill，已配置且有效的供应商优先 dg，保留宿主结果导入。
- v1: 建立任务。

## Follow-ups
安装或分发更新后的 skill 不属于本次改动。

## Version History
- v1 — planning.
