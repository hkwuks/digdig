# Plan — 在 CI 校验 npm 包里的 README
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `README.md`、`cli/package.json`、`.github/workflows/ci.yml`、`CONTRIBUTING.md`。

## Related Tasks

- TF-20261211-0c04b1：使用已登记原项。

## Skills / Tools Used

- [PRD] Unaided — 将审计待办落实为包内容字节比较；considered: requirements elicitation。
- [Plan] Unaided — 在现有构建里增加可独立验证的检查；considered: work breakdown。
- [Test] Unaided — 安排真实打包及陈旧文件对照；considered: testing strategy。
- 支持性核对：按 CI/CD 技能复用现有构建任务。

## Preconditions

远端 main 为 a1080b5，TaskFlow 已隔离工作区，用户已确认实现方向。

## Repository Asset Checks

- CI: uses | .github/workflows/ci.yml | 构建步骤之后打包并检查归档内 README，执行正例、错文件和缺失文件对照。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 使用真实 npm pack 及该步骤自身，分别通过和拒绝归档。
- Layer ownership: CI 读取真实压缩包验证 README，不修改 prepack 或替换它的输入。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 13:08 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 检查归档

- Goal: 让实际包的 README 偏差使 CI 失败。
- Dependencies: 已确认的方案。
- Files: `.github/workflows/ci.yml`。
- Implementation checklist:
  - [x] 构建后打包并逐字节比较归档内 README。
  - [x] 执行正确、陈旧和缺失文件对照。
- Acceptance: A1、A2。
- Verification: 用 Bash 执行 CI 片段，检查实际归档和退出码。
- Rollback: 回退本步骤提交。
- Status: done

## Checkpoints

编辑后核对差异和回归，提交任务版本检查点。

## Verification / Review

- 2026-12-12 Step 1: 从工作流提取实际 Bash 步骤进行本地验证：真实正确归档通过，含旧 README 和缺失 README 的归档均失败。正反例均为隔离 npm pack 产物。

- 从工作流提取实际 Bash 步骤进行本地验证：真实正确归档通过，含旧 README 和缺失 README 的归档均失败。正反例均为隔离 npm pack 产物。
- 检查挂在 CI 的当前 Node 24.x 构建之后；PR 和 main 触发沿用现有配置。GitHub CI 待 PR。
- 源码提交 f8d0cca。

## Change Log

- v1：记录用户确认的范围。

## Follow-ups

无。

## Version History

- v1 — planning.
