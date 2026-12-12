# Spec — Jina 限流后停止批量请求
> Task version: v1
> Status: planning

## Objective and Success Criteria

覆盖 A1–A3，保留运行中结果并阻止限流后的新 Jina 请求。

## Architecture Boundaries and Responsibilities

Jina 提取入口读取当前批次状态，遇到限流即关闭该批次的 Jina 派发。批次调度保留已发出的结果，仍允许其他方法进行自动提取。命令汇总已尝试、已失败和待处理结果，只将已尝试项交给会话写入。

## Project Structure / Affected Files

`cli/src/deep/extractor.ts`、`cli/src/commands/extract.ts` 和提取集成测试。按 `CONTRIBUTING.md` 与 `CODE_STYLE.md` 验证。

## Interfaces, Data Flow, and Contracts

批次返回实际提取结果或只含 URL 与 deferred 标记的条目。CLI 回执在有推迟时加 deferred 列表及 stats.deferred。待处理项不会被缺失结果检查补成失败。全失败时保留 JINA_RATE_LIMITED；部分成功时保留成功信封和限流信息。多个已尝试限流项有时间时，以最新 retryAt 指导下一次请求。

## Invariants and Compatibility

未曾限流的批次保留现有回执。已发出的网络请求继续完成。调用在返回时释放会话提取锁。后续尝试由调用方根据回执发起。

## Validation and Error Semantics

覆盖全部失败、部分成功、日期和缺省等待、自动回退，以及 SQLite 中的失败记录。未派发项不计入失败数。

## Code and Test Constraints

模拟 429 与正文响应，不实际调用 Jina。构建后运行全量测试。

## Design Decisions and Alternatives

每次 extractBatch 独立维护派发状态。未派发作为明确的内部结果项，保留真正缺失结果的错误语义。调用不在原地等待，也不实现主动重试循环。

## Open Questions

无。
