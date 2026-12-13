# Spec — 统一 dg 直连引擎发现、搜索路由和错误回执
> Task version: v1

## Objective and Success Criteria

列表列出的保留名称始终对应同一条 dg 直连路由。搜索在单个路由不可用时仍能报告其他路由结果。

## Architecture Boundaries and Responsibilities

`runCli.ts` 持有直连名称集合并用于拆分路由和过滤 SearXNG 发现结果。SearXNG 决定实际可用的服务器引擎，dg 从本地配置和已安装 CLI 判断直连条件。

## Interfaces, Data Flow, and Contracts

- 保留 `engines`、`sources.server`、`sources.local` 和 `providers`。服务器报告的保留名称从服务器列表移除，已配置且可选择的保留名称只出现在本地来源。
- 搜索沿用 `providerResults` 的条目结构。只要至少一个选定后端执行成功，保留该部分数据。所有后端失败时，主要错误沿用现有错误 envelope，并附逐后端回执。
- 融合从实际响应获得工具来源。SearXNG 继续使用 `tool: digdig`，直连使用 provider 名。结果的 `engine` 不变。

## Invariants and Compatibility

显式引擎、默认引擎、有效白名单的原有顺序保持。对不通过白名单的请求继续报 `INVALID_ENGINES`。各路由仅执行被选中的提供商。

## Validation and Error Semantics

- `baseUrl` 缺失由 SearXNG 路由报告 `CONFIG_MISSING`。
- 缺必需直连配置报告 `PROVIDER_NOT_CONFIGURED`，可用后端继续执行。
- `defaultEngine` 接受字符串，`allowedEngines` 接受字符串数组。搜索和列表在类型错误时返回带字段名的 JSON 配置错误。

## Code and Test Constraints

沿用 CLI envelope、Vitest 测试替身与项目 npm 打包。禁止用真实付费请求作为测试前提。
