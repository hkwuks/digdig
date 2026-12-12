# Plan — 会话删除和网页读取安全
> Task version: v1
> Status: completed

## Spec Pointers

- `spec.md`

## Reference Pointers

- `CONTRIBUTING.md`、`CODE_STYLE.md`、`TaskFlowDocs/repository-docs/index.md`。
- `cli/src/deep/session-store.ts`、`session-migrate.ts`、`session-lock.ts`、`commands/session.ts`、`commands/extract.ts`、`runCli.ts` 和 `deep/extractor.ts`。

## Related Todos

- Primary Todo accepted: yes
- TF-20261211-6c4871（主项）：并发删除保护已完成，用户已验收；Linux CI 待验证。
- TF-20261211-21633c：网页流式大小限制已完成并单独标记 done；Linux CI 待验证。

## Skills / Tools Used

- [PRD] Unaided — 定位事务与网络等待之间的空隙；considered: root cause investigation。
- [Spec] Unaided — 审查跨进程锁与流式读取边界；considered: architecture and design。
- [Plan] Unaided — 按验收和回滚拆解步骤；considered: work breakdown。
- [Test] Unaided — 规划跨进程和流取消测试；considered: testing strategy。
- 辅助复现与测试：session_repro，检查删除竞争与长请求。

## Preconditions

用户已选择两项 P1，并同意跳过占用项与超限即停止的行为。旧版本混用不受保护。

## Plan Review

- Verdict: sound
- Coverage: A1、A2 由步骤 1、2、4 覆盖；A3 由步骤 1、3、4 覆盖；A4 由步骤 4 覆盖。
- Verifiability: 跨进程长请求、更新时间变化、退出恢复和分块流故障用行为测试验证，步骤 4 运行完整回归。
- Layer ownership: 会话生命周期与删除层拥有互斥契约；提取层拥有响应体字节边界；不改中间夹具掩盖失败。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 11:39 +0800
- Approved version: v1
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 复现两个缺陷

- Goal: 用隔离测试重现长请求期间删除及无长度分块超限。
- Dependencies: 无。
- Files: 相关测试和测试临时目录。
- Implementation checklist:
  - [x] 真实提取子进程等待时，会话被删除（基线红灯）。
  - [x] 无长度分块读取未取消、多字节误计数均在基线失败。
- Acceptance: 两类回归测试在修复前确实失败。
- Verification: 运行定向测试并记录失败原因。
- Rollback: 删除仅由测试创建的隔离数据。
- Status: done

### Step 2 — 修复会话删除竞争

- Goal: 跨进程协调会话活动和删除，重新检查年龄。
- Dependencies: Step 1。
- Files: 会话生命周期、命令入口、删除和回归测试。
- Implementation checklist:
  - [x] 以目录外 SQLite 共享/独占锁保护活动期，覆盖嵌套、进程退出及路径别名。
  - [x] 忙项跳过并报告，独占锁内重新检查年龄，保留真实 I/O 错误。
  - [x] 验证搜索与提取长请求、别名、退出释放、更新时间变化和批量行为。
- Acceptance: A1 和 A2 成立。
- Verification: 真实跨进程测试与现有会话回归。
- Rollback: 回退本步骤提交，不删除会话数据。
- Status: done

### Step 3 — 限制网页正文

- Goal: 接收时按字节限制，超限取消并终止回退。
- Dependencies: Step 1。
- Files: extractor 和对应单元测试。
- Implementation checklist:
  - [x] 正文流式按字节限制，超限取消并返回明确错误，不调用回退。
  - [x] 覆盖多字节、伪造长度、精确边界、取消和回退。
- Acceptance: A3 成立。
- Verification: 定向提取测试及既有回退测试。
- Rollback: 回退本步骤提交。
- Status: done

### Step 4 — 整体验证与审查

- Goal: 验证两个 Todo 并记录结果。
- Dependencies: Steps 2–3。
- Files: 测试、文档及本任务记录。
- Implementation checklist:
  - [x] 构建、类型检查、定向与全量回归完成；基线默认超时问题另行记录。
  - [x] 审查锁路径、错误分类、版本混用和工作区变更；Linux 待 CI。
- Acceptance: A4 成立或明确阻塞。
- Verification: 保存命令及输出，Linux 通过 CI 验证。
- Rollback: 保留已验证回滚点及用户未提交文件。
- Status: done

## Checkpoints

复现、每项实现和整体验证各核对一次。

## Verification / Review

- 2026-12-12 Step 4: Windows 87 文件 955 测试通过（15 秒超时）；默认 5 秒基线亦失败；Linux 待 CI

- 2026-12-12 Step 3: 分块、多字节、伪造长度、精确边界和取消测试通过

- 2026-12-12 Step 2: 跨进程搜索、提取、批量 busy、更新时间、别名及退出恢复测试通过

- 2026-12-12 Step 1: 跨进程删除会话和无长度/多字节超限测试均在基线复现失败

Windows：`npm run build`、`npx tsc --noEmit` 通过；定向跨进程和流读取测试通过。默认 `npm test`：86 文件通过、Parallel 集成测试 5 秒超时；未修改的最新 main 同一测试单独复现超时。`npm test -- --testTimeout=15000`：87 文件 955 项通过。随后只增加并发读取断言，定向测试 2 文件 9 项通过。Linux CI 待提交后执行。

## Change Log

- 实测并修复长请求期间删除及无长度响应不取消；保留与本任务无关的 Windows 基线超时证据。

- v1：记录用户批准的两项范围和默认处理方式。

## Follow-ups

其余审计 Todo 不在本批。

## Version History

- v1 — planning.
