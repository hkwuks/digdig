# 会话批量提取跳过不可重试结果
> Task version: v1
> Status: completed

## Goal

让同一个会话的自动批量提取遵守已记录的逐页重试提示。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

PR #98 已在超限结果中写入 `lastFailure.retryable: false`。实测同一会话两次自动提取，第一次回执明确不可重试，但存储层按 `failureCount < 2` 仍在第二次选中该页。

## Requirements

会话待提取筛选排除明确标记不可重试的条目。保留显式 URL 入口及现有临时失败、Jina 限流规则。

## Acceptance Criteria

- A1：第一次批量提取记录不可重试和暂时性失败后，下一次只向提取器提交临时失败的 URL。
- A2：显式指定超限 URL 仍进入提取。若所有未提取 URL 都已不可重试，自动模式返回 NO_URLS 且不调用提取器。

## External Facts

- Depends on external facts: no
- Why not: 筛选、失败写入和显式模式均由 `cli/src/deep/session.ts` 与 `cli/src/commands/extract.ts` 定义。

## In Scope

`cli/src/deep/session.ts` 的待提取筛选与 `cli/test/unit/commands/extract.test.ts` 的回归用例。

## Out of Scope

响应大小和 Jina 策略调整、会话格式变更、发版。

## Risks / Deferred Items

按单项重试标志决定自动筛选。没有明确标志的现有失败仍沿用失败计数。

## Open Questions

无。
