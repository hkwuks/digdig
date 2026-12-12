# Archived Version v1 — Plan — 本地文档索引并发安全
> Task: 2026-12-11-local-index-concurrency
> Version: v1
> Status: superseded
> Archived: 2026-12-12 00:01 +0800
> Superseded by: v2
> Archive mode: file

## Change Summary
v2 保留 v1 锁与读取规则，补充元数据写入中断时自定义扩展名的恢复。

## Archived Materials
- prd.md
- spec.md

## Restore
Read the archived v1 core docs from a new temporary restore root. Do not overwrite the current task root.

## Inheritance Baseline

- prd.md:5 | ## Goal
- prd.md:16 | ## Requirements
- prd.md:18 | - 手动构建和自动刷新共享跨进程独占保护；同进程内部调用避免重复加锁。
- prd.md:19 | - 活跃操作不因耗时长而失去锁；进程异常结束后后续任务可恢复。
- prd.md:20 | - 检查读取索引和元数据时的一致性并修复本任务涉及的并发窗口。
- prd.md:21 | - 遵守用户禁止新增兼容代码的要求；运行不同版本的进程不得混用同一索引。
- prd.md:23 | ## Acceptance Criteria
- prd.md:25 | - A1：两个进程对同一目录执行构建或刷新时，不能同时写入；忙时明确报告。
- prd.md:26 | - A2：活跃锁不因时间流逝失效，持有进程退出后可恢复。
- prd.md:27 | - A3：并发读取不会把不同代的索引与元数据当作一致结果；正常搜索可用。
- prd.md:28 | - A4：原有相关测试、类型检查和构建通过，跨进程测试覆盖以上行为。
- prd.md:38 | ## In Scope
- prd.md:42 | ## Out of Scope
- prd.md:46 | ## Risks / Deferred Items
- spec.md:4 | ## Objective and Success Criteria
- spec.md:8 | ## Architecture Boundaries and Responsibilities
- spec.md:12 | ## Project Structure / Affected Files
- spec.md:16 | ## Interfaces, Data Flow, and Contracts
- spec.md:20 | ## Invariants and Compatibility
- spec.md:24 | ## Validation and Error Semantics
- spec.md:28 | ## Code and Test Constraints
- spec.md:32 | ## Design Decisions and Alternatives
- plan.md:49 | ### Step 1 — 复现与验证锁方案 [done]
- plan.md:55 |   - [x] 基线探针复现超过十分钟的锁在未验证持有者时被移除。
- plan.md:56 |   - [x] Windows 跨进程测试验证互斥、进程终止释放及旧快照读取。
- plan.md:57 | - Acceptance: 记录修复前失败与锁方案实测结果。
- plan.md:62 | ### Step 2 — 实现索引协调 [done]
- plan.md:68 |   - [x] 手动与自动构建共用锁，忙时返回 INDEX_BUSY。
- plan.md:69 |   - [x] 发布独占、读取共享锁；中断标记触发重新构建。
- plan.md:70 | - Acceptance: A1–A3 通过，正常搜索不退化。
- plan.md:75 | ### Step 3 — 验证和审查 [done]
- plan.md:81 |   - [x] 构建、类型检查、定向测试和 Windows 全量测试通过。
- plan.md:82 |   - [x] 已复核用户修改与验收；Linux CI 为后续验证。
- plan.md:83 | - Acceptance: A4 达成或明确阻塞与证据。
