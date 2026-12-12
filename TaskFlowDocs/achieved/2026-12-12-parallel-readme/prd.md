# 补充 Parallel MCP 搜索说明
> Task version: v1
> Status: completed

## Goal

在中英文 README 中说明已接入的 Parallel MCP 搜索。

## Task Kind

- Kind: internal

## Background / Confirmed Facts

PR #88 在 CLI 中接入 Parallel MCP 的 `web_search`，README 尚无该提供商的专门用法。

## Requirements

说明免 API key、显式指定引擎的命令、引擎允许列表、最多 10 条结果及不支持转发的通用筛选条件；区分 CLI 直连和宿主 MCP。

## Acceptance Criteria

- A1：中英文 README 有对应命令与准确使用条件。
- A2：内容与当前 CLI 实现一致，不暗示不指定引擎时自动选择 Parallel。

## External Facts

- Depends on external facts: no
- Why not: `cli/src/parallel-search.ts` 和 `cli/src/runCli.ts` 定义了请求方式、引擎选择与结果上限。

## In Scope

根目录中英文 README。

## Out of Scope

修改搜索实现、其他 README 问题、发布版本。

## Risks / Deferred Items

外部服务可能改变访问策略，说明以当前实现和服务响应为准。

## Open Questions

无。
