# Spec — 修复搜索与会话审核的八项 P2 问题
> Task version: v1

## Objective and Success Criteria

以 `prd.md` 的 AC1–AC8 为验收，对应 CLI 输出、会话正确性与候选可用性。

## Architecture Boundaries and Responsibilities

- 会话层判定一次写入是否构成结果变化，并在审批事务中获得操作后的待审数量。
- 本地搜索层负责当前索引元数据和文件路径，命令层透传搜索结果。无命中时从现有会话读取计数。
- 证据候选层负责原文分句定位、排序和去重。来源独立性判断仍由现有审核管线负责。
- 待提取命令复用会话层已有的待提取过滤条件，使用现有 JSON envelope。

## Project Structure / Affected Files

- `cli/src/deep/session.ts`、`cli/src/deep/local-doc/searcher.ts`、`cli/src/commands/doc-search.ts`
- `cli/src/claims/deterministic-checks.ts`、`cli/src/runCli.ts`、`cli/src/commands/results-add.ts` 或邻近的结果命令模块
- 已有本地搜索、证据候选与 CLI 集成测试，及 README 的命令说明

## Interfaces, Data Flow, and Contracts

- `doc-search` 的成功 `data` 加上 `freshness`、`refreshed`、`indexedAt`。时间表示实际加载的索引构建时间。保持现有新鲜度枚举，等不到刷新时明确标记旧索引。首次构建的索引状态可为 fresh，`refreshed` 仍表达已有索引是否刷新。
- `dg results-pending <session> [--limit <n>]` 输出 `{totalPendingExtraction, results}`。默认读取 20 条，`--limit` 接受正整数，保持存储顺序。条目仅包含 `id`、`title`、`url`、`excerpt`，摘录截短至 200 字符，缺失时为空。
- 成功审批回执新增 `totalPending`，由审批事务读取。保留审批计数、图谱变化及已选条目的摘要，移除旧的整份待审快照。
- 引文与偏移沿用 UTF-16 字符索引。每个结果内保留同一引文的一份候选，同分时保持稳定顺序，优先为其他匹配来源保留名额。含汉字的短句可按既有中文匹配阈值参与。

## Invariants and Compatibility

本地搜索使用稳定的索引时间。已有结果在正文等实质输入一致时，仅采集时间差异不得产生待审版本变化。真实正文变化由原有机制更新 revision。URL 用标准文件 URL 构造，再附加 chunk 片段。会话和索引存储格式沿用现有结构。

## Validation and Error Semantics

新列表的 limit 复用 CLI 的正整数验证与错误封套。空队列返回成功与空数组。审批保留真正的 `RESULT_REVISION_CONFLICT`，诊断只使用现有结构化错误。

## Code and Test Constraints

使用 Node 内置 URL API、现有会话接口和 Vitest。先在可运行的 CLI 或会话入口写回归用例，再修复产生错误的层。

## Design Decisions and Alternatives

使用独立的只读命令提供待提取候选，导入命令继续返回计数。索引鲜度由现有元数据传播到调用者，刷新间隔沿用当前策略。

## Open Questions

无额外技术决策待确认。v1 审批在 Plan 中记录。
