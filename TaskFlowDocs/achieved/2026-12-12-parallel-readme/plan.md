# Plan — 补充 Parallel MCP 搜索说明
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `cli/src/parallel-search.ts`、`cli/src/runCli.ts`、`cli/test/integration/parallel-discovery.test.ts`、`CONTRIBUTING.md`、`CODE_STYLE.md`。

## Related Tasks

- TF-20261212-805169：用户请求补充 Parallel MCP 文档。

## Skills / Tools Used

- [PRD] Unaided — 根据用户指定的 Parallel MCP 范围核对现有文档；considered: requirements elicitation。
- [Plan] Unaided — 为双语说明与事实复核安排两步；considered: work breakdown。
- [Test] Unaided — 使用源码和已有测试核对行为，并检查 Markdown 差异；considered: testing strategy。


## Preconditions

基于远端 main 的独立工作区；主工作区未提交文件保留。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2，步骤 2 复核实现与双语一致性。
- Verifiability: 对照源代码和测试检查命令、筛选与数量限制，并检查 Markdown 差异。
- Layer ownership: 只修改文档；实现和测试作为事实来源，不改变其行为。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 12:52 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 补充文档

- Goal: 在中英文 README 写明 Parallel MCP 使用方式。
- Dependencies: 用户批准计划。
- Files: `README.md`、`README.zh-CN.md`。
- Implementation checklist:
  - [x] 按实现补充调用示例与限制。
- Acceptance: A1、A2 成立。
- Verification: 对照源码和测试逐项核对。
- Rollback: 回退文档改动。
- Status: done

### Step 2 — 检查结果

- Goal: 检查双语一致性和变更范围。
- Dependencies: Step 1。
- Files: 双语 README 和任务记录。
- Implementation checklist:
  - [x] 复核 Markdown 差异、示例与事实。
- Acceptance: 双语内容准确且无无关修改。
- Verification: `git diff --check` 与人工核对。
- Rollback: 回退本次文档变更。
- Status: done

## Checkpoints

编辑前确认工作区；编辑后核对源码和文档。

## Verification / Review

- 2026-12-12 Step 2: 实际搜索返回 5 条域名匹配结果，JSON 确认未转发时间条件；git diff --check 通过。

- 2026-12-12 Step 1: 双语 README 已补充 Parallel MCP 免密示例、范围与筛选限制。

- 核对 `cli/src/runCli.ts` 与 `cli/src/parallel-search.ts`。双语文档涵盖显式引擎选择、允许列表、每条查询的结果上限和筛选行为。
- Windows 实测 `dg --engines-list --format json`，免密配置列出了 `parallel`。使用前一工作区的同源码构建产物，临时配置仅设允许列表和超时。
- 实测 `dg -e parallel --limit 5 --time week --format json "PostgreSQL backup site:postgresql.org"`，返回 5 条符合域名条件的结果，且 JSON 的 `notForwarded` 包含 `timeRange`。
- `git diff --check` 通过。变更仅涉及双语 README 与任务记录，测试与搜索实现均作为核对依据。

## Change Log

- v1：在双语 README 补充 Parallel MCP 用法并实测。

## Follow-ups

其他 README 问题留待单独决定。

## Version History

- v1 — planning.
