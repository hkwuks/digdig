# 发布

发布由 tag 触发，`.github/workflows/publish.yml` 负责构建、测试并上传到 npm。认证走 npm 的 trusted publishing（OIDC），**仓库里没有任何 npm 写权限凭据**，也不需要 `npm login`。

## 一次性配置（只能在网页做）

**没有这一步，workflow 是死的** —— tag 推上去会在认证阶段失败。每个包只需配一次：

1. 打开 <https://www.npmjs.com/package/digdig> → **Settings** → **Trusted Publisher** → 选 GitHub Actions

2. 填四个字段：

   | 字段 | 值 |
   |---|---|
   | Organization or user | `hkwuks` |
   | Repository | `digdig` |
   | Workflow filename | `publish.yml` |
   | Environment name | 留空 |

3. **Workflow filename 只写文件名本身**，不带 `.github/workflows/` 前缀，且必须与 `.github/workflows/` 下的实际文件**完全一致**。填 `npm-publish.yml` 而文件叫 `publish.yml`，匹配不上，报错信息也不会直说是哪个字段错了。

4. 在 Allowed actions 里勾上 `npm publish`。

配好之后建议顺手做一件事：Settings → **Publishing access** → 选「Require two-factor authentication and disallow tokens」。这会把传统的 token 发布路径彻底关掉，而 trusted publisher 不受影响 —— 它用的是 OIDC，不是 token。

## 发一个版本

发布前检查 `main` 与远端同步、工作区改动已确认，更新 `CHANGELOG.md` 的目标版本记录，并通过构建和测试。确认目标版本及 tag 尚未发布；检查 npm 包内容（`cd cli && npm pack --dry-run`），包括从仓库根目录生成的 README。不要把无关改动包含在发布提交中。

发布是**权限分层的**：有 `main` 推送权限的人可以直接在 `main` 上改版本号并打 tag；没有这个权限的人走分支 + PR，合并后再打 tag。两条路的产物是一样的 —— tag 都落在 `main` 的提交上。这与「Pull Request → 什么不用走 PR」是同一条规则。

**两条路都显式打 tag，不用 `npm version` 的自动打 tag。** 原因见本节末尾。

**有 `main` 推送权限**

```bash
git checkout main && git pull
cd cli
npm version patch --no-git-tag-version   # 改 package.json + package-lock.json，不打 tag
cd ..
git add cli/package.json cli/package-lock.json CHANGELOG.md
git commit -m "chore(release): 版本升到 <version>"
git tag v<version>
git push origin main && git push origin v<version>
```

`npm version` 负责同步修改 `cli/package.json` 和 `cli/package-lock.json` 的版本；提交、打 tag 和推送需要显式执行。**tag 必须推到 `main` 的那个提交上** —— 它是 `publish.yml` 唯一的触发条件。

**没有 `main` 推送权限**

```bash
cd cli
npm version patch --no-git-tag-version   # 只改版本号，不打 tag
cd ..
git checkout -b chore/release-<version>
git add cli/package.json cli/package-lock.json CHANGELOG.md
git commit -m "chore(release): 版本升到 <version>"
git push -u origin chore/release-<version>
```

然后开 PR。**合并之后**再打 tag —— tag 必须落在 `main` 上，落在分支提交上会让已经合并的分支多一个游离标签：

```bash
git checkout main && git pull
git tag v<version> && git push origin v<version>
```

## 创建 GitHub Release

每次正式发布除了 npm 包，还必须创建与版本号和 tag 完全一致的 GitHub Release。先确认 tag 已指向 `main` 的目标提交、`publish.yml` 已成功且 npm 上的版本可用；再根据 `CHANGELOG.md` 编写本次发布说明，包含主要变更、兼容性和升级注意事项。

```bash
# 在仓库内准备只含当前版本发布说明的临时文件，发布并核对后删除该文件。
gh release create v<version> --verify-tag --title "v<version>" --notes-file <release-notes-file>
gh release view v<version>
```

确认 Release 关联正确 tag、说明与 npm 包版本一致。若 npm 发布成功但 GitHub Release 创建失败，只修复并重试 Release；不要重新发布已占用的 npm 版本。已存在的 Release 先检查其 tag 和说明，避免创建重复记录。

## 为什么显式打 tag，而不是让 `npm version` 自己打

因为在这个仓库里，它打不出来，**而且不告诉你**。

`cli/` 是仓库的子目录，`.git` 在上一层。npm 的 git 检测在这里会失败，`--loglevel=verbose` 下的原话是：

```
npm verbose version Not tagging: not in a git repo or no git cmd
```

当时 Git 本身可以在 `cli/` 下正常定位仓库；这是该环境下 npm 的检测问题，不代表所有版本都会复现。

问题在于**它是静默的**：不报错、不警告，输出照常是 `v0.0.4`，看起来完全正常。结果是版本号改了、提交了、推送了，**但 tag 没有，`publish.yml` 永远不会触发** —— 而你看不出哪里不对。

`git tag` 手动打不受影响，所以两条路径都改成显式打 tag。

**不要手改 `package.json` 的版本号。** 手改容易漏掉 `package-lock.json` 里那两处 `version`；用 `npm version --no-git-tag-version` 让 npm 去改，只把打 tag 这一步拿回来自己控制。

## workflow 做了什么

| 步骤 | 作用 |
|---|---|
| 版本校验 | tag 与 `cli/package.json` 的 `version` 不一致时立即失败 |
| `npm ci` | 按 lockfile 装依赖 |
| `npm run build` | 构建 CLI，供集成测试使用 |
| `npm test` | 全量测试 |
| `npm publish` | 构建（`prepublishOnly`）并上传，自动带 provenance 证明 |

**版本校验必须在 `npm publish` 之前**，因为它不可逆：`npm publish` 一旦成功，那个版本号就永久占用了，撤不回来。前面的步骤失败还能修完重来，发布之后的失败只能发新版本号。

## 发布失败了怎么办

| 失败在哪 | 怎么处理 |
|---|---|
| `npm publish` **之前** | 先确认 npm 上该版本确实未发布，检查失败原因并修复；如需重建 tag，先核对本地与远端 tag 指向，并协调后再删除和重建。 |
| `npm publish` **之后** | 版本号已被占用，同一个号再发会 `EPUBLISHCONFLICT`。只能发一个新版本号。 |

workflow 把测试和版本校验都排在发布前面，就是为了让 `npm publish` 尽量成为最后一个可能失败的步骤。

## 为什么不用 token

长期写权限 token 有两个问题：会被泄漏，需要轮换。OIDC 换来的凭据是每次发布现签的，只对这一个 workflow 有效，用完即弃。顺带的好处是 provenance —— npm 会自动附上一份签名证明，说明这个 tarball 由哪个仓库的哪次提交构建而来，用户可以用 `npm audit signatures` 验证。

真要用 token 的话，注意 classic **Publish** 类型的 token 在 CI 里必然失败（`EOTP`，runner 没法输入一次性密码），得用 **Automation** 类型或带读写权限的 granular token。这条路不推荐 —— trusted publishing 已经能用了。
