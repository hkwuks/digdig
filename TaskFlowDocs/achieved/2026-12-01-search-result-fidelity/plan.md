# 搜索结果修复
> Task version: v1
> Status: completed

## Related Todos

- Primary Todo accepted: yes
- TF-20261201-a00004（主项）：SearXNG 完整页计数、去重和按需翻页已通过回归和 HTTP 验证，用户在查看验证结果后要求提交 PR。
- TF-20261201-a00006：重复输入只发起一次请求，混合大小写和内部空格分别保留，回归通过，用户在查看验证结果后要求提交 PR。
- TF-20261201-a00005：Markdown 先展示答案；只有答案时显示正文，回归通过，用户在查看验证结果后要求提交 PR。

## Reference Pointers

仓库规则见 `TaskFlowDocs/repository-docs/index.md`、`CODE_STYLE.md`、`CONTRIBUTING.md`。当前任务从已合并的 3fde61d 开始，通过 TaskFlow 复用上一任务的工作树。

## Skills / Tools Used

- [PRD] Declared `get-api-docs` — root cause investigation：用复现用例定位截断位置，并核对官方分页参数与响应格式。
- [Plan] Declared `taskflow` — 将三个已登记的待办纳入同一分支逐项验收。
- [Test] Declared `Vitest` — 通过 CLI 入口和模拟 HTTP 边界对照实际查询、页码、计数与输出。

## Plan Review

- Verdict: sound
- Coverage: 第一步覆盖三项待办和用户确认的分页、顺序、查询判等规则。
- Verifiability: 直接观察出站次数与页码，并检查 JSON 的计数和 Markdown 的正文。
- Layer ownership: SearXNG 负责读取后续页，查询入口决定是否再发请求，展示层从现有答案生成 Markdown。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-01 15:04 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 修复并验证三个搜索路径

- Goal: 完成 PRD 中的三个可复现用例及分页边界。
- Files: 搜索服务、融合元数据、CLI、相关测试和中英文搜索说明。
- Implementation checklist:
  - [x] 验证基线并修复三个搜索行为。
  - [x] 运行类型检查、构建、定向和全量测试。
- Verification: 比较真实 CLI 路由的实际出站与结果，在隔离目录执行全量测试。
- Rollback: 回退本任务分支上的代码修改。
- Status: done

## Verification / Review

- 2026-12-01 Step 1: 6 个定向回归、920 项全量测试、类型检查、构建及本地 HTTP 验证通过。

- 新增 6 个 CLI 集成回归用例，在 3fde61d 基线上 6 个均失败。修复后定向测试 6/6 通过。
- `tsc --noEmit`、`npm run build` 和 `git diff --check` 通过。隔离副本运行 `vitest run` 最终 81 个文件、920 项全部通过。首次全量运行中，既有的 source-relations 用例超过 5 秒；未调整测试超时，单文件 5/5 及随后全量重跑均通过。
- 使用编译后的 CLI 和回环地址 HTTP 服务：输入重复的 test 查询并从第 2 页开始，只请求第 2、3 页；共接收 4 行，最终返回 A、B。直接答案位于网页链接之前；只有答案时保留正文。
- 覆盖续页完全重复、空页、后端报错、内容近似去重和已满足条数立即停止。后端分页以本地 HTTP 响应验证，未调用线上搜索服务。
- 修改层核对：页码和原始行计数来自真实搜索适配器；新增测试从 CLI 入口检查回执，没有改动既有测试的断言或计时阈值。

已核对 CONTRIBUTING.md、.github/pull_request_template.md、CODEOWNERS 和 CI。目标为 hkwuks/digdig 的 main（远端 3fde61d）。PR 按模板五节填写三个复现、修复、命令与输出、行为变化和后续待办。

## Change Log

- 用户确认按首尾去空格后的原文去重、答案先展示、SearXNG 按需自动翻页。

## Version History

- v1 — planning.
