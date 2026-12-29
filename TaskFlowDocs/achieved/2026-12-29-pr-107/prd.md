# 修复 PR 107 的 Keenable 回归
> Task version: v1
> Status: completed

## Goal
修复 PR #107 的初始化向导测试超时和 Keenable 搜索结果发布日期丢失。

## Task Kind
- Kind: defect

## Background / Confirmed Facts
- PR 头 7953d66 增加 Keenable，向导遍历七个供应商，集成测试只回答六项。Windows Node 24.24.0 实测三个测试等待保存提示而超时。
- externalSearch 未映射 Keenable 的 published_at；SearchResult 已支持 publishedDate。

## Requirements
- 补全向导测试输入并验证 Keenable 密钥保存、保留及不回显。
- 把 Keenable 响应中字符串 published_at 映射到 publishedDate；无日期时不产生日期。

## Acceptance Criteria
- AC1: 三个向导集成测试通过，覆盖 Keenable 密钥保存、保留及不回显。
- AC2: Keenable 有日期与无日期的响应均按预期映射，其他供应商行为不变。
- AC3: 构建和本地全量测试通过；如环境有限则记录实际结果。

## External Facts
- Depends on external facts: yes
- Source: https://docs.keenable.ai/api-reference/search
- What it settled: 官方搜索响应使用 published_at 字符串记录发布日期。

## In Scope
PR #107 上述代码及测试；本地验证。

## Out of Scope
调整 CI 配置、跳过测试、合并或发布。

## Risks / Deferred Items
沙箱内 gh 认证检查失败，沙箱外 gh 和 Git 凭据可用；PR 已推送并由 GitHub CI 在 Node 24.15.0 和 24.x 验证。本机仅验证 Node 24.24.0，未使用真实 Keenable 密钥。

## Open Questions
无影响本地修复的开放问题。
