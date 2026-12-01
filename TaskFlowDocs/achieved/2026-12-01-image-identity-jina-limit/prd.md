# 搜索图片身份与 Jina 搜索请求条数
> Task version: v1
> Status: completed

## Task Kind

- Kind: defect

## Goal

不同来源页或不同图片地址应分别保留。给 Jina 发送调用者实际选用的搜索条数。

## Background / Confirmed Facts

在 3fde61d 上，同一来源页的两条 Firecrawl 图片结果经过融合仅余一条。Jina 搜索 limit=1 的出站 URL 只有 q，模拟返回三条后客户端才裁为一条。实现基线已快进到包含 PR #83 的 0cd3819。

## Requirements

- 图片身份为来源页与图片地址的组合。保留 url、imageUrl 原义，相同组合的重复结果仍去重。
- 本地搜索回执、导入、会话与结果图使用一致的图片身份，来源页的正文提取按 URL 处理。
- Jina 搜索调用使用 num 显式发送有效请求条数，上限 20，按本次 limit 取值。回执和本地显示共享条数限制。一次搜索发出一个请求。

## Acceptance Criteria

- 同页多图、同图不同来源、重复组合、同来源普通网页与图片混合，都得到正确结果与计数。
- 会话重复写入、重新读取和批准后的结果 ID 稳定；来源页提取不会因多张图片而重复请求。
- 捕获 Jina 搜索出站 URL，覆盖 1、上限和超出上限，确认结果和限额说明。运行类型检查、构建及全量测试。

## External Facts

- Depends on external facts: yes
- Source: https://raw.githubusercontent.com/jina-ai/reader/main/src/api/searcher.ts
- What it settled: s.jina.ai 的 num 控制本次搜索的条数，公开处理器接受至 20。
- Source: https://jina.ai/api-dashboard/pricing/
- What it settled: 搜索按每次请求至少 10,000 个 Jina 计费 token 计量，不能把少取结果等同于费用同比下降。
