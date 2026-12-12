# Plan — 修正空输入和超限的提取回执
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `cli/src/commands/extract.ts`、`cli/src/deep/extractor.ts`、`cli/src/protocol.ts`、`cli/test/unit/commands/extract.test.ts`。

## Related Tasks

- TF-20261212-935e40。延续 #89 的大小限制行为，独立修复 CLI 回执。

## Skills / Tools Used

- [PRD] Unaided — 用真实 CLI 复现空输入成功，并用模拟响应复现超限标为可重试；considered: root cause。
- [Plan] Unaided — 明确最小修改与验证范围；considered: work breakdown。
- [Test] Unaided — 新增空输入、纯超限、混合故障三个有区分的回归路径；considered: testing strategy。

## Preconditions

基于远端 main e6c2aa6，用户已确认本批范围和改法。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 先运行新增用例看基线失败，再运行提取回归和 Windows 全量测试。
- Layer ownership: 提取器按异常类型提供重试事实，CLI 使用实际失败分类形成批次回执。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 14:56 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 修正空输入和超限的提取回执

- Goal: 避免脚本把未执行的空提取当成功，或循环重试响应过大的页面。
- Dependencies: 用户确认。
- Files: CLI 入口、批量命令、提取器、失败元数据类型及现有测试。
- Implementation checklist:
  - [x] 完成约定修改。
  - [x] 记录实测结果。
- Acceptance: A1、A2 成立。
- Verification: 先运行新增用例看基线失败，再运行提取回归和 Windows 全量测试。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

实现检查点：`8b8d1b4`。

## Verification / Review

- 2026-12-12 Step 1: Windows 构建、51 条定向测试、真实 CLI 三种空输入，以及 969 条全量测试均通过。

- 五条核心回归分别在修复前失败。CLI 入口新增用例也先复现了会话锁文件的副作用，修复后通过。
- Windows 构建成功，提取器、提取命令及 CLI 的 51 条相关测试通过。
- 用构建产物验证无参数、显式空列表和会话加空列表均返回 `NO_URLS`、退出码 1，且显式空列表没有打开会话。
- Windows 全量验证最终 87 个文件、969 条测试通过（`npm test -- --maxWorkers=2`）。在构建完成后独立执行，避开清理 `dist` 导致的集成测试失败，并降低并行度以复查此前超时的本地文档测试。

## Change Log

- v1：按用户已确认的范围开始。

## Follow-ups

无。

## Version History

- v1 — planning.
