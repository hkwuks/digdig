# Plan — 本地文档索引并发安全
> Task version: v2
> Status: completed

## Spec Pointers

- `spec.md`

## Reference Pointers

- `CONTRIBUTING.md`、`CODE_STYLE.md`：相关实现、测试和提交规则。
- `cli/src/deep/local-doc/indexer.ts`、`searcher.ts`、`cli/src/commands/doc-index.ts`：现有调用和锁。

## Related Todos

- Primary Todo accepted: yes
- TF-20261211-b70057（主项）：Windows 定向与全量测试通过，用户 2026-12-11 已验收；Linux CI 待验证。
- TF-20261211-584d86：Windows 跨进程持锁和退出恢复测试通过，用户 2026-12-11 已验收；已标记 done，Linux CI 待验证。

## Skills / Tools Used

- [PRD] Unaided — 根因调查识别锁入口和超时抢锁；considered: root cause investigation and debugging skill。另读取 debugging-and-error-recovery。
- [Spec] Unaided — 设计索引读写与互斥边界；considered: architecture and design。
- [Plan] Unaided — 拆解、核对验收与验证；considered: work breakdown。
- [Test] Unaided — 跨进程、异常退出和读一致性验证；considered: testing strategy。

## Preconditions

- 用户已同意两项合并修复及验证范围，并指定项目内 worktree。
- 测试使用隔离目录，不触碰用户索引和未跟踪文件。

## Plan Review

- Verdict: sound
- Coverage: A1、A2 由步骤 1、2、3 覆盖；A3 由步骤 1、2、3 覆盖；A4 由步骤 3、4 覆盖；A5 由步骤 4 覆盖。
- Verifiability: 跨进程竞争、终止恢复、读取一致性测试逐条验证行为；构建及相关测试验证回归。
- Layer ownership: 索引层承担并发及一致性契约；仅在契约改变时更新旧测试，不通过削弱断言通过检查。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 00:03 +0800
- Approved version: v2
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 复现与验证锁方案

- Goal: 用隔离测试重现竞争并验证跨进程锁与进程终止释放。
- Dependencies: 无。
- Files: 本地文档索引相关测试及临时测试数据。
- Implementation checklist:
  - [x] 基线探针复现超过十分钟的锁在未验证持有者时被移除。
  - [x] Windows 跨进程测试验证互斥、进程终止释放及旧快照读取。
- Acceptance: 记录修复前失败与锁方案实测结果。
- Verification: 运行定向测试或进程探针，保存输出结论。
- Rollback: 删除本步骤创建的隔离测试数据，保留证据。
- Status: done

### Step 2 — 实现索引协调

- Goal: 统一写入保护，处理长任务及索引快照一致性。
- Dependencies: Step 1。
- Files: indexer、searcher、doc-index、相关测试和必要文档。
- Implementation checklist:
  - [x] 手动与自动构建共用锁，忙时返回 INDEX_BUSY。
  - [x] 发布独占、读取共享锁；中断标记触发重新构建。
- Acceptance: A1–A3 通过，正常搜索不退化。
- Verification: 定向跨进程测试、错误路径及现有本地索引测试。
- Rollback: 恢复本步骤代码和测试；不删除用户数据。
- Status: done

### Step 3 — 验证和审查

- Goal: 运行类型、构建和必要回归测试并审查变更。
- Dependencies: Step 2。
- Files: 任务记录与测试。
- Implementation checklist:
  - [x] 构建、类型检查、定向测试和 Windows 全量测试通过。
  - [x] 已复核用户修改与验收；Linux CI 为后续验证。
- Acceptance: A4 达成或明确阻塞与证据。
- Verification: 记录实际命令、结果及环境限制。
- Rollback: 不撤销用户文件；必要时回退本任务提交。
- Status: done

### Step 4 — 修复元数据中断恢复

- Goal: 中断写入时保留上一份完整元数据及自定义扩展名。
- Dependencies: Step 1–3。
- Files: `cli/src/deep/local-doc/indexer.ts` 和相关测试。
- Implementation checklist:
  - [x] 故障注入测试先失败：旧元数据被截断。
  - [x] 同目录临时文件加原子替换，故障注入后保留旧 `.log` 配置并成功重建。
  - [x] 构建、类型检查与 Windows 全量 83 文件 933 测试通过。
- Acceptance: A5 成立且 A1–A4 无回归。
- Verification: 故障注入测试、自定义 `.log` 重建、构建和全量测试；Linux 交 CI。
- Rollback: 恢复此步骤的代码和测试，不删除已有索引。
- Status: done

## Checkpoints

复现后、实现后分别核查证据。

## Verification / Review

- 2026-12-12 Step 4: 故障注入先失败后通过；Windows 构建、类型检查和 933 项测试通过

- 2026-12-12 v2：新增故障注入测试先失败、修复后通过；`npm run build`、`npx tsc --noEmit`、`npm test`（83 文件 933 项）通过。Linux CI 将在推送后运行。

- 2026-12-11 Step 3: Windows: build、tsc、82 文件 932 测试通过；Linux CI 待验证

- 2026-12-11 Step 2: 定向 53 项通过，覆盖写入互斥、快照和中断恢复

- 2026-12-11 Step 1: 基线旧锁被清除；Windows SQLite 跨进程互斥及退出释放通过

v1 已完成步骤 1–3 的证据仍有效，详见以下测试结果；v2 Step 4 将复测回归。

Windows：npm run build 通过；npx tsc --noEmit 通过；定向测试 2 文件 53 项通过；全量测试 82 文件 932 项通过（共享读取调整后已复测）。Docker 和 WSL 不可用，Linux 待 CI。原有 stale 测试只替换制造锁竞争的夹具，行为断言保持不变。

## Change Log
- v2：用户要求修复复查发现的元数据中断问题，采用同目录临时文件替换。
- 2026-12-12 reopen — retrieved achieved task `2026-12-11-local-index-concurrency` for new work; re-approval required before core changes

- v1：登记用户已同意的两项范围和工作区。
- v1：复现旧锁按年龄清除；发现单锁阻挡旧快照后调整为构建锁与快照读写锁，保留既有回退行为。

## Follow-ups

会话删除并发及网络文件系统不在本任务。

## Version Inheritance

- prd.md:5 | retained | prd.md#Goal
- prd.md:16 | retained | prd.md#Requirements
- prd.md:18 | retained | prd.md#Requirements
- prd.md:19 | retained | prd.md#Requirements
- prd.md:20 | retained | prd.md#Requirements
- prd.md:21 | retained | prd.md#Requirements
- prd.md:23 | retained | prd.md#Acceptance Criteria
- prd.md:25 | retained | prd.md#Acceptance Criteria
- prd.md:26 | retained | prd.md#Acceptance Criteria
- prd.md:27 | retained | prd.md#Acceptance Criteria
- prd.md:28 | retained | prd.md#Acceptance Criteria
- prd.md:38 | retained | prd.md#In Scope
- prd.md:42 | retained | prd.md#Out of Scope
- prd.md:46 | retained | prd.md#Risks / Deferred Items
- spec.md:4 | retained | spec.md#Objective and Success Criteria
- spec.md:8 | retained | spec.md#Architecture Boundaries and Responsibilities
- spec.md:12 | retained | spec.md#Project Structure / Affected Files
- spec.md:16 | revised | spec.md#Interfaces, Data Flow, and Contracts | 增加元数据原子替换以保留自定义扩展名。
- spec.md:20 | retained | spec.md#Invariants and Compatibility
- spec.md:24 | retained | spec.md#Validation and Error Semantics
- spec.md:28 | retained | spec.md#Code and Test Constraints
- spec.md:32 | retained | spec.md#Design Decisions and Alternatives
- plan.md:49 | retained | plan.md#Verification / Review
- plan.md:55 | retained | plan.md#Verification / Review
- plan.md:56 | retained | plan.md#Verification / Review
- plan.md:57 | retained | plan.md#Verification / Review
- plan.md:62 | retained | plan.md#Verification / Review
- plan.md:68 | retained | plan.md#Verification / Review
- plan.md:69 | retained | plan.md#Verification / Review
- plan.md:70 | retained | plan.md#Verification / Review
- plan.md:75 | retained | plan.md#Verification / Review
- plan.md:81 | retained | plan.md#Verification / Review
- plan.md:82 | retained | plan.md#Verification / Review
- plan.md:83 | retained | plan.md#Verification / Review

## Version History

- v1 — planning.
