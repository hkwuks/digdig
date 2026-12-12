# 修复本地搜索、结果导入和 Jina 限流
> Task version: v1
> Status: completed

## Goal

让脚本能区分参数错误、有效空结果和延迟重试，避免会话收进无法提取的 URL 或丢失被限流的页面。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

在 v0.1.5 复现：`doc-search --top bad` 返回成功，`--top 1trailing` 被截为 1。空 URL 和非 URL 的字符串能导入并出现在待提取队列。模拟 Jina 429 带日期或不带 `Retry-After` 时，连续两次后页面退出待提取队列；带秒数时不会。

## Requirements

Jina 通过 HTTP 状态及本地限流器识别限流，独立处理等待时间。CLI 拒绝非法文档数上限；导入在写入会话之前拒绝无效 URL，保留有效 URL 类型。

## Acceptance Criteria

- A1：两次模拟 Jina 429 分别使用秒数、HTTP 日期、缺省等待时间。每种均回报限流并保留待提取资格，有时间时输出计划，无时间时省略时间字段。
- A2：以正常 CLI 路径拒绝不合法、零、超出安全整数范围的 `--top`，正整数保持可查。
- A3：在 `results-add` 导入路径验证空值、非 URL 字符串、混合有效和无效记录。整批出错时无记录写入，有效 URL 仍可导入。

## External Facts

- Depends on external facts: yes
- Source: https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3
- What it settled: HTTP Retry-After 格式支持 HTTP 日期与非负秒数。
- Source: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
- What it settled: 429 表示限流，Retry-After 是可选字段。

## In Scope

`cli/src/deep/extractor.ts`、`cli/src/commands/extract.ts`、`cli/src/deep/session.ts` 的限流标记及存储、CLI 上限和导入验证及回归测试。

## Out of Scope

主动重试、批量导入部分提交、调整支持的 URL 类型、更新本地 Git 配置和 npm 发布。

## Risks / Deferred Items

保留已有回执字段和会话存储的读取方式，确保局部成功与显式提取行为能继续工作。

## Open Questions

无。
