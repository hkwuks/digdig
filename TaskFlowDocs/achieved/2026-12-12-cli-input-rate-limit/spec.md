# Spec — 修复本地搜索、结果导入和 Jina 限流
> Task version: v1
> Status: planning

## Objective and Success Criteria

覆盖 PRD A1–A3。会话和自动化调用方可继续处理临时限流，参数错误有明确非零退出状态。

## Architecture Boundaries and Responsibilities

提取器负责识别 Jina HTTP 和本地限流器的结果，生成可选等待计划。提取命令负责转换回执和汇总批次。会话存储负责依据限流标记决定是否扣除页面本身的提取失败次数。CLI 和导入命令分别在文档查询和会话写入前校验调用参数。

## Project Structure / Affected Files

提取器、命令层、会话层和现有 CLI、导入、提取测试。参考 `CONTRIBUTING.md` 和 `CODE_STYLE.md`。

## Interfaces, Data Flow, and Contracts

- 提取器与会话失败记录新增可选的 `rateLimited` 标记，正向表示已知限流。等待时间继续使用可选的 `retryAfterMs` 和 `retryAt`。
- Jina 批次全失败且有明确限流时继续用 `JINA_RATE_LIMITED`，等待时间无效或缺失时只提供限流信息。混合成功与失败保留现有成功信封及单项失败记录。
- 文档搜索借用严格整数解析并校验正安全整数。无效 `--top` 返回 `INVALID_LIMIT`。
- 导入检查 URL 格式，沿用当前整个批次成功后才写入的行为。有效网页和本地来源 URL 可以继续入库。

## Invariants and Compatibility

现有会话 JSON 无需迁移。成功响应、显式 URL 抽取和真实暂时性网络失败仍走已有逻辑。继续遵循已经验证过的有效 URL 格式。

## Validation and Error Semantics

429 即使没有可用等待时间也必须报告限流且保留重试次数。无效 URL 导入返回 `INVALID_RESULTS`。无效上限返回 `INVALID_LIMIT`。测试使用模拟 Jina 响应和真实 SQLite 会话测实际待提取队列。

## Code and Test Constraints

使用 repo 现有 Vitest 及 TypeScript 约定。构建后再跑全量集成测试。Jina 用例不对外发请求。

## Design Decisions and Alternatives

使用独立标记区分限流与等待时间。缺失时间不自动推定等待秒数。导入仅做 URL 格式检查，不变化现有网络选择规则。

## Open Questions

无。
