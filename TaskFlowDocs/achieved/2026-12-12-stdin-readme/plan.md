# Plan — 更正双语 README 的 JSON 输入选项
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `cli/src/runCli.ts`、`cli/src/commands/json-input.ts`、`skills/digdig/references/importing-agent-results.md`。

## Related Tasks

- TF-20261212-24ccc0；关联已归档的 stdin 功能 TF-20261120-b75811。

## Skills / Tools Used

- [PRD] Unaided — 核对两份 README 与 CLI 的逐命令参数；considered: requirements elicitation。
- [Plan] Unaided — 明确最小修改与验证范围；considered: work breakdown。
- [Test] Unaided — 用实际 CLI 帮助与已有集成用例检查选项；considered: testing strategy。

## Preconditions

基于远端 main 4c060bc，用户已确认本批范围和改法。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 核对两份表的文件与 stdin 参数并运行现有 stdin 集成测试。
- Layer ownership: 只更正文档；以现有 CLI 为参数和行为的事实来源。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 13:56 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 更正双语 README 的 JSON 输入选项

- Goal: 让 Agent 和 CLI 用户查到正确的 JSON 文件和标准输入参数。
- Dependencies: 用户确认。
- Files: `README.md`、`README.zh-CN.md`。
- Implementation checklist:
  - [x] 完成约定修改。
  - [x] 记录实测结果。
- Acceptance: A1、A2 成立。
- Verification: 核对两份表的文件与 stdin 参数并运行现有 stdin 集成测试。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

修改后检查差异，实测后提交。

## Verification / Review

- 2026-12-12 Step 1: 本地验证通过，详细结果见 Verification / Review。

- 使用同源码构建产物逐项核对六种写入操作的 `--help`，确认双语表中的文件和 stdin 选项相符。
- 现有 stdin 集成测试在同源码的 Windows 分支通过，连同 Parallel 发现测试共 9 项。旧 CLI README 的引用已删除。
- 旧 TF-20261120-b75811 产品和归档未改，当前为独立文档更正。

## Change Log

- v1：按用户已确认的范围开始。

## Follow-ups

无。

## Version History

- v1 — planning.
