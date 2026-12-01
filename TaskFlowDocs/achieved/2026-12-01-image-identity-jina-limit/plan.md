# 搜索图片身份与 Jina 搜索条数
> Task version: v1
> Status: completed

## Related Todos

- Primary Todo accepted: yes
- TF-20261201-1965a6（主项）已验证同页多图、跨来源图片、会话与计数。用户在收到验证结果后要求提交 PR。
- TF-20261201-dd5a28 已验证 Jina 搜索参数、返回条数和上限回执，随同一 PR 提交。

## Reference Pointers

已核对仓库规则索引、CODE_STYLE.md、CONTRIBUTING.md。通过 TaskFlow 复用干净工作树，以已包含 PR #83 的 main 为基线。快进时依据 Git 对象还原新增待办，保留 main 的全部任务记录。

## Skills / Tools Used

- [PRD] Declared `get-api-docs` — root cause investigation：核对搜索字段、上限和费用；用 CLI 的实际输出定位结果身份丢失。
- [Plan] Declared `taskflow` — 将两个问题按用户要求分别登记后在同一分支修复。
- [Test] Declared `Vitest` — 截获 Jina HTTP 请求，验证搜索融合、会话和提取路径。

## Plan Review

- Verdict: sound
- Coverage: 一步覆盖两个待办，保留来源页和图片两个字段。
- Verifiability: 核对 HTTP 请求参数、结果数、SQLite 往返和图节点。
- Layer ownership: 搜索身份按结果组合判等；正文请求仍按来源页；Jina 条数由适配器和回执共用。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-01 15:26 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 实现并验证两项修复

- Files: 搜索身份、适配器、会话、提取及相应的测试与文档。
- Implementation checklist:
  - [x] 通过复现用例验证修复点。
  - [x] 运行类型检查、构建和全量测试。
- Verification: 按 PRD 验收条件逐项记录测试结果。
- Rollback: 回退本分支的修复提交。
- Status: done

## Verification / Review

- 2026-12-01 Step 1: 图片身份、会话和提取路径已验证；Jina 搜索参数已验证；类型检查、构建及 930 项测试通过。

- 已通过类型检查、构建和 Vitest 全量测试（82 个文件，共 930 项）。
- 10 项专项回归覆盖同页多图、跨来源复用图片、导入与 SQLite 会话重载、旧结果 ID、来源页提取，以及 Jina 显式和配置条数及 20 条上限。
- 搜索服务使用模拟 HTTP 响应，校验实际发出的请求参数；未调用付费接口。

## Change Log

- 用户指定按来源页与图片地址组合判等，保留原链接字段；确认 Jina 搜索仅在显式或配置 limit 超过 10 时才请求超过 10 条，上限 20。

## Version History

- v1 — planning.
