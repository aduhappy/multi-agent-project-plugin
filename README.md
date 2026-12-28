# Multi-Agent Workbench (`multi-agent-project`)

English | [简体中文](README.zh-CN.md)

A **read-only Mira Plugin** (`v0.1.2`, bundling `/multi-agent-project` `v0.6.0`) for cross-agent Markdown project coordination. It keeps dispatch, session cleanup, and cross-family review under your orchestrator's unified control while giving you a clean visual overview of `AGENTS.md`, `ROOT_AGENTS.md`, and `任务卡_README.md`, a streamlined 2-card right-bar assistant with a pure-button 3-source reviewer model selector, and the bundled `v0.6.0` skill — requesting only `artifact:read`.

![Multi-Agent Workbench Cover](pro.mira/cover.png)

## Design Philosophy: Local-First, Agent-Agnostic

Most multi-agent setups trap your project context inside one vendor's chat history or proprietary cloud memory — the moment you switch models or tools, the next agent loses context or overwrites prior work.

Our philosophy is the opposite: **keep everything about a project in plain local Markdown inside your own repository** (`AGENTS.md`, `STATUS.md`, `文档/协作规矩.md`, self-contained Task Cards, and zero-dependency standard-library scripts). Because the source of truth lives on disk rather than inside any single AI client:

- **Zero agent or platform lock-in**: Freely switch and hand off across Claude Code, Codex, Antigravity, Cursor, Copilot, DeepSeek, or any future CLI/IDE agent without losing context.
- **Orchestrator-first & non-intrusive**: Your orchestrator owns planning, confirmation-gated dispatch, cross-family review, and closing; this plugin stays strictly read-only (`artifact:read`).
- **Your project outlives the plugin**: Even if you uninstall this plugin or open the repo on another machine with a plain text editor, 100% of your project structure, decision registry, and task history remain intact.

## What's New in `v0.1.2` (Zero New Permissions)

- **Bundled Upstream Skill `v0.6.0` (39 Real Files, Zero Symlinks)**: Synced with `aduhappy/multi-agent-project-skill` `v0.6.0`, including 14 built-in model families plus workspace `custom_families` (`handoff_config.json`), hundred-card archive layering (`--recent-closed`, `--split-decisions`), and the full `assets/mirasim/` toolchain (`dispatch_executor.py`, `trigger_review.py`, `manage_reviewers.py`, `manage_sessions.py`).
- **Full `v0.6.0` Viewer Compatibility (Folded Archives & Split Decision Registries)**: `viewer.html` and `functions.js` natively parse `--recent-closed` folded archive summary lines in `AGENTS.md` §4 and folded archive summary rows in `任务卡_README.md` (passing `H008` even when 100% of closed cards are folded, without creating fake cards), as well as `--split-decisions` / `--archive-decisions` volume tables in `§3.5` (passing `A001` and `A013` with accurate active/total counts and zero false ID warnings).
- **Streamlined 2-Card + 2-Drawer Right-Bar Assistant (`app.html`)**:
  - **Card 1 — Project Quickstart**: Compact 3-way scenario chips (New Project with Empty Directory / Reference Existing toggle, Existing Project Adoption, Upgrade to `v0.6.0`) generating 1 crisp sentence with one-click Fill Composer and Copy buttons.
  - **Card 2 — Reviewer Model & Source Selector**: Supports one-click "Discover All Models" (local models + configured reviewers) -> zero-form visible paste box import (zero `<form>/<input>/<textarea>/<select>` tags) -> **multi-select source reveal** (Own Account / Magpie / Mira Platform / Enabled Only) + **family filter chips** + **drag-and-drop / `↑↓` sortable reviewer pool** (`#1` default priority, clear Enabled/Removing/Adding badges, diff sync prompt); also keeps a pure `<button>` preset matrix when empty, and every prompt supports `window.space.ui.fillComposer` direct fill with clipboard fallback.
  - **2 Default-Collapsed Drawers**: `3 Daily Prompts` (split & dry-run dispatch, cross-family review with rate-limit fallback, close-out session cleanup & archive) and `/mu Self-Check & Quick Reference` (skill self-heal prompt, Windows Developer Mode note, 4-role matrix, and status flow).
- **Narrow-Pane Zero Clipping**: Responsive layout verified from `280px` to `1280px` (`280px` / `320px` / `360px` / `1280px`) with zero horizontal overflow and zero left/right edge clipping on every card, chip, button, and code block.

## What You Get in One Install

1. **Read-Only Project Overview Viewer** (`AGENTS.md`, `ROOT_AGENTS.md`, `任务卡_README.md`)
   - **`AGENTS.md`**: Collapsible header health badge (`H004`, `H008`, `A001`, `A003`, `A013`, `A014`) with a copyable fix prompt on warnings/failures and raw Markdown toggle (`Mod+Shift+M`), task totals & completion progress bar, TL;DR strip with prominent blocker alerts, `§4` Kanban cards (including `v0.6.0` folded archive summary notices) with quick-jump links (`STATUS.md`, `文档/任务卡_README.md`, `文档/协作规矩.md`) and status-aware copyable prompts, filterable or split `§3.5` Decision Registry (`ALL` / `ACTIVE` / `SUPERSEDED`), plus `§3` milestones and `§5` iron rules.
   - **`ROOT_AGENTS.md`**: Multi-line project summary and line directory table with one-click jumps to each line's `AGENTS.md`, `STATUS.md`, and task card index.
   - **`任务卡_README.md`**: Top KPI summary, status distribution chips, progress bar, `v0.6.0` folded archive summary support, interactive status filters (All / Open / Waiting Review / Closed), read-only copyable prompts on actionable cards, and direct links to open native Task Card Markdown files.
   - Native files such as `STATUS.md` and `T*_*.md` stay untouched in Mira's native editor so orchestration workflows remain clean and unobstructed.
2. **One-Click Read-Only Summary Action**
   - **Project Overview & Health** (`summarizeOverview` in `pro.mira/functions.js`) computes live task counts (including folded archives), blocker presence, and compliance check results directly inside Mira's sandbox.
3. **Streamlined Right-Bar Assistant (`app.html`)**
   - 2 compact interactive cards (`Project Quickstart` + `Reviewer Model & Source Selector` with one-click initial toolchain deployment prompt) and 2 default-collapsed drawers (`3 Daily Prompts` + `/mu Self-Check & Quick Reference`).
4. **Bundled `/multi-agent-project` `v0.6.0` Skill (39 Files)**
   - Installs the complete upstream skill (`skills/multi-agent-project/`) with the Grill interactive alignment protocol, templates, Mira extension scripts (`assets/mirasim/`), and zero-dependency Python verification tools.

## 3-Step Quickstart

1. **Install the Plugin in Mira**: Open **Settings -> Plugins -> Mira Plugins**, search for **Multi-Agent Workbench** (`multi-agent-project`), and click **Install** (or add `aduhappy/multi-agent-project-plugin` under **Add your own -> Sources**).
2. **Initialize or Upgrade & Configure Cross-Family Reviewers**: Pick your scenario in Card 1 (**Project Quickstart**) and fill or copy the 1-sentence `/multi-agent-project` prompt into your orchestrator chat (if `/mu` does not appear on Windows, expand the bottom `/mu` drawer to use the repair prompt or enable Windows Developer Mode). Then use Card 2 (**Reviewer Model & Source Selector**) to discover and import local models for multi-select picking, bind a primary reviewer, or add a fallback model for rate-limit failover across Mira platform quota, your own account, or Magpie.
3. **Monitor Progress Read-Only**: Open `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md` to inspect project health, folded archive counts, split or inline decision registries, and actionable Task Cards with direct jumps to native Markdown files.

## Screenshots

| `AGENTS.md` Overview (`v0.6.0` Folded & Split Support) | `任务卡_README.md` Status Filter | Streamlined Right-Bar Assistant (`v0.1.2`) |
|---|---|---|
| ![AGENTS.md Overview](pro.mira/screenshots/shot-1-agents.png) | ![Task Card Index](pro.mira/screenshots/shot-2-cards.png) | ![Quickstart App](pro.mira/screenshots/shot-3-app.png) |

## Permissions & Security

This plugin runs strictly offline inside Mira's sandbox with **minimal read-only permissions**:

- `artifact:read`: Read the currently opened `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md` file to render the overview dashboard and compute health summaries.
- **No `artifact:handoff`**, **no `artifact:write`**, **no `artifact:folder`**, **no network access (`net: []`)**, **zero `<form>/<input>/<textarea>/<select>` elements**, and **no background daemons, hooks, or MCP servers**.

## Upstream Skill Sync

The bundled skill under `skills/multi-agent-project/` mirrors [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill) (`v0.6.0`, 39 real files, zero symlinks). Maintainers can refresh it via:

```bash
python scripts/sync_upstream_skill.py
```

## License

[MIT](LICENSE)
