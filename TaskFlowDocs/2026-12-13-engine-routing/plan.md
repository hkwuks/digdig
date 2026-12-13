# Plan — 统一 dg 直连引擎发现、搜索路由和错误回执
> Task version: v1
> Status: checking

## Spec Pointers
- `spec.md`

## Reference Pointers
- `cli/src/runCli.ts`、`cli/src/deep/fuse.ts`、`cli/src/config.ts`、`cli/test/unit/provider-routing.test.ts`。

## Related Tasks
- `TaskFlowDocs/achieved/2026-11-01-engines-list-exit/`，继承发现的来源区分和不可用提示。
- `TaskFlowDocs/achieved/2026-11-11-engine-defaults-graph-sources/`，继承有效本地引擎配置的选择顺序。

## Skills / Tools Used
- [PRD] Declared `agent-skills:debugging-and-error-recovery`，用隔离配置确认失败发生在路由选择和配置检查。
- [Spec] Declared `agent-skills:api-and-interface-design`，沿用 envelope 和逐后端结构。
- [Plan] Unaided — considered: work breakdown。按回归、实现、文档核对的依赖顺序执行。
- [Test] Declared `agent-skills:test-driven-development`，用现有提供商替身先复现。

## Capability Contributions
- [PRD] `agent-skills:debugging-and-error-recovery` | prd.md#Acceptance Criteria | 用可分别观察的断言区分同名路由、来源误记和各后端的配置错误。
- [Spec] `agent-skills:api-and-interface-design` | spec.md#Interfaces, Data Flow, and Contracts | 保留逐后端回执并按真实响应记录工具来源。
- [Test] `agent-skills:test-driven-development` | plan.md#Step 1 — 引擎发现和搜索回执 | 先写回归并确认失败，再验证实际调用和会话结果。

## Preconditions

工作区 `.worktrees/2026-12-13-engine-routing` 基于已验证当前远端 main。用户已明确要求直连归属和文档对齐，也确认继续可用后端并逐项报告失败。

## Plan Review

- Verdict: sound
- Coverage: 步骤一覆盖 A1–A3，步骤二对齐并验证 A4。
- Verifiability: 用现有 Vitest 替身、隔离 CLI 配置和会话读取验证路由与来源。CLI 帮助和打包结果用于文档验收。
- Layer ownership: 发现和搜索共同使用保留引擎集合；融合消费真实路由；文档描述行为；断言检查可观察输出。

## Approval
- Status: approved
- Approved by: user
- Approved at: 2026-12-13 15:23 +0800
- Approved version: v1
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 引擎发现和搜索回执
- Goal: 修复保留名称路由、部分失败和会话来源。
- Dependencies: 用户已确认的路由与继续策略。
- Files: CLI 路由、错误类型、融合、配置检查和回归测试。
- Implementation checklist:
  - [x] 写并运行失败回归。
  - [x] 修复路由、回执和配置验证。
  - [x] 通过相关回归。
- Acceptance: A1–A3。
- Verification: 断言列表来源、providerResults、持久化会话和结构化配置错误。
- Rollback: 回退本分支实现。
- Status: done

### Step 2 — 文档和全量验证
- Goal: 统一帮助、双语 README、项目 Skill。
- Dependencies: 步骤一通过。
- Files: README.md、README.zh-CN.md、skills/digdig/SKILL.md 及 CLI 帮助。
- Implementation checklist:
  - [x] 对齐引擎发现、完整引擎名及部分失败说明。
  - [x] 运行构建、全量测试和文档打包检查。
- Acceptance: A4。
- Verification: `npm run build`、`npm test -- --maxWorkers=2`、CLI 帮助和 npm prepack。
- Rollback: 回退文档改动。
- Status: done

## Checkpoints

保留工作区和 TaskFlow 任务，验证通过后核对改动范围。

## Verification / Review

- 2026-12-13 Step 2: 构建、87 个文件 994 项测试和 npm README 检查通过。

- 2026-12-13 Step 1: 8 项旧实现复现失败，修复后路由与来源测试通过。实际混合查询保留 Parallel 结果并报告 SearXNG 缺配置。

先观察旧实现对同名、混用、来源和非法配置场景的失败，再运行相同断言。复查不会引入付费网络请求。

- 2026-12-13：旧实现的 8 项回归如预期失败。改动后相关测试 85 项通过，Windows Node 24.15.0 完整运行 87 个文件、994 项测试均通过。
- 构建产物实测在缺少 SearXNG 配置的混合请求中保留 1 条真实 Parallel 结果，并在同一份回执中记录 SearXNG 的 `CONFIG_MISSING`。无效引擎字段在搜索和列表都返回 `INVALID_CONFIG`。
- README 和 Skill 的参数表均包含七个直连引擎。npm prepack 生成的 README 与仓库根目录 README 内容一致。

## Change Log
- v1：确认保留名称、后端部分失败及文档范围。

## Follow-ups

本地白名单字段的去留等用户明确决定。

## Version History
- v1 — planning.
