# 修复 Vitest 开发依赖告警
> Task version: v1
> Status: completed

## Goal

消除当前剩余 7 条开发依赖审计记录。

## Task Kind

- Kind: internal

## Background / Confirmed Facts

普通 audit fix 在隔离副本中只消除 4 项高危。Vitest 与覆盖率插件同步到 4.1.12，再锁定所需传递更新后审计归零，生产锁定记录未变。

## Requirements

将 Vitest 和覆盖率插件同步更新到 4.1.12 的兼容范围，再更新相关开发传递包。

## Acceptance Criteria

- A1：完整 npm audit 为 0，运行时清单和锁定记录不变。
- A2：构建、全量测试与覆盖率执行成功。

## External Facts

- Depends on external facts: yes
- Source: https://github.com/vitest-dev/vitest/releases/tag/v4.1.12
- What it settled: 4.1.12 包含 4.x 修复且两种直接开发依赖可同步安装；隔离的 npm audit 已归零。

## In Scope

`cli/package.json`、`cli/package-lock.json`。

## Out of Scope

Vitest 5.x、生产依赖、测试业务逻辑、发布。

## Risks / Deferred Items

Vite 和平台原生可选依赖由锁文件更新，需要在 Windows 验证并在 PR 时跑 Linux CI。

## Open Questions

无。
