# Plan — 将 GitHub Actions 固定到 Node 24 版本
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `.github/workflows/ci.yml`、`.github/workflows/publish.yml`、`RELEASE.md`。
- `actions/checkout` v7.0.1 的 action.yml 与 `actions/setup-node` v7.1.0 的 action.yml 定义了 Node 24 运行时。

## Related Tasks

- TF-20261212-67f65d。

## Skills / Tools Used

- [PRD] Unaided — 按 CI 的弃用提示和官方 action.yml 确定目标版本；considered: requirements elicitation。
- [Plan] Unaided — 明确最小修改与验证范围；considered: work breakdown。
- [Test] Unaided — 以 actionlint 和配置差异确认 CI 与发布边界；considered: testing strategy。

## Preconditions

基于远端 main bc79b63，用户已确认本批范围和改法。

## Repository Asset Checks

- CI: uses | .github/workflows/ci.yml | 原矩阵、打包检查和缓存配置，actionlint，待 PR 验证实际运行。
发布工作流同样通过 actionlint 核对 tag 触发、版本检查、OIDC 权限和发布命令。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 执行 actionlint，核对两条完整 SHA、CI 矩阵与缓存、发布触发条件、OIDC 权限和发布步骤。后续 PR 验证普通 CI。
- Layer ownership: 变更限定在 workflows 的 Actions 引用和发布缓存参数。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 14:31 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 将 GitHub Actions 固定到 Node 24 版本

- Goal: 让 CI 和发布所用的 checkout、setup-node 自带 Node 24 运行时。
- Dependencies: 用户确认。
- Files: `.github/workflows/ci.yml`、`.github/workflows/publish.yml`。
- Implementation checklist:
  - [x] 完成约定修改。
  - [x] 记录实测结果。
- Acceptance: A1、A2 成立。
- Verification: 执行 actionlint，核对两条完整 SHA、CI 矩阵与缓存、发布触发条件、OIDC 权限和发布步骤。后续 PR 验证普通 CI。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

修改后检查差异，实测后提交。

## Verification / Review

- 2026-12-12 Step 1: 本地验证结果见 Verification / Review。

- 官方 tag 对应 checkout 3d3c42e5aac5ba805825da76410c181273ba90b1（v7.0.1）和 setup-node 949feb2413d6458794dcd2491c4babbbce0c15c1（v7.1.0），双方 action.yml 使用 Node 24。
- 验证官方 actionlint v1.7.12 Windows x64 归档 SHA-256 后运行，CI 与发布两个工作流均通过。
- `git diff --check` 通过。对照差异，CI 的触发器、矩阵、依赖缓存和打包检查没变；发布仍沿用 tag、版本校验和 OIDC，显式禁止自动 npm 缓存。
- GitHub CI 待草稿 PR；本次未触发真实发布。提交 d5c1d24。

## Change Log

- v1：按用户已确认的范围开始。

## Follow-ups

无。

## Version History

- v1 — planning.
