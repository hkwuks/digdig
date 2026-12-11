# Contributing

## 开始之前

- 先读 `CODE_STYLE.md`（代码规范）和 `README.md`（项目怎么用）。
- 装依赖：`cd cli && npm ci`
- 确认本地能跑通：`npm test`

## 分支

分支名形如 `<type>/<slug>`，`type` 与提交前缀同一套：

```
feat/quantum-scoring
fix/stdout-truncation
refactor/result-identity
chore/repo-governance
docs/sop-phase-order
```

当前的实践是带上日期：`<type>/YYYY-MM-DD-<slug>`，例如 `refactor/2026-10-28-result-identity-pipeline`。更早的分支没有日期，两种都在历史里，都能接受。

分支从 `main` 切出，短生命周期。合完就删。

> `.worktrees/` 不在 `.gitignore` 里，而在本机 `.git/info/exclude` 中 —— 它是本地约定，不随仓库分发。新建 worktree 前先确认你的 clone 有这一行：
>
> ```bash
> grep -q '^\.worktrees/$' .git/info/exclude || echo '.worktrees/' >> .git/info/exclude
> ```

## 提交信息

格式：

```
<type>(<scope>): <祈使句主语>

<body>
```

**`type`** —— 用历史里实际出现过的：

| type | 用途 |
|---|---|
| `feat` | 新功能 |
| `fix` | 修缺陷 |
| `refactor` | 不改变外部行为的重构 |
| `docs` | 只改文档 |
| `chore` | 构建、依赖、仓库杂务 |
| `test` | 只改测试 |

**`scope`** 可选，用模块名：`deep`、`search`、`cli`、`build`、`repo`、`taskflow`。

**主语** 用中文祈使句，说做了什么，不说"修改了一些东西"。历史中位数 42 字符，尽量简短 —— 但不要为了短牺牲准确。

**正文** 用中文，说**为什么**，不是复述改了什么。可以分点、可以放表格、可以贴实测数据。

真实例子：

```
refactor(deep): 质量判断层退场，CLI 只报可数事实

`--quality` 会给一个 good / acceptable / poor 标签。这个标签从来没阻断过
任何流程，而它背后的三个数字各有各的问题。全部在 main (9816f2f) 上实测。

| 缺陷 | 实测 |
|---|---|
| verdict 不参与过滤 | 唯一读者是 runCli.ts:373 打印一句 recovery 提示 |
...
```

一次提交做一件事。格式化、重命名这类改动单独提，不要混在逻辑修改里。

## Pull Request

1. 从 `main` 切分支，在分支上提交。
2. 推分支：`git push -u origin <branch>`
3. 开 PR：`gh pr create --base main`
4. 等 CI 绿。
5. 合并 —— **保留合并提交**（不要 squash、不要 rebase）。历史上的 PR 全部是 `Merge pull request #N from <branch>`，分支上的提交在合并后仍可逐个查看和 bisect。

### 什么不用走 PR

**有 `main` 推送权限的人，仓库杂务直接推 `main`，不开 PR。**

具体包括：

- TaskFlow 任务归档（`TaskFlowDocs/<task>/` → `TaskFlowDocs/achieved/<task>/`，以及 `todo.md` 的状态更新）
- 发布时的版本号提交（见「发布」一节）

这两类提交的共同点：**产物本身没什么可审的，而且改动是机械的**。归档只是移动文件，版本号只是改三处 `version`。为它们开 PR 意味着跑一整轮 CI（5 个 job）去验证「几个 markdown 文件换了目录」，代价明显超过收益。

```bash
# 归档：确认 main 最新、工作区干净，然后直接推
git checkout main && git pull
git add -A && git commit -m "chore(taskflow): 归档 <task>"
git push origin main
```

**没有 `main` 推送权限的人，这些同样走分支 + PR** —— 权限分层，不是分类分层。

除此之外的改动一律走 PR：功能、修复、重构、文档内容修改、CI 配置。**判断标准不是「改动小不小」，是「有没有需要第二个人看的东西」。** 归档没有，所以不走。

### PR 正文

五节，`.github/pull_request_template.md` 会预填：

```markdown
## 背景
## 改动
## 验证
## 兼容性
## 不在本 PR 范围
```

**「验证」一节必填，填法是贴命令和输出，不是写"已测试"。** 例如：

```
npx tsc --noEmit     → 0
npx vitest run       → 37 文件 / 519 测试通过
基线                 → 37 文件 / 519 测试
```

**「不在本 PR 范围」** 用来划清 review 边界。发现但没修的问题写在这里，不要顺手改 —— 顺手改会让 PR 的验证结果无法归因。

## CI

`.github/workflows/ci.yml` 在每次 push 到 `main` 和每个 PR 上跑两个 job：

| job | Node 矩阵 | 跑什么 |
|---|---|---|
| `build` | 24.15.0 / 24.x | `npm ci` → `npm run build` |
| `test` | 24.15.0 / 24.x | `npm ci` → `npm test` |

Node 24.15.0 是发布包声明的最低版本，CI 同时检查最低版本和当前 24.x；不要在未调整版本承诺时移除最低版本测试。

## 发布

发布流程、校验与失败处理见 [RELEASE.md](RELEASE.md)。

## 本地验证

提交前至少跑一遍：

```bash
cd cli
npx tsc --noEmit     # 类型
npm test             # 全量测试，约 20 秒
```

只改了一个模块时可以先跑单文件：

```bash
npx vitest run test/unit/deep/dedupe.test.ts
```

完整命令见 `CODE_STYLE.md`。

## 报告问题

用 `.github/ISSUE_TEMPLATE/bug_report.md`。最少给四样：做了什么、期待什么、实际什么、版本与环境。

版本：`dg --version`。环境：操作系统、Node 版本、用的哪个搜索后端（SearXNG / Ollama / DeepSeek）。

## 不要做的事

- 不要在 `main` 上直接提交 —— 走分支和 PR。**例外见「Pull Request → 什么不用走 PR」**：仓库杂务（归档、版本号）对有 `main` 推送权限的人直接推。
- 不要提交 `.digdig/` 下的 session 数据 —— 已在 `.gitignore` 里。
- 不要提交密钥或 token。配置优先级见 `README.md`，密钥填写在本地 digdig.config.json 中。
- 不要为了让 CI 变绿而删测试或放宽断言。修代码，或者说明为什么测试本身是错的。
