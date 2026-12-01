# P1 · 搜索条件转发及验证
> Task version: v1
> Status: completed

## Reference Pointers

依照 `TaskFlowDocs/repository-docs/index.md`、`CODE_STYLE.md`、`CONTRIBUTING.md` 和双语 README。各服务字段与来源见 PRD。

## Related Tasks

沿用待办 TF-20261201-a00001。原三项 P1 的首次验证见 `TaskFlowDocs/achieved/2026-12-01-search-audit-p1/`。

## Skills / Tools Used

- [PRD] Declared `get-api-docs` — root cause investigation：核对实际出站请求与官方 API 的差异。
- [Plan] Declared `taskflow` — 将目标、出站参数与回执验证关联。
- [Test] Declared `Vitest` — 用真实适配器捕获请求，并通过 CLI 入口核对结果。

## Preconditions

当前修复分支已在项目专用 worktree 检出。用户在上轮复核后明确要求“修”。

## Plan Review

- Verdict: sound
- Coverage: 第一步涵盖条件映射、响应格式、文档和回归。
- Verifiability: 从请求体、URL 或 CLI argv 观测条件，并与面向用户的回执对照。
- Layer ownership: 映射由适配器使用，输出消费同一次调用的记录；测试在出站边界独立列出期望值。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-01 13:15 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 实现条件映射并验证

- Goal: 将显式条件转换为各搜索服务可用的原生参数。
- Dependencies: 已核对的 API 和命令参数。
- Files: cli/src/runCli.ts、搜索适配器、单元测试及中英文 README。
- Implementation checklist:
  - [x] 实现 HTTP 和 CLI 路线的原生参数映射和逐项回执。
  - [x] 验证部分支持、请求失败和普通查询，执行全量测试。
- Acceptance: 满足 PRD 列出的验收条件。
- Verification: 检查请求体、URL、argv、JSON 和 Markdown，再运行类型检查、构建和完整测试。
- Rollback: 在修复分支上单独回退这次适配器更改。
- Status: done

## Verification / Review

- 2026-12-01 Step 1: 类型检查、构建及 914 项测试通过。

- 2026-12-01：在此 worktree 的隔离副本内运行 `tsc --noEmit`、`npm run build`、`vitest run`，80 个文件共 914 项测试全部通过。`git diff --check` 通过。
- 更新原 Exa 测试期望，因为官方接受发布时间和新闻分类。测试独立检查实际 HTTP 请求体、Jina URL、官方 CLI argv 以及混合搜索的 JSON / Markdown。
- Firecrawl 图片结果原本在汇总时因正文空白被丢弃。适配器现在分别保留来源页和图片 URL，两张有标题但无正文的图片均能通过完整搜索入口。普通文字结果沿用原有正文要求。
- 本次使用模拟上游响应检查适配器合同，未使用个人密钥验证线上搜索质量。上游是否实际执行了每个筛选条件仍取决于服务。
- 首次 P1 变更的本地检查点为 `4f4c65a`。本次在项目专用 worktree 内修订；用户验收后可归档。

## PR 提交核对

- 用户在查看三项修复和 914 项测试的验证结果后要求提交 PR。
- 目标仓库为 `hkwuks/digdig`，目标分支为 `main`。提交前已核对远端基线 `5aa51a6` 与本地一致。
- 按 `.github/pull_request_template.md` 的五节填写。背景列出三个可复现的问题，改动说明字段映射、中文标题和段落切分，验证记录命令和结果，兼容性说明旧索引和回执，范围说明其余 12 项待办。
- 依照 `CONTRIBUTING.md`、`.github/CODEOWNERS` 和 `.github/workflows/ci.yml` 将本地修复送交评审，检查 Node 24.15.0 与 24.x 构建和测试。

## Change Log

- v1：纠正首次修复仅报告直连服务忽略筛选的问题。

## Version History

- v1 — planning.
