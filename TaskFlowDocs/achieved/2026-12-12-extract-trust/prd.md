# 固定 Obscura 安装包完整性并明确提取边界
> Task version: v1
> Status: completed

## Goal

固定 Obscura 安装包完整性并明确提取边界

## Task Kind

- Kind: internal

## Background / Confirmed Facts

当前自动安装跟随 latest，下载后直接解包执行。默认网页提取支持操作者访问内网，现有文档只在已知限制里一句带过。

## Requirements

保留自动安装，固定版本和每个平台的 SHA-256。字节超限、下载或校验失败必须在解包和执行前停止。保留用户已装的浏览器和 CLI 内网访问方式，说明 Agent 与服务部署需要的边界。

## Acceptance Criteria

- A1：Linux/macOS 的 x64/arm64 仅自动获取固定资产，摘要验证成功后才进入解包。
- A2：错误摘要、下载失败或超限不解包、不执行或替换现有文件；回归测试覆盖成功与拒绝路径。
- A3：双语 README 和项目 Skill 说明信任 URL、内网和第三方提供商边界，支持现有 CLI 用途。

## External Facts

- Depends on external facts: yes
- Source: https://github.com/h4ckf0r0day/obscura/releases/expanded_assets/v0.2.9
- What it settled: Obscura v0.2.9 发布资产包含当前四种受支持目标的 SHA-256，可随版本固定并在本地比对。

## In Scope

Obscura 托管自动安装、对应测试与安全说明。

## Out of Scope

扩展平台、为 CLI 强制网络封锁、新增服务端抓取模式。

## Risks / Deferred Items

固定版本需要后续主动升级；预装 Obscura 由操作者管理。

## Open Questions

无。
