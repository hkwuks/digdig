# P1 · 按服务转发并报告搜索条件
> Task version: v1
> Status: completed

## Goal

对每个查询服务实际发送其支持的时间、语言、分类及页码条件，并在结果中说明每项条件的去向。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

混合搜索 `dg q -e exa,google --time day -c news --lang zh --page 2` 可以复现。原 Exa 请求体只含 query、numResults、type 和 contents。上一轮回执把四个条件都列成 Exa 无法转发。

## Requirements

- HTTP 和已安装的官方搜索 CLI 共用条件映射。仅在整组分类可表达时发送分类。
- 按提供方报告已转发、未转发及调用失败时无法确认的条件。普通查询省略此回执。
- 说明索引升级对已保存会话证据的影响。

## Acceptance Criteria

- 混合查询同时核对 SearXNG、Exa 的实际请求以及 JSON、Markdown 回执。
- 通过抓取请求参数和命令参数验证各路线。失败、普通查询和多分类组合有回归覆盖。
- 类型检查、构建及现有全量测试通过。

## External Facts

- Depends on external facts: yes
- Source: https://exa.ai/docs/reference/search
- What it settled: 发布时间和单一新闻类别。
- Source: https://docs.tavily.com/documentation/api-reference/endpoint/search
- What it settled: 时间、语言和主题的请求字段。
- Source: https://docs.firecrawl.dev/api-reference/endpoint/search
- What it settled: 时间与多来源搜索，结果按来源分组。
- Source: https://raw.githubusercontent.com/jina-ai/reader/main/src/api/searcher.ts
- What it settled: 搜索处理器将 page、hl 和 type 传给搜索后端。

## In Scope

直连搜索适配器、搜索输出、中英文使用说明、回归验证。

## Out of Scope

另行登记的 P2 和 P3 待办、服务端搜索算法和已保存会话的重写。
