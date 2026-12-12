# Spec — 固定 Obscura 安装包完整性并明确提取边界
> Task version: v1

## Objective and Success Criteria

只对摘要匹配的官方固定资产执行自动安装；对现有提取用途准确说明边界。

## Architecture Boundaries and Responsibilities

自动安装模块负责固定平台资产、下载上限、摘要及隔离解包。提取器继续负责本地浏览器选择和回退。安全说明位于 README 和项目 Skill。

## Project Structure / Affected Files

`cli/src/deep/extractor.ts` 及自动安装模块、单元测试、中英文 README 和 `skills/digdig/SKILL.md`。

## Interfaces, Data Flow, and Contracts

版本化 GitHub URL → 受限下载及 SHA-256 → 临时目录解包及版本探测 → 原子发布到版本专用目录。有效的显式路径或现有 Obscura 优先使用。失败回到原有提取回退路径。

## Invariants and Compatibility

只有摘要匹配才解包。托管安装目录独立于用户已有二进制文件。代理和默认 URL 支持由原提取路径处理。

## Validation and Error Semantics

无受支持资产、下载错误、摘要不匹配或安装失败表示自动安装不可用。每个临时目录独立并由调用方清理，错误不删除已成功发布的目录。

## Code and Test Constraints

通过受控响应和命令运行器桩核对是否进入解包或执行。对照官方资产表逐项复核常量。

## Design Decisions and Alternatives

用户选择保留自动安装并固定版本和摘要。机器用户可继续提取自己信任的内网页面；服务处理外部输入时由服务运行环境控制可达范围。

## Open Questions

无。
