# 🔍 digdig

> 📖 **完整文档请访问 GitHub**: https://github.com/hkwuks/digdig#readme
> 
> 本 README 为快速参考，详细的安装指南（包括 SearXNG 自托管配置、Docker 部署、settings.yml 配置等）请参阅 GitHub 文档。

<p align="center">
  <b>A multi-backend web search CLI for agents</b><br>
  SearXNG · Ollama · DeepSeek · Exa · Tavily · Firecrawl · Jina — privacy-respecting search from your terminal
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/digdig">
    <img src="https://img.shields.io/npm/v/digdig?style=flat-square&color=cb3837" alt="npm version">
  </a>
  <a href="https://www.npmjs.com/package/digdig">
    <img src="https://img.shields.io/npm/dm/digdig?style=flat-square&color=cb3837" alt="npm downloads">
  </a>
  <a href="https://github.com/hkwuks/digdig/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/hkwuks/digdig?style=flat-square&color=green" alt="license">
  </a>
  <img src="https://img.shields.io/badge/node-%3E%3D24.15.0-brightgreen?style=flat-square" alt="node version">
</p>

## ✨ Features

- 🔎 **Multi-Engine Search** — Search across Google, Bing, DuckDuckGo, GitHub, StackOverflow, and 30+ engines simultaneously
- 🔌 **Pluggable Backends** — SearXNG is the default; select Ollama web search or DeepSeek Search with `-e ollama` / `-e deepseek`. No backend is an automatic fallback for another.
- 🔌 **Pluggable Backends** — SearXNG is the default; select Ollama web search or DeepSeek Search with `-e ollama` / `-e deepseek`. No backend is an automatic fallback for another.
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
- 📁 **Local Document Search** — Index and BM25-search local Markdown/text files; results auto-injected into the session pipeline with origin tool `local-index`
- ✅ **Claim—Evidence—Review Pipeline** — L2/L3 only: verify evidence and record source independence judgments for automatic approval or Agent review.

## 📦 Installation

> ⚠️ **完整安装指南**: [GitHub - Installation](https://github.com/hkwuks/digdig#installation)
> 
> 包含 SearXNG 自托管配置、Docker 部署、30+ 搜索引擎 settings.yml 配置等。

```bash
npm install -g digdig
```

This installs three names for the same program: **`dg`** (recommended, short), **`digdig`** (explicit), and the transitional **`sxng`** alias.

> ⚠️ **Upgrading from `sxng-cli`?** The new package is `digdig`; version numbers restart, so `digdig@0.0.2` is newer than `sxng-cli@1.3.2`. Uninstall the old package first. The `sxng` command, `.sxng/` sessions and `sxng.config.json` keep working (with a `[deprecation]` line on stderr) until `0.5.0`.

```bash
npx skills add hkwuks/digdig
```

> ⚠️ **Skill 同步**：更新 `digdig` 后，请同步更新 `digdig` skill 以保持功能一致：
>
> ```bash
> npx skills update hkwuks/digdig
> ```

Or from source:

```bash
git clone https://github.com/hkwuks/digdig.git
cd digdig/cli
npm install
npm run build
npm link
```

### Obscura (Optional — for JS-heavy pages)

Content extraction uses **Defuddle + linkedom** by default. If it produces no body, configured compatible services (Exa, Tavily, Firecrawl, Ollama, DeepSeek, Jina) or authenticated Tavily and official Firecrawl CLIs may be used, including rate-limited keyless Tavily mode when no key is available; these services can charge for requests. PDF is sent only to providers with documented PDF support. Before external fallback, DNS answers must all be public addresses; unresolvable, private or credential-bearing URLs are not forwarded. DNS can change after this check, so this is not an SSRF security boundary. For JS-rendered pages (SPAs), enable [Obscura](https://github.com/h4ckf0r0day/obscura). When `--obscura` is used and the binary is absent, digdig automatically downloads the matching release asset from the official GitHub HTTPS download endpoint.

```bash
# Linux x86_64
curl -LO https://github.com/h4ckf0r0day/obscura/releases/latest/download/obscura-x86_64-linux.tar.gz
tar xzf obscura-x86_64-linux.tar.gz
cp obscura ~/.local/bin/

# Verify
obscura --version
```

## 🚀 Quick Start

1. **Configure the CLI:**
   ```bash
   dg init
   ```

2. **Perform a search:**
   ```bash
   dg "TypeScript tutorial"
   ```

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
| `dg extract --urls <url> --session <name> --jina` | Agent-selected Jina Reader extraction for explicit URLs, merged into a session |
| `dg --session new` | Create deep search session |
| `dg --session <name> --quality` | List pending results with what the session has gathered, as counted facts |
| `dg --session <name> --quality --approve-file <path>` | Approve verified pending results selected by `{id, revision}` JSON |
| `dg strategy-info <session>` | Check current search stage |
| `dg session-report <session>` | Full session analysis report |
| `dg coverage <session>` | What the session has looked at so far, as counted facts (rounds, queries, new vs repeated, round-local terms) |
| `dg session-list` | List all sessions |
| `dg session-delete <name>` | Delete a session |
| `dg graph-preprocess <session>` | Co-occurrence + term frequencies + result provenance analysis |
| `dg graph-add <session> --data-file <path>` | Add semantic entities/edges backed by approved result IDs |
| `dg graph-search <session>` | Discover entities by keyword |
| `dg graph-explore <session>` | View entity relations |
| `dg graph-drill <session>` | Follow specific relations |
| `dg graph-traverse <session>` | Traverse reasoning paths |
| `dg graph-obfuscate <session>` | List obfuscation candidates |
| `dg results-add <session> --kind <search|extracted> --data-file <path>` | Import external discovery or extracted bodies from session-scoped UTF-8 JSON |
| `dg results-pending <session> [--limit <n>]` | List candidates awaiting extraction as JSON with IDs, titles, URLs, and short excerpts |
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
| `dg --health` | Check the SearXNG backend health (Ollama/DeepSeek have no health endpoint) |
| `dg --engines-list` | List CLI search engines and provider configuration |
| `dg --categories-list` | List available categories |

### Search Options

| Option | Description |
|--------|-------------|
| `-e, --engines <list>` | Comma-separated list of search engines (e.g., `google,github`); `ollama`, `deepseek`, `exa`, `tavily`, `firecrawl` and `jina` route to those providers instead of SearXNG |
| `-c, --categories <list>` | Comma-separated list of categories (e.g., `it,science`) |
| `-l, --limit <n>` | Maximum number of results, as a positive safe integer (default: 10) |
| `-p, --page <n>` | Requested page; SearXNG continues from here until enough distinct results are found or pages run out |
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
```

## ⚙️ Configuration

Run `dg init` for everyday use to save your settings in `~/digdig/digdig.config.json`. For local debugging, place a `digdig.config.json` in the directory where you run dg. It becomes the active configuration for that directory, and `dg init` there edits the project file. Missing fields use built-in defaults. To enable diagnostics for just that project, set `"feedbackLogging": true` in its file.

| Field | Purpose | Default |
|---|---|---|
| `baseUrl` | SearXNG instance URL | `""` |
| `defaultEngine` | Default engine | `""` |
| `allowedEngines` | Allowed engine list | `[]` |
| `defaultLimit` | Search result limit | `10` |
| `defaultFormat` | Default output format | `"md"` |
| `useProxy` | Use a proxy for SearXNG | `false` |
| `proxyUrl` | Proxy URL | `""` |
| `timeout` | Request timeout in ms | `25000` |
| `redundancyThreshold` | Word similarity threshold for redundant queries | `0.7` |
| `redundancyBigramThreshold` | Bigram similarity threshold for short queries | `0.5` |
| `feedbackLogging` | Enable local feedback logging | `false` |
| `suppressDeprecationWarnings` | Silence rename notices | `false` |

The six direct providers use the `ollamaApiKey`, `deepseekApiKey`, `exaApiKey`, `tavilyApiKey`, `firecrawlApiKey`, and `jinaApiKey` fields. The wizard hides key input. Press Enter to skip a service or keep its saved key. When upgrading from environment-based configuration, enter the settings you use in this file.

For interactive research, prefer a suitable search tool exposed by the Agent host, including MCP and built-in search. Use dg directly for scripts, benchmarks, native fusion, an explicit dg request, or a source available only through dg. Honor the requested provider or private instance. For a single fact, use the response directly. For multi-round work, pipe the host results into `dg results-add <session> --kind search --tool <tool> --query "<original query>" --data-stdin` with one session across tools. Use `--kind extracted` for an assessed page body with its extractor.

`dg --engines-list` reports CLI configuration as `not_configured` or `unverified`. It does not probe external providers with paid searches. Inspect `providerResults` for the status and result counts of each native query. A successful native session search already stored its results. For an import error or a native response with `partialResults` and `sessionWrite: unconfirmed`, check the session and retry missing records from the original response. Jina search marks body completeness as unverified, and `--quality` identifies possible historical cases.

Engine selection uses explicit `--engines`, then `defaultEngine`, then `allowedEngines`; when all are empty, the backend chooses its defaults. A nonempty allowlist also restricts the default engine.

### Config File

Create `digdig.config.json`:

```json
{
  "baseUrl": "http://localhost:8080",
  "defaultEngine": "",
  "allowedEngines": [],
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
  "feedbackLogging": false,
  "suppressDeprecationWarnings": false,
  "redundancyThreshold": 0.7,
  "redundancyBigramThreshold": 0.5
}
```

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
# Outputs session path, e.g. .digdig/sessions/ds_1712345678_abcdef

# 2. Extract content from results
dg extract --session ds_1712345678_abcdef

# 3. Check extraction output: stats.success and session.updated identify
#    results that received source text; failed URLs remain pending.

# 4. Review the pending facts and each result's verified state
dg --session ds_1712345678_abcdef --quality

# 5. Copy selected {id, revision} objects from the --quality output into
#    .digdig/sessions/ds_1712345678_abcdef/agent-inputs/approve.json, then approve them.
dg --session ds_1712345678_abcdef --quality --approve-file .\.digdig\sessions\ds_1712345678_abcdef\agent-inputs\approve.json

# 6. Preprocess session content for entity discovery and provenance
dg graph-preprocess ds_1712345678_abcdef

# 7. Put complex graph JSON in this session's Agent scratch directory, then add semantic edges
dg graph-add ds_1712345678_abcdef --data-file .\.digdig\sessions\ds_1712345678_abcdef\agent-inputs\graph-data.json

# 8. Continue research with redundancy check
dg --session ds_1712345678_abcdef --queries "tokio vs async-std,benchmark 2026" --redundancy warn
```

### Quality and Evidence Semantics

- Extracted web content is deduplicated by normalized URL, then by full-text character 5-gram Jaccard similarity. Query redundancy uses a separate word-level or character-bigram Jaccard check.
- Extraction records the method that returned each body. A nonempty short body remains available if a configured fallback does not improve it; inspect its completeness before approval. Empty extraction summaries do not replace existing search summaries. New body lengths count JavaScript UTF-16 code units.
- Successful session queries are recorded even when they return no results; failed or skipped queries are not. A partially failed batch retains earlier successful queries. Old sessions also use queries present in result origins, but old zero-result searches cannot be recovered.
- Imported bodies retain an existing result's earliest discovery round. Strategy growth attributes entities to their earliest valid supporting source and counts an actual round with no new entities as zero. Previously stored incorrect rounds are not rewritten.
- `--quality` reports counted facts: how many results the session holds, how many carry an extracted body, how many distinct sources, and each pending result's id, revision, source, body length, extraction and verification state, and the round that first saw it. It does not score them.
- Quality is a diagnostic, not a fact verifier. A search discovery can be approved only after `extract` writes a non-empty body and extraction timestamp. An explicitly imported external body must provide non-empty `content` and an `extractor`; absent `extractedAt` is recorded as its import time.
- Claim policy requires explicit, claim- and body-snapshot-specific source independence judgments; different domains alone are not proof. Identical or similar captured bodies are hints only. Older automatic approvals are retained in review history and require re-review.

Record a judgment by saving `{"action":"record","left":{"resultId":"r1","snapshotId":"s1"},"right":{"resultId":"r2","snapshotId":"s2"},"relation":"independent","reason":"Independent original interviews"}` as UTF-8 JSON under the session's `agent-inputs`, then pass its path to `source-relations --data-file`. Use the IDs from `evidence-list`; `relation` may also be `same`. List judgments without `--data-file`. To correct one, submit `{"action":"revoke","id":"<relation-id>","reason":"<reason>"}`. The prior record remains available for audit. Re-run `policy-aggregate` to review the claim after recording a judgment.

`dg strategy-info` reports which stage the session has moved into (`broad_exploration` vs `targeted_deep_dive`) and the numbers behind that call:

| Option | Description |
|--------|-------------|
| `--broad-rounds <n>` | Rounds before the transition check runs (default: 2) |
| `--transition-threshold <n>` | Entity growth rate that triggers the stage change (default: 0.2) |

### Session Management

| Command | Description |
|---------|-------------|
| `dg --session new` | Create new auto-named session |
| `dg --session <session-name>` | Use session by name |
| `dg session-list` | List all sessions with stats |
| `dg session-delete <session-name>` | Delete specific session |
| `dg session-delete --older <hours>` | Delete old sessions |

`--older` accepts a positive finite number of hours (including fractions) and cannot be combined with session names.

**Session Path Resolution:**
- Pure name (e.g., `my-session`) → `.digdig/sessions/my-session`
- Full path (e.g., `/custom/path/session`) → used as-is
- `new` → auto-generate unique name under `.digdig/sessions/`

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

Authenticated Tavily and official Firecrawl CLIs are preferred without copying credentials; dg uses the saved provider key when the CLI is unavailable. Host-private MCP tools remain available through Agent calls and import: whatever a host returns can be handed to `results-add` from a session-scoped file or from stdin, and the same command works in every host. Whether the body stays out of the model's context depends on the host, not on dg. No host's credentials are shared, and provider charges are unchanged.

Results from other search tools (Tavily, Exa, etc.) can be injected into any active session via `results-add`, following the same pipeline as native dg results:

```powershell
# Import search discovery; its excerpts remain summaries and require extraction.
dg results-add <session-name> --kind search --tool exa --query "async runtime" `
  --data-file .\.digdig\sessions\<session-name>\agent-inputs\exa-search.json
```

Search imports become `pending` and require `extract --session`; inspect `stats.success`, `stats.failed`, and `session.updated`, then approve only entries whose `--quality` output reports `verified: true`. An external tool that already returned a body must instead use `--kind extracted` with non-empty `content` and `extractor`; it becomes pending approval without another extraction. A failed extraction remains pending and cannot enter the graph. `tool` and `query` record the discovery provenance.

### Structured JSON Input

All structured writes use a UTF-8 JSON file under `.digdig/sessions/<session-name>/agent-inputs/`. This avoids PowerShell quoting and Windows command-line length limits, keeps concurrent sessions isolated, and gives each command one inspectable input artifact. The CLI rejects inline JSON and files outside the owning session.

| Command | Required file option |
|---|---|
| External search or extracted bodies | `results-add --data-file <path>` |
| Graph entities/edges | `graph-add --data-file <path>` |
| Approval, skip, restore selections | `--approve-file` / `--skip-file` / `--unskip-file <path>` |
| One/batch Claim | `claim-add --claim-file` / `--claims-file <path>` |
| Evidence verification | `evidence-verify --evidence-file <path>` |

The file must be UTF-8 (a UTF-8 BOM is accepted). Missing, malformed, cross-session, or out-of-directory input fails before state changes. The CLI never deletes Agent input files automatically; `session-delete` removes the entire session only when explicitly requested.

### Claim—Evidence—Review Pipeline (L2/L3 Only)

After search, extraction, and graph building, the Agent can run the claim audit pipeline to verify individual statements before final output. CLI does the deterministic work (evidence anchoring, hash verification, Jaccard matching, policy rules); the Agent does all semantic reasoning (claim extraction, stance judgement, final output decisions).

**Workflow:**

```
Agent writes draft → claim-add (auto evidence-search) → 
evidence-verify (with --complete auto-policy) → Review → Agent adjusts output
```

**Quick Example:**

```powershell
# 1. Put claims from your draft in the session's UTF-8 Agent input directory, then submit it.
dg claim-add my-session --claims-file .\.digdig\sessions\my-session\agent-inputs\claims.json
# → returns claims with IDs + auto-discovered evidence candidates

# 2. Put {resultId, quote, charStart, charEnd} in the session's UTF-8 Agent input directory.
dg evidence-verify my-session --claim-id "cl_001" \
  --evidence-file .\.digdig\sessions\my-session\agent-inputs\evidence.json \
  --stance support --reason "Official docs confirm" --complete
# → returns evidence + verdict + review (decision: approved / needsReview)

# 3. Check final reviews
dg review-list my-session
```

**Key Principles:**
- **Deterministic checks**: CLI validates `resultId` against approved extracted results, UTF-16 offsets within range, and the SHA256 hash of the quoted source span
- **No embedded LLM**: All semantic work (claim extraction, stance) is done by the Agent outside the CLI
- **Policy rules**: 7 rules (singleRefute → highRiskInsufficient → dualSourceSupport → dualSourceMixed → singleSource → allInsufficient → fallback) — pure rule engine, no model calls
- **`--complete` flag**: Evidence + verdict + auto-policy in one call

| Commands | Purpose |
|----------|---------|
| `claim-add` | Submit claims (auto-triggers evidence search) |
| `evidence-verify` | Confirm evidence + submit stance + optional auto-policy |
| `policy-aggregate` | Manual re-aggregation |
| `claim-list` / `evidence-list` / `verdict-list` / `review-list` | Query pipeline state |

The pipeline is **only available for L2/L3 deep search sessions** — L1 simple searches have no session or approved results pool.

### Local Document Search

`doc-index` and `doc-search` enable BM25 full-text search over local documents, with results flowing directly into the session pipeline:

```bash
# Index (auto-triggered by doc-search)
dg doc-index ./docs

# Search and inject into session
dg doc-search <session-name> "query" --path ./docs
```

**How it works:** auto-indexing on first use (Orama BM25, title×3 / headings×2 / content×1), each matched chunk is injected as an `extracted` result with `extractor: "local-index"`, then follows `--quality` → `--approve-file` → `graph-add`. Use `graph-preprocess` before adding new entities so approved IDs become `sourceResultIds`. Local results join the current round without opening another. In a session without rounds, the first local hit starts round 1 and a later web search starts round 2; a search with no hits starts no round.

**Source facts:** The quality report counts distinct local files as sources, so chunks from one file share a source. Assess whether the available sources are sufficient for the question.

**Options:**

| Command | Option | Description |
|---------|--------|-------------|
| `doc-index` | `-t, --type <exts>` | File extensions to index (default: `md,txt`) |
| `doc-search` | `-k, --top <n>` | Top-K results (default: 10) |
| `doc-search` | `--boost <field:w,...>` | Field weight overrides (default: `title:3,headings:2,content:1`) |

`evidence-list` accepts `--include-invalid` to also show evidence awaiting review or relocation.

### Known Limitations

- Session result and graph mutations use a per-session lock plus a transaction. Claims, evidence, verdicts and reviews live in the same `session.sqlite`, so one `evidence-verify` writes all four tables in a single transaction rather than across separate files.
- URL extraction is not an SSRF security boundary; use only trusted public URLs.
- Local document scanning has no defined symbolic-link boundary or cycle policy.
- Index rebuilds overwrite the current persistence files; an interruption or disk failure can require re-indexing.

## 💡 Projects Using digdig

digdig's deep search workflow (session accumulation, counted coverage facts, knowledge graph, claim–evidence–review) is used by projects that need persistent, multi-round research capabilities:

- **[1052 OS](https://github.com/1052666/1052-OS)** — A personal AI operating system. Its `search-pack` integrates persistent research sessions, counted coverage facts, content extraction, and a claim–evidence–review pipeline, all powered by the same deep search concepts that drive digdig.

> Open a PR to add your project here.

## 🔗 Links

- **GitHub:** https://github.com/hkwuks/digdig
- **npm:** https://www.npmjs.com/package/digdig
- **SearXNG:** https://github.com/searxng/searxng

## 📄 License

MIT

## 本地反馈日志

日志默认关闭。需要排查搜索或正文抽取时，可在配置文件设置 `"feedbackLogging": true`。日志写入用户主目录下的 `digdig/logs/feedback.jsonl`，每个文件最多 10 MiB，最多保留当前文件和 4 个轮转文件。日志只在本地保存，不自动上传；请检查后手动提供。

记录包含运行标识、时间、固定阶段、状态、耗时、数量、提供商或抽取方法、受控错误类别；不写入查询、网址、正文、标题、路径、凭据或原始错误。异步写入是尽力而为，进程异常退出、写入失败或并发争用时可能丢失事件。若进程崩溃后遗留 `digdig/logs/.feedback.lock`，确认没有其他 digdig 日志写入进程后可手动删除该锁文件。
