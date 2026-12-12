# 修正空输入和超限的提取回执
> Task version: v1
> Status: completed

## Goal

避免脚本把未执行的空提取当成功，或循环重试响应过大的页面。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

空输入落入零计数成功分支。超限异常在提取器中已截断下载，但命令层所有失败统称为可重试。

## Requirements

空输入返回 NO_URLS。超限在单项标明不可重试；全失败批次在仍有可重试项时保留重试提示。

## Acceptance Criteria

- A1：无 URL、显式空列表或会话待提取列表为空时都返回 NO_URLS，正常会话待提取与显式浏览器限制保留。
- A2：单独超限为不可重试，超限加临时错误时批次仍可重试，超限项仍明确不可重试。

## External Facts

- Depends on external facts: no
- Why not: `cli/src/commands/extract.ts` 与 `cli/src/deep/extractor.ts` 的本地复现已经确定回执产生位置。

## In Scope

提取器、批量命令、失败元数据类型及现有测试。

## Out of Scope

调整抓取大小、自动重试策略、网络边界和 npm 发版。

## Risks / Deferred Items

会话特定错误的提示与现有 Jina 限流回执需要保留。

## Open Questions

无。
