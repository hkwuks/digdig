# Plan — 更新网页提取运行时依赖
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `cli/package.json`、`cli/package-lock.json`、提取器与回归测试。

## Related Tasks

- TF-20261212-f160f2。

## Skills / Tools Used

- [PRD] Unaided — 核对当前锁文件和 npm 审计，再比较隔离升级结果；considered: requirements elicitation。
- [Plan] Unaided — 明确最小修改与验证范围；considered: work breakdown。
- [Test] Unaided — 以运行时审计、锁文件差异和现有提取回归为准；considered: testing strategy。

## Preconditions

基于远端 main 4c060bc，用户已确认本批范围和改法。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 运行 `npm audit --omit=dev`、构建、提取定向回归与全量测试。
- Layer ownership: 只修正运行时依赖树，测试与审计读取真实锁文件和安装产物。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 13:55 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 更新网页提取运行时依赖

- Goal: 消除当前 `linkedom` 分支的运行时审计记录。
- Dependencies: 用户确认。
- Files: `cli/package.json`、`cli/package-lock.json`。
- Implementation checklist:
  - [x] 完成约定修改。
  - [x] 记录实测结果。
- Acceptance: A1、A2 成立。
- Verification: 运行 `npm audit --omit=dev`、构建、提取定向回归与全量测试。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

修改后检查差异，实测后提交。

## Verification / Review

- 2026-12-12 Step 1: 本地验证通过，详细结果见 Verification / Review。

- 重新 npm ci 后运行 `npm audit --omit=dev`，运行时审计从 3 项中危归零。
- 锁文件变化限于 linkedom 和其运行时传递依赖。`npm ls linkedom css-select css-what` 证实 0.18.15、7.0.0、8.1.0，Defuddle 复用同一份 linkedom。
- `npm run build` 通过。Windows `npm test -- --testTimeout=15000` 87 文件、960 项通过。默认 5 秒问题由另一独立分支处理。

## Change Log

- v1：按用户已确认的范围开始。

## Follow-ups

无。

## Version History

- v1 — planning.
