# Plan — 会话批量提取跳过不可重试结果
> Task version: v1
> Status: completed

No spec required — 调整会话候选筛选规则，沿用现有逐页错误字段和接口。

## Reference Pointers

- `cli/src/deep/session.ts`、`cli/src/commands/extract.ts`、`cli/test/unit/commands/extract.test.ts`。
- `CONTRIBUTING.md` 与 `CODE_STYLE.md`，检查 TypeScript 构建、回归及全量测试。

## Related Tasks

- 继 PR #98 与 TF-20261212-935e40；上一任务的 v1 提供回执和失败元数据，本任务使用元数据做会话筛选。
- 当前 Todo 为 TF-20261212-6de0ae。

## Skills / Tools Used

- [PRD] Declared `debugging-and-error-recovery` — 在 SQLite 会话重现重复提取，追踪失败记录与待提取筛选。
- [Plan] Unaided — 明确最小修改与验证范围；considered: work breakdown。
- [Test] Declared `test-driven-development` — 同一会话中的第二次提取观察实际 URL，再查显式重试。

## Capability Contributions

- [PRD] `debugging-and-error-recovery` | prd.md#Requirements | 根据实际失败记录，把修复落到会话候选筛选。
- [Test] `test-driven-development` | plan.md#Step 1 — 会话批量提取跳过不可重试结果 | 用持久化会话、失败标志和下一轮实际调用判定回归。

## Preconditions

基于远端 main 21f494e，用户已确认本批范围和改法。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 在同一真实 SQLite 会话模拟不可重试与暂时性结果，观察第二次实际送入批量提取的 URL；验证全排除回执和显式重新提取，先红后绿。最后构建及运行全量测试。
- Layer ownership: 会话层维护自动候选资格，提取命令现有显式列表独立走指定 URL，无需调整回执或存储格式。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 15:25 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 会话批量提取跳过不可重试结果

- Goal: 让同一个会话的自动批量提取遵守已记录的逐页重试提示。
- Dependencies: 用户确认。
- Files: `cli/src/deep/session.ts` 的待提取筛选与 `cli/test/unit/commands/extract.test.ts` 的回归用例。
- Implementation checklist:
  - [x] 完成约定修改。
  - [x] 记录实测结果。
- Acceptance: A1、A2 成立。
- Verification: 在同一真实 SQLite 会话模拟不可重试与暂时性结果，观察第二次实际送入批量提取的 URL；验证全排除回执和显式重新提取，先红后绿。最后构建及运行全量测试。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

实现检查点：`78d5e47`。

## Verification / Review

- 2026-12-12 Step 1: Windows 52 条定向与 970 条全量测试通过。

- 新用例在修复前收到两个 URL，复现不可重试结果被再次发送。
- 修复后，SQLite 会话只重试临时失败的页面，无待提取页时返回 `NO_URLS`，显式指定超限页仍可提取。
- Windows 的 TypeScript 构建通过，CLI 和提取相关的 52 条测试通过。
- `npm test -- --maxWorkers=2` 通过，87 个测试文件、970 条测试。

## Change Log

- v1：按用户已确认的范围开始。

## Follow-ups

无。

## Version History

- v1 — planning.
