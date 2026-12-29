---
name: digdig
description: "Search the web for current facts, documentation, comparisons, and research. For interactive research, load this skill and follow its route selection. Prefer dg when an appropriate configured provider is available; use host search and import results when needed. Use one dg session across tools for multi-round research."
---

# digdig Web Search

## Choose the search route

| Situation | Action |
|---|---|
| Interactive research | Load this skill first. Prefer an appropriate, configured and available dg provider to reduce context use; select it with `-e` when needed. Use host search and import results when appropriate. |
| Script, benchmark, explicit dg invocation, or dg multi-query/provider fusion | Run dg directly. Use `-e` to select providers or SearXNG engines and `--queries` for multiple queries. |
| User specifies a provider, engine, or private instance | Use a route that reaches that source and respects the user's tool restrictions. If none is available, report the limitation. |

Respect the user's chosen provider and higher-priority host instructions. `dg --engines-list` discovers SearXNG engines and configured direct providers; configured does not mean verified. Check actual search outcomes when availability is unknown; do not assume a configured provider works. Prefer dg when the provider is suitable and available, but use host search for unavailable sources, failures, or independent confirmation and import its results into the same research session. If a network or local-service request fails and sandbox restrictions may be responsible, use the host's approval mechanism to request network access or retry outside the sandbox when permitted; a NETWORK_ERROR alone does not prove a sandbox block. Do not bypass denied approval. If the backend remains unavailable or approval is denied, report the limitation and use another permitted tool where appropriate; do not silently substitute a user-specified provider. On Windows PowerShell, if execution policy blocks `dg.ps1`, call `dg.cmd` instead; do not change the execution policy.

For a single fact (L1), use the result directly. For multi-round research (L2/L3), pick one session name from the start. Import host results into it with their actual tool and query. A successful native search with `--session` already stores its results.

## Quick Reference

```bash
# Search with dg when its configured provider is suitable and available
dg <query>                # Search (markdown output)
dg --format json <query>  # Search (JSON output)
dg --queries "q1,q2,q3"   # Multi-query with RRF fusion and dedup

# When a host tool is needed, import its normalized JSON array into the same session.
dg results-add my-research --kind search --tool <tool> --query "source query" --data-stdin

# Direct CLI search with a session
dg --session new --owner "agent-1" --desc "topic" "query"
dg --session <session> "more queries"

# Content extraction
dg extract --urls "url1,url2"                           # Extract from URLs
dg extract --session <session>                          # Extract session results
dg extract --session <session> --urls "url1" --obscura  # JS-rendering fallback for a selected session URL
dg extract --session <session> --urls "url1" --jina     # Agent-selected Jina extraction for a selected session URL

# Claim-Evidence-Review (L2/L3 only, after search)
dg claim-add <session> --claim-file .\.digdig\sessions\<session>\agent-inputs\claim.json    # Add one UTF-8 JSON claim
dg claim-add <session> --claims-file .\.digdig\sessions\<session>\agent-inputs\claims.json  # Add UTF-8 JSON claim array
dg claim-list <session>                                                                     # List claims
dg evidence-search <session> --claim-id <id>                                                # Search evidence candidates (read-only)
dg evidence-verify <session> --claim-id <id> --evidence-file .\.digdig\sessions\<session>\agent-inputs\evidence.json --stance support --reason "..." --complete
dg evidence-list <session> --claim-id <id>  # List evidence for a claim
dg verdict-list <session> --claim-id <id>   # List verdicts for a claim
dg policy-aggregate <session>               # Manual policy aggregation
dg review-list <session>                    # List reviews

# Quality & iteration
dg --session <session> --quality  # List pending with what the session has gathered
# Save selected {id, revision} objects from the output, then approve them.
dg --session <session> --quality --approve-file .\.digdig\sessions\<session>\agent-inputs\approve.json
dg coverage <session>           # What this session has looked at, as counted facts
dg strategy-info <session>      # Check search stage
dg session-report <session>     # Full session report

# Knowledge graph
dg graph-preprocess <session>                                                                                                                # Co-occurrence + term frequency analysis
dg results-add <session> --kind search --tool exa --query "source query" --data-file .\.digdig\sessions\<session>\agent-inputs\results.json  # Append external discovery as pending
dg graph-add <session> --data-file .\.digdig\sessions\<session>\agent-inputs\graph-data.json                                                 # Add entities/edges (after approval)
dg graph-search <session> --keyword "x"                                                                                                      # Discover entities
dg graph-search <session> --keyword "x" --limit 5                                                                                            # Limit results
dg graph-explore <session> --seed "x"                                                                                                        # View entity relations
dg graph-drill <session> --seed "x" --relations "r1,r2"                                                                                      # Follow relations
dg graph-traverse <session> --path "p:chain_001"                                                                                             # Traverse reasoning paths
dg graph-obfuscate <session> --list                                                                                                          # List obfuscation candidates

# Local document search
dg doc-index <path>                         # Index documents (auto-triggered by doc-search)
dg doc-search <session> <query> --path <p>  # Search indexed docs & inject into session

# Utility
dg init                       # Optional direct provider keys, entered locally by the user
dg session-list               # List workspace sessions
dg session-delete --older 24  # Delete old sessions
dg --engines-list             # Inspect SearXNG engines and dg direct providers
dg --categories-list          # List available categories
dg --health                   # Check SearXNG server status
```

## Search Options

Try `dg -e parallel "PostgreSQL backup site:postgresql.org"` with [Parallel MCP](https://docs.parallel.ai/integrations/mcp/quickstart). This opt-in, keyless, rate-limited Fast route sends a search objective and keywords to Parallel. It needs no key, extra tool, or SearXNG server. It uses the configured proxy without direct fallback. Bare-domain `site:` and `-site:` filters (including subdomains) and a 10-result cap are applied locally; page, language, category and time filters are reported as not forwarded.

To use Keenable, the user must set `keenableApiKey` in the digdig configuration. Then run `dg -e keenable --limit 5 "PostgreSQL backup"`. This opt-in search sends the query to Keenable and returns up to 50 results with titles, URLs and snippets. Time, language, category and page filters are not forwarded.

| Option | Example | Purpose |
|--------|---------|---------|
| `-e, --engines` | `-e google,github` | `ollama`, `deepseek`, `exa`, `tavily`, `firecrawl`, `jina`, `parallel`, and `keenable` select dg direct providers. Other engine names go to SearXNG. Omit `-e` to use the SearXNG server's defaults |
| `-c, --categories` | `-c it,science` | Filter by category |
| `-l, --limit` | `-l 20` | Max results (default: 10) |
| `-p, --page` | `-p 2` | Pagination |
| `--lang` | `--lang zh` | Result language |
| `--time` | `--time week` | Filter: day/week/month/year/all |
| `--format` | `--format json` | Output format: md (default), json |
| `--queries` | `--queries "q1,q2,q3"` | Multi-query with RRF fusion |
| `--merge` | `--merge prev.json` | Merge new results with previous search JSON |
| `--session` | `--session new` | Session dir or "new" to auto-create |
| `--owner` | `--owner "agent-1"` | Session owner |
| `--desc` | `--desc "research topic"` | Session description |
| `--redundancy` | `--redundancy warn` | Redundancy check: warn / adjust / skip |
| `--quality` | `--quality` | List pending results and what the session has gathered, as counted facts (requires --session) |
| `--approve-file <path>` | `--approve-file .digdig/sessions/<session>/agent-inputs/approve.json` | Approve only verified `{id, revision}` selections (requires --quality) |
| `--skip-file` / `--unskip-file` | `--skip-file <path>` | Skip or restore `{id, revision}` selections |

## Extract

Extract full article content from web pages. Use `--obscura` as a fallback for JS-heavy pages. Configured compatible providers may be called automatically when local extraction yields no body. Jina is rate-limited; `--jina` explicitly selects it for a URL.

Use trusted public URLs by default. Only fetch an internal URL when the user has explicitly authorized access. Keep internal links and URLs containing credentials away from external extraction providers. Local fetch and Obscura can reach destinations available to the CLI, including redirects and browser subresources. Services accepting URLs from other users must enforce outbound network policy for those workers.

A batch succeeds when at least one URL is extracted; inspect `failed` and any `rateLimit` details for the remaining URLs. If every URL fails, the command returns an error and a nonzero exit status.

The default local HTML fetch stops at 5 MiB of response body bytes; a size-limit error does not invoke a fallback for that URL. Session deletion skips active sessions and reports their names in `busyNames`.

```bash
dg extract --urls "https://example.com/a,https://example.com/b"
dg extract --session <session-name>
dg extract --urls "https://spa-site.com" --obscura
# After reviewing the default extraction, use Jina only for a selected URL and merge it back to the session.
dg extract --urls "https://spa-site.com" --session <session-name> --jina
```

| Option | Purpose |
|--------|---------|
| `--obscura` | JS-rendering fallback for SPA pages |
| `--jina` | Extract explicitly supplied URLs with Jina Reader; combine with `--session` to merge the selected results |

## Coordinate dg and Agent tools

- Use the results of the first call. Search again when there is a specific evidence gap, a request for independent confirmation, or a need for fresher information.
- For a host search in a session, import discovery snippets with `results-add --kind search`. Use `--kind extracted` only for a page body whose provenance and completeness you assessed, and record its extractor. Pipe the records directly where the host supports it. See [Importing Agent results](references/importing-agent-results.md).
- For direct dg calls, inspect `providerResults` for each route's status and the counts received and returned. In a mixed search, configured routes still run when another selected route lacks configuration. For discovery, `sources.server` comes from SearXNG `/config` and `sources.local` lists configured direct providers. The eight direct names are reserved by dg. A configured provider is `unverified` until used. Jina search marks body completeness as `unverified`.
- On import failure, keep the original records, check the session and retry the missing records. For a native session error with `sessionWrite: unconfirmed`, recover from `partialResults` the same way.

## Deep Search

Deep search enables multi-round iterative research with session accumulation, counted coverage facts, and knowledge graph navigation.

> Read the [SOP](references/SOP.md) for core procedures and [Evidence Standards](references/evidence-standards.md) for source quality rules before starting. For the final L2/L3 claim audit, read [Claim-Evidence-Review Audit](references/claim-evidence-review.md) after synthesizing the draft.

> **Session Continuity Rule (Hard Requirement)**
>
> Keep results from every search backend in the same session. Pass its name to native dg searches with `--session` and to host result imports with `results-add`. The session preserves the knowledge graph, quality history, redundancy state, and strategy progression.
>
> **Allowed:**
> - Use another permitted source for an unresolved question
> - Inject external results into the current session via `results-add`
> - Extract content from URLs independently and add to the session
>
> **Forbidden:**
> - Create a **new session** for the same topic while an active session exists
> - Abandon the session and output results outside it
> - Use a different search flow that bypasses the existing session
>
> **Exception**: Only create a new session if the current one is **corrupted** (e.g. its session database is unreadable). Preserve the existing files for recovery. A search backend returning 0 results or errors is NOT corruption; switch backends, not sessions.

### Query Plan (L2/L3 Hard Requirement)

For L2/L3 research, keep a small **Query Plan in the Agent's working notes**. It combines the initial query decomposition with execution-time coverage tracking; it is not a new CLI command or session file.

| Sub-question / Claim | Required evidence | Status | Next query, if needed |
|---|---|---|---|
| What must be answered? | official / independent / counter-evidence / date-sensitive source | unsearched / partial / covered / blocked | query only for the recorded gap |

- Before the first query, decompose the task into 3-7 non-overlapping sub-questions and record the evidence requirement for each.
- Before every follow-up query, update the plan from approved results and Claim review. A new query must close a recorded gap (for example: missing official source, independent confirmation, counter-evidence, current version, or unresolved conflict).
- Do not treat a search result as coverage until it is extracted when needed and approved; a rejected or pending result can only motivate the next query.
- Before final output, disclose any core sub-question still marked `partial` or `blocked`. Do not make a definitive conclusion for a Claim that lacks its required evidence.

### Pipeline Overview

All results go into the same pool, same pipeline:

```text
dg search or results-add -> session results (pending)
dg extract --session     -> writes content + extractedAt on success
dg --quality             -> Agent reviews pending results
dg --approve-file        -> approved results enter the structural graph
dg graph-add             -> Agent adds semantic entities/edges
L2/L3 only:
  claim-add -> evidence-verify -> policy-aggregate -> review
  Agent adjusts final output and cites only approved claims.
```

- **All results** (dg + external) become `pending` in the same session database
- **Extract** does not add results. A successful session merge writes both `content` and `extractedAt`.
- **Approve** accepts only entries reported as `verified: true`, then injects them into graph (structural edges).
- **Failed extraction** stays pending. It cannot be approved or graph-injected until a later extraction succeeds.
- **graph-add** adds entities/edges and generates reasoning paths; results go through approve first. Its `pathsTruncated` flag means the bounded extraction stopped early, so the generated paths are incomplete.
- **Claim pipeline** (L2/L3 only): before a Claim can use a result as evidence, extract that URL in the session so the evidence records its actual `extractedAt`; then Agent submits claims -> CLI auto-searches evidence -> Agent verifies -> CLI aggregates policy -> Agent adjusts output

### Quick Start

```bash
# For a direct CLI search, create the session with the first query.
dg --session new --owner "agent-1" --desc "topic" "query"
# Output includes session path, use it for subsequent commands

# Extract content from results. Inspect `stats.success`, `stats.failed`, and
# `session.updated`; a failed URL remains pending.
dg extract --session <session>

# Assess quality, then approve only listed entries with verified: true.
dg --session <session> --quality
dg --session <session> --quality --approve-file .\.digdig\sessions\<session>\agent-inputs\approve.json

# Preprocess session content, then add entities/edges to the graph.
dg graph-preprocess <session>
dg graph-add <session> --data-file .\.digdig\sessions\<session>\agent-inputs\graph-data.json

# Check what the session has already looked at, then continue with a redundancy check
dg coverage <session>
dg "follow-up" --session <session> --redundancy warn
```

### Session Management

Sessions are stored under `.digdig/sessions/` in the current working directory. 

```bash
dg session-list               # List all sessions
dg session-delete <name>      # Delete a session
dg session-delete --older 24  # Delete sessions older than 24h
```

### Quality Assessment

```bash
dg --session <session> --quality
```

Returns counted facts, not a judgement: how many results the session holds, how many carry an extracted body, how many distinct sources, and per pending result its id, revision, source, body length, whether it is extracted and verified, and the round that first saw it. Whether that is enough is your call — it depends on the question, which the CLI does not know. These facts do not verify factual correctness, relevance, source authority, or Claim support either.

All results accumulate as *pending* in the same pool. At **>=30 pending**, CLI warns the Agent to assess. The Agent runs quality, reviews the pending results, and approves by writing selected `{id, revision}` objects:

```bash
# View pending results with id, revision, verification state, and counted facts
dg --session <session> --quality

# Save selected {id, revision} objects only when their JSON output says verified: true.
# Any unverified, duplicate, stale, or invalid selection makes the whole request fail without writes.
dg --session <session> --quality --approve-file .\.digdig\sessions\<session>\agent-inputs\approve.json
```

One `--approve-file` call processes selected results from all sources together.

### Knowledge Graph

Two layers:
- **Structural** (auto-built via `--approve-file`): query->result->domain nodes and edges
- **Semantic** (added by you via `graph-add`): entity nodes with custom relation edges

Results must be approved first so they exist in the structural layer. Then use `graph-add` to add entities/edges referencing those result nodes.

```bash
# Correct order:
# 1. Search or results-add
dg --session <session> "query"
dg results-add <session> --kind search --tool exa --query "source query" --data-file .\.digdig\sessions\<session>\agent-inputs\external-results.json

# 2. Extract, and check that stats.success and session.updated are nonzero
dg extract --session <session>

# 3. Inspect quality output; approve only verified pending results. This builds the structural graph.
dg --session <session> --quality --approve-file .\.digdig\sessions\<session>\agent-inputs\approve.json

# 4. Preprocess session content, then add graph JSON from a file.
dg graph-preprocess <session>
dg graph-add <session> --data-file .\.digdig\sessions\<session>\agent-inputs\graph-data.json
```

**External results**: Import search discovery with `results-add --kind search` -> `extract` -> `--approve-file` -> `graph-add`. If the external tool already returned a body, import it with `--kind extracted`, non-empty `content`, and `extractor`; it awaits approval without re-extraction.

Use compatible search and extraction tools already available in the Agent host, including configured MCP tools, when appropriate. Check their documented URL and content-type support first; skip known unsupported types and probe unknown types inexpensively. A search snippet or query-selected chunk is not a full body. When a tool already returned a full body, import it as extracted rather than paying to fetch it again. A tool visible to the Agent host is not automatically available to the dg subprocess.

### Structured JSON Input

For search imports, pipe one UTF-8 JSON payload to `results-add --data-stdin` or use a session-local file. For file input, write the JSON under `.digdig/sessions/<session>/agent-inputs/` (UTF-8 BOM accepted).

| Command | File option |
|---|---|
| External results | `results-add --data-file <path>` |
| Graph entities/edges | `graph-add --data-file <path>` |
| Approval / skip / restore | `--approve-file` / `--skip-file` / `--unskip-file <path>` |
| One Claim / batch Claims | `claim-add --claim-file` / `--claims-file <path>` |
| Evidence verification | `evidence-verify --evidence-file <path>` |

The file must remain inside the owning session's `agent-inputs` directory; it is retained until the user explicitly deletes the session.

Create Agent-produced files under `.digdig/sessions/<session>/agent-inputs/`, never at the project root. Session-local inputs isolate parallel sessions; session locks protect state mutations. Do not delete the directory or its contents unless the user explicitly asks.

When adding edges, `source`/`target` must reference existing node IDs. Do not hand-build IDs from a URL: use the `id` returned in `graph-preprocess.resultProvenance`. Every new entity and edge needs one or more currently approved `sourceResultIds`. If an edge references an entity created in the same `graph-add` call, give that entity an explicit `id` and use the same value in the edge.

| Prefix | Type | Format | Example |
|--------|------|--------|---------|
| `e:` | Entity | explicit ID when an edge needs it | `e:tokio` |
| `r:` | Result | generated ID | `graph-preprocess.resultProvenance[].id` |
| `q:` | Query | generated ID | graph structural node |
| `d:` | Domain | generated ID | graph structural node |
| `p:` | Path | `p:<type>_<num>` | `p:chain_001` |

Graph navigation commands: `graph-search` (discover), `graph-explore` (view relations), `graph-drill` (follow specific relations), `graph-traverse` (reasoning paths).

### When to Stop

For L2/L3, stop only when all core Query Plan rows are `covered`, or remaining rows are explicitly `blocked` and will be disclosed. A good quality verdict, 3+ rounds, or fewer than 3 new results are signals to reassess the plan; they do not override an unresolved core evidence gap.

## When to Use

**Simple Search** (`dg <query>`): specific facts, API docs, error solutions, finding a URL.

**Deep Search** (`--session`): multi-dimensional comparison, cross-validation needed, research reports, or initial search reveals incomplete information.

See SOP for detailed L1/L2/L3 complexity guidelines.

## Command Reference

| Command | Purpose |
|---------|---------|
| `dg <query>` | Search the web |
| `dg extract` | Extract page content |
| `dg doc-index` | Index local documents for BM25 search |
| `dg doc-search` | Search local documents and inject results into session |
| `dg results-add` | Append external results as pending |
| `dg results-pending` | List up to 20 candidates awaiting extraction by default, with ID, title, URL, and short excerpt |
| `dg graph-preprocess` | Co-occurrence + term frequency analysis |
| `dg graph-add` | Add entities/edges to graph |
| `dg graph-pending` | List graph facts awaiting source reconfirmation |
| `dg graph-search` | Discover entities by keyword |
| `dg graph-explore` | View entity relations |
| `dg graph-drill` | Follow specific relations |
| `dg graph-traverse` | Traverse reasoning path |
| `dg graph-obfuscate` | Entity obfuscation (experimental) |
| `dg coverage` | Whole-session view: rounds, queries, new vs repeated, round-local terms, untouched primary sources |
| `dg strategy-info` | Current search stage |
| `dg session-report` | What the session has gathered plus stage progression |
| `dg session-list` | List all sessions |
| `dg session-delete` | Delete sessions |
| `dg init` | Interactive setup |
| `dg claim-add` | Submit claims (single or batch, auto evidence-search) |
| `dg claim-list` | List claims |
| `dg evidence-search` | Search candidate evidence (read-only) |
| `dg evidence-verify` | Confirm evidence + submit stance (+ optional auto-policy) |
| `dg evidence-list` | List evidence for a claim; `--include-invalid` shows evidence awaiting review or relocation |
| `dg verdict-list` | List verdicts for a claim |
| `dg policy-aggregate` | Run policy aggregation manually |
| `dg source-relations` | Inspect or record claim-specific source judgments |
| `dg review-list` | List reviews |

## Tips

- Default format: search and graph nav -> md; analysis commands -> json. Override with `-f` or `--format`.
- Search results with empty title or empty snippet are automatically filtered out by CLI
- Use `--time week/day` for recent information
- Use `--quality` after accumulating enough pending results (>=30 triggers a warning)
- Use `--redundancy warn` to avoid repeating similar queries
- Session redundancy history includes successful zero-result queries; failed or skipped queries are not recorded. Older sessions can recover only queries present in result origins.

## Result Quality Filtering

### Reading the scores

`score` is the source engine's own value. It means different things in different engines and is not comparable across them.

`fusionScore` exists only when something was actually fused — multi-query, several providers, `--merge`, or session history. A single query that reached one provider has nothing to fuse, so the field is **absent**. Do not read that as zero or as a missing value, and do not rank results by it in that case; the order is already in `rank`.

`rank` is the position in the output you received, assigned once, after any fusion. It is the only order signal that is always present.

When presenting search results to the user, apply lightweight quality judgment based on your own understanding. This is not a separate step; just a natural part of reading and outputting results.

**Filter out** results that clearly fall into these categories:

- The title and snippet are both unrelated to the query intent (not just missing keywords; semantically off-topic)
- The snippet is pure SEO stuffing: keyword repetition with no factual content
- The page is a known low-quality aggregator (mirrors, scrapers, parked domains) and adds no value beyond what other results already provide

**Do NOT filter** results that are:

- Partially relevant or tangentially related; they may provide useful context
- Written in a different style or tone than expected; relevance matters more than presentation
- Missing some query terms but still on-topic; semantic match > keyword match
- From lesser-known sources; small blogs and forums often have the best answers

**Principle: keep liberally, filter conservatively.** When uncertain about a result's relevance, always keep it. It is better to show a slightly noisy result than to hide a useful one.
