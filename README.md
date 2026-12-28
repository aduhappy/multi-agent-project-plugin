# Multi-Agent Workbench (`multi-agent-project`)

English | [简体中文](README.zh-CN.md)

A Mira plugin (`v0.1.3`) that pairs read-only Markdown overview pages with the bundled `/multi-agent-project` (`v0.6.0`) skill.

To be clear about boundaries up front:
- **The plugin UI itself is read-only** (`artifact:read` only). It renders `AGENTS.md`, `ROOT_AGENTS.md`, and `任务卡_README.md` inside Mira's sandbox and helps you draft prompts in the right bar.
- **The bundled skill includes local Python scripts that run outside Mira's sandbox when you or your orchestrator invoke them.** The 6 core scripts only touch files inside your project directory; the 4 optional Mirasim scripts under `assets/mirasim/` call local `mirasim ui-cli` (to launch new sessions, trigger reviews, or delete/archive child sessions) and read/write local state under `~/.mirasim/` by default. See **Permissions & Security** below for exact paths and risks.

![Multi-Agent Workbench Cover](pro.mira/cover.png)

## Why Keep Project Memory in Local Markdown

When project state lives only in one AI client's chat history, switching models or editors means starting over or risking conflicting edits. This workflow keeps your project North Star, decision table, task cards, handoff log, and check scripts in plain local Markdown inside your repository:

- **Switch agents freely**: Claude Code, Codex, Antigravity, Cursor, Copilot, DeepSeek, and plain editors all read the same `AGENTS.md` and task cards.
- **No silent automation from the UI**: You and your orchestrator stay in charge of creating cards, approving dispatches, running cross-family reviews, and closing tasks.
- **Your repo stays self-contained**: Uninstalling this plugin leaves every project file, decision record, and task card intact on disk.

## What's New in `v0.1.3`

- **Full Disclosure of Bundled Scripts & Local State (`v0.1.3`)**: Updated `plugin.json` and both READMEs to clearly distinguish read-only UI pages from the 10 bundled local scripts, including exact `mirasim ui-cli` actions, `--apply` session deletion risks, and every file under `~/.mirasim/`.
- **Bundled `/multi-agent-project` `v0.6.0` Skill (39 Real Files, Zero Symlinks)**: Includes 14 built-in model families, workspace `custom_families` (`handoff_config.json`), large-project archive tiering (`--recent-closed`, `--split-decisions`), and the optional `assets/mirasim/` scripts.
- **Folded Archive & Split Decision Viewer Support**: `viewer.html` and `functions.js` parse `--recent-closed` folded archive summaries in `AGENTS.md` §4 and `任务卡_README.md` (without creating fake task cards) and `--split-decisions` / `--archive-decisions` tables in `§3.5`.
- **Right-Bar Assistant (`app.html`)**:
  - **Card 1 — Project Quickstart**: Pick New Project (Empty Directory / Reference Existing), Existing Project Adoption, or Upgrade to `v0.6.0` to draft a 1-sentence `/multi-agent-project` prompt with Fill Composer (`window.space.ui.fillComposer`) and Copy buttons.
  - **Card 2 — Reviewer Model & Source Selector**: Discover local models and active reviewers, paste-import via a zero-form box, filter by source (Own Account / Magpie / Mira Platform / Enabled Only) and model family, drag-or-reorder the reviewer pool (`#1` default priority), and generate a diff sync command (with a pure-button preset fallback when empty).
  - **2 Collapsed Drawers**: `3 Daily Prompts` (dispatch, cross-family review + rate-limit fallback, close-out cleanup) and `/mu Self-Check & Quick Reference`.
- **Narrow-Pane Layout**: Verified from `280px` to `1280px` with no horizontal overflow or clipped buttons.

## Quickstart

1. **Install in Mira**: Open **Settings -> Plugins -> Mira Plugins**, search for **Multi-Agent Workbench** (`multi-agent-project`), and install (or add `aduhappy/multi-agent-project-plugin` under **Add your own -> Sources**).
2. **Initialize or Configure Reviewers**: Use Card 1 in the right bar to fill a `/multi-agent-project` prompt into your orchestrator chat. Use Card 2 to discover local models or pick cross-family reviewers across your own account, Magpie, or Mira platform quota.
3. **Track Progress**: Open `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md` for health checks, progress bars, archive counts, decision filters, and direct links to `STATUS.md` and native Task Cards.

*(Windows note: Mira `v0.0.928+` fixes the Windows symlink permission error for bundled skills — update and restart Mira and `/multi-agent-project` works without Developer Mode or Administrator rights. On older Mira builds, enable Windows Developer Mode or expand the `/mu` drawer for the self-heal prompt.)*

## Screenshots

| `AGENTS.md` Overview (`v0.6.0` Folded & Split Support) | `任务卡_README.md` Status Filter | Right-Bar Assistant (`v0.1.3`) |
|---|---|---|
| ![AGENTS.md Overview](pro.mira/screenshots/shot-1-agents.png) | ![Task Card Index](pro.mira/screenshots/shot-2-cards.png) | ![Quickstart App](pro.mira/screenshots/shot-3-app.png) |

## Permissions & Security

The **plugin UI pages** and the **bundled local Python scripts** operate in different trust boundaries:

### 1. Plugin UI Pages & Sandboxed Functions (`artifact:read` Only)

- Run completely offline inside Mira's sandbox and request only `artifact:read` to parse the currently opened `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md`.
- No `artifact:write`, no `artifact:handoff`, no `artifact:folder`, no network access, zero `<form>/<input>/<textarea>/<select>` tags in HTML source, and no background daemons, hooks, or MCP servers.
- Clicking **Fill Composer** only calls `window.space.ui.fillComposer` to put draft text into the chat box; it never sends messages or executes commands on its own.

### 2. Bundled Local Python Scripts (Run Outside Mira's Sandbox Only When Invoked)

The bundled skill (`skills/multi-agent-project/assets/`) ships 10 standard-library Python scripts that run on your machine only when you or your orchestrator explicitly execute them:

- **6 Core Project Scripts** (`handoff_lib.py`, `check_handoff.py`, `sync_board.py`, `archive_status.py`, `upgrade.py`, `fingerprint.py`): Read and update only files inside your project directory (Markdown docs, scripts, optional `handoff_config.json`). They never call `mirasim ui-cli` or touch `~/.mirasim/`.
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

The bundled skill under `skills/multi-agent-project/` mirrors [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill) (`v0.6.0`, 39 real files, zero symlinks). Maintainers can refresh it via:

```bash
python scripts/sync_upstream_skill.py
```

## License

[MIT](LICENSE)
