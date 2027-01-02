# Multi-Agent Workbench (`multi-agent-project`)

English | [简体中文](README.zh-CN.md)

A Mira plugin (`v0.1.6`) that pairs read-only Markdown overview pages with the bundled `/multi-agent-project` (`v0.6.1`) skill, now featuring Google Drive + Gemini Web Task Mode collaboration shortcuts.

To be clear about boundaries up front:
- **The plugin UI itself is read-only** (`artifact:read` only). It renders `AGENTS.md`, `ROOT_AGENTS.md`, and `任务卡_README.md` inside Mira's sandbox and helps you draft prompts in the right bar.
- **The bundled skill includes 11 local Python scripts that run outside Mira's sandbox when you or your orchestrator invoke them.** The 7 core scripts operate on your project directory (with `cloud_drop.py` also reading/moving user-specified synced drop-box ZIPs when passed `--drop` / `--inbox`); the 4 optional Mirasim scripts under `assets/mirasim/` call local `mirasim ui-cli` (to launch new sessions, trigger reviews, or delete/archive child sessions) and read/write local state under `~/.mirasim/` by default. See **Permissions & Security** below for exact paths and risks.

![Multi-Agent Workbench Cover](pro.mira/cover.png)

## Why Keep Project Memory in Local Markdown

When project state lives only in one AI client's chat history, switching models or editors means starting over or risking conflicting edits. This workflow keeps your project North Star, decision table, task cards, handoff log, and check scripts in plain local Markdown inside your repository:

- **Switch agents freely**: Claude Code, Codex, Antigravity, Cursor, Copilot, DeepSeek, and plain editors all read the same `AGENTS.md` and task cards.
- **No silent automation from the UI**: You and your orchestrator stay in charge of creating cards, approving dispatches, running cross-family reviews, and closing tasks.
- **Your repo stays self-contained**: Uninstalling this plugin leaves every project file, decision record, and task card intact on disk.

## What's New in `v0.1.6`

- **Wrapped & Grouped Model Import Parsing (`app.html`)**: `parseDiscoveredPayload` now safely unwraps common container keys (`discovered`, `discover`, `result`, `data`, `output`, `payload`, `list`, `reviewers_list`, `enabled_reviewers`, `catalogs`, `agent_catalogs`, with cycle & depth `<= 8` guards), parses grouped `entries[]` under `catalog.grouped_models`, `grouped_models`, or `models[]`, and merges multi-section `--discover-models --agent <id>` + `--list-reviewers` JSON blocks (including Markdown headings and code fences) while preserving every fail-closed control-character, type, and `signed-out` check.
- **Shared Magpie Catalog Cross-Agent Deduplication**: Matches enabled `profile:magpie~...` reviewers bound to non-`minimax` agents (such as `dsh`) against the exact Magpie catalog ID without creating duplicate rows or false `unverified` warnings, preserves independent multi-agent coexistence on the same Magpie model, still flags delisted Magpie models as `unverified`, and keeps strict `(source, agent, model)` tuple matching for `own`/`platform`.
- **Full-Agent Discovery Prompt**: Updates the right-bar **Discover All Models** command to run `manage_reviewers.py --discover-models`, `--list-reviewers`, and per-agent `--discover-models --agent <id>` across installed agents while asking for raw JSON blocks without renaming fields or re-wrapping.

## What's New in `v0.1.5`

- **New Right-Bar Card — Cloud Sync (Gemini Web + Google Drive)**: Adds a zero-form interactive card with 3 workflow modes — **First-Time Bind** (`bind`), **Web Dispatch** (`dispatch`: cloud execution / cloud first-pass review with the 4 hard-format rules), and **Receive & Purge** (`receive`: `inbox` read-only scan, `apply` merge with ledger & empty date-dir cleanup, and `purge` close-out cleanup keeping `applied_ledger.jsonl`). Full light & OLED pure-black contrast across `280px–1280px`.
- **`v0.6.1` Overview & Health Alignment (`viewer.html` + `functions.js`)**:
  - **Scope Anchor (`Scope Anchor`)**: Extracts a unique filled anchor before the first H2 in `AGENTS.md` / `ROOT_AGENTS.md` (ignoring fences, HTML comments, and placeholders), shows a one-click copy badge, and raises an `ANCHOR` warning on conflicting declarations.
  - **Optional Carrier Column in `任务卡_README.md`**: Dynamically maps 5-column and 6-column tables (preserving folded archive rows), validates controlled carrier enums, displays carrier badges & filters only when at least one real card declares a carrier, and raises a `CARRIER` warning on invalid values.
  - **Graded `A003` Size Thresholds**: `AGENTS.md` (`<= 15 KB` pass, `> 15..25 KB` warn, `> 25 KB` fail), `ROOT_AGENTS.md` (`<= 25 KB` pass, `> 25 KB` warn), and `任务卡_README.md` (`<= 10 KB` pass, `> 10 KB` warn with archive hint above `15 KB`).
- **Store Listing Fit**: Keeps `description` and `descriptionZh` within `<= 180` characters so Mira Marketplace never truncates the Google Drive + Gemini Web highlights or security disclosures, while keeping the full disclosure tables here.
- **Bundled `/multi-agent-project` `v0.6.1` Skill (41 Real Files, Zero Symlinks)**: Includes all 7 core stdlib scripts (with `cloud_drop.py`), `references/gemini_drive_bridge.md`, anti-bloat sliding-window archiving, and 4 optional `assets/mirasim/` automation scripts.

### 4-Step Google Drive + Gemini Web Setup

1. **Import the Web Skill Bundle**: Download [`multi-agent-project-gemini-web.zip`](https://github.com/aduhappy/multi-agent-project-skill/releases/download/v0.6.1/multi-agent-project-gemini-web.zip) from the [`v0.6.1` Release](https://github.com/aduhappy/multi-agent-project-skill/releases/tag/v0.6.1) (32 generic files, stripped of local-only `assets/mirasim/` and tests; **not bundled inside this Mira plugin**) and import it into Gemini Web.
2. **First-Time Bind**: In the right-bar **Cloud Sync** card, select **First-Time Bind** and click **Fill Composer** so your local orchestrator detects your synced Google Drive folder (never hardcoded), configures `MAP_CLOUD_INBOX` or `handoff_config.json`'s `cloud_inbox_dir`, fills the scope anchor in `AGENTS.md`, and verifies read-only `cloud_drop.py inbox`.
3. **Dispatch to Gemini Web Task Mode**: Switch to **Web Dispatch** (Execution or First-Pass Review) to draft a 4-rule prompt (`@multi-agent-project ` prefix, scope anchor + Drive relative path, new-text-only ZIP drop to `_云端投递/<project>/<YYYY-MM-DD>/`, and auto-generated next-hop prompt at the bottom).
4. **Receive, Merge & Purge**: Use **Receive & Purge** to run `inbox` (read-only scan), `status --drop "<date-dir>"` + `apply --drop "<date-dir>"` (pre-checks, merges, archives ZIPs to `_已合入/`, writes `applied_ledger.jsonl`, and removes emptied date dirs; the orchestrator then runs the full `check_handoff.py` check separately), and `purge` after close-out (read-only preview first, `--apply` after confirmation while permanently keeping `applied_ledger.jsonl`).

## Quickstart

1. **Install in Mira**: Open **Settings -> Plugins -> Mira Plugins**, search for **Multi-Agent Workbench** (`multi-agent-project`), and install (or add `aduhappy/multi-agent-project-plugin` under **Add your own -> Sources**).
2. **Initialize, Bind Cloud Sync, or Configure Reviewers**: Use Card 1 to fill a `/multi-agent-project` quickstart prompt, Card 2 to bind and drive Google Drive + Gemini Web handoffs, and Card 3 to discover local models or pick cross-family reviewers across your own account, Magpie, or Mira platform quota.
3. **Track Progress**: Open `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md` for copyable scope anchors, graded health checks, progress bars, archive counts, optional carrier filters, decision filters, and direct links to `STATUS.md` and native Task Cards.

*(Windows note: Mira `v0.0.928+` fixes the Windows symlink permission error for bundled skills — update and restart Mira and `/multi-agent-project` works without Developer Mode or Administrator rights. On older Mira builds, enable Windows Developer Mode or expand the `/mu` drawer for the self-heal prompt.)*

## Screenshots

| `AGENTS.md` Overview (`v0.1.5` Anchor & Graded Checks) | `任务卡_README.md` Status & Carrier Filter | Right-Bar Assistant (`v0.1.5` Cloud Sync & OLED) |
|---|---|---|
| ![AGENTS.md Overview](pro.mira/screenshots/shot-1-agents.png) | ![Task Card Index](pro.mira/screenshots/shot-2-cards.png) | ![Quickstart App](pro.mira/screenshots/shot-3-app.png) |

## Permissions & Security

The **plugin UI pages** and the **bundled local Python scripts** operate in different trust boundaries:

### 1. Plugin UI Pages & Sandboxed Functions (`artifact:read` Only)

- Run completely offline inside Mira's sandbox and request only `artifact:read` to parse the currently opened `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md`.
- No `artifact:write`, no `artifact:handoff`, no `artifact:folder`, no network access, zero `<form>/<input>/<textarea>/<select>` tags in HTML source, and no background daemons, hooks, or MCP servers.
- Clicking **Fill Composer** only calls `window.space.ui.fillComposer` to put draft text into the chat box; it never sends messages or executes commands on its own.

### 2. Bundled Local Python Scripts (Run Outside Mira's Sandbox Only When Invoked)

The bundled skill (`skills/multi-agent-project/assets/`) ships 11 standard-library Python scripts that run on your machine only when you or your orchestrator explicitly execute them:

- **7 Core Project Scripts** (`handoff_lib.py`, `check_handoff.py`, `sync_board.py`, `archive_status.py`, `upgrade.py`, `fingerprint.py`, `cloud_drop.py`): Never call `mirasim ui-cli` or touch `~/.mirasim/`.
  - The first 6 scripts read and update only files inside your project directory (Markdown docs, scripts, optional `handoff_config.json`).
  - **`cloud_drop.py`** (new in `v0.6.1`): Merges cloud-sandbox `.zip` drops into a local workspace. Defaults to in-repo `文档/_云端投递/`, or reads a user-specified external synced directory when given `--drop` / `--inbox` (`MAP_CLOUD_INBOX` / `cloud_inbox_dir`). `apply` stops on baseline or concurrent conflicts, moves merged ZIPs into `<cloud_drop_dir>/_已合入/` by default (`--keep-zip` / `--no-archive` skips moving), writes `applied_ledger.jsonl` against replays, and removes an emptied external `YYYY-MM-DD` date directory; `purge` previews read-only by default and only removes closed/voided card ZIPs on `--apply` while keeping the ledger.
- **4 Optional Mirasim Scripts** (`assets/mirasim/`, unused unless you deploy or run them):
  - **`dispatch_executor.py`**: Calls local `mirasim ui-cli` to start new agent session windows; supports `/swarm` (`--swarm`) and automatic rework launches (`--auto-rework`) strictly within explicit user-authorized round limits or deadlines (`--max-rework-rounds` / `--rework-until`). Initial dispatches require a two-step confirmation (`--dry-run` creates a `nonce`, `--confirm-nonce` consumes it).
  - **`trigger_review.py`**: Calls local `mirasim ui-cli` (or emits a locked MCP payload in `--mode mcp-lock`) to open a fresh cross-family review session or post in a channel thread, with support for `--fallback-source`, `--next-reviewer`, and `--reverify`.
  - **`manage_reviewers.py`**: `--discover-models` reads local `magpie-catalog.json` and `mirasim ui-cli` model/assistant listings (read-only). It writes `review-assistants.json` or syncs `custom_families` into a workspace `handoff_config.json` only when explicitly given `--add-*`, `--remove-*`, or `--sync-handoff-config <workspace>`.
  - **`manage_sessions.py`**: Reads `~/.mirasim/` dispatch and review ledgers and calls local `mirasim ui-cli` to inspect and clean up finished child sessions for a workspace after task close-out. **By default it runs in read-only `--dry-run` preview mode.** **Only when explicitly invoked with `--apply` does it call `mirasim ui-cli session delete` (optionally with `--purge-native`) to permanently delete matching child sessions, or `session archive` to archive them.** Deletion is irreversible — always review `--dry-run` output first. Built-in fail-closed guards protect top-level sessions (no `spawnedFrom`), the current session, active/open-card sessions, and sessions attached to a git worktree.

### 3. Default `~/.mirasim/` State Paths Used by Optional Scripts

These paths are touched only by the optional `assets/mirasim/` scripts and can be redirected to a workspace or custom directory via explicit CLI flags (`--state-dir`, `--dispatch-ledger`, `--review-ledger`, `--config`, `--catalog-path`, `--state`):

| Default Path | Access | Purpose |
|---|---|---|
| `~/.mirasim/review-assistants.json` | Read/write (`manage_reviewers.py`); read-only (`trigger_review.py`) | Reviewer assistant mappings, custom model families, and primary/fallback sources (`--config` overrides) |
| `~/.mirasim/magpie-catalog.json` | Read-only (`manage_reviewers.py --discover-models`) | Local Magpie model catalog discovery (`--catalog-path` overrides) |
| `~/.mirasim/executor-dispatcher-state.json` (and `.lock`) | Read/write (`dispatch_executor.py`); read-only (`manage_sessions.py`) | Execution dispatch ledger, rework chain, and authorized rework budgets (`--state-dir` / `--state` / `--dispatch-ledger` overrides) |
| `~/.mirasim/review-trigger-state.json` (and `.lock`) | Read/write (`trigger_review.py`); read-only (`manage_sessions.py`) | Cross-family review dispatch ledger and session bindings (`--state-dir` / `--state` / `--review-ledger` overrides) |
| `~/.mirasim/dispatch-confirmations/<nonce>.json` | Read/write (`dispatch_executor.py`) | Single-use confirmation tokens (`nonce`) created by `--dry-run` and consumed on `--confirm-nonce` |
| `~/.mirasim/locks/` | Read/write (`dispatch_executor.py`, `trigger_review.py`) | OS-level `O_EXCL` lock files (`review_<fp>.lock`, card/dispatch locks) preventing duplicate launches |
| `~/.mirasim/hmac.key` | Auto-generated and read (`dispatch_executor.py`) | Local random 256-bit key signing confirmation contracts to prevent token tampering |

## Upstream Skill Sync

The bundled skill under `skills/multi-agent-project/` mirrors [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill) (`v0.6.1`, 41 real files, zero symlinks). Maintainers can refresh it via:

```bash
python scripts/sync_upstream_skill.py
```

## License

[MIT](LICENSE)
