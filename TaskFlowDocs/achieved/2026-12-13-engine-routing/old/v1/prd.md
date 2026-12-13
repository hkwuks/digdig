# 统一 dg 直连引擎发现、搜索路由和错误回执
> Task version: v1
> Status: checking

## Goal

让列表、搜索回执和会话来源准确反映 dg 与 SearXNG 的引擎分工。

## Task Kind
- Kind: defect

## Background / Confirmed Facts

- SearXNG 的 `settings.yml` 管理服务器引擎。dg 的 `digdig.config.json` 从项目早期就有自己的 `allowedEngines`。
- 在本机模拟 SearXNG 报同名 `ollama` 时，列表声称该名字来自服务器，搜索却按 dg 直连处理。服务器返回的同名结果写入会话时被误记成直连。
- 混合请求中，缺少本地配置会使所有路由提前退出，已有 SearXNG 配置但服务器故障时却能保留直连结果。错误的引擎配置类型会让 CLI 直接退出。

## Requirements

- 七个直连名称由 dg 保留。列表不把这些同名项列为 SearXNG 路由。会话保留实际路由和结果引擎名。
- 用户已确认混合请求继续执行可用后端。未配置和执行失败使用同一种逐后端回执。
- 无效引擎配置类型在 CLI 搜索和发现中报告字段明确的 JSON 错误。现有有效 `allowedEngines` 的作用域和选择顺序继续按历史约定执行。
- 对齐 CLI 帮助、双语 README 和项目 Skill。

## Acceptance Criteria

- A1：同名 `ollama` 等项只通过合法的 dg 直连入口列出。真实 SearXNG 的结果仍记录为 `tool: digdig`，同时保留引擎名。
- A2：可用后端继续执行。该请求中的每条查询都记录未配置后端，全部不可用时返回结构化错误，保持只选未配置后端时的错误码。
- A3：手工配置中类型错误的引擎字段不发送搜索请求，并给出可读的 JSON 错误。
- A4：帮助、README 和 Skill 描述同一组直连引擎、发现边界和部分失败规则。

## External Facts
- Depends on external facts: no
- Why not: 合同由用户确认和 `cli/src/runCli.ts`、`cli/src/config.ts`、现有回归决定，SearXNG 响应可本地模拟。

## In Scope

引擎发现、搜索路由、会话来源、引擎配置的结构化错误及相应文档和回归。

## Out of Scope

取消有效的 dg 白名单、修改 SearXNG 实例配置、发布、PR。

## Risks / Deferred Items

保留现有配置字段语义。是否移除该字段需要独立决定，因现有配置可能用它限制搜索。
