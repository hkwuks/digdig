# 会话删除和网页读取安全
> Task version: v1
> Status: completed

## Goal

共同处理 TF-20261211-6c4871 和 TF-20261211-21633c：避免删除活动会话，并在接收网页正文时限制内存。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

- 删除命令直接删除目录；会话搜索和提取在读写之间可能等待网络，因此只锁数据库事务不能覆盖整个活动期。
- `--older` 先读取更新时间，之后删除；期间新写入可能使过期判断失效。
- 本地 HTML 提取在无 Content-Length 时先读取完整响应再判断大小。
- 用户已同意批量删除跳过占用会话并报告；超过现有 5 MiB 时停止读取并返回错误。
- 历史会话删除参数修复和旧迁移锁任务与本次范围不同。

## Requirements

- 同一会话的活动操作与删除互斥；跨进程，覆盖网络等待和读写生命周期；允许并发使用会话。
- `--older` 在取得删除独占权后重新读取更新时间，跳过不再过期的会话。忙项不删除，继续处理其他项，明确报告部分结果和失败。
- 本地 HTML 正文按字节流限制，达到上限时终止读取，返回超限错误，不进行会绕过限制的回退。
- 兼顾多字节字符、空响应、错误和取消；不新增兼容代码。

## Acceptance Criteria

- A1：真实跨进程长搜索或提取期间删除同一会话被拒绝；操作完成或进程退出后可删除。
- A2：批量删除跳过占用项且报告；取得独占权后重新检查年龄，刚更新的会话不删除。
- A3：无或错误 Content-Length 的分块响应超限时读取停止，不继续下载或使用回退；不超过限制的 UTF-8 正常解析。
- A4：行为测试先复现缺陷再通过，构建、类型检查和适当回归通过。

## External Facts

- Depends on external facts: yes
- Source: https://sqlite.org/lockingv3.html
- What it settled: SQLite 文件锁支持跨进程共享与独占，但不应假定网络文件系统的锁可靠。
- Source: https://undici.nodejs.org/api/Fetch
- What it settled: Node fetch 响应体是可读取或取消的 Web 流。

## In Scope

会话生命周期与删除协调、批量回执、本地 HTML 响应体上限和测试。

## Out of Scope

其他外部提供商响应大小、混用旧版本的锁兼容、网络文件系统、会话以外的删除行为。

## Risks / Deferred Items

旧版进程不参与新保护；需要在文档标注不能混用。锁文件不能置于删除目标之内；外部持久锁文件及路径别名需处理。

## Open Questions

具体锁存储和会话命令入口应通过复现与调用链核验；不得用只覆盖数据库事务的局部锁冒充长请求保护。
