# Spec — 修复会话并发提取与 Jina 日期
> Task version: v1
> Status: planning

## Objective and Success Criteria

覆盖 PRD A1–A3。两个重叠的提取进程只有一个执行，限流日期准确传到 CLI。

## Architecture Boundaries and Responsibilities

会话守卫负责跨进程协调。提取命令在筛选 URL 之前取得会话提取权限，异步请求和回写结束后释放。普通会话数据管理沿用各自的读写事务。Jina 提取器解释 HTTP 等待时间，命令层继续输出已有的限流回执。

## Project Structure / Affected Files

`cli/src/deep/session-use.ts`、`cli/src/commands/extract.ts`、`cli/src/deep/extractor.ts` 及相邻集成测试。执行 `CONTRIBUTING.md` 和 `CODE_STYLE.md` 规定的构建和测试。

## Interfaces, Data Flow, and Contracts

现有每会话 SQLite 守卫用即时事务取得提取资格。正在使用的会话允许读取，删除继续要求排它守卫。已存在提取时返回可重试的 SESSION_BUSY，且未提交失败结果。不同会话以及未指定会话的提取正常运行。
Jina 识别非负秒数及三种 HTTP 日期。asctime 按 UTC，RFC 850 的两位年份按响应时间判断 50 年边界。已过去的重试日期取当前时间。429 缺少有效时间时仍保留限流标记。

## Invariants and Compatibility

沿用现有守卫文件和会话数据格式。自动和显式 URL 模式共享同一会话守卫。提取失败、正常退出和进程终止都能释放数据库连接持有的锁。

## Validation and Error Semantics

使用 SQLite 错误分类中的 SESSION_BUSY。模拟真实进程等待提取时，从另一进程验证既有响应与数据行为。运行带独立时区和时间的 CLI 子进程验证 HTTP 日期。

## Code and Test Constraints

使用既有 SQLite API 及 Vitest，构建后再运行依赖 dist 的测试。

## Design Decisions and Alternatives

采用一把会话级提取锁，遇忙立即返回。使用现有文件和 SQLite 的进程退出行为。日期解析保持秒数路径，统一日期的 UTC 与年份。

## Open Questions

无。
