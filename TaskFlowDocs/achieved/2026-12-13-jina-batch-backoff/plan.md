# Plan — Jina 限流后停止批量请求
> Task version: v1
> Status: completed

## Reference Pointers

- `cli/src/deep/extractor.ts`、`cli/src/commands/extract.ts`、`cli/test/integration/image-identity-jina-limit.test.ts`。
- `CONTRIBUTING.md` 和 `CODE_STYLE.md`。通过构建、定向和全量测试。

## Related Tasks

- TF-20261213-16b51b。延续 PR #100 与 #101 的 429 回执和日期解析。
- 从远端 main `26a770c` 建立独立工作区 `.worktrees/2026-12-13-jina-batch-backoff`，保留图预处理任务的原分支。

## Skills / Tools Used

- [PRD] Declared `debugging-and-error-recovery` — 复现 429 后的实际派发数并定位结果补全处理。
- [Spec] Declared `api-and-interface-design` — 设计待处理与失败分别传递的回执。
- [Plan] Declared `planning-and-task-breakdown` — 通过一次纵向改动覆盖调度、会话和回执。
- [Test] Declared `test-driven-development` — 模拟网络逐条检查派发并核对 SQLite 会话。

## Capability Contributions

- [PRD] `debugging-and-error-recovery` | prd.md#Requirements | 基于实际请求数和会话回执归纳停发条件。
- [Spec] `api-and-interface-design` | spec.md#Interfaces, Data Flow, and Contracts | 增加明确待处理项并保留原失败语义。
- [Plan] `planning-and-task-breakdown` | plan.md#Step 1 — 停发并回报待处理项 | 用完整提取流程验证修改。
- [Test] `test-driven-development` | plan.md#Step 1 — 停发并回报待处理项 | 先测回执和实际派发数量，再实现修复。

## Preconditions

用户已确认限流后停发且有 Retry-After 时遵循其等待时间的方案。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 使用全失败、部分成功和自动回退分别覆盖 A1–A3。
- Verifiability: 测试数模拟抓取真实入口的调用次数，区分暂缓与真实失败，并核对会话记录。
- Layer ownership: 提取器产生结果和待处理状态，命令决定汇总，不用修改存储格式或伪造记录。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-13 00:37 +0800
- Approved version: v1
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 停发并回报待处理项

- Goal: 保留已尝试结果和待处理 URL 的准确状态。
- Dependencies: 已有 429、Retry-After 和失败预算机制。
- Files: 提取器、提取命令和现有集成测试。
- Implementation checklist:
  - [x] 用模拟 429 复现后续请求，覆盖部分成功和自动回退。
  - [x] 实现停发与回执，跑定向、构建和全量测试。
- Acceptance: A1–A3。
- Verification: 检查 HTTP 调用数、CLI 回执和会话记录。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

实现提交 `7d644bf`。

## Verification / Review

- 2026-12-13 Step 1: 确认限流停发、待处理回执及回退行为，构建和 987 条全量测试通过。

- 修复前显式 Jina 测试实际发送 12 条，自动回退测试实际发送 3 条 Jina 请求。两条用例均在原行为上失败。
- 修复后显式测试仅发送首批 3 条，另外 9 条列进 deferred，保持无新增会话失败记录。等待时间取已收到回执中的较晚值。
- 自动回退在没有 Retry-After 的 429 后停止 Jina 派发，保留之后可成功提取的本地页面和已发请求的限流记录。
- Windows 构建通过，5 个定向测试文件共 53 条通过。
- Windows `npm test -- --maxWorkers=2` 通过，87 个文件、987 条测试。

## Change Log

- v1：用户已确认当前批次停发及回执设计。

## Follow-ups

无。

## Version History

- v1 — planning.
