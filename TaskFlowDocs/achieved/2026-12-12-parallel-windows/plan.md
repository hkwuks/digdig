# Plan — 拆分 Parallel 实际 CLI 测试
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `cli/test/integration/parallel-discovery.test.ts`、`cli/vitest.config.ts`。

## Related Tasks

- TF-20261212-38f121。

## Skills / Tools Used

- [PRD] Unaided — 在 Windows 默认全量验证中重现四次子进程累计耗时超过 5 秒；considered: root cause。
- [Plan] Unaided — 明确最小修改与验证范围；considered: work breakdown。
- [Test] Unaided — 逐用例保留真实进程，按默认全量测试验证；considered: testing strategy。

## Preconditions

基于远端 main 4c060bc，用户已确认本批范围和改法。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 运行真实 CLI 定向测试及 Windows 默认 `npm test`，同时核对保留原四项断言。
- Layer ownership: 改动仅在测试层，每条互不依赖的场景执行一个 CLI 进程。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 13:55 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 拆分 Parallel 实际 CLI 测试

- Goal: 消除完整测试因四次 CLI 启动累加而超时的问题。
- Dependencies: 用户确认。
- Files: `cli/test/integration/parallel-discovery.test.ts`。
- Implementation checklist:
  - [x] 完成约定修改。
  - [x] 记录实测结果。
- Acceptance: A1、A2 成立。
- Verification: 运行真实 CLI 定向测试及 Windows 默认 `npm test`，同时核对保留原四项断言。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

修改后检查差异，实测后提交。

## Verification / Review

- 2026-12-12 Step 1: 本地验证通过，详细结果见 Verification / Review。

- 同一 Windows 环境中变更前默认测试复现唯一失败，Parallel 聚合用例耗时 5785ms。
- 拆为 4 项，每项使用独立配置和一个真实、5 秒有界的子进程。原四种成功、缺配置及禁止场景断言保留。
- `npm run build` 通过。默认 `npm test` 87 文件、963 项通过。和 stdin 一起运行的定向测试共 9 项通过。

## Change Log

- v1：按用户已确认的范围开始。

## Follow-ups

无。

## Version History

- v1 — planning.
