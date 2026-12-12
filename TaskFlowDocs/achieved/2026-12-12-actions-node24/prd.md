# 将 GitHub Actions 固定到 Node 24 版本
> Task version: v1
> Status: completed

## Goal

让 CI 和发布所用的 checkout、setup-node 自带 Node 24 运行时。

## Task Kind

- Kind: internal

## Background / Confirmed Facts

远端 CI 提示 checkout 和 setup-node 的 v4 定义 Node 20。官方 v7.0.1/v7.1.0 的 action.yml 使用 Node 24，Git tag 已核对完整提交。

## Requirements

两条工作流按用户选择固定 checkout 与 setup-node SHA 并注释版本号；显式关闭发布的 package manager 缓存。

## Acceptance Criteria

- A1：工作流引用一致匹配已核对的 Node 24 提交，并通过 actionlint。
- A2：CI 仍执行原 Node 矩阵和包内 README 检查。发布仍由 v* tag 触发，保留 OIDC 权限与版本检查。

## External Facts

- Depends on external facts: yes
- Source: https://github.com/actions/setup-node
- What it settled: v7 使用 Node 24，提供自动缓存关闭参数，支持现有 npm Trusted Publishing OIDC。

## In Scope

`.github/workflows/ci.yml`、`.github/workflows/publish.yml`。

## Out of Scope

真正执行发布、调整 Node 版本矩阵、改变分支权限。

## Risks / Deferred Items

真实 OIDC 发布按仓库发版流程另行验证。

## Open Questions

无。
