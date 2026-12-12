# 更正双语 README 的 JSON 输入选项
> Task version: v1
> Status: completed

## Goal

让 Agent 和 CLI 用户查到正确的 JSON 文件和标准输入参数。

## Task Kind

- Kind: internal

## Background / Confirmed Facts

快速参考将 stdin 参数统称为 --data-stdin，结构化输入章节又限制为文件。中文反馈日志仍引用已删除的单独 CLI README。

## Requirements

逐行列出两种来源，说明互斥与 UTF-8，修复失效引用。

## Acceptance Criteria

- A1：双语说明涵盖每种 JSON 输入及实际 stdin 参数。
- A2：文件目录限制准确，失效引用清除，stdin 集成不变。

## External Facts

- Depends on external facts: no
- Why not: `cli/src/runCli.ts` 与 `cli/src/commands/json-input.ts` 定义该版本实际选项和解析规则。

## In Scope

`README.md`、`README.zh-CN.md`。

## Out of Scope

新增 CLI 参数或改变输入、输出和发布机制。

## Risks / Deferred Items

双语表需保持行与命令对应。

## Open Questions

无。
