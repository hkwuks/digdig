# 🔍 digdig

<p align="center">
  <b>A multi-backend web search CLI for agents</b><br>
  SearXNG · Ollama · DeepSeek · Exa · Tavily · Firecrawl · Jina · Parallel MCP · Keenable — privacy-respecting search from your terminal
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/digdig">
    <img src="https://img.shields.io/npm/v/digdig?style=flat-square&amp;color=cb3837" alt="npm version" height="24">
  </a>
  <a href="https://www.npmjs.com/package/digdig">
    <img src="https://img.shields.io/npm/dm/digdig?style=flat-square&amp;color=cb3837" alt="npm downloads" height="24">
  </a>
  <a href="https://github.com/hkwuks/digdig/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/hkwuks/digdig?style=flat-square&amp;color=green" alt="license" height="24">
  </a>
</p>

<p align="center">
  <a href="https://nodejs.org/">
    <img src="https://img.shields.io/badge/Node.js-24.15.0%2B-cb3837?style=flat-square" alt="Node.js 24.15.0 or newer" height="24">
  </a>
  <a href="https://www.typescriptlang.org/tsconfig/#strict">
    <img src="https://img.shields.io/badge/TypeScript-strict-cb3837?style=flat-square" alt="TypeScript strict mode" height="24">
  </a>
  <a href="https://docs.searxng.org/">
    <img src="https://img.shields.io/badge/search-SearXNG-cb3837?style=flat-square" alt="SearXNG search backend" height="24">
  </a>
  <a href="https://docs.parallel.ai/integrations/mcp/quickstart">
    <img src="https://img.shields.io/badge/search-Parallel%20MCP-cb3837?style=flat-square" alt="Parallel MCP search backend" height="24">
  </a>
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-installation">Installation</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-usage">Usage</a> •
  <a href="#-configuration">Configuration</a>
</p>

<p align="center">
  <a href="./README.zh-CN.md">🌏 中文</a>
</p>

---

## ✨ Features

- 🔎 **Multi-Engine Search** — Search across Google, Bing, DuckDuckGo, GitHub, StackOverflow, and 30+ engines simultaneously
- 🔌 **Pluggable Backends** — SearXNG is the default. Select Ollama web search with `-e ollama`, DeepSeek Search with `-e deepseek`, keyless Parallel MCP with `-e parallel`, or Keenable with `-e keenable`. No backend is an automatic fallback for another. [Parallel MCP quick start](#-quick-start) · [Keenable search](#keenable-search)
- 🔄 **Dynamic Discovery** — Auto-fetches available engines and categories from your SearXNG server
- 📄 **Multiple Formats** — Markdown (LLM-optimized) or JSON output
- 🧠 **Deep Search** — Multi-round iterative research with session accumulation and counted coverage facts
- 🔍 **Content Extraction** — Extract full article content from URLs or session results, with Obscura fallback and Agent-selected Jina Reader extraction
- 🗂️ **Session Management** — Separates search discovery from extracted bodies; stable result IDs and revisions prevent stale approvals in parallel work
- 🔗 **External Result Fusion** — Import external search or extraction output from session-scoped JSON files, without PowerShell inline-JSON escaping risks
- ⭐ **Counted Facts, Not Verdicts** — `--quality` reports result counts, extraction state, sources, and per-result facts; the judgement stays with the Agent
- 🕸️ **Knowledge Graph** — Structural (query→result→domain) + semantic (entity relations with approved result-ID provenance) graph layers
- 🔄 **Query Redundancy Check** — Word-level or character-bigram Jaccard detects repeated queries
- 💡 **Agent-First Design** — Outputs structured analysis data (facts, suggestions, strategy) for LLM Agent decision-making
- 📁 **Local Document Search** — Index and BM25-search local Markdown/text files with field-weighted ranking; indexed chunks remain separate extracted session results
- ✅ **Claim—Evidence—Review Pipeline** — L2/L3 only: verify evidence and record source independence judgments for automatic approval or Agent review.

---

## 📦 Installation

### Self-host SearXNG

**For WSL**

WSL2 will automatically shut itself down after you exit all the connections. I suggest you use https://github.com/gardengim/keepwsl to keep it alive.

If you also want WSL to start automatically when Windows boots (so your SearXNG containers come up without manual intervention), do the following:

1. Press <kbd>Win</kbd>+<kbd>R</kbd>, type `shell:startup`, and press Enter — this opens Windows Startup folder
2. Right-click → New → Shortcut, set location to `"C:\Program Files\WSL\wsl.exe" -d Ubuntu cd ~`
3. Save the shortcut. Next time Windows starts, `cd ~` will fail (due to the missing backslash) but WSL will have already been launched — the terminal window closes automatically and WSL keeps running in the background.

Before starting the searXNG container, you must create a `settings.yml` file in the `./searxng` directory. You can visit https://github.com/searxng/searxng for specific configuration methods.

An example of `settings.yml` is just like below.

<details>
<summary>📋 Click to expand full settings.yml (30+ search engines)</summary>

```yml
use_default_settings: true

server:
  secret_key: "random string"
  limiter: false

outgoing:
  request_timeout: 10.0 # per-engine timeout in seconds
  max_request_timeout: 25.0
  pool_connections: 200
  pool_maxsize: 20
  retries: 1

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

An example of `docker-compose.yml` is just like below.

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

**Start the containers:**

```bash
docker compose up -d
```

This runs SearXNG (port `8080`) and Valkey in the background. Verify with `docker compose ps` or `dg --health`.

**For Python venv (no Docker)**

> SearXNG is **not** published on PyPI — there is **no** `pip install searxng`. The official method is cloning the source and installing into a venv (see https://docs.searxng.org/admin/installation-searxng.html ). Below is a one-shot script for local dev (WSL/Linux with python3 + git):

```bash
# 1) System deps (required to compile lxml/cryptography/msgspec, etc.)
sudo apt-get install -y \
  python3-dev python3-venv python-is-python3 \
  git build-essential libxslt-dev zlib1g-dev libffi-dev libssl-dev

# 2) Clone + venv + install (official method)
git clone --depth 1 https://github.com/searxng/searxng.git ~/searxng-src
python3 -m venv ~/searxng-src/.venv
~/searxng-src/.venv/bin/pip install -e ~/searxng-src

# 3) Minimal settings.yml (enable json so the CLI can read it)
mkdir -p ~/.config/searxng
cat > ~/.config/searxng/settings.yml <<'EOF'
use_default_settings: true

server:
  secret_key: "ultrasecretkey"   # local dev default; replace with `openssl rand -hex 16` for anything real
  limiter: false

search:
  safe_search: 0
  formats:
    - html
    - json

valkey:
  url: false   # single-host dev doesn't need Redis/Valkey
EOF

# 4) Start (default port 8888; use uWSGI per official docs for production)
SEARXNG_SETTINGS_PATH=~/.config/searxng/settings.yml \
  ~/searxng-src/.venv/bin/python -m searx.webapp

# 5) Verify + wire into digdig
curl -s http://localhost:8888/healthz   # returns OK
dg init                                # baseUrl = http://localhost:8888
dg --health && dg "hello world"
```

### From npm (Recommended)

```bash
npm install -g digdig
```

This installs three names for the same program: **`dg`** (recommended, short), **`digdig`** (explicit), and the transitional **`sxng`** alias.

> ⚠️ **Upgrading from `sxng-cli`?** `digdig` replaces `sxng-cli`; the version
> numbering starts over, so `digdig@0.0.2` is **newer** than `sxng-cli@1.3.2`
> even though the number is smaller. Uninstall the old package first
> (`npm uninstall -g sxng-cli`), because two installed copies keep two separate
> session directories and will not see each other's sessions.
>
> The `sxng` command, `.sxng/` sessions and `sxng.config.json` are supported until `0.5.0`. Set `"suppressDeprecationWarnings": true` in the active configuration to silence rename notices.

```bash
npx skills add hkwuks/digdig
```

> ⚠️ **Skill Sync**: After updating `digdig`, also update `digdig` skill to keep them in sync:
>
> ```bash
> npx skills update hkwuks/digdig
> ```

### From Source

```bash
git clone https://github.com/hkwuks/digdig.git
cd digdig/cli
npm install
npm run build
npm link
```

---

### 🤖 LLM One-Click Setup (WSL / Linux)

> Prerequisite: a **WSL or Linux** environment that your LLM agent can connect to (SSH, local shell, or terminal integration). Everything below can be done by the LLM itself with the commands it is given here.

If you prefer to let an LLM agent do the install and configuration for you, point it at this repo and give it this prompt:

> ```text
> You have access to a WSL/Linux machine. Install digdig and set up its search backend end to end:
>
> 1. **SearXNG backend** (recommended, self-hosted, private) — two options, prefer Docker:
>    - **Option A — Docker (preferred)**: Create `./searxng/settings.yml` first from the example in this README (enable `formats: html, json` so the CLI can read JSON). It must exist before the container starts, or SearXNG will not pick up your config. Then run `docker compose up -d` using this repo's example `docker-compose.yml` (SearXNG on host port 8080 + Valkey). Wait until `curl -s http://localhost:8080/healthz` returns OK.
>    - **Option B — Python venv (official method, use when Docker is unavailable)**: SearXNG is **not** published on PyPI — there is **no** `pip install searxng`. Follow the official pip/venv installation (https://docs.searxng.org/admin/installation-searxng.html ):
>      ```bash
>      # 1) system deps (official list)
>      sudo apt-get install -y \
>        python3-dev python3-babel python3-venv python-is-python3 \
>        git build-essential libxslt-dev zlib1g-dev libffi-dev libssl-dev
>
>      # 2) clone + venv + install (official method)
>      git clone --depth 1 https://github.com/searxng/searxng.git ~/searxng-src
>      python3 -m venv ~/searxng-src/searx-pyenv
>      source ~/searxng-src/searx-pyenv/bin/activate
>      pip install -U pip setuptools wheel pyyaml msgspec typing-extensions pybind11
>      cd ~/searxng-src
>      pip install --use-pep517 --no-build-isolation -e .
>
>      # 3) minimal settings.yml (json format so the CLI can read it)
>      mkdir -p ~/.config/searxng
>      cat > ~/.config/searxng/settings.yml <<'EOF'
>      use_default_settings: true
>      server:
>        secret_key: "ultrasecretkey"   # local dev; replace with `openssl rand -hex 16` for anything real
>        limiter: false
>      search:
>        safe_search: 0
>        formats:
>          - html
>          - json
>      valkey:
>        url: false   # single-host dev doesn't need Redis/Valkey
>      EOF
>
>      # 4) start (default port 8888, dev only; use uWSGI per official docs for production)
>      cd ~/searxng-src
>      SEARXNG_SETTINGS_PATH=~/.config/searxng/settings.yml python -m searx.webapp
>
>      # 5) verify + wire into digdig
>      curl -s http://localhost:8888/healthz   # returns OK
>      ```
>      Then use `baseUrl` = `http://localhost:8888` in step 4.
> 2. **Extra backends** (optional):
>    - For direct provider access, users can enter optional keys locally with `dg init`. Host-managed MCP search uses the host's existing credentials.
> 3. **Install the CLI**: `npm install -g digdig`.
> 4. **Configure**: run `dg init` and fill in `baseUrl` (`http://localhost:8080` for Docker, `http://localhost:8888` for venv), timeout, and any API keys they provided.
> 5. **Verify**: run `dg --health` and `dg "hello world"`. Report the result.
> ```

The LLM should run these checks before declaring success: `docker compose ps` (SearXNG + Valkey up), `dg --health` (healthy), and one real search returning non-empty results.


### Obscura (Optional — for JS-heavy pages)

[dg extract](#-usage) uses **Defuddle + linkedom** by default. Enable [Obscura](https://github.com/h4ckf0r0day/obscura) as a fallback for pages that require JavaScript rendering.

```bash
dg extract --urls "https://example.com" --obscura
```

On Linux and macOS (x64 or ARM64), dg can install a pinned [Obscura release](https://github.com/h4ckf0r0day/obscura/releases/tag/v0.2.9) when the fallback is needed and no local binary is available. It verifies the archive against a SHA-256 digest shipped with digdig before unpacking or running it. Successful installations are kept in versioned directories under `~/.local/share/digdig/obscura/`.

dg first checks for an installed Obscura on `PATH`, at `~/.local/bin/obscura`, or at `/usr/local/bin/obscura`. Add `--obscura-path` alongside `--obscura` to select a trusted executable you manage yourself.

---

## 🚀 Quick Start

1. **Install the CLI:**
   ```bash
   npm install -g digdig
   ```

2. **Search with Parallel MCP:**
   ```bash
   dg -e parallel --limit 5 "TypeScript tutorial"
   ```

   This connects directly to Parallel over the internet. You can run it immediately after installation without an API key, a SearXNG instance, or MCP setup in your Agent. [Parallel MCP filters and limits](#parallel-mcp-search)

3. **To use SearXNG for default searches, configure its server URL and search:**
   ```bash
   dg init
   dg "TypeScript tutorial"
   ```

   For direct-only setup, enter `-` at the SearXNG URL prompt and select a provider with `-e` when you search.

---

## 📖 Usage

### Commands

| Command | Description |
|---------|-------------|
| `dg init` | Interactive configuration setup |
| `dg <query>` | Perform a web search |
| `dg --queries "q1,q2"` | Multi-query search with RRF fusion |
| `dg extract --urls <urls>` | Extract content from web pages |
| `dg extract --session <name>` | Extract session results and merge content |
| `dg extract --obscura` | JS-rendering fallback for SPA pages |
| `dg extract --urls <url> --jina` | Agent-selected Jina Reader extraction for explicit URLs |
| `dg --session new` | Create deep search session |
| `dg --session <name> --quality` | List pending results with what the session has gathered, as counted facts |
| `dg --session <name> --quality --approve-file <path>` | Approve verified pending results selected by `{id, revision}` JSON |
| `dg strategy-info <session>` | Check current search stage |
| `dg session-report <session>` | Full session analysis report |
| `dg coverage <session>` | What the session has looked at so far, as counted facts (rounds, queries, new vs repeated, round-local terms) |
| `dg session-list` | List all sessions |
| `dg session-delete <session-name>` | Delete a session |
| `dg graph-preprocess <session>` | Co-occurrence + term frequencies + result provenance analysis |
| `dg graph-add <session> --data-file <path>` | Add semantic entities/edges backed by approved result IDs |
| `dg graph-search <session>` | Discover entities by keyword |
| `dg graph-explore <session>` | View entity relations |
| `dg graph-drill <session>` | Follow specific relations |
| `dg graph-traverse <session>` | Traverse reasoning paths |
| `dg graph-obfuscate <session>` | List obfuscation candidates |
| `dg results-add <session> --kind <search\|extracted> --data-file <path>` | Import external search results or page bodies. Use `--data-stdin` to pipe the JSON into this command. |
| `dg results-pending <session> [--limit <n>]` | List candidates awaiting extraction as JSON |
| `dg doc-index <path>` | Index local documents for BM25 search |
| `dg doc-search <session> <query> --path <path>` | Search indexed docs and inject results into session |
| `dg claim-add <session> --claims-file <path>` | Submit atomic claims from UTF-8 JSON (single or batch, auto evidence-search) |
| `dg claim-list <session>` | List claims |
| `dg evidence-search <session> --claim-id <id>` | Search candidate evidence (read-only) |
| `dg evidence-verify <session> --claim-id <id> --evidence-file <path>` | Confirm UTF-8 JSON evidence + submit stance (+ optional auto-policy) |
| `dg evidence-list <session> --claim-id <id>` | List evidence for a claim |
| `dg verdict-list <session> --claim-id <id>` | List verdicts for a claim |
| `dg policy-aggregate <session>` | Run policy aggregation manually |
| `dg source-relations <session> --claim-id <id> [--data-file <path>]` | Inspect or record source judgments |
| `dg review-list <session>` | List reviews |
| `dg graph-pending <session>` | List graph facts awaiting source reconfirmation |
| `dg --health` | Check the SearXNG server health |
| `dg --engines-list` | List CLI search engines and provider configuration |
| `dg --categories-list` | List categories from the SearXNG server |
| `dg --help` | Show help message |

### Search Options

| Option | Description |
|--------|-------------|
| `-e, --engines <list>` | Comma-separated engine names. `ollama`, `deepseek`, `exa`, `tavily`, `firecrawl`, `jina`, `parallel`, and `keenable` select dg direct providers. Other engine names go to SearXNG |
| `-c, --categories <list>` | Comma-separated list of categories (e.g., `it,science`) |
| `-l, --limit <n>` | Maximum number of results (default: 10) |
| `-p, --page <n>` | Requested page (starting page for SearXNG) |
| `--lang <code>` | Language code (e.g., `en`, `zh`, `ja`) |
| `--time <range>` | Time range: `day`, `week`, `month`, `year`, `all` |
| `-f, --format <fmt>` | Output format: `md` (default) or `json` |
| `--queries <list>` | Multi-query with RRF fusion (e.g., `q1,q2,q3`) |
| `--session <session-name>` | Session directory or `new` for deep search |
| `--owner <session-name>` | Session owner identifier |
| `--desc <text>` | Session description |
| `--redundancy <action>` | Query redundancy check: `warn`, `adjust`, `skip` |
| `--quality` | List pending results and counted session facts (requires --session) |
| `--approve-file <path>` | Approve `{id, revision}` selections from this session's `agent-inputs` directory |
| `--skip-file <path>` / `--unskip-file <path>` | Skip or restore `{id, revision}` selections from this session's `agent-inputs` directory |
| `--merge <file>` | Merge new results with previous search JSON |

### Examples

```bash
# Basic search (outputs Markdown by default)
dg "machine learning"

# Output as JSON
dg --format json "machine learning"

# Search with specific engines
dg --engines google,duckduckgo "privacy tools"

# Search IT and Science categories
dg --categories it,science "kubernetes tutorial"

# Limit results and filter by time
dg --limit 5 --time week "latest AI news"

# Multi-query search with RRF fusion
dg --queries "tokio tutorial,rust async basics,async-std guide"

# List available engines (fetched from server)
dg --engines-list

# List available categories (fetched from server)
dg --categories-list
```

---

## ⚙️ Configuration

Run `dg init` for everyday use to save your settings in `~/digdig/digdig.config.json`. For local debugging, place a `digdig.config.json` in the directory where you run dg. It becomes the active configuration for that directory, and `dg init` there edits the project file. Missing fields use built-in defaults. To enable diagnostics for just that project, set `"feedbackLogging": true` in its file.

| Field | Purpose | Default |
|---|---|---|
| `baseUrl` | SearXNG instance URL | `""` |
| `defaultLimit` | Search result limit | `10` |
| `defaultFormat` | Default output format | `"md"` |
| `useProxy` | Use a proxy for SearXNG | `false` |
| `proxyUrl` | Proxy URL | `""` |
| `timeout` | Request timeout in ms | `25000` |
| `redundancyThreshold` | Word similarity threshold for redundant queries | `0.7` |
| `redundancyBigramThreshold` | Bigram similarity threshold for short queries | `0.5` |
| `feedbackLogging` | Enable local feedback logging | `false` |
| `suppressDeprecationWarnings` | Silence rename notices | `false` |

For providers that use API keys, `dg init` saves them in the `ollamaApiKey`, `deepseekApiKey`, `exaApiKey`, `tavilyApiKey`, `firecrawlApiKey`, `jinaApiKey`, and `keenableApiKey` fields. The wizard hides key input. Press Enter to skip a service or keep its saved key. When upgrading from environment-based configuration, enter the settings you use in this file.

`dg --engines-list` reports engine names from the SearXNG server in `sources.server` and configured dg direct providers in `sources.local`. The eight direct names shown under `-e` are reserved by dg. A matching name in the SearXNG response is omitted from `sources.server`. Discovery can query the SearXNG `/config` endpoint. An `unverified` direct provider still needs a real search to establish access.

Mixed searches return results from the routes that succeed and report the outcome of each route in `providerResults`. A route with missing configuration appears there as an error while the other selected routes continue. `received` counts the provider response and `returned` counts results included after filtering, fusion and limits. A successful session call has already saved the returned results. Agents can supplement those results when a route returns zero results, fails, skips an unsupported filter, or leaves an evidence gap. A session error can include `partialResults` and `sessionWrite: unconfirmed` so the caller can inspect and import before repeating a paid search.

SearXNG reads further pages when the starting page has fewer than `--limit` usable, distinct results. It stops at an empty or repeated page. If a later page fails, the receipt identifies the failed page and keeps earlier results. `received` counts all rows fetched, including duplicates. Within a batch, queries that match after trimming surrounding whitespace run once in their original order. Markdown shows direct answers before web links.

When you request a time range, language, category or page, `filterScope.requested` records the values. Under `filterScope.providers`, each route lists the fields it forwarded and the fields it skipped (`notForwarded`). An unsuccessful route lists mapped fields under `unconfirmed`. A successful request confirms transmission. Search engines can vary in how they apply the conditions.

| Search route | Conditions sent by dg |
| --- | --- |
| SearXNG | Time, language, page and categories |
| Exa | Publication window (1, 7, 30 or 365 days) and the news category |
| Tavily API or CLI | Time, language and one topic (general, news or finance) |
| Firecrawl API or CLI | Time and any combination of general, news and images |
| Jina | Language preference, page and one of general, news or images |
| Parallel MCP | Domain filters in the query (`site:` and `-site:`) |
| Ollama, DeepSeek, Keenable | Query and result limit only |

Jina search sends the requested limit in a single request, up to 20 results. Firecrawl image results keep the source page in `url` and the image in `imageUrl`. The same image on different pages retains both sources; repeated copies of the same page and image count once.

If a route cannot express the entire category selection, it skips that condition. An unrestricted time range (`all`) needs no date parameter on direct routes.

Jina search content is marked `contentCompleteness: unverified`; `--quality` warns about possibly incomplete historic search bodies without changing them. Independent concurrent Agents are not intercepted or globally deduplicated.

For interactive research, load the digdig skill first and follow its route selection. Prefer dg when a suitable configured provider is available, to reduce context use; configuration alone does not verify access. Respect the user's specified provider or private instance and higher-priority host instructions. Use another permitted tool when needed for unavailable sources, failures, or independent confirmation; do not silently replace a specified provider. If a sandbox may block network or local services, use the host's approval mechanism to retry in the real environment when permitted. A failed or denied retry may require a different permitted tool. On Windows PowerShell, use `dg.cmd` if execution policy blocks `dg.ps1`. `dg --engines-list` describes the CLI's available routes.

A single-fact lookup can use the search response directly. For multi-round research, pass the session to dg and pipe any host result batch into `dg results-add <session> --kind search --tool <tool> --query "<original query>" --data-stdin`, reusing one session name. Use `--kind extracted` for an assessed page body with its extractor. If an import fails, retry missing records from the original response. Hosts that pass tool output directly to code can return just the import counts to the model. See [Importing Agent results](skills/digdig/references/importing-agent-results.md).

Use `-e` to select engines for a search. Omit it to use the SearXNG server's default engines. SearXNG manages its engine configuration in `settings.yml`. Direct providers generally require API keys and may incur charges. An installed Tavily CLI can also use its keyless mode.

#### Parallel MCP search

Select `parallel` to call Parallel's MCP web search directly from dg. It needs an internet connection and works without an API key, SearXNG, or an MCP server configured in your Agent host. Run `dg --engines-list` to see it among dg's direct providers.

```bash
dg -e parallel --limit 5 "PostgreSQL backup site:postgresql.org"
```

dg returns up to 10 Parallel results per query. Use bare domains in `site:` and `-site:` to include or exclude a domain and its subdomains. dg skips `--time`, `--lang`, `--categories`, and `--page` for this engine and records those requested filters under `notForwarded` in JSON output.

#### Keenable search

To search with Keenable, run `dg init` or set `keenableApiKey` in `digdig.config.json`, then select Keenable explicitly:

```sh
dg -e keenable --limit 5 "PostgreSQL backup"
```

dg sends the query and result limit to Keenable and returns up to 50 results with titles, URLs and snippets. SearXNG remains the default, and Keenable is not used as an automatic fallback.

### Config File

Config file search order (first found wins):

1. **Local config** - `./digdig.config.json` (current working directory, for project-specific settings)
2. **Global config** - `~/digdig/digdig.config.json` (user home directory, for global defaults)

Create `digdig.config.json`:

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

## 🧠 Deep Search

Deep search enables multi-round iterative research with session accumulation, counted coverage facts, agent-controlled graph injection, and a claim–evidence–review pipeline. The CLI reports what the session has gathered — `dg coverage` for the whole-session view, `--quality` for per-result extraction and verification state. Deciding which aspects remain uncovered is the Agent's judgement; no algorithm in the CLI scores it.

### Workflow

```
Search → Extract → Review Facts → Approve → Build Graph → (Loop or Explore)
                                                                         ↓
                                          (L2/L3) Claim—Evidence—Review → Final Output
```

### Quick Example

```bash
# 1. Create a session and search
dg --session new --owner "agent-1" --desc "Rust async study" "rust async ecosystem"
# Session created: .digdig/sessions/<session-name>

# 2. Extract content from results
dg extract --session <session-name>

# 3. Check extraction output: stats.success and session.updated identify
#    results that received source text; failed URLs remain pending.

# 4. Review the pending facts and each result's verified state
dg --session <session-name> --quality

# 5. Copy selected {id, revision} objects from the --quality output into
#    .digdig/sessions/<session-name>/agent-inputs/approve.json, then approve them.
dg --session <session-name> --quality --approve-file .\.digdig\sessions\<session-name>\agent-inputs\approve.json

# 6. Preprocess session content for entity discovery and provenance
dg graph-preprocess <session-name>

# 7. Put complex graph JSON in this session's Agent scratch directory, then add semantic edges
dg graph-add <session-name> --data-file .\.digdig\sessions\<session-name>\agent-inputs\graph-data.json

# 8. Continue research with redundancy check
dg --session <session-name> --queries "tokio vs async-std,benchmark 2026" --redundancy warn
```

### Session Coverage

A `--session` search shows only what that invocation found; earlier rounds still contribute to the fusion score but do not appear in the output. `dg coverage <session>` restores the whole-session view on demand from stored results — no graph, no approval, no extraction required.

It reports counted facts, not conclusions: rounds with their queries and engines, how many results each round first introduced, how many it returned that an earlier round had already seen, which URLs recur across rounds, per round the terms confined to that round, which hosts the session actually drew from, and which of the common primary-source hosts (arXiv, GitHub, Stack Overflow, package registries) it has not touched. A round whose every result was already known is the clearest saturation signal. Terms spanning every round are the session's subject and are excluded, so each round is named by what it actually added.

Deciding which aspects are covered and which are missing is the Agent's job. `dg coverage` supplies the numbers.

`dg strategy-info` reports which stage the session has moved into (`broad_exploration` vs `targeted_deep_dive`) and the numbers behind that call:

| Option | Description |
|--------|-------------|
| `--broad-rounds <n>` | Rounds before the transition check runs (default: 2) |
| `--transition-threshold <n>` | Entity growth rate that triggers the stage change (default: 0.2) |

### Quality and Evidence Semantics

- Extracted web content is deduplicated by normalized URL, then by full-text character 5-gram Jaccard similarity. Query redundancy uses a separate word-level or character-bigram Jaccard check.
- Successful session queries are recorded even when they return no results; failed or skipped queries are not. A partially failed batch retains earlier successful queries. Old sessions also use queries present in result origins, but old zero-result searches cannot be recovered.
- Imported bodies retain an existing result's earliest discovery round. Strategy growth attributes entities to their earliest valid supporting source and counts an actual round with no new entities as zero. Previously stored incorrect rounds are not rewritten.
- `--quality` reports counted facts: how many results the session holds, how many carry an extracted body, how many distinct sources, and each pending result's id, revision, source, body length, extraction and verification state, and the round that first saw it. It does not score them.
- Quality is a diagnostic, not a fact verifier. A search discovery can be approved only after `extract` writes a non-empty body and extraction timestamp. An explicitly imported external body must provide non-empty `content` and an `extractor`; absent `extractedAt` is recorded as its import time.
- Claim policy requires explicit, claim- and body-snapshot-specific source independence judgments; different domains alone are not proof. Identical or similar captured bodies are hints only. Older automatic approvals are retained in review history and require re-review.

### Session Management

| Command | Description |
|---------|-------------|
| `dg --session new` | Create new auto-named session |
| `dg --session <session-name>` | Use session by name (auto-resolves to `.digdig/sessions/<session-name>`) |
| `dg --session <path>` | Use session by full path |
| `dg session-list` | List all sessions with stats |
| `dg session-delete <session-name>` | Delete specific session |
| `dg session-delete --older <hours>` | Delete old sessions |

`--older` accepts a positive finite number of hours (including fractions) and cannot be combined with session names.

Active sessions are not deleted. Batch deletion continues with other eligible sessions and reports `busyNames`, `deletedNames` and any failures in the error details. Session use is coordinated through persistent `.digdig-session-*.sqlite` files beside session directories; do not remove these guard files while processes may be using the sessions. Stop older digdig processes before sharing a session with this version, since older versions do not use these guards.

**Session Path Resolution:**
- Pure name (e.g., `my-session`) → `.digdig/sessions/my-session`
- Full path (e.g., `/custom/path/session`) → used as-is
- `new` → auto-generate unique name under `.digdig/sessions/`

### Session Data Structure

Each session stores state and Agent input files in `.digdig/sessions/<session-name>/`:

- **`session.sqlite`** — Session metadata, results, captured bodies, graph and claim/evidence/review state
- **`agent-inputs/`** — UTF-8 JSON input files for write commands; retained for inspection and retry

Existing JSON sessions migrate automatically on first access, including read-only access. Original JSON files remain unchanged as historical backups; the database becomes the only writable session state. Before the first migration, stop all older digdig processes using the session; wait for migration to complete, then use only SQLite-based versions with that session. Do not access the session concurrently with older digdig versions. SQLite WAL requires a local filesystem shared by processes on one host; network filesystems are unsupported. Do not copy only the database file while it is open: SQLite may also use WAL files. New migration locks recover automatically after a crash when their ownership can be verified. If an unrecognized `.lock` causes `SESSION_BUSY`, remove it only after confirming no digdig process is using that session. Keep `.migration-lock.sqlite` in place.

For a legacy session containing only `graph.json`, pass its session directory; a file path under the standard session root also identifies the session. Such a file path elsewhere is treated as a standalone graph.

When extracted text changes, previously cited body versions and review history are retained. The new text requires approval; evidence with a unique exact match is relocated, while ambiguous or missing matches need review. Use `dg evidence-list <session> --claim-id <id> --include-invalid` for pending evidence, `dg review-list <session>` for historical reviews and `dg graph-pending <session>` for graph facts awaiting reconfirmation. Re-approve the result, then use `graph-add` to explicitly reconfirm supported entities and edges.

### Knowledge Graph

Two layers:

**Structural** (auto-built):
| Prefix | Type | Example |
|--------|------|---------|
| `q:` | Query node | `q:rust_async` |
| `r:` | Result node | `r:https://example.com/page` |
| `d:` | Domain node | `d:github_com` |

**Semantic** (via `graph-add`):
| Prefix | Type | Example |
|--------|------|---------|
| `e:` | Entity node | `e:tokio` |
| `p:` | Path node | `p:chain_001` |

Graph navigation commands: `graph-search` (discover entities), `graph-explore` (view relations), `graph-drill` (follow specific relations), `graph-traverse` (traverse reasoning paths).

Options on these commands:

| Command | Option | Description |
|---------|--------|-------------|
| `graph-search` | `--keyword <term>`, `-l, --limit <n>` | Keyword to match; max results (default: 10) |
| `graph-explore` | `--seed <entity>` | Entity ID or label to explore |
| `graph-drill` | `--seed <entity>`, `--relations <list>` | Entity to start from; relations to follow |
| `graph-traverse` | `--path <id>` | Path node ID from `graph-preprocess` |
| `graph-preprocess` | `--top <n>` | Top N terms to return (default: 30) |
| `graph-preprocess` | `--max-terms <n>` | Max terms for the co-occurrence matrix (default: 50) |
| `graph-preprocess` | `--co-occurrence-threshold <n>` | Min co-occurrence count (default: 2) |
| `graph-obfuscate` | `--list` / `--fallback-rules` / `--skip-types <t1,t2>` | List candidates (default); apply rule-based labels (experimental); skip entity types |
| `graph-pending` | *(no options)* | Semantic facts awaiting source reconfirmation |

`graph-preprocess` returns `resultProvenance` (`id`, `revision`, `url`, `title`, `approval`) for every extracted body. For each semantic entity or edge, copy one or more currently approved `id` values into `sourceResultIds`. This keeps semantic facts traceable to the exact approved bodies rather than a search round.

### External Search Results

Results from other search tools (Tavily, Exa, etc.) can be injected into any active session via `results-add`. They go through the same pipeline as native dg results:

```powershell
# Import search discovery; its excerpts remain summaries and require extraction.
dg results-add <session-name> --kind search --tool exa --query "async runtime" `
  --data-file .\.digdig\sessions\<session-name>\agent-inputs\exa-search.json
```

Search imports become `pending` and require `extract --session`; inspect `stats.success`, `stats.failed`, and `session.updated`, then approve only entries whose `--quality` output reports `verified: true`. An external tool that already returned a body must instead use `--kind extracted` with non-empty `content` and `extractor`; it becomes pending approval without another extraction. A failed extraction remains pending and cannot enter the graph. `tool` and `query` record the discovery provenance.

Use `dg results-pending <session> --limit 20` to read candidate IDs, titles, URLs, and short excerpts. `totalPendingExtraction` counts the full extraction queue. An approval receipt reports the remaining review queue as `totalPending`.

### Structured JSON Input

For each write, choose one source for your UTF-8 JSON. Pass a file under the owning session's `agent-inputs/` directory or pipe a single JSON document to stdin. Both accept a UTF-8 BOM. File paths outside the owning session and inline JSON arguments are rejected.

| Operation | File | Standard input |
|---|---|---|
| Import search results or page bodies (`results-add`) | `--data-file <path>` | `--data-stdin` |
| Add graph entities or edges (`graph-add`) | `--data-file <path>` | `--data-stdin` |
| Approve, skip or restore selections (`--quality`) | `--approve-file <path>` / `--skip-file <path>` / `--unskip-file <path>` | `--approve-stdin` / `--skip-stdin` / `--unskip-stdin` |
| Add one claim or a batch (`claim-add`) | `--claim-file <path>` / `--claims-file <path>` | `--claim-stdin` / `--claims-stdin` |
| Verify evidence (`evidence-verify`) | `--evidence-file <path>` | `--evidence-stdin` |
| Record source independence (`source-relations`) | `--data-file <path>` | `--data-stdin` |

Malformed input fails before state changes. The CLI keeps input files with their session until you delete them or the session. See [Importing Agent results](skills/digdig/references/importing-agent-results.md) for examples.

Quality output supplies `{id, revision}`. Save the selection array and pass `--approve-file`, or pipe the array to `--approve-stdin`. Use the revision from the current quality output.

### Local Document Search

`doc-index` and `doc-search` enable BM25 full-text search over local documents, with results flowing directly into the session pipeline:

Use local storage for index state. Stop older digdig processes before using a newer version on the same index; different versions do not coordinate index locks. A busy index reports `INDEX_BUSY`.

```bash
# Index documents (auto-triggered by doc-search, no separate step needed)
dg doc-index ./docs

# Search and inject into session
dg doc-search <session-name> "search query" --path ./docs
```

**How it works:**

1. **Auto-indexing** — `doc-search` automatically indexes the directory on first use if no index exists. Uses Orama BM25 with field-weighted boosting: title ×3, headings ×2, content ×1.
2. **Session injection** — Each matched chunk is an `extracted` `SessionResult` with `extractor: "local-index"`, injected into the session as pending.
3. **Same pipeline** — Results follow the exact same flow as web results: `--quality` → `--approve-file` → `graph-add`. Use `graph-preprocess` before adding new entities so their approved IDs become `sourceResultIds`.
4. **Session rounds** — Local results join the current round without opening another. If a session has no rounds, the first local hit starts round 1; a later web search starts round 2. A local search with no hits does not start a round.

The search response includes `freshness`, `refreshed`, and `indexedAt` (Unix milliseconds). Check `freshness: "stale"` when a refresh failed and the search used the old index.

**Index options:**

| Option | Description |
|--------|-------------|
| `-t, --type <exts>` | File extensions to index (default: `md,txt`) |

**Search options:**

| Option | Description |
|--------|-------------|
| `-k, --top <n>` | Top-K results (default: 10) |
| `--boost <field:w,...>` | Field weight overrides (e.g. `title:3,headings:2,content:1`) |

**When to use:**
- User explicitly asks to search local documents or notes
- Web search results are insufficient for the topic and relevant local docs exist
- Topic relates to private/internal information unlikely to be on the web

**Local-source note:** A `file:` result counts as a source under its path, so two chunks of one document are one source and a second file is a second source. A pure local session therefore reports a real source count rather than zero. Whether local-only coverage answers the question remains your judgement.

---

### Known Limitations

- Session result and graph mutations use a per-session lock plus a transaction. Claims, evidence, verdicts and reviews live in the same `session.sqlite`, so one `evidence-verify` writes all four tables in a single transaction rather than across separate files.
- Local document scanning has no defined symbolic-link boundary or cycle policy.
- Local document indexes created with the old paragraph splitter are rebuilt on the next indexed search. Evidence already saved in a session keeps its original text.
- Index rebuilds overwrite the current persistence files; an interruption or disk failure can require re-indexing.

---

## 🏗️ Architecture

### Content Extraction

**URL trust and network access.** The local fetcher and optional Obscura browser can reach destinations available to the CLI, including private networks and destinations reached through redirects. Operators can extract internal pages they trust and are authorized to access. Agents should use trusted public URLs by default and require explicit authorization before fetching an internal one. External providers receive the selected URL, so keep private links and URLs containing credentials out of those requests.

For services that accept URLs from other users, enforce destination policy at the network boundary. Restrict outbound access for the fetcher and browser, including redirects and subresources, to the destinations your service is permitted to reach. Run the worker without access to private services or credentials it does not need.

`dg extract` uses a multi-tier extraction strategy:

The default local HTML fetch stops at 5 MiB of response body bytes. If the limit is exceeded, extraction reports an error and does not invoke a fallback for that URL.

1. **Defuddle + linkedom** (default, lightweight) — Parses raw HTML with linkedom, extracts readable content with Defuddle. Fast, no browser needed.
2. **Obscura** (JS rendering fallback) — When Defuddle extracts too little content (< 50 chars), Obscura renders the page with V8 JS engine and re-extracts. Use `--obscura` to enable.
3. **Configured providers** — If local extraction has no body, configured Exa, Tavily, Firecrawl, Ollama, DeepSeek and Jina can be tried according to the detected content type. Authenticated Tavily and official Firecrawl CLIs can also be used, with limited keyless Tavily mode when no key is available. These services may charge for requests; an existing body, including a short one, is retained without another paid extraction. For PDF, only providers with documented PDF support are tried. Agent-host tools can import an existing full body with `results-add --kind extracted`.

```bash
# Local extraction first; configured compatible providers may be used as fallback
dg extract --urls "https://example.com"

# With Obscura fallback for JS-heavy pages
dg extract --urls "https://spa-site.com" --obscura

# After reviewing default extraction, use Jina for the specific URL that needs it and merge it into the session
dg extract --urls "https://complex-page.com" --session <session-name> --jina
```

Extraction options:

| Option | Description |
|--------|-------------|
| `--obscura` | Enable Obscura fallback for JS-rendered pages |
| `--obscura-path <path>` | Path to Obscura binary (auto-detected if omitted) |
| `--obscura-dump <format>` | Obscura output format: `html` (default) or `markdown` |
| `--jina` | Extract explicitly supplied URLs with Jina Reader (r.jina.ai); combine with `--session` to merge selected results |

### Dynamic Engine/Category Discovery

Unlike other CLI tools that hardcode supported engines and categories, this tool dynamically fetches them from your SearXNG server's `/config` endpoint:

- Engines and categories are retrieved at runtime from the server
- This ensures compatibility with any SearXNG instance configuration
- Adding new engines to your SearXNG instance automatically makes them available in the CLI

Use `dg --engines-list` to see both SearXNG and dg direct engines. Use `dg --categories-list` for the SearXNG server's categories.

### Output Format

The CLI supports multiple output formats:

- **Markdown (default)** - About 25% fewer tokens than JSON on typical SearXNG results; the gap narrows as body text grows
- **JSON** - Structured envelope format for programmatic use

<details>
<summary>📝 Click to expand output format examples</summary>

#### Markdown Format (Default)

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

Result metadata keeps the source engine's `score` unchanged. It is not a
cross-engine percentage; multi-query and session fusion uses a separate
`fusionScore`. A single query that never reached a second provider has nothing
to fuse, so `fusionScore` is absent rather than a restatement of the position —
read `score` there, and `rank` for the order. `publishedDate` is the source
publication date when available, while `retrievedAt` records when digdig
received the result.

#### JSON Envelope Format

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

## 💡 Projects Using digdig

digdig's deep search workflow (session accumulation, counted coverage facts, knowledge graph, claim–evidence–review) is used by projects that need persistent, multi-round research capabilities:

- **[1052 OS](https://github.com/1052666/1052-OS)** — A personal AI operating system. Its `search-pack` integrates persistent research sessions, counted coverage facts, content extraction, and a claim–evidence–review pipeline, all powered by the same deep search concepts that drive digdig.
- **[Mimir](https://github.com/1692775560/dsh-Mimir-Academic-research)**  一站式科研工作台插件：LaTeX 论文边写边编译、arXiv 文献管理、实验追踪、指标图表、GPU 服务器 SSH 任务编排，管理科研全周期。An open-source research workbench plugin for the whole research cycle.

> Open a PR to add your project here.

---

## ⭐ Star History

[![Star History Chart](https://api.star-history.com/svg?repos=hkwuks/digdig&type=date&legend=top-left&&sealed_token=b12gMAVqxjYCS22ZjqOjv8UiSZz1qfBf31GHJV9AuGBWjMmnLChWTr1sNBSqYuTvWybJV7P6peTQmNbw21XT6364T_JRlk0RJZDKzQV63hVGAqvEfWRNpjJIVRM5Z8mR4gKndmlitt43xJ8clNTutXwl7shH3gHBCHLH8ReaXNtJmgC9nV_HMPVFaBWj)](https://www.star-history.com/?repos=hkwuks%2Fdigdig&type=date&legend=top-left)

## Local feedback logging

Feedback logging is off by default. Set `"feedbackLogging": true` in the active configuration file to record search and extraction stages locally in `~/digdig/logs/feedback.jsonl`. Each file is limited to 10 MiB, with four rotated files retained. Logs are never uploaded automatically; review them before sharing. Records contain fixed stages, timestamps, durations, counts, provider or extraction method, and error categories, but not queries, URLs, content, paths, credentials, or raw errors. Writes are best effort and events can be lost on failure or contention. If a crash leaves `.feedback.lock`, remove it only after confirming no digdig process is writing logs.
