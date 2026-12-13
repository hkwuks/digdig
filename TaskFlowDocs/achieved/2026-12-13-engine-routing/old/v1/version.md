# Archived Version v1 — Plan — 统一 dg 直连引擎发现、搜索路由和错误回执
> Task: 2026-12-13-engine-routing
> Version: v1
> Status: superseded
> Archived: 2026-12-13 15:40 +0800
> Superseded by: v2
> Archive mode: file

## Change Summary
用户确认取消 dg 的默认引擎和允许列表。仅保留显式选择，省略时由 SearXNG 管理默认引擎。v1 代码和完整记录见 Git 检查点 `6cc2119`。

## Archived Materials
- prd.md
- spec.md

## Restore
Read the archived v1 core docs from a new temporary restore root. Do not overwrite the current task root.

## Inheritance Baseline

- prd.md:5 | ## Goal
- prd.md:18 | ## Requirements
- prd.md:20 | - 七个直连名称由 dg 保留。列表不把这些同名项列为 SearXNG 路由。会话保留实际路由和结果引擎名。
- prd.md:21 | - 用户已确认混合请求继续执行可用后端。未配置和执行失败使用同一种逐后端回执。
- prd.md:22 | - 无效引擎配置类型在 CLI 搜索和发现中报告字段明确的 JSON 错误。现有有效 `allowedEngines` 的作用域和选择顺序继续按历史约定执行。
- prd.md:23 | - 对齐 CLI 帮助、双语 README 和项目 Skill。
- prd.md:25 | ## Acceptance Criteria
- prd.md:27 | - A1：同名 `ollama` 等项只通过合法的 dg 直连入口列出。真实 SearXNG 的结果仍记录为 `tool: digdig`，同时保留引擎名。
- prd.md:28 | - A2：可用后端继续执行。该请求中的每条查询都记录未配置后端，全部不可用时返回结构化错误，保持只选未配置后端时的错误码。
- prd.md:29 | - A3：手工配置中类型错误的引擎字段不发送搜索请求，并给出可读的 JSON 错误。
- prd.md:30 | - A4：帮助、README 和 Skill 描述同一组直连引擎、发现边界和部分失败规则。
- prd.md:36 | ## In Scope
- prd.md:40 | ## Out of Scope
- prd.md:44 | ## Risks / Deferred Items
- spec.md:4 | ## Objective and Success Criteria
- spec.md:8 | ## Architecture Boundaries and Responsibilities
- spec.md:12 | ## Interfaces, Data Flow, and Contracts
- spec.md:14 | - 保留 `engines`、`sources.server`、`sources.local` 和 `providers`。服务器报告的保留名称从服务器列表移除，已配置且可选择的保留名称只出现在本地来源。
- spec.md:15 | - 搜索沿用 `providerResults` 的条目结构。只要至少一个选定后端执行成功，保留该部分数据。所有后端失败时，主要错误沿用现有错误 envelope，并附逐后端回执。
- spec.md:16 | - 融合从实际响应获得工具来源。SearXNG 继续使用 `tool: digdig`，直连使用 provider 名。结果的 `engine` 不变。
- spec.md:18 | ## Invariants and Compatibility
- spec.md:22 | ## Validation and Error Semantics
- spec.md:24 | - `baseUrl` 缺失由 SearXNG 路由报告 `CONFIG_MISSING`。
- spec.md:25 | - 缺必需直连配置报告 `PROVIDER_NOT_CONFIGURED`，可用后端继续执行。
- spec.md:26 | - `defaultEngine` 接受字符串，`allowedEngines` 接受字符串数组。搜索和列表在类型错误时返回带字段名的 JSON 配置错误。
- spec.md:28 | ## Code and Test Constraints
- plan.md:46 | ### Step 1 — 引擎发现和搜索回执 [done]
- plan.md:51 |   - [x] 写并运行失败回归。
- plan.md:52 |   - [x] 修复路由、回执和配置验证。
- plan.md:53 |   - [x] 通过相关回归。
- plan.md:54 | - Acceptance: A1–A3。
- plan.md:59 | ### Step 2 — 文档和全量验证 [done]
- plan.md:64 |   - [x] 对齐引擎发现、完整引擎名及部分失败说明。
- plan.md:65 |   - [x] 运行构建、全量测试和文档打包检查。
- plan.md:66 | - Acceptance: A4。
