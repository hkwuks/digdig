# Plan — 修复配置加载和初始化向导，收尾 D11
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `prd.md` — 范围与 AC1–AC3。
- `TaskFlowDocs/repository-docs/index.md`、`LICENSE`、`CONTRIBUTING.md`、`CODE_STYLE.md` — 许可、分支和回归测试规则。
- `TaskFlowDocs/todo.md` — 三条源任务，包括 D11 已记录的修复、采样移除和遗留辅助函数。

## Related Tasks

- 分支 `fix/2026-12-02-config-init-d11`，工作区 `.worktrees/2026-12-02-config-init-d11`，基线 `main@1f336cf`。

## Related Todos

- Primary Todo accepted: yes
- `TF-20261201-a0000e`（主项）— AC1，已通过。无效顶层走默认配置，stderr 报明路径，向导能保存默认值。随本次 PR 交付。
- `TF-20261201-a0000f` — AC2，已通过。真实向导验证保留、清空、替换及保留字面量旧值，密钥测试通过。随本次 PR 交付。
- `TF-20261103-761aa5` — AC3，已复核原七项并移除三个无生产调用的辅助函数及 12 个专属测试。验收检查通过，随本次 PR 交付。

## Skills / Tools Used

- [PRD] Declared `agent-skills:debugging-and-error-recovery` — 复现配置启动异常并追到加载边界，核对向导、D11 和现有回归。
- [Plan] Declared `agent-skills:planning-and-task-breakdown` — 按配置输入、向导保存和 D11 验证划分步骤。
- [Test] Declared `agent-skills:test-driven-development` — 新增明确失败的入口回归，沿用现有 CI 命令。

## Preconditions

- [x] 本地 main 已快进到远端，原 Todo 改动已单独备份。三条源任务和工作区已核对。
- [x] 从工作区的 npm 锁文件安装依赖。
- [x] 用户批准 v1。

## Plan Review

- Verdict: sound
- Coverage: Step 1 覆盖 AC1，Step 2 覆盖 AC2，Step 3 覆盖 AC3 并运行全量检查。
- Verifiability: 通过 CLI 退出码、stderr 和向导写入的 JSON 验证配置结果。通过现有 D11 回归、源码调用检查和构建验证删减。
- Layer ownership: 配置形状由共享读取边界验证，回车与显式清空由向导处理，图函数删减仅涉及已失去生产调用的代码和专属测试。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-02 20:13 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 修复配置顶层校验

- Goal: AC1。
- Dependencies: v1 审批。
- Files: `cli/src/config.ts`、`cli/src/init.ts` 与现有配置和向导测试。
- Implementation checklist:
  - [x] 加入入口回归，确认现有实现失败。
  - [x] 在读取边界验证顶层对象，在调用处给出安全提示及回退。
  - [x] 验证无效形状和有效配置。
- Acceptance: 无效顶层使用默认配置，报告可定位的错误，现有有效配置正常加载。
- Verification: `npm run build`，运行配置单测和真实 CLI 向导集成测试，检查退出结果和保存内容。
- Rollback: 按本步 diff 回退边界校验和相关回归。
- Status: done

### Step 2 — 明确向导引擎设置

- Goal: AC2。
- Dependencies: v1 审批，复用现有 readline 测试流程。
- Files: `cli/src/init.ts`、`cli/test/integration/init-provider-keys.test.ts`。
- Implementation checklist:
  - [x] 增加回车保留、显式清空和输入替换的向导回归。
  - [x] 调整两处提示和输入处理。
  - [x] 重跑向导与密钥保留测试。
- Acceptance: 两个输入的行为与提示一致，真正保存的 JSON 与用户输入对应。
- Verification: `npm run build`，再运行 `npm test -- test/integration/init-provider-keys.test.ts`。
- Rollback: 按本步 diff 回退向导步骤与回归。
- Status: done

### Step 3 — 收尾 D11 并复验

- Goal: AC3 和全量验证。
- Dependencies: v1 审批，最后验证在 Steps 1–2 后执行。
- Files: `cli/src/deep/degree-utils.ts`、`cli/test/unit/deep/degree-utils.test.ts`、计划与 Todo。
- Implementation checklist:
  - [x] 逐项记录 D11 原七项当前实现或移除及验证证据。
  - [x] 删除三个无生产调用的辅助函数和专属测试。
  - [x] 验证保留的函数调用、构建和全量测试。
- Acceptance: 原有修复不回退，延后遗留已清除。
- Verification: `rg` 全仓核对引用，运行图探索、图替换、抽取、会话、本地搜索和 degree 回归，再运行 `npm run build`、`npm test`、`git diff --check`。
- Rollback: 回退被删除的函数和专属测试。
- Status: done

## Checkpoints

- 确认配置启动诊断留在 stderr，向导写入的真实 JSON 与提示匹配。
- 核对 D11，只有既有能力和可重现问题进入交付。

## Verification / Review

- 2026-12-02 Step 3: 移除三个无调用函数与 12 个专属测试，保留的 D11 回归及全量 937 个用例通过。

- 2026-12-02 Step 2: 真实向导保留、清空、替换、字面值保留及密钥测试均通过。

- 2026-12-02 Step 1: 构建通过，配置形状、stderr 安全诊断与向导重建配置回归通过。

- 基线构建通过。项目配置为 `null` 时，`dg --help` 退出码 1 并报告未捕获的 TypeError。
- D11 源码复核。图探索按 result ID 集合计数，mixed 采样实现已移除，本地标题有去重回归，抽取空摘录保留旧值，图写入走事务或原子替换，非空短正文有效，正文长度统一使用字符数。对应基线回归 7 个文件、160 个用例通过。
- 全仓查找三个待删函数，除定义、彼此调用和专属单测外无生产引用。单节点的 `getEntityDegree` 仍有生产调用。

- 配置和向导的 9 个新增回归在基线按预期失败。补充的安全诊断用例检查损坏 JSON 中的密钥片段不会出现在警告里。额外的字面值回归在仅靠 readline 默认值回退的实现上复现，改为区分空输入和显式 `-` 后通过。
- D11 复验证据使用现有的 `graph-explore.test.ts`、`graph-obfuscate-storage.test.ts`、`extract.test.ts`、`extractor.test.ts`、`session.test.ts`、`local-doc.test.ts` 与 `degree-utils.test.ts`。搜查生产代码确认 mixed 采样链和三个延后辅助函数已不存在，`getEntityDegree` 仍服务图探索、共现、路径提取。
- Windows Node 24.15.0。最终构建通过，配置、向导和度数测试 26/26 通过。全量 `npm test -- --reporter=dot --maxWorkers=2` 82 个文件、937/937 用例通过。相比基线新增 11 个用例，移除 12 个仅覆盖已删除函数的用例。 `git diff --check` 通过。

## Change Log

- 2026-12-02 — 同步 main 后建立 v1 三条 Todo 的联合计划。
- 2026-12-02 — 实现并复核 AC1–AC3，完成全量回归。
- 2026-12-02 — 用户在看到修复和验证结果后要求提交 PR，确认本次交付并归档。

## Follow-ups

后续审查及 CI 由本次 PR 跟踪。L2 研究保留在其独立 Todo。

## Version History

- v1 — 配置顶层校验、向导提示与输入、D11 收尾。

## Todo Record

Moved verbatim from the TODO entry by `hooks/archive`, grouped by the field each block followed.

### `- Notes:`

- 2026-12-02 在 `8fc9cf4` 复现。将 `digdig.config.json` 设为 `null`，`dg --help` 以退出码 1 报 `TypeError`。建议在配置读取边界验证顶层为对象，并给出包含配置路径的可理解提示。入口为 `cli/src/config.ts` 的 `readConfigFile`。
