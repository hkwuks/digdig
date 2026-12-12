# 拆分 Parallel 实际 CLI 测试
> Task version: v1
> Status: completed

## Goal

消除完整测试因四次 CLI 启动累加而超时的问题。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

4c060bc 的 CLI 在 Windows 默认全量运行中 959 项通过、1 项在 5 秒用例超时。该用例串行跑四个独立 CLI 调用。

## Requirements

拆成独立用例，每项使用独立配置目录和明确的子进程超时。保留真实 CLI 行为测试。

## Acceptance Criteria

- A1：仍覆盖引擎探测、默认搜索缺少配置、允许列表过滤和拒绝运行。
- A2：Windows 默认全量测试通过，未修改全局超时。

## External Facts

- Depends on external facts: no
- Why not: `cli/test/integration/parallel-discovery.test.ts` 的启动顺序、本地重现和 `cli/vitest.config.ts` 的测试配置已确定原因。

## In Scope

`cli/test/integration/parallel-discovery.test.ts`。

## Out of Scope

改变 Parallel 搜索行为、全局 Vitest 超时和 CI 平台。

## Risks / Deferred Items

高负载时单子进程仍可能超时，测试应保留有界超时及清晰诊断。

## Open Questions

无。
