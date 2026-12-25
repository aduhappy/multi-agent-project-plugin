# Multi-Agent Workbench (`multi-agent-project`)

English | [简体中文](README.zh-CN.md)

A **read-only Mira Plugin** (`v0.1.1`) for cross-agent Markdown project coordination. It keeps dispatch and cross-family review under your orchestrator's unified control while giving you a clean visual overview of `AGENTS.md`, `ROOT_AGENTS.md`, and `任务卡_README.md`, a self-healing right-bar Quickstart Assistant, and the bundled `/multi-agent-project` skill — requesting only `artifact:read`.

![Multi-Agent Workbench Cover](pro.mira/cover.png)

## Design Philosophy: Local-First, Agent-Agnostic

Most multi-agent setups trap your project context inside one vendor's chat history or proprietary cloud memory — the moment you switch models or tools, the next agent loses context or overwrites prior work.

Our philosophy is the opposite: **keep everything about a project in plain local Markdown inside your own repository** (`AGENTS.md`, `STATUS.md`, `文档/协作规矩.md`, self-contained Task Cards, and zero-dependency standard-library scripts). Because the source of truth lives on disk rather than inside any single AI client:

- **Zero agent or platform lock-in**: Freely switch and hand off across Claude Code, Codex, Antigravity, Cursor, Copilot, DeepSeek, or any future CLI/IDE agent without losing context.
- **Orchestrator-first & non-intrusive**: Your orchestrator owns planning, confirmation-gated dispatch, cross-family review, and closing; this plugin stays strictly read-only (`artifact:read`).
- **Your project outlives the plugin**: Even if you uninstall this plugin or open the repo on another machine with a plain text editor, 100% of your project structure, decision registry, and task history remain intact.

## What's New in `v0.1.1` (Zero New Permissions)

- **Step-0 Skill Readiness Self-Check (Windows `/mu` Troubleshooting)**: Collapsible top card in `app.html` helps new users verify `/mu` -> `/multi-agent-project`, copy a one-click skill repair prompt (preferring local cache `~/.mirasim/plugins/cache/` with `aduhappy/multi-agent-project-skill` fallback), and check Windows Developer Mode or Mira agent hosting.
- **4 Self-Healing Starter Prompts + Mira Dry-Run Preview Setup**: Added a 4th scenario (creating a new project in an empty directory while referencing an older project read-only). Every starter prompt and the Mira auto-dispatch/review preview (`--dry-run`) setup prompt now includes local cache + GitHub repository fallback instructions so initialization never stalls even if `/multi-agent-project` fails to trigger.
- **Collapsible Daily High-Frequency Prompts**: 4 one-click copyable prompts for daily execution after skeleton setup (split next card & dry-run preview dispatch, trigger cross-family review or export review prompt, flush context before opening a new window, and resume in a fresh window).
- **Read-Only Actionable Copy Buttons in `viewer.html`**: When health checks report `fail` or `warn`, the health drawer offers a read-only **Copy Fix Prompt** button listing abnormal check codes and document name; `AGENTS.md` Kanban cards and `任务卡_README.md` rows display a minimal read-only **Copy Prompt** button exclusively on actionable statuses (Ready / Waiting Review / Returned), keeping closed cards clean with zero disk writes and zero handoff calls.

## What You Get in One Install

1. **Read-Only Project Overview Viewer** (`AGENTS.md`, `ROOT_AGENTS.md`, `任务卡_README.md`)
   - **`AGENTS.md`**: Collapsible header health badge (`H004`, `H008`, `A001`, `A003`, `A013`, `A014`) with a copyable fix prompt on warnings/failures and raw Markdown toggle (`Mod+Shift+M`), task totals & completion progress bar, TL;DR strip with prominent blocker alerts, `§4` Kanban cards with quick-jump links (`STATUS.md`, `文档/任务卡_README.md`, `文档/协作规矩.md`) and status-aware copyable prompts, filterable `§3.5` Decision Registry (`ALL` / `ACTIVE` / `SUPERSEDED`), plus `§3` milestones and `§5` iron rules.
   - **`ROOT_AGENTS.md`**: Multi-line project summary and line directory table with one-click jumps to each line's `AGENTS.md`, `STATUS.md`, and task card index.
   - **`任务卡_README.md`**: Top KPI summary, status distribution chips, progress bar, interactive status filters (All / Open / Waiting Review / Closed), read-only copyable prompts on actionable cards, and direct links to open native Task Card Markdown files.
   - Native files such as `STATUS.md` and `T*_*.md` stay untouched in Mira's native editor so orchestration workflows remain clean and unobstructed.
2. **One-Click Read-Only Summary Action**
   - **Project Overview & Health** (`summarizeOverview` in `pro.mira/functions.js`) computes live task counts, blocker presence, and compliance check results directly inside Mira's sandbox.
3. **Right-Bar Quickstart Assistant (`app.html`)**
   - Collapsible Step-0 `/mu` readiness check & repair prompt for Windows/new users.
   - Four self-healing copyable `/multi-agent-project` starter prompts (empty repo Grill alignment, empty repo referencing an existing project read-only, lossless audit & fill for existing repos, and read-only `upgrade.py` upgrade preview).
   - One-click self-healing setup prompt guiding your orchestrator to configure Mira's confirmation-gated `dispatch_executor.py` and three-track cross-family `trigger_review.py` scripts cleanly without overwriting existing assistants (verified with a `--dry-run` preview).
   - Collapsible 4 daily workflow prompts, compact 4-role responsibility matrix (Human / Orchestrator / Executor / Reviewer), and canonical Task Card status flow reference.
4. **Bundled `/multi-agent-project` Skill**
   - Installs the complete upstream skill (`skills/multi-agent-project/`) with the Grill interactive alignment protocol, templates, Mira extension scripts (`assets/mirasim/`), and zero-dependency Python verification tools.

## 3-Step Quickstart

1. **Install the Plugin in Mira**: Open **Settings -> Plugins -> Mira Plugins**, search for **Multi-Agent Workbench** (`multi-agent-project`), and click **Install** (or add `aduhappy/multi-agent-project-plugin` under **Add your own -> Sources**).
2. **Verify `/mu` & Initialize Your Skeleton**: Type `/mu` in chat to verify `/multi-agent-project` appears (if not on Windows, expand **Step 0** in the right-bar **Multi-Agent Quickstart** app to copy the one-click repair prompt or enable Windows Developer Mode). Then copy one of the 4 self-healing starter prompts into your orchestrator chat (and optionally copy the Mira auto-dispatch/review setup prompt).
3. **Monitor Progress Read-Only**: Open `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md` to inspect project health, filter decisions or open Task Cards, copy read-only fix or workflow prompts as needed, and jump straight to native Markdown files.

## Screenshots

| `AGENTS.md` Overview & Collapsible Health Checks | `任务卡_README.md` Status Filter | `ROOT_AGENTS.md` & Right-Bar Quickstart App |
|---|---|---|
| ![AGENTS.md Overview](pro.mira/screenshots/shot-1-agents.png) | ![Task Card Index](pro.mira/screenshots/shot-2-cards.png) | ![Quickstart App](pro.mira/screenshots/shot-3-app.png) |

## Permissions & Security

This plugin runs strictly offline inside Mira's sandbox with **minimal read-only permissions**:

- `artifact:read`: Read the currently opened `AGENTS.md`, `ROOT_AGENTS.md`, or `任务卡_README.md` file to render the overview dashboard and compute health summaries.
- **No `artifact:handoff`**, **no `artifact:write`**, **no `artifact:folder`**, **no network access (`net: []`)**, and **no background daemons, hooks, or MCP servers**.

## Upstream Skill Sync

The bundled skill under `skills/multi-agent-project/` mirrors [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill) as real files (zero symlinks). Maintainers can refresh it via:

```bash
python scripts/sync_upstream_skill.py
```

## License

[MIT](LICENSE)
