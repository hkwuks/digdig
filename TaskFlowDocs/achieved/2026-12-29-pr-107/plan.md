# Plan — 修复 PR 107 的 Keenable 回归
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers
- PR #107 头 7953d66；工作树 D:/WorkSpace/Node/digdig/.worktrees/2026-12-29-pr-107，分支 fix/2026-12-29-pr-107。
- TaskFlowDocs/repository-docs/index.md：代码阶段读取 CONTRIBUTING.md、CODE_STYLE.md、LICENSE；按 CONTRIBUTING.md 构建和测试。
- .github/workflows/ci.yml：Ubuntu、Node 24.15.0 / 24.x，npm ci、npm run build、npm test；本地按可用 Node 版本运行。

## Related Tasks
历史任务 2026-12-02-config-init-d11 建立原向导测试；本任务处理后续 PR 新增供应商造成的回归，不改该任务。

## Skills / Tools Used
- [PRD] Declared `agent-skills:debugging-and-error-recovery`：复现测试输入与实际提示不匹配，定位映射缺失。
- [Plan] Unaided — considered: work breakdown；对照可用技能与两项明确修复范围制定步骤。
- [Test] Unaided — considered: testing strategy；对照 CI 配置及现有 Vitest 覆盖设计聚焦和全量验证。

## Preconditions
已创建隔离工作树并登记 TF-20261229-ad9e65；确认 PR 头未改变。

## Plan Review
- Verdict: sound
- Coverage: Step 1 覆盖 AC1、AC2；Step 2 覆盖 AC3。
- Verifiability: 向导运行及密钥断言、响应有无日期断言直接对应接受条件；构建和全量测试记录实际结果。
- Layer ownership: 向导测试增加实际提示的回答；日期在外部响应转换层处理，不更改下游结果契约。

## Approval
- Status: approved
- Approved by: user
- Approved at: 2026-12-29 18:56 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps
### Step 1 — 修复两处回归
- Goal: 向导测试回答 Keenable 提示，结果保留日期。
- Dependencies: 已确认当前 PR 头及复现。
- Files: cli/test/integration/init-provider-keys.test.ts、cli/src/external-search.ts、cli/test/unit/keenable-search.test.ts。
- Implementation checklist:
  - [x] 补全测试回答并验证 Keenable 密钥保存、保留、不回显。
  - [x] 只对 Keenable 的字符串 published_at 映射 publishedDate，覆盖有和无日期。
  - [x] 运行聚焦测试。
- Acceptance: AC1、AC2。
- Verification: npm run build；npm test -- test/integration/init-provider-keys.test.ts test/unit/keenable-search.test.ts。
- Rollback: 回退本任务相关文件差异。
- Status: done

### Step 2 — 回归验证
- Goal: 验证构建和全量测试。
- Dependencies: Step 1。
- Files: 无新增文件。
- Implementation checklist:
  - [x] npm run build。
  - [x] npm test。
- Acceptance: AC3。
- Verification: 记录版本、命令及通过/失败数量。
- Rollback: 不适用。
- Status: done

## Checkpoints
基线构建通过；聚焦测试 3 失败、3 通过，三个失败均为向导超时。

## Verification / Review
本机 Windows、Node 24.24.0：构建成功；聚焦测试 3 文件 12 项通过。全量默认并发两次分别 987 通过 1 超时、984 通过 4 超时；首次超时的 SQLite 测试单独运行 12 项通过。全量 --maxWorkers=2：88 文件 988 项通过。远端 CI #261 在 Ubuntu 的 Node 24.15.0 和 24.x 上构建、测试均通过。

## Change Log
- v1: 建立范围和本机复现。
- v1: PR #107 已合并，用户要求归档；0.1.10 发布成功。沙箱外 gh 认证正常。

## Follow-ups
提交 aa4cf30 已推送至 PR #107 的 fork 分支；CI #261 已完成，Node 24.15.0 和 24.x 的 build、test 四项均通过。

## Version History
- v1 — planning.

## Capability Contributions
- [PRD] `agent-skills:debugging-and-error-recovery` | prd.md#Requirements | 根据向导提示不匹配和日期丢失的根因确定两项修复要求。
