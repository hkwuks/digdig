# Plan — 固定 Obscura 安装包完整性并明确提取边界
> Task version: v1
> Status: completed

## Reference Pointers

- `cli/src/deep/extractor.ts`、`CONTRIBUTING.md`、`CODE_STYLE.md`、以及上游固定版本的资产表。

## Related Todos

- Primary Todo accepted: yes
- TF-20261211-06577d：自动安装校验，A1、A2 已在本地通过，用户同意提交 PR。
- TF-20261211-156a8c：网页提取信任边界，A3 已完成双语及项目 Skill 核对，单独关闭。

## Skills / Tools Used

- [PRD] Unaided — 按用户选择落实保留自动安装和内网用途；considered: requirements elicitation。
- [Spec] Unaided — 按下载、校验、解包、执行依次划分边界；considered: architecture and design。
- [Plan] Unaided — 按回归和使用说明拆出两步；considered: work breakdown。
- [Test] Unaided — 安排失败前置断言及成功验证；considered: testing strategy。
- 支持性核对：外部发布资产与安全加固技能用于核对摘要来源与下载边界。

## Preconditions

远端 main 为 a1080b5，TaskFlow 已隔离工作区，用户已确认实现方向。

## Plan Review

- Verdict: sound
- Coverage: 步骤 1 覆盖 A1、A2，步骤 2 覆盖 A3。
- Verifiability: 通过观察命令是否执行、实际回归与双语说明复核来验证。
- Layer ownership: 安装校验在任何 tar 和执行动作之前由安装模块完成。

## Approval

- Status: approved
- Approved by: user
- Approved at: 2026-12-12 13:09 +0800
- Approved version: v1
- Approved scope: PRD / Spec / Plan

## Steps

### Step 1 — 验证自动安装

- Goal: 保护自动安装完整性。
- Dependencies: 已确认的方案。
- Files: 安装模块、提取器与相关测试。
- Implementation checklist:
  - [x] 固定四种平台的版本和摘要，校验后才解包。
  - [x] 新增校验、失败和版本路径相关验收。
- Acceptance: A1、A2。
- Verification: 运行定向用例、构建、类型检查与回归。
- Rollback: 回退本步骤提交。
- Status: done

### Step 2 — 补充提取边界

- Goal: 说明提取工具的信任与网络边界。
- Dependencies: 步骤 1。
- Files: 中英文 README 与项目 Skill。
- Implementation checklist:
  - [x] 更新安装说明、Agent 输入与服务部署边界。
- Acceptance: A3。
- Verification: 核对文档覆盖场景与当前行为。
- Rollback: 回退本步骤提交。
- Status: done

## Checkpoints

编辑后核对差异和回归，提交任务版本检查点。

## Verification / Review

- 2026-12-12 Step 2: 中英 README 和项目 Skill 已对照 CLI、浏览器与外部提供商说明网络边界。

- 2026-12-12 Step 1: 官方 Linux x64 发布包 SHA-256 与固定值相符，包根目录包含程序和 worker；成功、错误摘要、下载失败、超限和版本探测失败均已定向验证。

- 官方 Linux x64 发布包 SHA-256 与固定值相符，包根目录包含程序和 worker；成功、错误摘要、下载失败、超限和版本探测失败均已定向验证。
- 中英 README 和项目 Skill 已对照 CLI、浏览器与外部提供商说明网络边界。
- Windows npm run build 和 27 项定向测试通过；全量 npm test -- --testTimeout=15000 为 87 文件、960 项通过。同版本包的 Linux 实际执行未在 Windows 验证，CI 待 PR。
- 源码提交 0c41856，文档提交 f13a907。

## Change Log

- v1：记录用户确认的范围。

## Follow-ups

无。

## Version History

- v1 — planning.
