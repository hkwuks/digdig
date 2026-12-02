# PRD — 修复配置加载和初始化向导，收尾 D11
> Task version: v1
> Status: completed

## Goal

解决两个剩余的配置缺陷，复核并收尾 D11 记录。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

- 本地 `main` 已快进到远端 `1f336cf`。同步前的未提交 Todo 改动保存在 Git stash。
- 用此基线构建后，将项目配置写成 JSON `null`，`dg --help` 退出码为 1，stderr 出现未捕获的 `TypeError`。原因是读取函数以类型标注代替顶层对象验证，模块初始化随后直接访问字段。
- 再次运行向导时，默认引擎的回车回退到旧值，允许列表空输入也保留旧值。当前两处提示说空输入会清空或允许全部。
- D11 原七项在现有源码中已有修复或移除。三个延后的度数辅助函数在生产路径没有调用，测试里仍专门覆盖它们。

## Requirements

- 配置顶层须为 JSON 对象。读取无效配置时，CLI 使用默认值并通过 stderr 给出带路径的提示。向导加载失败时提示原因并使用初始值。错误输出不得包含配置正文或密钥。
- 默认引擎与允许列表的输入规则一致。回车保留当前值，输入 `-` 分别清空默认引擎和允许所有引擎，直接输入引擎名或逗号分隔的列表可替换当前值。
- D11 只处理当前仍存在的已知遗留。用现有回归确认原七项的处置，仅移除已无生产调用的三个辅助函数及专属测试，保留仍被调用的 `getEntityDegree`。

## Acceptance Criteria

- AC1（`TF-20261201-a0000e`）：JSON 顶层 `null` 或其他非对象时，常规 CLI 可启动，stderr 包含配置路径与对象要求。向导使用默认配置并可完成保存。对象配置及 UTF-8 BOM 的现有行为继续通过测试。
- AC2（`TF-20261201-a0000f`）：真实向导测试覆盖两个输入各自的保留、清空和替换，提示与保存后的 JSON 对应。API 密钥的已有保留与不回显测试通过。
- AC3（`TF-20261103-761aa5`）：记录原七项复核结果，现有回归通过。删除 `getEntitiesWithDegrees`、`adaptiveDegreeRange`、`filterEntitiesByDegree` 及专属测试后，`getEntityDegree` 与生产调用仍通过构建及测试。

## External Facts

- Depends on external facts: no
- Why not: 行为由 `cli/src/config.ts`、`cli/src/init.ts`、`cli/src/deep/degree-utils.ts`、已合入的 TaskFlow 记录与本仓库回归确定。

## In Scope

三条已登记 Todo，包含 D11 的七项既有修复复核和三处无生产调用的遗留清理。

## Out of Scope

L2 研究、恢复采样链、重写向导、逐字段配置迁移与版本发布。

## Risks / Deferred Items

无效配置提示采用安全的路径和固定说明，避免把解析错误中可能出现的密钥片段输出。D11 更早记录的未指定重构遗留需要另有证据和范围。

## Open Questions

待用户确认上述 v1 计划。
