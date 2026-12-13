# Plan — 统一 dg 直连引擎发现、搜索路由和错误回执
> Task version: v2
> Status: completed

## Spec Pointers
- `spec.md`

## Reference Pointers
- `cli/src/runCli.ts`、`cli/src/deep/fuse.ts`、`cli/src/config.ts`、`cli/test/unit/provider-routing.test.ts`。

## Related Tasks
- `TaskFlowDocs/achieved/2026-11-01-engines-list-exit/`，继承发现的来源区分和不可用提示。
- `TaskFlowDocs/achieved/2026-11-11-engine-defaults-graph-sources/`，记录被本版本移除的旧字段由来。

## Skills / Tools Used
- [PRD] Declared `agent-skills:debugging-and-error-recovery`，用隔离配置确认失败发生在路由选择和配置检查。
- [Spec] Declared `agent-skills:api-and-interface-design`，沿用 envelope 和逐后端结构。
- [Plan] Unaided — considered: work breakdown。按回归、实现、文档核对的依赖顺序执行。
- [Test] Declared `agent-skills:test-driven-development`，用现有提供商替身先复现。

## Capability Contributions
- [PRD] `agent-skills:debugging-and-error-recovery` | prd.md#Acceptance Criteria | 用可分别观察的断言区分同名路由、来源误记和各后端的配置错误。
- [Spec] `agent-skills:api-and-interface-design` | spec.md#Interfaces, Data Flow, and Contracts | 保留逐后端回执并按真实响应记录工具来源。
- [Test] `agent-skills:test-driven-development` | plan.md#Step 3 — 简化引擎选择 | 用旧配置复现并验证 CLI 默认路由、发现及向导保存。

## Preconditions

工作区 `.worktrees/2026-12-13-engine-routing` 基于已验证当前远端 main。用户已明确要求直连归属和文档对齐，也确认继续可用后端并逐项报告失败。

## Plan Review

- Verdict: sound
- Coverage: 步骤一和二保留 A1、A2、A4 的结果，步骤三验证新版 A3 并复检其他验收。
- Verifiability: 构建后的 CLI、交互向导和测试替身验证旧字段、默认路由、文档和回执。
- Layer ownership: 配置层和向导只保留当前字段，路由只读显式选择，默认选择由 SearXNG 管理。

## Approval
- Status: approved
- Approved by: user
- Approved at: 2026-12-13 15:42 +0800
- Approved version: v2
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

### Step 3 — 简化引擎选择
- Goal: 去掉两个本地引擎选择字段，并验证配置写入与路由。
- Dependencies: 用户已确认移除两个字段。
- Files: CLI、配置示例、双语 README、Skill 和相关测试。
- Implementation checklist:
  - [x] 实测旧字段不再影响选择，并更新配置向导。
  - [x] 对齐帮助、文档及示例并复跑全量。
- Acceptance: A3 成立，A1、A2、A4 继续成立。
- Verification: 构建后的 CLI、向导、相关回归和全量测试。
- Rollback: 回退 v2。
- Status: done

## Version Inheritance

- prd.md:5 | revised | prd.md#Goal | 加上移除本地引擎选择字段。
- prd.md:18 | retained | prd.md#Requirements
- prd.md:20 | retained | prd.md#Requirements
- prd.md:21 | retained | prd.md#Requirements
- prd.md:23 | retained | prd.md#Requirements
- prd.md:22 | revised | prd.md#Requirements | 默认由 SearXNG 管理，直连由 -e 选定。
- prd.md:25 | retained | prd.md#Acceptance Criteria
- prd.md:27 | retained | prd.md#Acceptance Criteria
- prd.md:28 | retained | prd.md#Acceptance Criteria
- prd.md:30 | retained | prd.md#Acceptance Criteria
- prd.md:29 | revised | prd.md#Acceptance Criteria | 验证旧字段不参与选择且向导不再写入。
- prd.md:36 | revised | prd.md#In Scope | 两个旧字段纳入移除范围。
- prd.md:40 | revised | prd.md#In Scope | 两个旧字段纳入移除范围。
- prd.md:44 | revised | prd.md#In Scope | 两个旧字段纳入移除范围。
- spec.md:4 | retained | spec.md#Interfaces, Data Flow, and Contracts
- spec.md:8 | retained | spec.md#Interfaces, Data Flow, and Contracts
- spec.md:12 | retained | spec.md#Interfaces, Data Flow, and Contracts
- spec.md:14 | retained | spec.md#Interfaces, Data Flow, and Contracts
- spec.md:15 | retained | spec.md#Interfaces, Data Flow, and Contracts
- spec.md:16 | retained | spec.md#Interfaces, Data Flow, and Contracts
- spec.md:18 | revised | spec.md#Invariants and Compatibility | 移除本地默认值。
- spec.md:22 | retained | spec.md#Validation and Error Semantics
- spec.md:24 | retained | spec.md#Validation and Error Semantics
- spec.md:25 | retained | spec.md#Validation and Error Semantics
- spec.md:26 | revised | spec.md#Validation and Error Semantics | 替换旧字段类型校验为显式用法提示。
- spec.md:28 | retained | spec.md#Code and Test Constraints
- plan.md:46 | revised | plan.md#Step 1 — 引擎发现和搜索回执 | 保留同名和部分失败证据，旧字段测试由步骤三替换。
- plan.md:51 | revised | plan.md#Step 1 — 引擎发现和搜索回执 | 保留同名和部分失败证据，旧字段测试由步骤三替换。
- plan.md:52 | revised | plan.md#Step 1 — 引擎发现和搜索回执 | 保留同名和部分失败证据，旧字段测试由步骤三替换。
- plan.md:53 | revised | plan.md#Step 1 — 引擎发现和搜索回执 | 保留同名和部分失败证据，旧字段测试由步骤三替换。
- plan.md:54 | revised | plan.md#Step 1 — 引擎发现和搜索回执 | 保留同名和部分失败证据，旧字段测试由步骤三替换。
- plan.md:59 | revised | plan.md#Step 2 — 文档和全量验证 | 保留 v1 验证，步骤三更新参数文档并重跑全量。
- plan.md:64 | revised | plan.md#Step 2 — 文档和全量验证 | 保留 v1 验证，步骤三更新参数文档并重跑全量。
- plan.md:65 | revised | plan.md#Step 2 — 文档和全量验证 | 保留 v1 验证，步骤三更新参数文档并重跑全量。
- plan.md:66 | revised | plan.md#Step 2 — 文档和全量验证 | 保留 v1 验证，步骤三更新参数文档并重跑全量。

## Checkpoints

保留工作区和 TaskFlow 任务，验证通过后核对改动范围。

## Verification / Review

- 2026-12-13 Step 3: 构建、71 项相关回归和 985 项全量测试通过。真实 CLI 验证默认、显式、混合路由及缺配置提示，npm README 检查通过。

- v2：构建通过，5 个相关文件共 71 项测试通过，全量 87 个文件共 985 项测试通过。
- v2：用含旧字段的真实 CLI 验证发现、SearXNG 默认、显式 `bing` 和混合 `bing,parallel`。SearXNG 收到的引擎参数依次是省略、`bing`、`bing`，Parallel 实际返回结果。无 SearXNG 时提示 `-e parallel`。
- v2：向导测试确认跳过 SearXNG 后保存空地址，旧字段从保存结果去除，存量 API key 与其他设置保留。npm prepack 生成的 README 与根 README 一致。

- 2026-12-13 Step 2: 构建、87 个文件 994 项测试和 npm README 检查通过。

- 2026-12-13 Step 1: 8 项旧实现复现失败，修复后路由与来源测试通过。实际混合查询保留 Parallel 结果并报告 SearXNG 缺配置。

先观察旧实现对同名、混用、来源和非法配置场景的失败，再运行相同断言。复查不会引入付费网络请求。

- 2026-12-13：旧实现的 8 项回归如预期失败。改动后相关测试 85 项通过，Windows Node 24.15.0 完整运行 87 个文件、994 项测试均通过。
- 构建产物实测在缺少 SearXNG 配置的混合请求中保留 1 条真实 Parallel 结果，并在同一份回执中记录 SearXNG 的 `CONFIG_MISSING`。无效引擎字段在搜索和列表都返回 `INVALID_CONFIG`。
- README 和 Skill 的参数表均包含七个直连引擎。npm prepack 生成的 README 与仓库根目录 README 内容一致。

## Change Log
- v1：确认保留名称、后端部分失败及文档范围。
- v2：用户确认移除 dg 的两个引擎选择字段。

## Follow-ups

代码与文档已验证，可评审工作区改动。

## Version History
- v1 — planning.
- v2 — 简化引擎选择。
