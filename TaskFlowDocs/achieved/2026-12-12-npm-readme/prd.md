# 在 CI 校验 npm 包里的 README
> Task version: v1
> Status: completed

## Goal

在 CI 校验 npm 包里的 README

## Task Kind

- Kind: internal

## Background / Confirmed Facts

现有 prepack 已复制根目录 README。真实归档核对成功，跳过 prepack 且放入旧 README 的归档与根文件不同。当前 CI 未检查包内内容。

## Requirements

在 CI 构建后运行真实 npm pack，提取归档中 package/README.md 并与根 README 逐字节比较，缺失或不同即失败。

## Acceptance Criteria

- A1：正确包通过，实际打包了旧文件时检查失败。
- A2：在 PR 与 main 的现有构建任务触发。无真实发布。

## External Facts

- Depends on external facts: no
- Why not: 当前打包命令、输入和产物由 `cli/package.json` 与 `.github/workflows/ci.yml` 确定，已在本地核对真实归档。

## In Scope

改动 CI 构建流程，核对实际打包产物。

## Out of Scope

更改发布流程或维护额外的 README。

## Risks / Deferred Items

仅需现有 Ubuntu runner 和已使用的 npm。

## Open Questions

无。
