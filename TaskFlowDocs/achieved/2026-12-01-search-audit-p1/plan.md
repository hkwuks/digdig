# 搜索审查 P1 修复

> Task version: v1
> Status: completed

## Approval

- Status: approved
- Approved by: user
- Approved version: v1
- Approved at: 2026-12-01
- Approved scope: 先登记两轮审查的剩余问题，再本地修复并验证三项 P1。

## 实施与验证

- [x] 按仓库本地 Todo 格式登记 15 项，逐项记录优先级与可复现的验收条件。
- [x] 核对实际发送的搜索参数和混合服务回执，验证 JSON 与 Markdown。
- [x] 复查中文短词误命中、真实命中和拼写纠错。
- [x] 验证 LF、CRLF 和旧索引重建，再运行类型检查、构建、全量测试。

依据 `TaskFlowDocs/repository-docs/index.md`、`CODE_STYLE.md`、`CONTRIBUTING.md` 和中英文 README。若回归，按服务报告、标题匹配、索引构建三个独立范围回退。索引可从源文档重新生成。

## 验证记录

- 基线 `5aa51a6` 在加入针对三项 P1 的测试后，5 个用例按预期失败。
- 修复后，隔离副本的 `tsc --noEmit`、`npm run build` 及 Vitest 全量测试通过，80 个文件共 907 项。验证中发现并修复了首次建索引时未显式传入默认文件类型的问题。
- 用编译后的 CLI 对照本机 HTTP 服务收到的参数，确认 SearXNG 收到了 day、zh、news、第 2 页；测试另行捕获 Exa 适配器构造的请求，确认混合查询分别报告两条路线。
- 在真实 CLI 中，120 段的 Windows 和 Unix 文件均仅返回第 61 段；仅含《税法》《园艺》的目录搜“芯片”为零条，搜“税法”命中。带原有自定义扩展名的旧索引自动重建一次。
