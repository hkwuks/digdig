# 本地文档索引并发安全
> Task version: v2
> Status: completed

## Goal
修复两个已选 Todo：TF-20261211-b70057 和 TF-20261211-584d86。多个进程索引同一目录时避免覆盖和误删仍在使用的锁。

## Task Kind

- Kind: defect

## Background / Confirmed Facts

`doc-index` 直接调用构建函数；自动刷新通过 `withIndexLock`。现有锁在目录修改时间超过十分钟时可被移除，未验证持有进程是否存活。索引和元数据分别写入。旧锁问题已复现并修复。PR 复查另复现：写入期间元数据被截断时，恢复失去原有自定义扩展名。

## Requirements

- 手动构建和自动刷新共享跨进程独占保护；同进程内部调用避免重复加锁。
- 活跃操作不因耗时长而失去锁；进程异常结束后后续任务可恢复。
- 检查读取索引和元数据时的一致性并修复本任务涉及的并发窗口。
- 遵守用户禁止新增兼容代码的要求；运行不同版本的进程不得混用同一索引。

## Acceptance Criteria

- A1：两个进程对同一目录执行构建或刷新时，不能同时写入；忙时明确报告。
- A2：活跃锁不因时间流逝失效，持有进程退出后可恢复。
- A3：并发读取不会把不同代的索引与元数据当作一致结果；正常搜索可用。
- A4：原有相关测试、类型检查和构建通过，跨进程测试覆盖以上行为。
- A5：写入元数据途中中断时，上一份有效元数据及自定义扩展名保留，后续可重建索引。

## External Facts

- Depends on external facts: yes
- Source: https://www.sqlite.org/lockingv3.html
- What it settled: SQLite 的跨进程文件锁用于本机文件系统；网络文件系统锁存在限制。
- Source: https://nodejs.org/api/sqlite.html
- What it settled: Node DatabaseSync 支持锁等待超时配置，项目声明的 Node 24 版本具备该能力。

## In Scope

索引写入与读取的一致性、错误语义、相关测试和必要文档。

## Out of Scope

会话删除、网页提取、旧版本进程互操作和网络文件系统支持。

## Risks / Deferred Items

锁保护仅覆盖参与同一协议的进程；异常中断两文件写入的恢复须由实现与测试明确处理，不能假定加锁即使两文件具备事务性。

## Open Questions

无用户决策阻塞；先验证 SQLite 锁和崩溃恢复，再确定可行实现。
