# Plan — 修复 Vitest 开发依赖告警
> Task version: v1
> Status: completed

No spec required — small, self-contained task.

## Reference Pointers

- `cli/package.json`、`cli/package-lock.json`、`cli/vitest.config.ts`、`CODE_STYLE.md`。

## Related Tasks

- TF-20261212-5e46b1。

## Skills / Tools Used

- [PRD] Unaided — 对照当前完整 npm 审计与隔离的 4.x 升级结果；considered: requirements elicitation。
- [Plan] Unaided — 明确最小修改与验证范围；considered: work breakdown。
- [Test] Unaided — 用真实安装、完整审计和覆盖率测试验证工具升级；considered: testing strategy。

## Preconditions

基于远端 main bc79b63，用户已确认本批范围和改法。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2。
- Verifiability: 比较生产依赖记录后运行 npm ci、npm audit、npm run build、默认全量测试及覆盖率。
- Layer ownership: 只修测试和构建工具的依赖树，以实际安装的测试运行器和审计结果验证。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 14:30 +0800
- Approved version: v1
- Approved scope: PRD / Plan

## Steps

### Step 1 — 修复 Vitest 开发依赖告警

- Goal: 消除当前剩余 7 条开发依赖审计记录。
- Dependencies: 用户确认。
- Files: `cli/package.json`、`cli/package-lock.json`。
- Implementation checklist:
  - [x] 完成约定修改。
  - [x] 记录实测结果。
- Acceptance: A1、A2 成立。
- Verification: 比较生产依赖记录后运行 npm ci、npm audit、npm run build、默认全量测试及覆盖率。
- Rollback: 回退本任务提交。
- Status: done

## Checkpoints

修改后检查差异，实测后提交。

## Verification / Review

- 2026-12-12 Step 1: 本地验证结果见 Verification / Review。

- 重新 npm ci 后完整 `npm audit` 为 0。Vitest、覆盖率插件与 mocker 均为 4.1.12；比对根清单和锁文件，运行时依赖与记录完全一致。
- `npm run build` 通过。第一次 Windows 默认全量有超时；同环境原锁文件测试 963 项、27.90 秒通过，新锁文件单独重跑同样 963 项、27.89 秒通过。
- 默认并发下覆盖率运行有一个 Git 密集用例超时。用 `npm run test:coverage -- --coverage.reporter=text-summary --maxWorkers=4` 保持用例时限并验证，87 个文件、963 项全部通过，配置范围内行覆盖率 94.06%。
- 依赖修复已提交 d3720bc。GitHub/Linux 验证待提交 PR。

## Change Log

- v1：按用户已确认的范围开始。

## Follow-ups

无。

## Version History

- v1 — planning.
