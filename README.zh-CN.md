# 🔍 digdig

<p align="center">
  <b>面向 Agent 的多后端网页搜索 CLI</b><br>
  SearXNG · Ollama · DeepSeek · Exa · Tavily · Firecrawl · Jina · Parallel MCP · Keenable —— 终端中的隐私优先网页搜索
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/digdig">
    <img src="https://img.shields.io/npm/v/digdig?style=flat-square&amp;color=cb3837" alt="npm 版本" height="24">
  </a>
  <a href="https://www.npmjs.com/package/digdig">
    <img src="https://img.shields.io/npm/dm/digdig?style=flat-square&amp;color=cb3837" alt="npm 下载量" height="24">
  </a>
  <a href="https://github.com/hkwuks/digdig/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/hkwuks/digdig?style=flat-square&amp;color=green" alt="许可证" height="24">
  </a>
</p>

<p align="center">
  <a href="https://nodejs.org/">
    <img src="https://img.shields.io/badge/Node.js-24.15.0%2B-cb3837?style=flat-square" alt="Node.js 24.15.0 或更高版本" height="24">
  </a>
  <a href="https://www.typescriptlang.org/tsconfig/#strict">
    <img src="https://img.shields.io/badge/TypeScript-strict-cb3837?style=flat-square" alt="TypeScript 严格模式" height="24">
  </a>
  <a href="https://docs.searxng.org/">
    <img src="https://img.shields.io/badge/search-SearXNG-cb3837?style=flat-square" alt="SearXNG 搜索后端" height="24">
  </a>
  <a href="https://docs.parallel.ai/integrations/mcp/quickstart">
    <img src="https://img.shields.io/badge/search-Parallel%20MCP-cb3837?style=flat-square" alt="Parallel MCP 搜索后端" height="24">
  </a>
</p>

<p align="center">
  <a href="#-特色功能">特色功能</a> •
  <a href="#-安装">安装</a> •
  <a href="#-快速开始">快速开始</a> •
  <a href="#-使用指南">使用指南</a> •
  <a href="#-配置">配置</a>
</p>

---

## ✨ 特色功能

- 🔎 **多引擎搜索** — 同时搜索 Google、Bing、DuckDuckGo、GitHub 等 30+ 搜索引擎
- 🔌 **可插拔后端** — 默认 SearXNG。用 `-e ollama` 选择 Ollama 网页搜索，`-e deepseek` 选择 DeepSeek Search，`-e parallel` 选择无需 API key 的 Parallel MCP，或用 `-e keenable` 选择 Keenable。任一后端都不是另一个的自动回退。[Parallel MCP 快速开始](#-快速开始) · [Keenable 搜索](#keenable-搜索)
- 🔄 **动态发现** — 自动从 SearXNG 服务器获取可用引擎和分类
- 📄 **多格式输出** — Markdown（LLM 优化）或 JSON 格式
- 🧠 **深度搜索** — 多轮迭代研究，支持会话累积与可数的覆盖事实
- 🔍 **内容提取** — 从 URL 或会话结果中提取文章全文，支持 Obscura 回退和 Agent 选择的 Jina Reader 提取
- 🗂️ **会话管理** — 明确区分搜索发现与已提取正文；稳定结果 ID 和版本号避免并行时审批错位
- 🔗 **外部结果融合** — 从会话专属 JSON 文件导入外部搜索或提取结果，避免 PowerShell 内联 JSON 转义问题
- ⭐ **只报事实，不给裁定** — `--quality` 报告结果条数、提取状态、来源与每条结果的事实；判断交给 Agent
- 🕸️ **知识图谱** — 结构层（查询→结果→域名）+ 语义层（带已审批结果 ID 来源的实体关系）双层图谱
- 🔄 **查询冗余检查** — 基于词级或字符 bigram Jaccard 检测重复查询
- 💡 **Agent 优先设计** — 输出结构化分析数据（事实、建议、策略）供 LLM Agent 决策
- 📁 **本地文档搜索** — 对本地 Markdown/文本文件进行 BM25 全文索引和搜索，支持字段加权排序；每个索引分块保持独立的已提取会话结果
- ✅ **陈述—证据—审核管线** — L2/L3 专用：提交原子化陈述、自动检索证据、验证立场，再按发布域名多样性进行策略聚合自动审批或标记待人工审核

---

## 📦 安装

### 自托管 SearXNG

**WSL 用户注意**

WSL2 会在所有连接退出后自动关闭。建议使用 https://github.com/gardengim/keepwsl 保持其运行。

如果你还想让 WSL 随 Windows 启动而自动启动（这样 SearXNG 容器不用手动启动），可以按以下步骤操作：

1. 按 <kbd>Win</kbd>+<kbd>R</kbd>，输入 `shell:startup` 回车 — 打开 Windows 启动文件夹
2. 右键 → 新建 → 快捷方式，位置设置为 `"C:\Program Files\WSL\wsl.exe" -d Ubuntu cd ~`
3. 保存快捷方式。下次 Windows 启动时，`cd ~` 会因为缺少反斜杠而执行失败，但此时 WSL 已经被启动 — 终端窗口会自动关闭，WSL 在后台保持运行。

启动 SearXNG 容器前，必须在 `./searxng` 目录下创建 `settings.yml` 文件。具体配置方法请访问 https://github.com/searxng/searxng。

以下是一个 `settings.yml` 示例。

<details>
<summary>📋 点击展开完整 settings.yml 配置（30+ 搜索引擎）</summary>

```yml
use_default_settings: true

server:
  secret_key: "random string"
  limiter: false

outgoing:
  request_timeout: 10.0
  max_request_timeout: 25.0
  pool_connections: 200
  pool_maxsize: 20
  retries: 2

search:
  safe_search: 0
  formats:
    - html
    - json
    - csv
    - rss

valkey:
  url: valkey://valkey:6379/0

engines:
  # ==================== 通用搜索 ====================
  - name: google
    engine: google
    shortcut: g

  - name: bing
    engine: bing
    shortcut: bi
    disabled: false

  - name: duckduckgo
    engine: duckduckgo
    shortcut: ddg

  - name: brave
    engine: brave
    shortcut: br

  - name: startpage
    engine: startpage
    shortcut: sp

  - name: qwant
    engine: qwant
    shortcut: qw
    disabled: false

  - name: yandex
    engine: yandex
    shortcut: yx
    disabled: false

  - name: karmasearch
    engine: karmasearch
    categories: [general, web]
    search_type: web
    shortcut: ka
    disabled: true  # 引擎文件不存在

  # ==================== 中文搜索 ====================
  - name: baidu
    engine: baidu
    shortcut: bd
    disabled: false

  - name: sogou
    engine: sogou
    shortcut: sg
    disabled: false

  - name: 360search
    engine: 360search
    shortcut: 360so
    disabled: false

  - name: quark
    engine: quark
    shortcut: qk
    disabled: false

  # ==================== 编程相关 ====================
  - name: github
    engine: github
    shortcut: gh

  - name: github code
    engine: github_code
    shortcut: ghc

  - name: gitlab
    engine: gitlab
    base_url: https://gitlab.com
    shortcut: gl
    disabled: false

  - name: codeberg
    engine: gitea
    base_url: https://codeberg.org
    shortcut: cb
    disabled: false

  - name: stackexchange
    engine: stackexchange
    shortcut: se

  - name: stackoverflow
    engine: stackexchange
    shortcut: so
    categories: q&a
    stackexchange_site: stackoverflow

  - name: npm
    engine: npm
    shortcut: npm
    disabled: false

  - name: pypi
    engine: pypi
    shortcut: py

  - name: crates.io
    engine: crates
    shortcut: crate
    disabled: false

  - name: pkg.go.dev
    engine: pkg_go_dev
    shortcut: go
    disabled: false

  - name: metacpan
    engine: metacpan
    shortcut: cpan
    disabled: false

  - name: docker hub
    engine: docker_hub
    shortcut: dh

  - name: huggingface
    engine: huggingface
    shortcut: hf
    disabled: false

  - name: huggingface datasets
    engine: huggingface
    huggingface_endpoint: datasets
    shortcut: hfd
    disabled: false

  - name: hex
    engine: hex
    shortcut: hex
    disabled: false

  - name: mdn
    engine: json_engine
    shortcut: mdn
    categories: [it]
    paging: true
    search_url: https://developer.mozilla.org/api/v1/search?q={query}&page={pageno}
    results_query: documents
    url_query: mdn_url
    url_prefix: https://developer.mozilla.org
    title_query: title
    content_query: summary

  - name: arch linux wiki
    engine: archlinux
    shortcut: al

  - name: gentoo wiki
    engine: mediawiki
    shortcut: gentoo
    categories: ["it", "software wikis"]
    base_url: "https://wiki.gentoo.org/"
    api_path: "api.php"
    search_type: text

  - name: lobste.rs
    engine: xpath
    search_url: https://lobste.rs/search?q={query}&what=stories&order=relevance
    results_xpath: //li[contains(@class, "story")]
    url_xpath: .//a[@class="u-url"]/@href
    title_xpath: .//a[@class="u-url"]
    content_xpath: .//a[@class="domain"]
    categories: it
    shortcut: lo
    disabled: false

  # ==================== IT/编程补充 ====================
  - name: superuser
    engine: superuser
    shortcut: su
    disabled: false

  - name: askubuntu
    engine: askubuntu
    shortcut: au
    disabled: false

  # ==================== 知识/问答 ====================
  - name: wikipedia
    engine: wikipedia
    shortcut: wp
    display_type: ["infobox"]
    categories: [general]

  - name: wikidata
    engine: wikidata
    shortcut: wd
    weight: 2
    display_type: ["infobox"]
    categories: [general]

  - name: reddit
    engine: reddit
    shortcut: re
    disabled: false

  - name: hackernews
    engine: hackernews
    shortcut: hn
    disabled: false

  # ==================== 词典 ====================
  - name: wiktionary
    engine: wiktionary
    shortcut: wkt
    disabled: false

  # ==================== 图片 ====================
  - name: google images
    engine: google_images
    shortcut: goi

  - name: bing images
    engine: bing_images
    shortcut: bii

  - name: duckduckgo images
    engine: duckduckgo_extra
    categories: [images]
    ddg_category: images
    shortcut: ddi

  - name: pinterest
    engine: pinterest
    shortcut: pin

  - name: unsplash
    engine: unsplash
    shortcut: us

  - name: pixabay
    engine: pixabay
    shortcut: pxb

  - name: deviantart
    engine: deviantart
    shortcut: da
    disabled: false

  - name: flickr
    categories: images
    shortcut: fl
    engine: flickr_noapi
    disabled: false

  - name: openverse
    engine: openverse
    categories: images
    shortcut: opv
    disabled: false

  - name: artic
    engine: artic
    shortcut: arc
    disabled: false

  - name: pexels
    engine: pexels
    shortcut: pex
    disabled: false

  # ==================== 视频 ====================
  - name: google videos
    engine: google_videos
    shortcut: gov

  - name: bing videos
    engine: bing_videos
    shortcut: biv

  - name: duckduckgo videos
    engine: duckduckgo_extra
    categories: [videos]
    ddg_category: videos
    shortcut: ddv

  - name: youtube
    engine: youtube_noapi
    shortcut: yt

  - name: bilibili
    engine: bilibili
    shortcut: bili
    disabled: false

  - name: dailymotion
    engine: dailymotion
    shortcut: dm
    disabled: false

  - name: vimeo
    engine: vimeo
    shortcut: vi
    disabled: false

  - name: odysee
    engine: odysee
    shortcut: od
    disabled: false

  - name: peertube
    engine: peertube
    shortcut: pt
    disabled: false

  # ==================== 新闻 ====================
  - name: google news
    engine: google_news
    shortcut: gon

  - name: bing news
    engine: bing_news
    shortcut: bin

  - name: duckduckgo news
    engine: duckduckgo_extra
    categories: [news]
    ddg_category: news
    shortcut: ddn

  - name: reuters
    engine: reuters
    shortcut: rtr
    disabled: false

  # ==================== 音乐 ====================
  - name: bandcamp
    engine: bandcamp
    shortcut: bc
    categories: music
    disabled: false

  - name: deezer
    engine: deezer
    shortcut: dz
    disabled: false

  - name: mixcloud
    engine: mixcloud
    shortcut: mc
    disabled: false

  - name: genius
    engine: genius
    shortcut: gen
    disabled: false

  - name: soundcloud
    engine: soundcloud
    shortcut: sc
    disabled: false

  - name: radio_browser
    engine: radio_browser
    shortcut: rb
    disabled: false

  # ==================== 学术/文档 ====================
  - name: arxiv
    engine: arxiv
    shortcut: arx

  - name: semantic scholar
    engine: semantic_scholar
    shortcut: sem

  - name: google scholar
    engine: google_scholar
    shortcut: gsch

  - name: pubmed
    engine: pubmed
    shortcut: pub

  - name: crossref
    engine: crossref
    shortcut: cr
    disabled: false

  - name: openalex
    engine: openalex
    shortcut: oa
    disabled: false

  # ==================== EU 开放研究 ====================
  - name: openaire publications
    engine: openairepublications
    shortcut: oarp
    disabled: false

  - name: openaire datasets
    engine: openairedatasets
    shortcut: oard
    disabled: false

  # ==================== 社交媒体 ====================
  - name: lemmy posts
    engine: lemmy
    lemmy_type: Posts
    shortcut: lepo
    disabled: false

  - name: mastodon users
    engine: mastodon
    mastodon_type: accounts
    base_url: https://mastodon.social
    shortcut: mau
    disabled: false

  # ==================== 文件/种子 ====================
  - name: library genesis
    engine: xpath
    search_url: https://libgen.rs/search.php?req={query}
    url_xpath: //a[contains(@href,"book/index.php?md5")]/@href
    title_xpath: //a[contains(@href,"book/")]/text()[1]
    content_xpath: //td/a[1][contains(@href,"=author")]/text()
    categories: files
    shortcut: lg
    disabled: false

  - name: kickass
    engine: kickass
    base_url:
      - https://kickasstorrents.to
      - https://kickasstorrents.cr
    shortcut: kc
    disabled: false

  - name: annas archive
    engine: annas_archive
    base_url:
      - https://annas-archive.gl
      - https://annas-archive.vg
    shortcut: aa
    disabled: false

  - name: 1337x
    engine: 1337x
    shortcut: "1337"
    disabled: false

  - name: piratebay
    engine: piratebay
    shortcut: tpb
    disabled: false

  # ==================== 翻译 ====================
  - name: lingva
    engine: lingva
    shortcut: lv
    disabled: false

  - name: currency
    engine: currency_convert
    shortcut: cc

  # ==================== 其他 ====================
  - name: imdb
    engine: imdb
    shortcut: imdb
    disabled: false

  - name: steam
    engine: steam
    shortcut: stm
    disabled: false

  - name: goodreads
    engine: goodreads
    shortcut: good
    disabled: false

  # ==================== 天气 ====================
  - name: wttr.in
    engine: wttr.in
    shortcut: wea
    disabled: false

  # ==================== 地图/位置 ====================
  - name: openstreetmap
    engine: openstreetmap
    shortcut: osm
    disabled: false

  - name: nominatim
    engine: json_engine
    search_url: https://nominatim.openstreetmap.org/search?q={query}&format=json&limit={pageno}
    results_query: "."
    url_query: display_name
    title_query: display_name
    content_query: type
    shortcut: nom
    disabled: false

  # ==================== 法律/政策 ====================
  - name: wikisource
    engine: wikisource
    shortcut: ws
    disabled: false

  # ==================== 教育/学习 ====================
  - name: wikiversity
    engine: wikiversity
    shortcut: wvy
    disabled: false

  # ==================== 旅行 ====================
  - name: wikivoyage
    engine: wikivoyage
    shortcut: wv
    disabled: false

  # ==================== 以下引擎需要付费/API Key，默认禁用 ====================
  - name: wolframalpha
    engine: wolframalpha
    shortcut: wa
    disabled: true  # 需要付费

  - name: rawg
    engine: json_engine
    search_url: https://api.rawg.io/api/games?search={query}&key=YOUR_API_KEY
    results_query: results
    url_query: slug
    title_query: name
    content_query: released
    shortcut: rawg
    disabled: true  # 需要API key

  - name: podcastindex
    engine: json_engine
    search_url: https://api.podcastindex.org/api/1.0/search/byterm?q={query}
    results_query: feeds
    url_query: link
    title_query: title
    content_query: description
    shortcut: pci
    disabled: true  # 需要API认证
```

</details>

以下是一个 `docker-compose.yml` 示例。

```yml
services:
   searxng:
        image: docker.io/searxng/searxng:latest
        container_name: searxng
        restart: unless-stopped
        ports:
            - "8080:8080"
        volumes:
            - ./searxng:/etc/searxng:Z
        depends_on:
            - valkey
        ulimits:
            nofile:
                soft: 10000
                hard: 65535

    valkey:
        container_name: valkey
        image: docker.io/valkey/valkey:9-alpine
        command: valkey-server --save 30 1 --loglevel warning
        restart: always
        volumes:
            - ./valkey:/data/
```

**启动容器：**

```bash
docker compose up -d
```

这会在后台启动 SearXNG（端口 `8080`）和 Valkey。使用 `docker compose ps` 或 `dg --health` 验证服务是否正常运行。

**Python venv 方式（无 Docker）**

> SearXNG 官方**不发布 PyPI 包**，没有 `pip install searxng` 这种安装方式。官方推荐从源码 clone 后装入 venv（见 https://docs.searxng.org/admin/installation-searxng.html ）。下面是本地开发版一键脚本（WSL/Linux，已安装 python3 + git）：

```bash
# 1) 系统依赖（编译 lxml/cryptography/msgspec 等必需）
sudo apt-get install -y \
  python3-dev python3-venv python-is-python3 \
  git build-essential libxslt-dev zlib1g-dev libffi-dev libssl-dev

# 2) 克隆 + venv + 安装（官方推荐方式）
git clone --depth 1 https://github.com/searxng/searxng.git ~/searxng-src
python3 -m venv ~/searxng-src/.venv
~/searxng-src/.venv/bin/pip install -e ~/searxng-src

# 3) 最小 settings.yml（开 json 格式供 CLI 使用）
mkdir -p ~/.config/searxng
cat > ~/.config/searxng/settings.yml <<'EOF'
use_default_settings: true

server:
  secret_key: "ultrasecretkey"   # 本地开发默认值；正式用 `openssl rand -hex 16` 替换
  limiter: false

search:
  safe_search: 0
  formats:
    - html
    - json

valkey:
  url: false   # 单机开发不需要 Redis/Valkey
EOF

# 4) 启动（默认端口 8888；生产部署按官方文档配 uWSGI）
SEARXNG_SETTINGS_PATH=~/.config/searxng/settings.yml \
  ~/searxng-src/.venv/bin/python -m searx.webapp

# 5) 验证 + 接入 digdig
curl -s http://localhost:8888/healthz   # 返回 OK
dg init                                # baseUrl = http://localhost:8888
dg --health && dg "hello world"
```

### 通过 npm 安装（推荐）

```bash
npm install -g digdig
```

这会安装三个同源命令：**`dg`**（推荐，简短）、**`digdig`**（完整名）以及过渡期的 **`sxng`** 别名。

> ⚠️ **从 `sxng-cli` 升级上来的用户注意**：`digdig` 接替 `sxng-cli`，版本号重新起算，所以 `digdig@0.0.2` **比** `sxng-cli@1.3.2` **新**，尽管数字更小。请先卸载旧包（`npm uninstall -g sxng-cli`），因为两份副本各用一个会话目录，互相看不见对方的会话。
>
> `sxng` 命令、`.sxng/` 会话和 `sxng.config.json` 保留到 `0.5.0`。在配置文件设置 `"suppressDeprecationWarnings": true` 可关闭旧名称提示。

```bash
npx skills add hkwuks/digdig
```

> ⚠️ **Skill 同步**：更新 `digdig` 后，请同步更新 `digdig` skill 以保持功能一致：
>
> ```bash
> npx skills update hkwuks/digdig
> ```

### 从源码构建

```bash
git clone https://github.com/hkwuks/digdig.git
cd digdig/cli
npm install
npm run build
npm link
```

---

### 🤖 LLM 一键配置（WSL / Linux）

> 前提：已有一个 **WSL 或 Linux** 环境，且你的 LLM 智能体可以连接（SSH、本地 shell 或终端集成）。下面所有内容都可以由 LLM 用这里给出的命令自行配置和安装。

如果你想交给 LLM 智能体来安装和配置，请让它访问本仓库，并给出以下提示词：

> ```text
> 你可以访问一台 WSL/Linux 机器。请端到端安装 digdig 并配置它的搜索后端：
>
> 1. **SearXNG 后端**（推荐，自托管、隐私友好）— 两种方式，优先 Docker：
>    - **方式 A — Docker（首选）**：**先**根据本 README 中的示例创建 `./searxng/settings.yml`（启用 `formats: html, json`，这样 CLI 才能读取 JSON）。该文件必须在容器启动前存在，否则 SearXNG 不会读取你的配置。再使用本仓库示例 `docker-compose.yml` 运行 `docker compose up -d`（SearXNG 映射到宿主机端口 8080 + Valkey）。等待 `curl -s http://localhost:8080/healthz` 返回 OK。
>    - **方式 B — Python venv（官方推荐方式，Docker 不可用时使用）**：SearXNG **不在 PyPI 上**，**没有** `pip install searxng`。按官方 pip/venv 文档安装（https://docs.searxng.org/admin/installation-searxng.html ）：
>      ```bash
>      # 1) 系统依赖（编译 lxml/cryptography/msgspec 等必需）
>      sudo apt-get install -y \
>        python3-dev python3-venv python-is-python3 \
>        git build-essential libxslt-dev zlib1g-dev libffi-dev libssl-dev
>
>      # 2) 克隆 + venv + 安装（官方推荐方式）
>      git clone --depth 1 https://github.com/searxng/searxng.git ~/searxng-src
>      python3 -m venv ~/searxng-src/.venv
>      ~/searxng-src/.venv/bin/pip install -e ~/searxng-src
>
>      # 3) 最小 settings.yml（开 json 格式供 CLI 使用）
>      mkdir -p ~/.config/searxng
>      cat > ~/.config/searxng/settings.yml <<'EOF'
>      use_default_settings: true
>      server:
>        secret_key: "ultrasecretkey"   # 本地开发默认值；正式用 `openssl rand -hex 16` 替换
>        limiter: false
>      search:
>        safe_search: 0
>        formats:
>          - html
>          - json
>      valkey:
>        url: false   # 单机开发不需要 Redis/Valkey
>      EOF
>
>      # 4) 启动（默认端口 8888；生产部署按官方文档配 uWSGI）
>      SEARXNG_SETTINGS_PATH=~/.config/searxng/settings.yml \
>        ~/searxng-src/.venv/bin/python -m searx.webapp
>
>      # 5) 验证
>      curl -s http://localhost:8888/healthz   # 返回 OK
>      ```
>      此时第 4 步的 `baseUrl` 使用 `http://localhost:8888`。
> 2. **额外后端**（可选）：
>    - 如需直连搜索服务，用户可在本地运行 `dg init` 填写所需服务的 key。通过宿主 MCP 搜索时沿用宿主的凭据。
> 3. **安装 CLI**：`npm install -g digdig`。
> 4. **配置**：运行 `dg init`，填写 `baseUrl`（Docker 用 `http://localhost:8080`，venv 用 `http://localhost:8888`）、超时时间，以及用户提供的 API key。
> 5. **验证**：运行 `dg --health` 和 `dg "hello world"`，报告结果。
> ```

LLM 在宣布成功前应执行这些检查：`docker compose ps`（SearXNG + Valkey 均运行中）、`dg --health`（healthy）、以及一次返回非空结果的真实搜索。


### Obscura（可选 — 用于 JS 密集页面）

[dg extract](#-使用指南) 默认使用 **Defuddle + linkedom** 提取正文。页面需要 JavaScript 渲染时，可启用 [Obscura](https://github.com/h4ckf0r0day/obscura) 作为回退。

```bash
dg extract --urls "https://example.com" --obscura
```

在 Linux 和 macOS（x64 或 ARM64）上，需要回退且本机还没有 Obscura 时，dg 可以自动安装固定的 [Obscura 发布版本](https://github.com/h4ckf0r0day/obscura/releases/tag/v0.2.9)。digdig 内置对应安装包的 SHA-256 摘要，校验通过后才解包或执行。安装结果按版本保存在 `~/.local/share/digdig/obscura/` 下。

dg 会优先查找 `PATH`、`~/.local/bin/obscura` 或 `/usr/local/bin/obscura` 上已有的程序。也可在 `--obscura` 之外加上 `--obscura-path`，指定自行管理的可信程序。

---

## 🚀 快速开始

1. **安装 CLI：**
   ```bash
   npm install -g digdig
   ```

2. **用 Parallel MCP 搜索：**
   ```bash
   dg -e parallel --limit 5 "TypeScript tutorial"
   ```

   CLI 直接联网调用 Parallel。安装后即可运行，无需 API key、SearXNG 实例或在 Agent 中配置 MCP。[Parallel MCP 的筛选与限制](#parallel-mcp-搜索)

3. **如果平时使用 SearXNG，先配置服务器地址再搜索：**
   ```bash
   dg init
   dg "TypeScript tutorial"
   ```

   如果只用直连服务，在 SearXNG 地址提示处输入 `-`，搜索时用 `-e` 选择后端。

---

## 📖 使用指南

### 命令

| 命令 | 说明 |
|------|------|
| `dg init` | 交互式配置设置 |
| `dg <query>` | 执行网页搜索 |
| `dg --queries "q1,q2"` | 多查询搜索（RRF 融合排序） |
| `dg extract --urls <urls>` | 提取网页内容 |
| `dg extract --session <name>` | 提取会话结果并合并内容 |
| `dg extract --obscura` | JS 渲染回退（用于 SPA 页面） |
| `dg extract --urls <url> --jina` | Agent 为显式指定 URL 选择 Jina Reader 提取 |
| `dg --session new` | 创建深度搜索会话 |
| `dg --session <name> --quality` | 列出待审结果与本会话已累积的可数事实 |
| `dg --session <name> --quality --approve-file <path>` | 从 `{id, revision}` JSON 文件审批已验证的待审结果 |
| `dg strategy-info <session>` | 查看当前搜索阶段 |
| `dg session-report <session>` | 完整会话分析报告 |
| `dg coverage <session>` | 本会话已看过什么，以可数事实呈现（轮次、查询、新增与重复、轮内独有词） |
| `dg session-list` | 列出所有会话 |
| `dg session-delete <session-name>` | 删除指定会话 |
| `dg graph-preprocess <session>` | 共现分析 + 词频 + 结果来源轮次 |
| `dg graph-add <session> --data-file <path>` | 从 UTF-8 JSON 添加由已审批结果 ID 支撑的语义实体/边 |
| `dg graph-search <session>` | 按关键词发现实体 |
| `dg graph-explore <session>` | 查看实体关系 |
| `dg graph-drill <session>` | 追踪特定关系 |
| `dg graph-traverse <session>` | 遍历推理路径 |
| `dg graph-obfuscate <session>` | 列出混淆候选 |
| `dg results-add <session> --kind <search\|extracted> --data-file <path>` | 导入外部搜索结果或网页正文。通过管道传入 JSON 时改用 `--data-stdin`。 |
| `dg results-pending <session> [--limit <n>]` | 以 JSON 列出待提取候选 |
| `dg doc-index <path>` | 索引本地文档（用于 BM25 搜索） |
| `dg doc-search <session> <query> --path <path>` | 搜索已索引文档并将结果注入会话 |
| `dg claim-add <session> --claims-file <path>` | 从 UTF-8 JSON 文件提交原子化陈述（支持单条或批量，自动证据搜索） |
| `dg claim-list <session>` | 列出陈述 |
| `dg evidence-search <session> --claim-id <id>` | 搜索候选证据（只读） |
| `dg evidence-verify <session> --claim-id <id> --evidence-file <path>` | 从 UTF-8 JSON 文件确认证据 + 提交立场（可选自动策略聚合） |
| `dg evidence-list <session> --claim-id <id>` | 列出某条陈述的证据 |
| `dg verdict-list <session> --claim-id <id>` | 列出某条陈述的判断结果 |
| `dg policy-aggregate <session>` | 手动执行策略聚合 |
| `dg review-list <session>` | 列出审核结论 |
| `dg graph-pending <session>` | 列出待重新确认来源的图事实 |
| `dg source-relations <session> --claim-id <id> [--data-file <path>]` | 查看或记录来源判断 |
| `dg --health` | 检查 SearXNG 服务器的健康状态 |
| `dg --engines-list` | 查看 CLI 的搜索引擎和服务配置 |
| `dg --categories-list` | 查看 SearXNG 服务器的分类 |
| `dg --help` | 显示帮助信息 |

### 搜索选项

| 选项 | 说明 |
|------|------|
| `-e, --engines <list>` | 用逗号分隔引擎名。`ollama`、`deepseek`、`exa`、`tavily`、`firecrawl`、`jina`、`parallel`、`keenable` 选择 dg 直连服务。其他引擎名交给 SearXNG |
| `-c, --categories <list>` | 逗号分隔的分类列表（如 `it,science`） |
| `-l, --limit <n>` | 最大结果数（默认：10） |
| `-p, --page <n>` | 请求页码（在 SearXNG 中为起始页） |
| `--lang <code>` | 语言代码（如 `en`、`zh`、`ja`） |
| `--time <range>` | 时间范围：`day`、`week`、`month`、`year`、`all` |
| `-f, --format <fmt>` | 输出格式：`md`（默认）或 `json` |
| `--queries <list>` | RRF 融合多查询（如 `q1,q2,q3`） |
| `--session <session-name>` | 会话目录或 `new` 创建深度搜索会话 |
| `--owner <session-name>` | 会话所有者标识 |
| `--desc <text>` | 会话描述 |
| `--redundancy <action>` | 查询冗余检查：`warn`、`adjust`、`skip` |
| `--quality` | 列出待审结果与可数事实（需配合 --session） |
| `--approve-file <path>` | 从本会话 `agent-inputs` 目录的 `{id, revision}` 文件审批 |
| `--skip-file <path>` / `--unskip-file <path>` | 从本会话 `agent-inputs` 目录跳过或恢复 `{id, revision}` 选择 |
| `--merge <file>` | 合并新的 JSON 搜索结果文件 |

### 示例

```bash
# 基本搜索（默认 Markdown 输出）
dg "machine learning"

# JSON 输出
dg --format json "machine learning"

# 指定引擎搜索
dg --engines google,duckduckgo "privacy tools"

# 搜索 IT 和科学分类
dg --categories it,science "kubernetes tutorial"

# 限制结果数并按时间过滤
dg --limit 5 --time week "latest AI news"

# 多查询 RRF 融合搜索
dg --queries "tokio tutorial,rust async basics,async-std guide"

# 列出可用引擎（从服务器获取）
dg --engines-list

# 列出可用分类（从服务器获取）
dg --categories-list
```

---

## ⚙️ 配置

日常使用时，运行 `dg init` 将设置保存到 `~/digdig/digdig.config.json`。本地调试时，在运行 dg 的目录放一份 `digdig.config.json`。dg 在该目录优先读取项目文件，`dg init` 也会编辑它，未填写的字段使用内置默认值。例如，在项目文件中设置 `"feedbackLogging": true`，即可只为该项目开启诊断日志。

| 字段 | 用途 | 默认值 |
|---|---|---|
| `baseUrl` | SearXNG 实例地址 | `""` |
| `defaultLimit` | 搜索结果数 | `10` |
| `defaultFormat` | 默认输出格式 | `"md"` |
| `useProxy` | 为 SearXNG 启用代理 | `false` |
| `proxyUrl` | 代理地址 | `""` |
| `timeout` | 请求超时时间（毫秒） | `25000` |
| `redundancyThreshold` | 查询去重的词级相似度阈值 | `0.7` |
| `redundancyBigramThreshold` | 短查询的二元组相似度阈值 | `0.5` |
| `feedbackLogging` | 启用本地诊断日志 | `false` |
| `suppressDeprecationWarnings` | 关闭旧名称提示 | `false` |

对于使用 API key 的服务，`dg init` 将密钥保存在配置文件的 `ollamaApiKey`、`deepseekApiKey`、`exaApiKey`、`tavilyApiKey`、`firecrawlApiKey`、`jinaApiKey`、`keenableApiKey` 字段。向导隐藏输入，回车跳过或保留已有值。此前使用环境变量的用户，升级时请将所需设置填入该文件。

交互研究时，先加载 digdig skill 并按其指引选择路径；dg 中有适合当前任务且确认可用的已配置供应商时，优先通过 dg 搜索以减少上下文 token 消耗；配置存在不代表访问已验证。尊重用户指定的服务、私有实例和宿主的更高优先级指令。来源不可用、搜索失败或需要独立交叉验证时，可使用其他允许的工具；不要悄悄替换用户指定的服务。如果沙箱可能阻止网络或本地服务访问，按宿主的审批机制获准后在真实环境重试；审批被拒或重试仍失败时，说明限制并使用允许的替代工具。Windows PowerShell 的执行策略阻止 `dg.ps1` 时，可以使用 `dg.cmd`，无需修改执行策略。

查单个事实可以直接使用搜索结果。多轮研究从第一次搜索起复用同一个会话名，直接搜索时向 dg 传入会话；如需宿主搜索，把返回的记录通过 stdin 交给 `dg results-add <session> --kind search --tool <tool> --query "<原查询>" --data-stdin`。只有核对过来源和完整性的网页正文才用 `--kind extracted` 并记录抽取工具。导入失败时，检查会话，用原响应补写缺失记录。详见[宿主结果导入说明](skills/digdig/references/importing-agent-results.md)。

dg 也可复用已认证的 Tavily 或官方 Firecrawl CLI。Tavily CLI 支持限额内的免密模式。请不要把密钥提交到仓库。

`dg --engines-list` 用 `sources.server` 列出 SearXNG 服务器的引擎，用 `sources.local` 列出已配置的 dg 直连服务。`-e` 参数表中的八个直连名称由 dg 保留，SearXNG 返回的同名项会从 `sources.server` 中省略。发现时可能访问 SearXNG 的 `/config`。`unverified` 表示直连配置已就绪，实际搜索才能确认访问是否成功。

混合搜索保留成功后端的结果，并在 `providerResults` 中逐项报告各后端状态。缺配置的后端也列为失败，其余选中的后端继续搜索。`received` 是服务返回的数量，`returned` 是过滤、融合和限制后返回的数量。指定会话并成功写入时，结果已保存在会话中。结果为空、后端失败、筛选条件不受支持或证据有缺口时，可以再补充搜索。会话写入失败时，可用 `partialResults` 恢复结果，并按 `sessionWrite: unconfirmed` 先检查会话再决定是否重试。

SearXNG 从起始页开始读取，去重后的有效结果不足 `--limit` 时自动翻页。遇到空页或重复页即停止。续页请求失败时保留此前的结果，并在回执中标明失败页码。`received` 包含所有已收到的行，包括重复项。同一批查询去掉首尾空格后完全相同的只执行一次，保留首次顺序。Markdown 先显示直接答案，再列网页链接。

指定时间、语言、分类或页码时，`filterScope.requested` 记录请求值。`filterScope.providers` 按服务列出已发送的字段（`forwarded`）和跳过的字段（`notForwarded`）。调用失败时，已映射但无法确认送达的字段列入 `unconfirmed`。服务收到请求后，各引擎实际采用条件的方式可能不同。

| 搜索路线 | dg 可发送的条件 |
| --- | --- |
| SearXNG | 时间、语言、页码、分类 |
| Exa | 发布时间窗口（最近 1、7、30 或 365 天）和新闻分类 |
| Tavily API 或 CLI | 时间、语言和一个主题（general、news、finance） |
| Firecrawl API 或 CLI | 时间，以及 general、news、images 的任意组合 |
| Jina | 语言偏好、页码，以及 general、news、images 中的一项 |
| Parallel MCP | 查询中的域名筛选（`site:` 和 `-site:`） |
| Ollama、DeepSeek、Keenable | 仅查询和结果条数 |

Jina 搜索按实际请求条数发送一次请求，上限为 20 条。Firecrawl 图片结果使用 `url` 保存来源页，`imageUrl` 保存图片地址。同一张图出现在两个来源页时分别保留；同一页重复出现同图时只计一次。

如果某个服务无法表达完整的分类组合，dg 会跳过该服务的分类条件。直连服务在时间范围为 `all` 时省略日期参数。

Jina 搜索的 `contentCompleteness: unverified` 表示正文完整性未确认；`--quality` 会提示可能受影响的历史记录，不改写会话。独立 Agent 的并发调用不会被自动拦截或跨进程去重。

用 `-e` 选择本次搜索的引擎。省略时使用 SearXNG 服务器的默认引擎。SearXNG 的服务器引擎由它自己的 `settings.yml` 管理。直连服务通常需要 API 密钥，且可能产生费用。已安装的 Tavily CLI 也可以使用无密钥模式。

#### Parallel MCP 搜索

选择 `parallel` 后，dg 会直接联网调用 Parallel 的 MCP 网页搜索服务，无需 API key、SearXNG 或在 Agent 宿主中配置 MCP。运行 `dg --engines-list` 可在 dg 直连引擎里看到它。

```bash
dg -e parallel --limit 5 "PostgreSQL backup site:postgresql.org"
```

dg 对每条查询最多返回 10 条 Parallel 结果。`site:` 和 `-site:` 接受不带协议和路径的域名，用于包含或排除该域名及其子域名。dg 在调用此引擎时会跳过 `--time`、`--lang`、`--categories` 和 `--page`，并在 JSON 输出的 `notForwarded` 中列出请求了但未发送的筛选条件。

#### Keenable 搜索

要使用 Keenable 搜索，请运行 `dg init` 或在 `digdig.config.json` 中设置 `keenableApiKey`，然后明确选择 Keenable：

```sh
dg -e keenable --limit 5 "PostgreSQL backup"
```

dg 向 Keenable 发送查询和结果条数，最多返回 50 条结果，包含标题、URL 和摘要。SearXNG 仍是默认引擎，Keenable 不会作为自动回退。

### 配置文件

配置文件搜索顺序（先找到的优先）：

1. **本地配置** - `./digdig.config.json`（当前工作目录，用于项目级设置）
2. **全局配置** - `~/digdig/digdig.config.json`（用户主目录，用于全局默认值）

创建 `digdig.config.json`：

```json
{
  "baseUrl": "http://localhost:8080",
  "defaultLimit": 10,
  "defaultFormat": "md",
  "useProxy": false,
  "proxyUrl": "",
  "timeout": 25000,
  "ollamaApiKey": "",
  "deepseekApiKey": "",
  "exaApiKey": "",
  "tavilyApiKey": "",
  "firecrawlApiKey": "",
  "jinaApiKey": "",
  "keenableApiKey": "",
  "feedbackLogging": false,
  "suppressDeprecationWarnings": false,
  "redundancyThreshold": 0.7,
  "redundancyBigramThreshold": 0.5
}
```

---

## 🧠 深度搜索

深度搜索支持多轮迭代研究，具备会话累积、可数的覆盖事实、Agent 控制图谱注入，以及陈述—证据—审核管线。CLI 报告会话已获得什么——`dg coverage` 给出整场会话的视图，`--quality` 给出每条结果的抽取与核验状态。哪些方面还没覆盖，是 Agent 的判断；CLI 里没有算法去给它打分。

### 工作流

```
搜索 → 提取 → 查看事实 → 审批 → 构建图谱 →（循环或探索）
                                                                         ↓
                                          (L2/L3) 陈述—证据—审核管线 → 最终输出
```

### 快速示例

```bash
# 1. 创建会话并搜索
dg --session new --owner "agent-1" --desc "Rust async study" "rust async ecosystem"
# 已创建会话：.digdig/sessions/<session-name>

# 2. 从结果中提取内容
dg extract --session <session-name>

# 3. 检查提取输出：stats.success 和 session.updated 标识已取得正文的结果；失败 URL 保持待审。

# 4. 查看待审事实与每条结果的 verified 状态
dg --session <session-name> --quality

# 5. 将 --quality 输出中选中的 {id, revision} 写入
#    .digdig/sessions/<session-name>/agent-inputs/approve.json，再审批。
dg --session <session-name> --quality --approve-file .\.digdig\sessions\<session-name>\agent-inputs\approve.json

# 6. 预处理会话内容，发现实体并取得来源轮次
dg graph-preprocess <session-name>

# 7. 将图谱 JSON 写入该会话的 Agent 临时目录，再添加语义边
dg graph-add <session-name> --data-file .\.digdig\sessions\<session-name>\agent-inputs\graph-data.json

# 8. 继续研究（带冗余检查）
dg --session <session-name> --queries "tokio vs async-std,benchmark 2026" --redundancy warn
```

### 会话覆盖度

带 `--session` 的搜索只显示本次调用找到的结果；此前轮次仍参与融合打分，但不进入输出。`dg coverage <session>` 根据已保存的结果按需恢复全会话视野，不需要图谱、审批或抽取。

它报的是可数事实而不是结论：每轮的查询与引擎、每轮首次引入了多少结果、有多少条是更早轮次已见过的、哪些 URL 跨轮重复出现、每一轮独有（不跨轮）的词、实际用到的域名，以及常用一手来源站（arXiv、GitHub、Stack Overflow、各类包仓库）里还没碰过哪些。某一轮的全部结果都是旧的就说明该方向已经饱和。跨所有轮次出现的词属于会话主题，会被排除，因此每轮由它真正新增的内容来命名。

判断"哪些方面已覆盖、哪些还缺"是 Agent 的职责，`dg coverage` 只提供数字。

`dg strategy-info` 报告会话已进入哪个阶段（`broad_exploration` 还是 `targeted_deep_dive`）以及支撑这个判断的数字：

| 选项 | 说明 |
|------|------|
| `--broad-rounds <n>` | 进入阶段切换检查前的轮数（默认 2） |
| `--transition-threshold <n>` | 触发阶段切换的实体增长率（默认 0.2） |

### 质量与证据语义

- 提取后的网页内容先按规范化 URL 去重，再按全文字符 5-gram Jaccard 相似度去重；查询冗余则单独使用词级或字符 bigram Jaccard。
- `--quality` 报告可数事实：会话共有多少条结果、多少条带已提取正文、多少个不同来源，以及每条待审结果的 id、revision、来源、正文长度、是否已提取、是否可审批、首次出现的轮次。它不给这些数字打分。
- 这些事实是诊断，不是事实核验。搜索发现只有在 `extract` 写入非空正文和提取时间后才能审批。显式导入的外部正文必须提供非空 `content` 与 `extractor`；未提供 `extractedAt` 时，记录其导入时间。
- 陈述审核把两个不同的规范化发布域名视为两个来源；不会推断跨域名的公司归属、编辑关系或转载关系。

### 会话管理

| 命令 | 说明 |
|------|------|
| `dg --session new` | 创建自动命名的会话 |
| `dg --session <session-name>` | 按名称使用会话（自动解析为 `.digdig/sessions/<session-name>`） |
| `dg --session <path>` | 按完整路径使用会话 |
| `dg session-list` | 列出所有会话及统计信息 |
| `dg session-delete <session-name>` | 删除指定会话 |
| `dg session-delete --older <hours>` | 删除超过指定小时的旧会话 |

`--older` 接受正的有限小时数（可为小数），不能与会话名称同时使用。正在使用的会话不会被删除；批量删除会继续处理其他符合条件的会话，并在错误详情中报告 `busyNames`、`deletedNames` 和其他失败项。会话目录旁的 `.digdig-session-*.sqlite` 文件用于协调进程，请勿在有进程使用会话时移除。旧版 digdig 不使用这些保护；共享会话前请先停止旧版进程。

**会话路径解析：**
- 纯名称（如 `my-session`）→ `.digdig/sessions/my-session`
- 完整路径（如 `/custom/path/session`）→ 直接使用
- `new` → 在 `.digdig/sessions/` 下自动生成唯一名称

### 会话数据结构

每个会话在 `.digdig/sessions/<session-name>/` 下存储状态和 Agent 输入文件：

- **`session.sqlite`** — 会话元数据、搜索结果、正文、图谱及 claim/evidence/review 状态
- **`agent-inputs/`** — 写命令使用的 UTF-8 JSON；保留以便检查和重试

旧 JSON 会话在首次访问时自动迁移，包括只读访问。原 JSON 文件保留且不再更新，数据库成为唯一可写状态。首次迁移前先停止所有使用该会话的旧版 digdig 进程；等待迁移完成后，该会话统一使用 SQLite 版，不再用旧 JSON 版操作。不要用旧版 digdig 同时访问同一会话。SQLite WAL 仅支持单机本地文件系统，不支持网络文件系统；数据库打开时不要只复制主文件，因为可能同时存在 WAL 文件。 新版迁移锁在崩溃后可于安全确认时自动恢复；无法识别的 `.lock` 导致 `SESSION_BUSY` 时，须先确认没有 digdig 进程使用该会话，再手动删除该锁目录。请保留 `.migration-lock.sqlite`。

仅有 `graph.json` 的旧会话可传入会话目录；标准会话目录下也可直接传该文件路径。自定义位置仅含 `graph.json` 时，传文件路径按独立图处理。

正文变化后，原证据引用的正文版本和审核历史会保留，新正文需要重新采信。证据在新正文中只有一处准确匹配时可重新定位；找不到或有多处匹配时需要核对。通过 `dg evidence-list <session> --claim-id <id> --include-invalid` 查看待处理证据，`dg review-list <session>` 查看历史审核，`dg graph-pending <session>` 查看待确认图事实。重新采信结果后，使用 `graph-add` 显式重新确认有依据的实体和关系。

### 知识图谱

两层结构：

**结构层**（自动构建）：
| 前缀 | 类型 | 示例 |
|------|------|------|
| `q:` | 查询节点 | `q:rust_async` |
| `r:` | 结果节点 | `r:https://example.com/page` |
| `d:` | 域名节点 | `d:github_com` |

**语义层**（通过 `graph-add`）：
| 前缀 | 类型 | 示例 |
|------|------|------|
| `e:` | 实体节点 | `e:tokio` |
| `p:` | 路径节点 | `p:chain_001` |

图谱导航命令：`graph-search`（发现实体）、`graph-explore`（查看关系）、`graph-drill`（追踪特定关系）、`graph-traverse`（遍历推理路径）。

这些命令的选项：

| 命令 | 选项 | 说明 |
|------|------|------|
| `graph-search` | `--keyword <term>`、`-l, --limit <n>` | 匹配关键词；返回上限（默认 10） |
| `graph-explore` | `--seed <entity>` | 作为起点的实体 ID 或标签 |
| `graph-drill` | `--seed <entity>`、`--relations <list>` | 起始实体；要追踪的关系 |
| `graph-traverse` | `--path <id>` | 来自 `graph-preprocess` 的路径节点 ID |
| `graph-preprocess` | `--top <n>` | 返回的前 N 个词（默认 30） |
| `graph-preprocess` | `--max-terms <n>` | 共现矩阵的最大词数（默认 50） |
| `graph-preprocess` | `--co-occurrence-threshold <n>` | 最小共现次数（默认 2） |
| `graph-obfuscate` | `--list` / `--fallback-rules` / `--skip-types <t1,t2>` | 列出候选（默认）；应用规则式标签（实验性）；跳过实体类型 |
| `graph-pending` | *（无选项）* | 等待来源重新确认的语义事实 |

`graph-preprocess` 会为每条已提取正文输出 `resultProvenance`（`id`、`revision`、`url`、`title`、`approval`）。每个语义实体或边必须把一个或多个当前已审批的 `id` 填入 `sourceResultIds`，从而追溯到确切的已审批正文，而不是搜索轮次。

### 外部搜索结果注入

来自其他搜索工具（Tavily、Exa 等）的结果可通过 `results-add` 注入到任何活跃会话中。它们和原生 digdig 结果走相同的管道：

```powershell
# 导入搜索发现；摘要仍然只是摘要，后续需要提取。
dg results-add <session-name> --kind search --tool exa --query "async runtime" `
  --data-file .\.digdig\sessions\<session-name>\agent-inputs\exa-search.json
```

搜索导入后结果标记为 `pending`，必须执行 `extract --session`；检查 `stats.success`、`stats.failed` 和 `session.updated`，只审批 `--quality` 输出中 `verified: true` 的结果。如果外部工具已返回正文，必须使用 `--kind extracted` 并提供非空 `content` 和 `extractor`，它会直接等待审批而不再重复提取。提取失败的结果保持待审，不能进入图谱。`tool` 与 `query` 记录发现来源。

用 `dg results-pending <session> --limit 20` 读取候选 ID、标题、URL 和短摘录。`totalPendingExtraction` 是待提取总数。审批回执的 `totalPending` 是操作后剩余的待审数。

### 结构化 JSON 输入

每次写入选择一种 UTF-8 JSON 来源。可以传入所属会话的 `agent-inputs/` 目录下的文件，也可以通过标准输入传入一个 JSON 文档。两种方式都接受 UTF-8 BOM。CLI 会拒绝会话外的文件路径和命令行内联 JSON。

| 用途 | 文件 | 标准输入 |
|---|---|---|
| 导入外部搜索结果或网页正文（`results-add`） | `--data-file <path>` | `--data-stdin` |
| 写入图谱实体或边（`graph-add`） | `--data-file <path>` | `--data-stdin` |
| 审批、跳过或恢复选择（`--quality`） | `--approve-file <path>` / `--skip-file <path>` / `--unskip-file <path>` | `--approve-stdin` / `--skip-stdin` / `--unskip-stdin` |
| 添加单条或批量陈述（`claim-add`） | `--claim-file <path>` / `--claims-file <path>` | `--claim-stdin` / `--claims-stdin` |
| 证据核验（`evidence-verify`） | `--evidence-file <path>` | `--evidence-stdin` |
| 记录来源独立性（`source-relations`） | `--data-file <path>` | `--data-stdin` |

格式错误的输入会在状态变更前失败。输入文件保留在会话中，直到你删除文件或会话。示例见[宿主结果导入说明](skills/digdig/references/importing-agent-results.md)。

质量输出会返回 `{id, revision}`。可把选中的对象数组保存到文件并使用 `--approve-file`，也可用管道传给 `--approve-stdin`。请使用本次质量输出中的版本号。

陈述和证据也应使用同一目录，例如：

```powershell
dg claim-add my-session --claims-file .\.digdig\sessions\my-session\agent-inputs\claims.json
dg evidence-verify my-session --claim-id "cl_001" `
  --evidence-file .\.digdig\sessions\my-session\agent-inputs\evidence.json `
  --stance support --reason "官方文档确认" --complete
```

### 本地文档搜索

`doc-index` 和 `doc-search` 支持对本地文档进行 BM25 全文搜索，结果直接流入会话管道：

索引状态应存放在本地文件系统。使用新版本访问同一索引前，请停止旧版 digdig 进程；不同版本不会协调索引锁。索引忙时返回 `INDEX_BUSY`。

```bash
# 索引文档（doc-search 会自动触发索引，无需单独执行此步骤）
dg doc-index ./docs

# 搜索并将结果注入会话
dg doc-search <session-name> "关键词" --path ./docs
```

**工作原理：**

1. **自动索引** — `doc-search` 在首次使用时自动索引目标目录（如索引不存在）。使用 Orama BM25 引擎，字段加权：标题 ×3、标题头 ×2、正文 ×1。
2. **会话注入** — 每个命中文档块都作为 `contentType: "extracted"`、`extractor: "local-index"` 的 `SessionResult`，以待审状态注入会话。
3. **同一管道** — 结果与网页结果走完全相同的流程：`--quality` → `--approve-file` → `graph-add`。新增实体前先运行 `graph-preprocess`，将其中已审批的 ID 写入 `sourceResultIds`。
4. **会话轮次** — 本地结果并入当前轮次，不额外开启新轮；如果会话尚无轮次，首次本地命中会建立第 1 轮，之后的网络搜索进入第 2 轮。本地搜索无命中时不会建立轮次。

搜索回执包含 `freshness`、`refreshed` 和索引时间 `indexedAt`（Unix 毫秒）。刷新失败且搜索使用旧索引时，`freshness` 为 `"stale"`。

**索引选项：**

| 选项 | 说明 |
|------|------|
| `-t, --type <exts>` | 要索引的文件扩展名（默认：`md,txt`） |

**搜索选项：**

| 选项 | 说明 |
|------|------|
| `-k, --top <n>` | Top-K 结果数（默认：10） |
| `--boost <field:w,...>` | 字段权重覆盖（如 `title:3,headings:2,content:1`） |

**使用时机：**
- 用户明确要求搜索本地文档/笔记
- 网络搜索结果不足以覆盖主题，且本地有相关文档
- 主题涉及私有/内部信息，不便于网络搜索

**本地来源说明：** `file:` 结果按其路径计入来源，因此同一文档的两个分块算一个来源，第二个文件算第二个来源。纯本地会话会报出真实的来源数，而不是 0。仅靠本地结果是否足以回答这个问题，仍由你判断。

---

### 已知限制

- 会话结果和图谱写入使用会话级锁加事务。Claim、Evidence、Verdict、Review 都在同一个 `session.sqlite` 里，一次 `evidence-verify` 在单个事务内写完这四张表，不涉及多文件。
- 本地文档扫描尚未定义符号链接的遍历边界或循环保护策略。
- 使用旧版分段方式生成的本地文档索引会在下次索引搜索时重建。会话中已保存的证据保留原文。
- 索引重建会直接覆盖当前持久化文件；进程中断或磁盘故障后可能需要重新建立索引。

---

## 🏗️ 架构

### 内容提取

**URL 信任和网络访问。** 本地抓取和可选的 Obscura 浏览器都能访问 CLI 所在网络可达的目标，包括内网和重定向后的目的地。操作者可以提取自己信任且有权访问的内网页面。Agent 默认应使用可信的公开 URL，访问内网前需得到明确授权。外部提供商会收到所选 URL，请避免将内网链接和带凭据的 URL 交给外部服务。

如果把提取能力做成接收其他用户 URL 的服务，请在网络层限制可达目标。把抓取器和浏览器的出站连接限制到允许的目标，覆盖重定向和页面子资源，并隔离工作进程不需要的内部服务和凭据。

`dg extract` 使用多层提取策略：

默认的本地 HTML 抓取在响应正文超过 5 MiB 时立即停止，报告错误，并且不会对该 URL 调用其他回退提取器。

1. **Defuddle + linkedom**（默认，轻量）— 使用 linkedom 解析原始 HTML，通过 Defuddle 提取可读内容。速度快，无需浏览器。
2. **Obscura**（JS 渲染回退）— 当 Defuddle 提取内容过少（< 50 字符）时，Obscura 使用 V8 JS 引擎渲染页面并重新提取。使用 `--obscura` 启用。
3. **Jina Reader** — 可通过 `--jina` 显式选择；在配置文件填写 `jinaApiKey` 后也可按支持的类型自动回退，仍受速率限制。


本地抽取无正文时，已配置密钥的 Exa、Tavily、Firecrawl、Ollama、DeepSeek 和 Jina 可按内容类型依次回退；这些服务可能计费。已认证的 Tavily 和官方 Firecrawl CLI 可优先参与搜索和抽取；无密钥时 Tavily CLI 也可使用受限模式。明确为 PDF 时只调用已核实支持 PDF 的服务；JSON、图片等不会交给仅支持网页正文的回退。已有正文（包括短正文）不会为凑长度而重复付费抽取。Agent 可把宿主工具取得的完整正文通过 `results-add --kind extracted` 加入现有会话。

```bash
# 本地提取优先；无正文时可回退到已配置且支持的服务
dg extract --urls "https://example.com"

# 为 JS 密集页面启用 Obscura 回退
dg extract --urls "https://spa-site.com" --obscura

# 检查默认提取结果后，仅对需要的指定 URL 使用 Jina Reader，并合并回会话
dg extract --urls "https://complex-page.com" --session <session-name> --jina
```

提取选项：

| 选项 | 说明 |
|------|------|
| `--obscura` | 为 JS 渲染页面启用 Obscura 回退 |
| `--obscura-path <path>` | Obscura 二进制路径（省略则自动检测） |
| `--obscura-dump <format>` | Obscura 输出格式：`html`（默认）或 `markdown` |
| `--jina` | 使用 Jina Reader（r.jina.ai）提取显式指定的 URL；可与 `--session` 一起使用以合并所选结果 |

### 动态引擎/分类发现

与其他硬编码引擎和分类的 CLI 工具不同，本工具动态从 SearXNG 服务器的 `/config` 接口获取信息：

- 运行时从服务器获取引擎和分类
- 确保与任何 SearXNG 实例配置兼容
- 向 SearXNG 实例添加新引擎会自动在 CLI 中生效

用 `dg --engines-list` 同时查看 SearXNG 和 dg 直连引擎，用 `dg --categories-list` 查看 SearXNG 的分类。

### 输出格式

CLI 支持多种输出格式：

- **Markdown（默认）** — 典型 SearXNG 结果下比 JSON 少约 25% token；正文越长差距越小
- **JSON** — 结构化信封格式，适合程序化使用

<details>
<summary>📝 点击展开输出格式示例</summary>

#### Markdown 格式（默认）

```markdown
## Search: machine learning

**5** results
Total: 42

### 1. [Machine Learning Tutorial](https://example.com/ml) [Source score: 1]

Learn machine learning from scratch...

Rank: 1 · Engine: google · Category: general · Retrieved: 2026-09-09T00:00:00.000Z

---

### Suggestions

- deep learning tutorial
- neural networks
```

结果元数据中的 `score` 保留搜索引擎原始值，不表示跨引擎统一百分比；多查询和
Session 融合时使用独立的 `fusionScore`。单查询如果只用到一家 provider，就没有
可融合的东西，此时 `fusionScore` 不出现，而不是把位置换算一遍——这种场景请看
`score`，位置看 `rank`。`publishedDate` 是来源发布时间（如引擎提供），
`retrievedAt` 是 digdig 收到结果的时间。

#### JSON 信封格式

```json
{
  "status": "ok|error",
  "data": { ... },
  "error": null,
  "hint": "..."
}
```

</details>

---

## 💡 使用 digdig 的项目

digdig 的深度搜索工作流（会话积累、可数覆盖事实、知识图谱、声明-证据-审核）已被需要持久化、多轮研究能力的项目采用：

- **[1052 OS](https://github.com/1052666/1052-OS)** — 个人 AI 操作系统。其 `search-pack` 集成了持久化研究会话、可数覆盖事实、内容提取和声明-证据-审核流程，这些功能均由与 digdig 相同的深度搜索理念驱动。
- **[Mimir](https://github.com/1692775560/dsh-Mimir-Academic-research)**  一站式科研工作台插件：LaTeX 论文边写边编译、arXiv 文献管理、实验追踪、指标图表、GPU 服务器 SSH 任务编排，管理科研全周期。An open-source research workbench plugin for the whole research cycle.

> 欢迎提交 PR 添加你的项目。

---

## ⭐ Star 历史

[![Star History Chart](https://api.star-history.com/svg?repos=hkwuks/digdig&type=date&legend=top-left&sealed_token=ugUt7g0kbmlxX_n5CevCTurOYzaaFJAXvBaDFvk81lpD4N7zYb5wbyXxkyisyxMZm2E2uFHH9cvA7Q8i84MG0izcZNqaQfgUeIxVEwuvCp_kVtv0BiKaLKkM6s2vhnnZTOaBp8wEnwWGZ2HWqLgvKlLjDWAiBh2GrCl3N7bAMTNrU3MMojGskEP7UK26)](https://www.star-history.com/?repos=hkwuks%2Fdigdig&type=date&legend=top-left)

## 本地反馈日志

日志默认关闭；在配置文件设置 `"feedbackLogging": true` 可记录搜索及正文抽取的关键阶段。文件位于用户主目录 `digdig/logs/feedback.jsonl`，每个文件最多 10 MiB，保留当前文件及 4 个轮转文件。日志只保存在本地，请检查后手动提供，不会自动上传。日志包含固定的阶段、时间、耗时、数量、提供商或抽取方法和错误类别，不包含查询、网址、正文、路径、凭据或原始异常。异步写入在异常退出或并发争用时可能丢失事件。进程崩溃留下 `.feedback.lock` 时，确认无其他日志写入进程后可手动删除。
