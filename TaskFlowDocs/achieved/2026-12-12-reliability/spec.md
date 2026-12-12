# 会话删除和网页读取设计
> Task version: v1

## Objective and Success Criteria

满足 PRD A1–A4。

## Architecture Boundaries and Responsibilities

会话生命周期层负责跨进程共享/独占使用；删除层持独占权后核对有效性和年龄；提取层负责字节限制和错误传播。

## Project Structure / Affected Files

`cli/src/deep/session*`、`cli/src/commands/session.ts`、会话入口和长网络操作、`cli/src/deep/extractor.ts`、相关测试及 README。

## Interfaces, Data Flow, and Contracts

按可规范化的会话身份选择位于待删目录之外的持久锁；会话操作持共享权，删除持独占权，进程退出自动释放；嵌套使用不能死锁。批量回执区分删除、占用、已更新和其他错误。提取用 Web 流累加已解压字节，超限取消并返回可识别错误。

## Invariants and Compatibility

锁存活不能依靠可被删掉的会话目录；不能按年龄抢占持有者；必须处理创建、删除和重建间隙。混用旧版本不受保护，不增加兼容代码。

## Validation and Error Semantics

不能把权限或 I/O 错误伪装为不存在；部分批量失败必须可观察。超限时不能再触发其他提取器下载同一响应。

## Code and Test Constraints

跨进程测试用隔离临时目录；长网络请求、占用和终止恢复、更新与删除竞争都需验证。分块流验证无/伪造长度、多字节、恰好上限、超限和取消。不得削弱现有测试。

## Design Decisions and Alternatives

SQLite 锁仅作为候选，先实测 Windows/Linux 行为及生命周期；网络 I/O 外的事务锁不足以保护长请求。

## Open Questions

具体参与者覆盖范围和持久锁文件位置需在复现时核对，不得牺牲只读路径契约。
