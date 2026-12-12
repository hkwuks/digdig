# 更新网页提取运行时依赖
> Task version: v1
> Status: completed

## Goal

消除当前 `linkedom` 分支的运行时审计记录。

## Task Kind

- Kind: internal

## Background / Confirmed Facts

当前 `linkedom` 为 0.18.12，运行时审计报告 3 项中危。隔离副本升级至 0.18.15 后运行时审计归零。

## Requirements

只提高 linkedom 的最低版本并更新必要的传递依赖。

## Acceptance Criteria

- A1：运行时锁文件报告 0 项审计记录，开发依赖不改。
- A2：网页提取定向回归、类型构建和全量回归通过。

## External Facts

- Depends on external facts: yes
- Source: https://www.npmjs.com/package/linkedom
- What it settled: 注册表与隔离锁文件验证表明 0.18.15 可安装，更新依赖树后运行时审计归零。

## In Scope

`cli/package.json`、`cli/package-lock.json`。

## Out of Scope

开发依赖告警、发布版本和网页提取策略。

## Risks / Deferred Items

上游 CSS 路径有变动，需要保留并运行 DOM 提取回归。

## Open Questions

无。
