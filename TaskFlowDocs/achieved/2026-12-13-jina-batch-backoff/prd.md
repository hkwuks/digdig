# Jina 限流后停止批量请求
> Task version: v1
> Status: completed

## Goal

让 Jina 限流后不再发出新请求，避免尚未请求的页面丢失重试资格。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

在 main `26a770c` 实测，带 12 个 URL 的显式 Jina 提取收到首批 429 和 60 秒 Retry-After 后，仍发出剩下 9 个请求。命令会把缺失的普通提取结果归为失败，因此调度停止需要明确的待处理结果。

## Requirements

从遇到限流起停止向 Jina 发新请求，保留已开始的结果。回执单独列出因限流推迟的 URL，不扣页面失败次数，继续返回已知的等待时间。

## Acceptance Criteria

- A1：显式 Jina 批次首批遇 429 后后续 URL 不发出请求，回执列出待处理 URL；真实 SQLite 中它们没有新的失败记录。
- A2：部分成功保留正文和既有成功回执。限流缺少 Retry-After 时仍停止并返回限流信息。
- A3：自动回退到 Jina 时使用同一批次信号，其他抓取方法仍正常工作。提取成功、真正的普通失败和未派发状态各自正确统计。

## External Facts

- Depends on external facts: yes
- Source: https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3
- What it settled: Retry-After 是服务端建议的再次请求时间。
- Source: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
- What it settled: 429 即表示限流，Retry-After 可以省略。

## In Scope

当前提取批次的 Jina 派发、待处理回执及会话写入、回归测试。

## Out of Scope

跨命令持久化冷却、后台自动重试、改变本地速率额度、npm 发版。

## Open Questions

无。
