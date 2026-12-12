# Plan — 修复本地搜索、结果导入和 Jina 限流
> Task version: v1
> Status: completed

## Reference Pointers

- `cli/src/deep/extractor.ts`、`cli/src/commands/extract.ts`、`cli/src/deep/session.ts`、`cli/src/runCli.ts`、`cli/src/commands/results-add.ts`。
- `CONTRIBUTING.md` 和 `CODE_STYLE.md`。执行 TypeScript 构建及全量测试。

## Related Tasks

- TF-20261212-2ae10c。延续 #98 和 #99 的提取回执与筛选机制。
- 工作区 `.worktrees/2026-12-12-cli-input-rate-limit`，分支 `fix/2026-12-12-cli-input-rate-limit`，基线 `b6c52b8`。

## Skills / Tools Used

- [PRD] Declared `debugging-and-error-recovery` — 前序复现追踪三个入口的错误条件及结果。
- [Spec] Declared `api-and-interface-design` — 定义显式限流标记和可选时间，沿用 CLI 错误回执。
- [Plan] Declared `planning-and-task-breakdown` — 按可独立验证的用户路径排列实施步骤。
- [Test] Declared `test-driven-development` — 优先用失败用例证明修复点。

## Capability Contributions

- [PRD] `debugging-and-error-recovery` | prd.md#Requirements | 真实回执与 SQLite 队列对比确认限流归因及入口校验位置。
- [Spec] `api-and-interface-design` | spec.md#Interfaces, Data Flow, and Contracts | 将错误分类与可选的等待计划分别建模，在命令边界校验用户输入。
- [Plan] `planning-and-task-breakdown` | plan.md#Step 2 — 校验两个 CLI 输入 | 直接测两个输入入口的失败回执与成功行为。
- [Test] `test-driven-development` | plan.md#Step 1 — 正确处理 Jina 限流 | 对照秒数、日期、缺省等待时间，检查两次调用后的资格。

## Preconditions

远端 main 已核实。用户已授权修复所列三项。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 对应 A1，步骤 2 分别覆盖 A2 和 A3。
- Verifiability: 步骤 1 比较错误码、时序和两次后实际待提取集合。步骤 2 从 CLI 读取退出码并查会话写入，避免只检验参数解析的内部值。
- Layer ownership: HTTP 标记由提取器产生，任务状态由会话层维护，输入错误在各命令边界处理。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 23:27 +0800
- Approved version: v1
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 正确处理 Jina 限流

- Goal: 429 回报限流，保留待提取资格。
- Dependencies: 批次错误汇总、存储及 RFC 语义。
- Files: 提取器、提取命令、会话失败及现有测试。
- Implementation checklist:
  - [x] 先证明日期与缺省时限场景失败，再实现修复。
  - [x] 检查与部分成功、Jina 原秒数规则和普通失败兼容。
- Acceptance: A1。
- Verification: 模拟 HTTP 429，测同一会话两次出错后的待提取名单和回执。
- Rollback: 回退限流实现提交。
- Status: done

### Step 2 — 校验两个 CLI 输入

- Goal: 合法输入照常工作，有问题的参数不能误报成功。
- Dependencies: 仓库的参数校验和导入信封。
- Files: CLI 入口、文档搜索、导入命令及现有测试。
- Implementation checklist:
  - [x] 复现并修复非法上限和无效 URL。
  - [x] 确认合法行为、构建、全量测试及工作区差异。
- Acceptance: A2、A3。
- Verification: 从正常入口执行 CLI，查退出码和写入数据。构建完成后运行 Windows 全量测试。
- Rollback: 回退输入校验实现提交。
- Status: done

## Checkpoints

限流修复提交 `1060054`，输入校验提交 `915fa1d`。

## Verification / Review

- 2026-12-12 Step 2: 无效上限和 URL 拒绝成功。构建、81 条定向和 979 条全量测试通过。

- 2026-12-12 Step 1: Jina 429 秒数、日期和缺省回执正确，两次后仍待提取。

- 修复前新增用例 8 条失败，Jina 秒数对照通过。修复后 5 个定向测试文件、81 条测试通过。
- Jina 测试透过正常 CLI 注入模拟 429。秒数、日期及缺省时间都回报限流，且两次后仍能从 SQLite 会话查询到待提取页面。
- 上限经正常文档搜索入口验证。无效 URL 的导入用例同时检查错误码及 SQLite 中没有部分写入。
- Windows 的 `npm run build` 通过。
- Windows 的 `npm test -- --maxWorkers=2` 通过，87 个测试文件、979 条测试。

## Change Log

- v1：按已复现的问题拟定修复范围。

## Follow-ups

无。

## Version History

- v1 — planning.
