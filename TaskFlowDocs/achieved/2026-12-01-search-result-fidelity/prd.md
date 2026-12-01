# 搜索结果计数、查询去重与直接答案
> Task version: v1
> Status: completed

## Task Kind

- Kind: defect

## Goal

SearXNG 从指定页起按需补齐有效结果，重复查询只发起一次，Markdown 先展示直接答案。

## Background / Confirmed Facts

基线 3fde61d：上游 A、A、B、C 配合 limit=2 只显示 A，received=2；A,B,B 产生三次请求并颠倒 A,B 的排名；只有答案时 Markdown 显示空结果。以上均从 CLI 入口复现。

## Requirements

- 统计实际收到的全部行，按现有 URL 和正文去重规则判断有效结果。从请求页连续翻页直到满足 limit、空页、重复页或上游失败；分页作为同一提供方的一次排名。
- 同一批查询去掉首尾空格后按原文、首次顺序去重；保留大小写和内部空格。
- Markdown 在网页结果前显示直接答案，只有答案时不显示空结果提示；保留 JSON 中的原始答案信息。

## Acceptance Criteria

- A、A、B、C 取两条得到 A、B，received=4。页数不足时补页且保留过滤条件；末页、重复页和续页错误均可结束并保留已取得的信息。
- 重复的批量查询与去重输入请求次数、回执及排名一致。
- 验证答案与网页并存、仅有答案、都为空三种结果。类型检查、构建和全量测试通过。

## External Facts

- Depends on external facts: yes
- Source: https://docs.searxng.org/dev/search_api.html
- What it settled: 分页参数是 pageno，起始值为 1。
- Source: https://raw.githubusercontent.com/searxng/searxng/master/searx/webutils.py
- What it settled: JSON 返回本页 results 和结构化 answers，不提供下一页游标。

## Out of Scope

Firecrawl 图片身份、Jina 条数和其他待办。
