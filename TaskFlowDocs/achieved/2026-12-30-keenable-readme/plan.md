# Plan — 更新中英文 README 的 Keenable 新搜索引擎说明
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- README.md、README.zh-CN.md：现有 Keenable 用法；CONTRIBUTING.md：分支及 PR 规范；LICENSE：仓库规则。

## Related Tasks

- TF-20261230-cb1f75：README；TF-20261230-75c820：贡献规范。

## Skills / Tools Used

- [PRD] Declared `agent-skills:documentation-and-adrs` — purpose: 核对说明；outcome: 明确范围；incorporated: 中英文概览和贡献规范。
- [Plan] Declared `agent-skills:documentation-and-adrs` — purpose: 规划文档更新；outcome: 维持既有结构；incorporated: 按差异验证。
- [Test] Unaided — considered: testing strategy; checked: available skill catalog; rejected: agent-skills:test-driven-development, documentation only; 内容和 whitespace 检查足够。

## Capability Contributions

- [PRD] `agent-skills:documentation-and-adrs` | prd.md#Requirements | 根据现有文档限定新增入口和贡献规则范围。
- [Plan] `agent-skills:documentation-and-adrs` | plan.md#Step 1 — Implement and verify | 规定文档一致性和差异检查。

## Preconditions

## Plan Review

- Verdict: sound
- Coverage: 覆盖中英文首页及贡献规范，保留已存在的详细用法。
- Verifiability: 核对差异、文本及 Git whitespace 检查。
- Layer ownership: 仅修改文档，不修改代码或发布流程。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-30 11:33 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — Implement and verify

- Goal: 完成已授权的 README 和贡献规范更新。
- Dependencies: 已选择项目内工作树并完成事项登记。
- Files: README.md、README.zh-CN.md、CONTRIBUTING.md。
- Implementation checklist:
  - [x] Implement the approved change.
  - [x] Run focused verification.
- Acceptance: 两种语言可发现 Keenable；有推送权限者的文档和发版流程可不提 PR。
- Verification: 检查文本、对照现有用法并运行 git diff --check。
- Rollback: 回退本任务修改的三个文档。
- Status: done

## Checkpoints

## Verification / Review

- 2026-12-30 Step 1: README and contribution policy checks passed; git diff --check passed

- `git diff --check`：通过；Git 对 TaskFlow Todo 的行尾转换给出提示。
- Python 断言：中英文 Keenable 入口、目标标题、配置示例和贡献规则通过。
- 文档改动，未运行代码测试；验证时尚未提交、推送或创建 PR。

## Change Log

- v1：完成中英文引擎入口与贡献规范更新。
- v1 补充：根据用户指出的遗漏，在中英文 README 顶部后端列表加入 Keenable。

## Follow-ups

## Version History

- v1 — planning.
