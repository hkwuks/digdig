# Plan — 本地文档索引并发安全
> Task version: v1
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
- Coverage: A1、A2 由步骤 1、2、3 覆盖；A3 由步骤 1、2、3 覆盖；A4 由步骤 3 覆盖。
- Verifiability: 跨进程竞争、终止恢复、读取一致性测试逐条验证行为；构建及相关测试验证回归。
- Layer ownership: 索引层承担并发及一致性契约；仅在契约改变时更新旧测试，不通过削弱断言通过检查。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-11 23:10 +0800
- Approved version: v1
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

## Checkpoints

复现后、实现后分别核查证据。

## Verification / Review

- 2026-12-11 Step 3: Windows: build、tsc、82 文件 932 测试通过；Linux CI 待验证

- 2026-12-11 Step 2: 定向 53 项通过，覆盖写入互斥、快照和中断恢复

- 2026-12-11 Step 1: 基线旧锁被清除；Windows SQLite 跨进程互斥及退出释放通过

Windows：npm run build 通过；npx tsc --noEmit 通过；定向测试 2 文件 53 项通过；全量测试 82 文件 932 项通过（共享读取调整后已复测）。Docker 和 WSL 不可用，Linux 待 CI。原有 stale 测试只替换制造锁竞争的夹具，行为断言保持不变。

## Change Log
- 2026-12-12 reopen — retrieved achieved task `2026-12-11-local-index-concurrency` for new work; re-approval required before core changes

- v1：登记用户已同意的两项范围和工作区。
- v1：复现旧锁按年龄清除；发现单锁阻挡旧快照后调整为构建锁与快照读写锁，保留既有回退行为。

## Follow-ups

会话删除并发及网络文件系统不在本任务。

## Version History

- v1 — planning.
