# PRD — 修复搜索与会话审核的八项 P2 问题
> Task version: v1
> Status: completed

## Goal

按已确认的 P2 范围修复会话审批、证据候选、本地文档搜索及外部搜索导入后的候选读取。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

- 基线为 `main@8fc9cf4`。两次相同本地搜索把相同正文的 revision 从 1 改为 2。第一次的 revision 在真实 CLI 审批入口被拒绝。
- 相同英文句子重复出现时，证据候选错误地共用同一个起点，且能挤掉第二个来源。完整中文短句会被长度过滤。
- 本地搜索已有索引刷新结果，命令回执未透传。零命中分支把待审数写死为零，来源路径手工拼接为 URL。
- 审批成功回执使用审批前的待审数据。外部结果导入仅提供待提取数量，缺少单独读取候选的入口。
- 七项已有基线运行记录，见 `TaskFlowDocs/todo.md`。待提取列表的缺口由命令入口和回执实现确认，实施时用 CLI 测试覆盖。

## Requirements

- 维持现有审批的乐观并发检查与证据文本定位约束。
- 在读取端提供独立的待提取候选视图，并将索引状态和当前待审数量交给调用者。
- 含特殊字符的本地路径应能从结果来源链接准确还原。

## Acceptance Criteria

- AC1（`TF-20261202-aea12e`）：本地正文和其他有效结果字段一致时，重复同一搜索不使待审 revision 失效。正文更新后依然需要用最新 revision 审批。
- AC2（`TF-20261201-a00007`）：重复引文只占一个同文档名额。返回的偏移能定位到实际分句，另一来源的匹配引文可以入选。
- AC3（`TF-20261201-a00008`）：已批准正文“电池保修三年。”可成为同文主张的候选。
- AC4（`TF-20261201-a0000c`）：刷新失败并使用旧索引时，`doc-search` 成功 JSON 返回 `freshness: 'stale'`、`refreshed: false` 及所用索引时间。
- AC5（`TF-20261201-a00009`）：宿主导入结果后可按需读取待提取候选的 ID、标题、URL、短摘录。读取无状态写入，导入回执保持简短。
- AC6（`TF-20261201-a0000a`）：30 条待审里成功批准 1 条，回执报告剩余 29 条并避免整份旧待审清单。
- AC7（`TF-20261201-a0000b`）：3 条待审时执行零命中本地查询，返回 `added: 0`、`totalPending: 3`。
- AC8（`TF-20261201-a0000d`）：“设计#草稿.md”的来源 URL 可解码为原始文件路径，并且仅 chunk 标记作为 URL 片段。

## External Facts

- Depends on external facts: no
- Why not: 各项由现有 CLI 协议、本地检索、会话存储和测试夹具决定，见 `cli/src/runCli.ts`、`cli/src/deep/session.ts`、`cli/src/deep/local-doc/searcher.ts` 和 `cli/src/claims/deterministic-checks.ts`。

## In Scope

八项 P2 的实现、验证和随新增命令更新的使用说明。

## Out of Scope

P3 配置与向导、索引自动刷新策略、历史链接迁移、供应商调用和版本发布。

## Risks / Deferred Items

带井号且已存入旧会话的来源 URL 可能形成新结果 ID。验证普通本地路径的结果身份和 revision，同时覆盖已有会话的首轮重复查询。

## Open Questions

审批对象为本任务 v1 的八项范围与接口。
