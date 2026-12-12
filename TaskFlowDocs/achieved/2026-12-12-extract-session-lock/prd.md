# 修复会话并发提取与 Jina 日期
> Task version: v1
> Status: completed

## Goal

防止相同会话的并行调用重复抓取页面或连续扣除失败次数。让 Jina 限流回执中的重试时刻与 HTTP 头一致。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

在远端 main a23aa39，用两个真实 CLI 进程和模拟临时网络失败复现。单次批量失败后仍有一个候选，两个重叠批次会针对同一页各发起一次提取，失败计数到 2 后候选消失。
Jina 模拟 429 以 IMF-fixdate 和 asctime 分别返回相同的 UTC 时刻。Windows UTC+8 中常用格式准确，asctime 实际早 8 小时。SQLite 验证显示现有守卫可用即时事务预留独占提取资格，仍允许普通读取，并阻止删除。

## Requirements

同一会话的提取命令互斥，第二个命令立即返回可重试的 SESSION_BUSY。按 HTTP 标准处理三种日期格式，保留秒数、限流标识及缺省等待行为。

## Acceptance Criteria

- A1：两个进程对同一会话提出重叠提取时，同一页面同时只有一个实际提取，未执行提取的一方不扣该页的失败次数。
- A2：首个进程结束或异常退出后，会话可继续提取。不同会话可同时工作，其他会话操作保持可用。
- A3：在非 UTC 时区，通过真实 CLI 限流回执验证 IMF-fixdate、RFC 850 和 asctime 日期，覆盖 RFC 850 的两位年份边界。

## External Facts

- Depends on external facts: yes
- Source: https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7
- What it settled: HTTP 日期使用 UTC，asctime 格式虽无时区标识也按 UTC 解释。
- Source: https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3
- What it settled: Retry-After 接受 HTTP 日期与非负秒数。

## In Scope

有会话的提取命令、跨进程协调、Jina 抽取日期解析及相关测试。

## Out of Scope

新增任务调度服务、修改存储格式、替换提取服务和 npm 发版。

## Risks / Deferred Items

协调锁必须在进程退出后释放，并允许普通读取。测试模拟服务响应，避免对外发请求。

## Open Questions

无。用户已选择会话级互斥、立即返回 SESSION_BUSY 和三种 HTTP 日期格式。
