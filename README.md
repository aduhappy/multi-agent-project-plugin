# Multi-Agent Workbench (`multi-agent-project`)

English | [简体中文](README.zh-CN.md)

A **Mira Plugin** that turns plain-Markdown multi-agent project coordination (`AGENTS.md`, `STATUS.md`, Task Cards `T*_*.md`, and `任务卡_README.md`) into an interactive visual workbench — complete with a live Cross-Family Review Gate checker, H/A compliance inspector, one-click zero-context cold-read review handoff, right-bar quickstart & card generator app, and the bundled `/multi-agent-project` skill.

![Multi-Agent Workbench Cover](pro.mira/cover.png)

## What You Get in One Install

1. **Visual Multi-Agent Document Viewer** (`AGENTS.md`, `ROOT_AGENTS.md`, `STATUS.md`, `T*_*.md`, `任务卡_README.md`)
   - **`AGENTS.md`**: TL;DR status strip, completion KPIs, filterable `§3.5` Decision Registry (`ACTIVE` / `SUPERSEDED`), `§4` Kanban cards, `§5` iron rules, and one-click file jumps.
   - **Task Cards (`T*_*.md`)**: Status badge, live Cross-Family Mutual-Exclusion banner, executor/reviewer provenance cards, highlighted `🔒` locked criteria, and one-click copyable dual prompts (`📋` Executor + `📋` Independent Reviewer).
   - **`STATUS.md`**: Handoff timeline with 4-section completeness badges and `≤ 800`-character budget warnings.
2. **Synchronized Handoff & Gate Inspector Panel**
   - Runs real-time compliance checks (`H004`, `H005`, `H008`, `A001`, `A003`, `A005`, `A006`, `A011`, `A013`, `A014`, `A017`) in Mira's sandbox without running local binaries.
   - Enforces cross-family mutual exclusion (`Google`, `Anthropic`, `OpenAI`, `DeepSeek`, `GLM`, `Moonshot`, `Alibaba`, `Cognition`, etc.) and hard-blocks `UNKNOWN` or overlapping model families.
3. **One-Click Action Bar**
   - **Run Compliance Audit** & **Check Cross-Family Gate** via sandboxed `pro.mira/functions.js`.
   - **Dispatch Executor (New Session)** and **Cold-Read Independent Review (New Session)** via native `artifact:handoff` (`to: "new"`).
4. **Right-Bar Workbench App**
   - 3-Step Quickstart with copyable `/multi-agent-project` slash prompts, a live Gate & Compliance Sandbox, and an interactive Task Card Markdown generator.
5. **Bundled `/multi-agent-project` Skill**
   - Installs the complete cross-tool skill (`skills/multi-agent-project/`) with templates, Grill interactive alignment protocol, and zero-dependency Python verification scripts.

## 3-Step Quickstart

1. **Install the Plugin in Mira**: Open **Settings → Plugins → Mira Plugins**, search for **Multi-Agent Workbench** (`multi-agent-project`), and click **Install** (or add `aduhappy/multi-agent-project-plugin` under **Add your own → Sources** before market approval).
2. **Initialize Your Project Skeleton**: In any workspace chat, run `/multi-agent-project` to generate `AGENTS.md`, `STATUS.md`, `文档/协作规矩.md`, Task Cards, and `scripts/` via guided alignment.
3. **Track, Audit & Trigger Cold-Read Review**: Open `AGENTS.md` or any `T*_*.md` card to inspect decisions, check the green Cross-Family Gate light, and click **Cold-Read Independent Review (New Session)** to launch a clean cross-family reviewer session.

## Permissions & Security

This plugin runs strictly inside Mira's sandbox with **minimal permissions**:

- `artifact:read`: Read the currently opened Markdown coordination file to render the viewer and run compliance checks.
- `artifact:handoff`: Send the opened `AGENTS.md` or Task Card to a new or source Mira session only when you explicitly click a handoff button.
- **No network access (`net: []`)**, **no file writes (`artifact:write` not requested)**, and **no local background daemons or MCP processes**.

## Upstream Skill Sync

The bundled skill under `skills/multi-agent-project/` mirrors [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill) as real files (no symlinks). Maintainers can refresh it via:

```bash
python scripts/sync_upstream_skill.py
```

## License

[MIT](LICENSE)
