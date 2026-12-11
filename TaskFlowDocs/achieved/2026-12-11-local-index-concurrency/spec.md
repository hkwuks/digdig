# 本地文档索引并发设计
> Task version: v2

## Objective and Success Criteria

满足 PRD 的 A1–A4，先重现缺陷。

## Architecture Boundaries and Responsibilities

索引层负责对目录的读写协调与一致快照；CLI 负责将占用映射为可识别错误；搜索层使用同一代的索引及元数据。

## Project Structure / Affected Files

`cli/src/deep/local-doc/indexer.ts`、`searcher.ts`、`cli/src/commands/doc-index.ts` 和相关测试；必要时更新 README 限制说明。

## Interfaces, Data Flow, and Contracts

同一目录构建共用 SQLite 构建锁；快照读取使用共享锁，发布索引和元数据使用独占锁。忙时立即报告 INDEX_BUSY；内部函数避免重入锁。写入开始前设置中断标记；元数据先写同目录临时文件，完成后原子替换，成功发布后移除标记；下次访问发现标记时使用上一份完整元数据重建。Windows 跨进程探针已验证互斥及释放。

## Invariants and Compatibility

不允许活跃锁按年龄被抢；锁清理不能误删另一持有者。用户要求不新增兼容代码，不承诺混用新旧版本；旧数据不做无授权迁移。

## Validation and Error Semantics

只将确认的锁竞争映射为 INDEX_BUSY，权限及 I/O 错误保持真实错误。索引写入异常或进程终止时不得误报成功；读到不完整状态时可明确失败或安全恢复。

## Code and Test Constraints

使用隔离临时目录；覆盖两个真实进程、异常退出、长任务及读取一致性；不新增依赖，不降低现有校验。

## Design Decisions and Alternatives

SQLite 文件锁避免仅凭时间抢占；必须验证目标平台行为。单纯锁定写入不能使两个文件成为原子事务，因此要独立处理读一致性和中断恢复。

## Open Questions

SQLite 在本机 Windows 和 CI Linux 上的锁及进程退出行为需实测；网络文件系统不在支持范围。
