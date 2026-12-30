# 更新中英文 README 的 Keenable 新搜索引擎说明
> Task version: v1
> Status: completed

## Goal

更新中英文 README 的 Keenable 新搜索引擎说明

## Task Kind

- Kind: internal

## Background / Confirmed Facts

Keenable 已合入，README 已有配置和示例，但首页后端概览未列出。现有贡献规范允许有权限者直接处理发版和归档，却要求文档内容修改走 PR。

## Requirements

- 中英文首页概览加入 Keenable 及其选择方式，保持现有详细说明不变。
- 有目标分支推送权限时，文档改动和发版可不提 PR；没有权限时仍走分支和 PR。

## Acceptance Criteria

- 两份 README 均提及 `-e keenable`，且与现有配置说明一致。
- 贡献规范不再要求所有文档内容改动必须走 PR，其他类型的规则保持不变。

## External Facts

- Depends on external facts: no
- Why not: 引擎事实由 `cli/src/external-search.ts` 和 `README.md` 证实；贡献流程由用户明确指定，现行规则见 `CONTRIBUTING.md`。

## In Scope

README.md、README.zh-CN.md、CONTRIBUTING.md。

## Out of Scope

代码、发布、推送、PR 与合并。

## Risks / Deferred Items

## Open Questions
