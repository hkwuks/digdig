# Plan — 修复搜索与会话审核的八项 P2 问题
> Task version: v1
> Status: completed

## Spec Pointers

- `spec.md`
- `prd.md`

## Reference Pointers

- `TaskFlowDocs/repository-docs/index.md` — 设计、代码和 review 路由。
- `LICENSE` — MIT 许可。
- `CONTRIBUTING.md` — 从 main 建分支，使用 npm 构建和验证。
- `CODE_STYLE.md` — 保持现有 TypeScript、ESM 和错误封套规范。
- `README.md`、`README.zh-CN.md` — 沿用现有命令和对调用者的说明。
- `TaskFlowDocs/todo.md` — 八条源任务与已复现证据。

## Related Tasks

- 基线 `main@8fc9cf4`，分支 `fix/2026-12-02-search-review-p2`，工作区 `.worktrees/2026-12-02-search-review-p2`。

## Related Todos

- Primary Todo accepted: yes
- `TF-20261202-aea12e`（主项）— AC1，已通过。重复查询保留 revision，真实正文变化后用上一次已批准的 revision 会冲突。回归验证通过，随本次 PR 交付。
- `TF-20261201-a00007` — AC2，已通过。引文偏移跳过前句中的相同子串，两个来源均能入选。回归验证通过，随本次 PR 交付。
- `TF-20261201-a00008` — AC3，已通过。已批准的“电池保修三年。”以完整文本入选。回归验证通过，随本次 PR 交付。
- `TF-20261201-a0000c` — AC4，已通过。过期索引刷新受阻时，CLI 报告 stale、false 和旧索引时间。回归验证通过，随本次 PR 交付。
- `TF-20261201-a00009` — AC5，已通过。真实 CLI 验证导入计数、候选字段、限制、空队列与只读会话状态。回归验证通过，随本次 PR 交付。
- `TF-20261201-a0000a` — AC6，已通过。真实 CLI 批准 1/30 后回执报告剩余 29 条。回归验证通过，随本次 PR 交付。
- `TF-20261201-a0000b` — AC7，已通过。已有三条待审时零命中返回 added=0、totalPending=3。回归验证通过，随本次 PR 交付。
- `TF-20261201-a0000d` — AC8，已通过。Windows 上文件 URL 往返保留中文和井号，chunk 位于片段。回归验证通过，随本次 PR 交付。

## Skills / Tools Used

- [PRD] Declared `agent-skills:debugging-and-error-recovery` — 追到状态写入、候选分句和命令回执各自的根因。
- [Spec] Declared `agent-skills:api-and-interface-design` — 明确定义新列表、现有成功回执和结构化错误。
- [Plan] Declared `agent-skills:planning-and-task-breakdown` — 将八项划分成独立可验证的实现步骤。
- [Test] Declared `agent-skills:test-driven-development` — 为已有失败先加入口回归，再做最小修复。

## Preconditions

- [x] 已核对八条源 Todo 与审查证据，主项已提升，独立工作区已验证。
- [x] 用户批准 v1 修复计划。
- [x] 从现有锁文件安装工作区依赖。

## Plan Review

- Verdict: sound
- Coverage: Step 1 覆盖 AC1、AC4、AC7、AC8，Step 2 覆盖 AC2、AC3，Step 3 覆盖 AC5、AC6。Step 4 验证集成。
- Verifiability: 断言外部可观察的 revision、审批结果、实际索引回执、原文偏移、候选列表和路径往返。旧实现必须在这些新增用例上失败。
- Layer ownership: 结果版本和审批计数改在会话写入路径。路径、新鲜度与计数按所属层生产和读取。候选排序在候选模块修复。新增回归用例按业务预期构造输入。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-02 17:32 +0800
- Approved version: v1
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 修复本地检索与待审版本

- Goal: 修复 AC1、AC4、AC7、AC8。
- Dependencies: v1 审批。
- Files: `cli/src/deep/local-doc/searcher.ts`、`cli/src/commands/doc-search.ts`、`cli/src/deep/session.ts`、`cli/test/unit/deep/local-doc.test.ts`。
- Implementation checklist:
  - [x] 写回归并观察旧实现失败。
  - [x] 修复本地结果版本、索引信息、零命中计数和文件 URL。
  - [x] 重跑回归并确认真实正文更新仍触发重新审批。
- Acceptance: AC1、AC4、AC7、AC8。
- Verification: `npm test -- test/unit/deep/local-doc.test.ts`，检查相同正文与变化正文、旧索引回退、空查询和 URL 往返。
- Rollback: 按本步的代码与测试 diff 回退。
- Status: done

### Step 2 — 修复证据候选

- Goal: 修复 AC2、AC3。
- Dependencies: v1 审批。
- Files: `cli/src/claims/deterministic-checks.ts` 与现有 claim 测试。
- Implementation checklist:
  - [x] 写回归并观察旧实现失败。
  - [x] 保留实际位置，去重与分配候选名额，允许完整中文短句。
  - [x] 重跑候选和审查管线用例。
- Acceptance: AC2、AC3。
- Verification: `npm test -- test/claims.test.ts test/integration/session-store-claims.test.ts`，检查偏移切片、两个来源和中文匹配。
- Rollback: 按本步的代码与测试 diff 回退。
- Status: done

### Step 3 — 完善 CLI 待提取列表和审批回执

- Goal: 修复 AC5、AC6。
- Dependencies: v1 审批，复用 Step 1 的会话变更检查。
- Files: `cli/src/runCli.ts`、会话与结果命令模块、CLI 集成测试、双语 README、npm 包 README 及仓库内 Agent 命令表。
- Implementation checklist:
  - [x] 在真实 CLI 入口写回归并观察旧实现失败。
  - [x] 加入有界的只读列表和审批后的简短回执。
  - [x] 更新命令说明并重跑集成验证。
- Acceptance: AC5、AC6。
- Verification: `npm run build`，再运行 `npm test -- test/integration/results-add.test.ts test/integration/data-stdin.test.ts`。覆盖列表字段、无待提取项、集成选择流程与批准 1 条后剩 29 条。
- Rollback: 按本步的代码、测试与文档 diff 回退。
- Status: done

### Step 4 — 全量验证与复核

- Goal: 通过项目构建、完整测试和 diff 检查，核对八条验收结果。
- Dependencies: Steps 1–3。
- Files: 以上变更与当前计划。
- Implementation checklist:
  - [x] 执行构建、全套测试与 diff 检查。
  - [x] 按 AC1–AC8 逐项记录实际结果与边界。
- Acceptance: 每项验收均可追溯到其回归用例和实际结果。
- Verification: `npm run build`、`npm test`、`git diff --check`。
- Rollback: 以逐步 diff 为单位回退对应问题。
- Status: done

## Checkpoints

- 完成本地检索与证据候选后复查审批和证据状态。
- CLI 回执及只读列表完成后运行全量验证。

## Verification / Review

- 2026-12-02 Step 4: Windows Node 24.15.0 构建通过，完整测试 82 文件、938 用例全部通过，diff 检查通过。

- 基线八个新增回归均出现预期失败。本分支本地文档组 50/50、Claim 与会话证据组 70/70、真实 CLI 导入与审批组 15/15 通过。
- Windows、Node 24.15.0。依赖从锁文件安装，共 129 个包。默认系统缓存权限错误后使用工作区临时缓存，安装后清理。
- `npm run build` 通过。`npm test -- --reporter=dot --maxWorkers=2` 首轮 936/938，发现仓库 Agent 命令表及 npm README 缺项。补齐后在同一工作区重跑，82/82 文件、938/938 用例通过。`git diff --check` 通过。
- 使用 `agent-skills:code-review-and-quality` 对照 AC1–AC8 复核结果，包括路径编码、偏移准确性、来源名额、审批事务、CLI 错误封套和空会话。候选读取沿用现有存储读路径，首次读取历史会话可能触发现有的惰性迁移。验证使用本地夹具，未调用真实搜索供应商。

## Change Log

- 2026-12-02 — v1，按八条已登记的 P2 建立计划。
- 2026-12-02 — 用户批准后实现并验证 AC1–AC8。
- 2026-12-02 — 用户在收到验证结果后要求提交 PR，记录交付确认并归档。

## Follow-ups

后续检查由提交到 main 的 PR 跟踪。

## Version History

- v1 — 审批、证据候选、本地检索和外部搜索导入八项 P2。

## Todo Record

Moved verbatim from the TODO entry by `hooks/archive`, grouped by the field each block followed.

### `- Notes:`

- 2026-12-02 在 `8fc9cf4` 复现。对同一会话和索引连续运行两次相同的 `doc-search`，正文一致，待审结果的 revision 从 1 变为 2。按第一次的 revision 审批返回 `RESULT_REVISION_CONFLICT`。搜索每次重新取当前时间写入 `extractedAt`。验收时准备未变的索引与正文，重复同一查询，确认 revision 稳定且第一次回执对应的审批仍可成功。相关路径为 `cli/src/deep/local-doc/searcher.ts` 和 `cli/src/deep/session.ts`。
