# Plan — 修复会话并发提取与 Jina 日期
> Task version: v1
> Status: completed

## Reference Pointers

- `cli/src/deep/session-use.ts`、`cli/src/commands/extract.ts`、`cli/src/deep/extractor.ts`。
- `CONTRIBUTING.md`、`CODE_STYLE.md`。构建后运行定向与完整测试。

## Related Tasks

- TF-20261212-3e30f9。PR #100 已修复 Jina 429 回执和重试次数，本任务补齐会话级并发保护与日期解析。
- 工作区 `.worktrees/2026-12-12-extract-session-lock`，分支 `fix/2026-12-12-extract-session-lock`，基线 `a23aa39`。

## Skills / Tools Used

- [PRD] Declared `debugging-and-error-recovery` — 对照真实 CLI 进程的失败计数与 UTC 时刻。
- [Spec] Declared `api-and-interface-design` — 保留错误信封和提取入口，说明协调与时间边界。
- [Plan] Declared `planning-and-task-breakdown` — 按可各自验证的并发和日期路径分步。
- [Test] Declared `test-driven-development` — 用现有集成测试扩展两组回归，先复现再修。

## Capability Contributions

- [PRD] `debugging-and-error-recovery` | prd.md#Requirements | 实测让需求聚焦于跨进程抢占和时区正确。
- [Spec] `api-and-interface-design` | spec.md#Interfaces, Data Flow, and Contracts | 明确资格取得、释放以及重试时刻字段的约束。
- [Plan] `planning-and-task-breakdown` | plan.md#Step 1 — 保护会话提取 | 将竞争进程、不同会话和下一次提取作为一个完整路径。
- [Test] `test-driven-development` | plan.md#Step 2 — 修正 Jina 日期解析 | 用不同的时区和两位年份边界验证实际回执。

## Preconditions

已核对远端 main。用户明确选择会话级互斥、立即返回 SESSION_BUSY、遵循三种 HTTP 日期形态。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2；步骤 2 覆盖 A3。
- Verifiability: 在持锁进程真正在提取时验证第二条命令，另测不同会话和释放；用独立非 UTC 进程验证已知等待时刻。
- Layer ownership: 锁通过现有会话守卫取得，提取命令在正常入口使用。日期在 HTTP 响应的产生层解析，存储和回执继续使用数值时间。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-13 00:03 +0800
- Approved version: v1
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 保护会话提取

- Goal: 同一会话只执行一次提取，失败可识别为忙。
- Dependencies: 现有会话守卫和超时为零的 SQLite 连接。
- Files: 会话守卫、提取命令和并发集成测试。
- Implementation checklist:
  - [x] 加模拟提取进程并观察冲突。
  - [x] 实现并验证忙、读取、不同会话及释放。
- Acceptance: A1、A2。
- Verification: 在一个真实 CLI 进程等待的同时调用关联会话和另一会话。
- Rollback: 回退独立的并发修复提交。
- Status: done

### Step 2 — 修正 Jina 日期解析

- Goal: 三种 HTTP 日期的 UTC 时刻正确。
- Dependencies: RFC 9110 的日期和 Retry-After 语义。
- Files: Jina 提取器和现有测试。
- Implementation checklist:
  - [x] 对照三个日期形态和两位年份边界。
  - [x] 构建后跑定向与全量测试。
- Acceptance: A3。
- Verification: 在 UTC+8 CLI 子进程中模拟不同 429 响应，对照 UTC 时刻。
- Rollback: 回退独立的日期修复提交。
- Status: done

## Checkpoints

会话提取提交 `d5a8313`，Jina 日期提交 `83450df`。

## Verification / Review

- 2026-12-13 Step 2: 跨时区验证三种日期。构建、80 条定向和 985 条全量测试通过。

- 2026-12-13 Step 1: 真实并发进程验证忙回执、读取、不同会话和释放后的恢复。

- 修复前 3 条新增用例失败，分别复现同一会话重复提取、asctime 时区偏移、RFC 850 两位年份回退错误。
- Windows TypeScript 构建通过。5 个定向测试文件、80 条测试通过。
- 用真实进程验证忙时读会话可用，自动与显式提取都不发起第二次抓取。另一会话以及释放后的提取仍可运行。
- 在 UTC+8 子进程中验证三种 HTTP 日期，并区分 RFC 850 的 50 年边界。
- Windows `npm test -- --maxWorkers=2` 通过，87 个文件、985 条测试。

## Change Log

- v1：按用户确认的范围拟定方案。

## Follow-ups

无。

## Version History

- v1 — planning.
