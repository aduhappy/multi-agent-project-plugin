# 多 Agent 协同工作台（Multi-Agent Workbench）

[English](README.md) | 简体中文

这是一个给 **Mira** 用的多 Agent 项目总览插件，随包带上 `/multi-agent-project`（`v0.6.1`）技能（当前插件版本 `v0.1.6`），支持通过 Google Drive 中转联动 Gemini 网页版任务模式。

先把边界说清楚：
- **插件页面本身是只读的**（只申请 `artifact:read`），负责把 `AGENTS.md`、`ROOT_AGENTS.md`、`任务卡_README.md` 渲染成好读的看板，并在右栏帮你拼装发给主控的常用指令。
- **随包附带的 11 个本机 Python 脚本会读写文件、调用本机 CLI**：7 个通用核心脚本操作当前项目目录（其中 `cloud_drop.py` 在显式传入外部同步日期目录或收件箱参数时会读取/搬移对应投递 `.zip` 包并记录台账）；`assets/mirasim/` 里的 4 个可选脚本在你或主控主动调用时，会通过本机 `mirasim ui-cli` 开新窗口、发复核、删或归档子会话，并默认读写 `~/.mirasim/` 下的配置、账本与锁文件。详细行为见下文「权限与安全说明」。

![多 Agent 协同工作台封面](pro.mira/cover.png)

---

## 为什么把项目记忆放回本地 Markdown

多 Agent 协作最常见的问题是上下文被锁在某一个工具的聊天记录里，换个模型或换个客户端就接不上，甚至把前面做好的文件覆盖掉。

本工具的做法很简单：把项目目标、决策记录、任务卡、交接日志和检查脚本都用纯 Markdown 和相对路径存在你自己的项目目录里。

- **随时换工具**：Claude Code、Codex、Antigravity、Cursor、Copilot、DeepSeek 等都能直接读同一套 `AGENTS.md` 和任务卡接着干。
- **插件不代做决策**：建卡、派发新窗口、跨家族复核、收口清子窗仍由你和主控按规矩决定，插件页面只做展示和填词。
- **卸掉插件也能继续用**：所有文档都在本地目录里，用任意纯文本编辑器照样能看能改。

---

## `v0.1.6` 修复与改进

- **模型探测导入外壳与分组解析增强（`app.html`）**：`parseDiscoveredPayload` 现已支持递归展开 `discovered`、`discover`、`result`、`data`、`output`、`payload`、`list`、`reviewers_list`、`enabled_reviewers`、`catalogs`、`agent_catalogs` 等常见包装键（内置防循环与深度 `<= 8` 上限），统一识别 `catalog.grouped_models`、`grouped_models` 与 `models[]` 中的分组 `entries[]`，并支持一次性无损合并多段 `--discover-models --agent <id>` 与 `--list-reviewers` 输出（含 Markdown 标题与多段 JSON 围栏），同时严守全部控制字符、类型、围栏与 `signed-out` 安全校验零放松。
- **Magpie 共享目录跨 Agent 精确去重**：复核助手绑定在非 `minimax` Agent（如 `dsh`）下的 Magpie 模型按精确 ID 对照全局目录直接判定已验证，并原地改挂未绑定的默认占位消除重复条目；同模型多 Agent 并存互不劫持，已下架 Magpie 模型仍标「待核实」，`own` / `platform` 继续严格守精确三元组匹配。
- **完整探测口令升级**：更新右栏「🔍 探测全部模型」口令，要求主控先跑 `manage_reviewers.py --discover-models` 与 `--list-reviewers`，再对已装核心 Agent（`codex`/`claude`/`antigravity`/`dsh`/`minimax` 等）逐一跑 `--discover-models --agent <id>` 并原样输出原始 JSON 代码块（勿改字段名或二次包壳）。

---

## `v0.1.5` 改动与功能

- **右栏新增「☁️ 云盘协同（Gemini 网页版）」卡片（纯按钮零表单，浅色 + OLED 纯黑高对比）**：
  - 提供「**首次绑定**」「**网页版派单**（云端执行 / 云端一审复核，按 `references/gemini_drive_bridge.md` 四项硬格式起草并附网页版技能包导入提示）」「**收包与卸重**（`inbox` 全局扫件 / `apply` 预检合入 / `purge` 收口卸重）」三大场景与一键复制/填入主控。
- **总览页 `viewer.html` 与沙箱函数 `functions.js` 全面对齐 `v0.6.1`**：
  - **`路径锚点` 识别与一键复制**：仅扫描 `AGENTS.md` / `ROOT_AGENTS.md` 首个 H2 前导语区（去围栏与 HTML 注释、过滤占位符），唯一有效值显示 `☁️ 路径锚点：<值>` 一键复制徽章，多锚点冲突时在体检条报 `ANCHOR` 提醒。
  - **`任务卡_README.md` 可选 `运行载体` 列**：按表头列名动态定位（100% 兼容旧 5 列与折叠归档行），校验受控枚举 `本地` / `云端沙箱` / `双端`（非法时报 `CARRIER` 提醒）；仅存在带载体真实卡片时展示载体徽章与筛选，纯 5 列零冗余。
  - **`A003` 体积分级门控**：`AGENTS.md` `<= 15 KB` 通过、`> 15..25 KB` 预警、`> 25 KB` 阻断；`ROOT_AGENTS.md` `<= 25 KB` 通过、`> 25 KB` 预警；`任务卡_README.md` `<= 10 KB` 通过、`> 10 KB` 预警（超 `15 KB` 提示归档旧批）。
- **商店简介防截断适配**：将 `plugin.json` 的 `descriptionZh` 与 `description` 严格压在 `<= 180` 字符内完整收句，避免 Mira 市场详情页在 200 字处硬截断丢失核心亮点与权限披露（完整清单保留在本 README）。
- **随包同步 `/multi-agent-project` `v0.6.1`（41 个实体文件，0 符号链接）**：含 7 个通用核心脚本（新增 `cloud_drop.py` 与 `references/gemini_drive_bridge.md`）、`STATUS.md` 滑窗防膨胀归档与 4 个可选 `assets/mirasim/` 自动化脚本。

### Google Drive + Gemini 网页版 4 步上手

如果你同时在 **Gemini Web（任务模式）** 或其他云端沙箱里通过 Google Drive 与本地 Mira 工作区协作，按以下 4 步即可跑通闭环：

1. **导入网页版洁净技能包**：从上游技能仓 GitHub Release 下载已剥离本机扩展的网页版技能包（**不打包进本 Mira 插件，按需单独下载**），导入 Gemini 网页版：
   - **Release 页面**：[`aduhappy/multi-agent-project-skill` `v0.6.1`](https://github.com/aduhappy/multi-agent-project-skill/releases/tag/v0.6.1)
   - **直接下载**：[`multi-agent-project-gemini-web.zip`](https://github.com/aduhappy/multi-agent-project-skill/releases/download/v0.6.1/multi-agent-project-gemini-web.zip)（32 个纯通用文件，已剔除本机 `assets/mirasim/` 与测试目录）
2. **首次绑定收件箱与路径锚点**：在右栏「☁️ 云盘协同（Gemini 网页版）」点 **首次绑定 → 填入主控**，让本地主控自动探测本机 Google Drive 同步盘（不硬编码路径），协助设置 `MAP_CLOUD_INBOX` 或写入 `handoff_config.json` 的 `cloud_inbox_dir`，补齐 `AGENTS.md` `路径锚点` 并跑 `cloud_drop.py inbox` 只读验通。
3. **网页版派单（执行 / 一审复核）**：切到 **网页版派单**，按需选 **云端执行** 或 **云端一审复核** 填入主控，按四项硬格式生成提示词（`@multi-agent-project ` 开头、含 `路径锚点` 与云盘相对路径、仅投新增文本包至 `_云端投递/<项目>/<YYYY-MM-DD>/`、底部自动吐出下一棒可复制提示词且一审词不剧透结论）。
4. **本地收包合入与收口卸重**：切到 **收包与卸重**，先跑 **全局扫件 (`inbox`)** 查看待合入包，再用 **合入回传包 (`apply`)** 引导主控先 `status --drop "<日期目录>"` 预检、再 `apply --drop "<日期目录>"` 合入（搬入 `_已合入/`、写 `applied_ledger.jsonl` 并清日期空目录），随后由主控另跑完整的 `check_handoff.py` 校验；任务卡收口后用 **收口卸重 (`purge`)** 预览并确认清理旧包（永久保留防重放台账）。

---

## 三步上手

1. **安装插件**：在 Mira 打开 **设置 → 插件 → Mira 插件**，搜索 **多 Agent 协同工作台（`multi-agent-project`）** 安装（或在 **添加自定义 → 来源** 填入 `aduhappy/multi-agent-project-plugin`）。
2. **建骨架、绑云盘或选复核模型**：在右栏卡片 1 选好起步场景填入主控；用卡片 2 绑定并驱动 Google Drive + Gemini 网页版双向协同；用卡片 3 探测或点选自己账号 / Magpie / Mira 官方里的异家族复核模型。
3. **打开总览文件看进度**：直接点开 `AGENTS.md`、`ROOT_AGENTS.md` 或 `任务卡_README.md` 查看路径锚点、分级体检项、进度、归档计数、可选运行载体筛选和决策表，点击链接跳转到原生 `STATUS.md` 或具体任务卡。

### Windows 敲 `/mu` 弹不出 `/multi-agent-project` 怎么办

- **推荐直接更新 Mira**：Mira 从 `v0.0.928` 起已修复 Windows 随包技能的权限问题，更新并重启 Mira 后，**不用开「开发人员模式」也不用管理员权限**即可直接用。
- **旧版 Mira 兜底**：如果还在旧版 Mira，可先在插件详情里确认勾选了当前 Agent，或在「Windows 设置 → 系统 → 开发者选项」打开开发人员模式后重启；也可以展开右栏「⚡ `/mu` 自检与速查」复制补装词让主控从本地缓存目录补齐。

---

## 核心功能一览

| 模块 | 匹配入口 | 说明 |
|---|---|---|
| **项目总览查看器** | `AGENTS.md` / `ROOT_AGENTS.md` / `任务卡_README.md` | **AGENTS.md**：顶部路径锚点一键复制、分级体检条（`H004/H008/A001/A003/A013/A014/ANCHOR`）与源码切换（`Mod+Shift+M`）、进度条、TL;DR 阻塞提醒、兼容折叠归档的 §4 看板、可筛选和分卷查看的 §3.5 决策表、§3 快照与 §5 铁律。<br>**ROOT_AGENTS.md**：多线课题导航表与路径锚点复制，一键跳各线入口。<br>**任务卡_README.md**：状态统计、折叠归档行支持、可选运行载体徽章与筛选、复制指令与跳转原任务卡。 |
| **总览体检动作** | 三类文件顶部动作条 | **项目总览统计与体检（`summarizeOverview`）**：在沙箱内统计任务完成率、路径锚点、运行载体、阻塞项和分级体检结果，不改文件。 |
| **右栏协同助手** | Mira 右侧应用栏 | 3 张交互卡（项目起步 + ☁️ 云盘协同（Gemini 网页版）+ 复核模型与来源选配）+ 2 个折叠抽屉（日常 3 句、`/mu` 排查），支持一键填入主控输入框。 |
| **内置技能** | 对话 `/` 菜单 | 随包安装 `/multi-agent-project` `v0.6.1`（41 个实体文件），含逐题对齐协议、模板、7 个通用核心脚本（含云盘单包协同）与 4 个可选 Mirasim 脚本。 |

---

## 权限与安全说明

请把「**插件 UI 页面**」和「**随包本机 Python 脚本**」分开看，两者的运行环境与权限边界不同：

### 1. 插件 UI 页面与沙箱函数（仅申请 `artifact:read`）

- 只在 Mira 沙箱内离线运行，仅申请 `artifact:read` 读取当前打开的 `AGENTS.md`、`ROOT_AGENTS.md` 或 `任务卡_README.md`。
- 不申请 `artifact:write`、`artifact:handoff` 或 `artifact:folder`，不联网（页面零 `http(s)://` 外链），源码零 `<form>/<input>/<textarea>/<select>` 标签，也不启动后台常驻进程、Hook 或 MCP 服务。
- 点击「填入主控」仅调用 `window.space.ui.fillComposer` 把提示词填进输入框，**不会替你发送**，也不会自动执行任何命令。

### 2. 随包本机 Python 脚本（在你或主控显式运行时于本机执行）

随包 `skills/multi-agent-project/assets/` 内含 11 个 Python 标准库脚本，位于 Mira 沙箱之外，仅在你或主控明确运行时执行：

- **7 个通用核心脚本**（`handoff_lib.py`、`check_handoff.py`、`sync_board.py`、`archive_status.py`、`upgrade.py`、`fingerprint.py`、`cloud_drop.py`）：均不调用 `mirasim ui-cli`，不碰 `~/.mirasim/`。
  - 前 6 个脚本只读写当前项目目录里的 Markdown 文档、脚本和可选 `handoff_config.json`。
  - **`cloud_drop.py`**（`v0.6.1` 新增）：用于将云端沙箱打包的 `.zip` 投递包合入本地工作区。默认读取项目内 `文档/_云端投递/`；当你显式传入 `--drop <外部日期目录>`（或 `inbox` 使用 `--inbox` / 环境变量 `MAP_CLOUD_INBOX` / `handoff_config.json` 中的 `cloud_inbox_dir`）时会读取对应同步目录。`apply` 检测到基线或并发冲突即停止写盘；落盘与同步复检后默认将已合入的原 `.zip` 搬进项目 `<cloud_drop_dir>/_已合入/`（可用 `--keep-zip` / `--no-archive` 跳过）并写入 `applied_ledger.jsonl` 防重放，搬空外部 `YYYY-MM-DD` 日期目录后自动删除该空日期目录；`purge` 默认只读预览，仅显式加 `--apply` 时清理已收口/作废卡的归档旧包并永久保留台账。
- **4 个可选 Mirasim 自动化脚本**（`assets/mirasim/`，不部署就完全不运行）：
  - **`dispatch_executor.py`**：调用本机 `mirasim ui-cli` 启动新的智能体会话窗口；支持 `--swarm` 启用原生 Swarm，以及在用户预先授权轮次或截止时间（`--max-rework-rounds` / `--rework-until`）后通过 `--auto-rework` 自动开干净返修新窗。首派强制走两阶段确认（`--dry-run` 生成 `nonce` → 用户确认后 `--confirm-nonce` 执行）。
  - **`trigger_review.py`**：调用本机 `mirasim ui-cli`（或在 `--mode mcp-lock` 下输出受锁参数给主控）启动新的跨家族复核窗口或频道线程，支持限流切备用源（`--fallback-source`）、换复核助手（`--next-reviewer`）和零上下文复验（`--reverify`）。
  - **`manage_reviewers.py`**：`--discover-models` 只读查看本机 `magpie-catalog.json` 和 `mirasim ui-cli` 模型/助手列表；只有在明确传 `--add-*` / `--remove-*` 或 `--sync-handoff-config <工作区>` 时才写配置文件或向目标工作区 `handoff_config.json` 同步自定义家族。
  - **`manage_sessions.py`**：用于任务卡正式收口后清理该工作区的派生子会话。它会读取 `~/.mirasim/` 下的派发与复核账本，并调用本机 `mirasim ui-cli` 列出与检查子会话。**默认运行为只读预览（`--dry-run`），不改动任何会话**；**只有在显式加上 `--apply` 时，才会调用 `mirasim ui-cli session delete`（可配 `--purge-native`）永久删除或 `session archive` 归档匹配的终态派生子会话**（删除操作不可逆，请先看清预览清单；脚本内置防误删保护，拒删无 `spawnedFrom` 的顶层会话、当前会话、在办卡会话和带 git worktree 的会话）。

### 3. 可选脚本默认读写的 `~/.mirasim/` 文件说明

以下文件仅在运行 `assets/mirasim/` 下的可选脚本时使用，均可通过显式 CLI 参数（如 `--state-dir`、`--dispatch-ledger`、`--review-ledger`、`--config`、`--catalog-path`、`--state`）改到指定目录或工作区内路径：

| 默认路径 | 读写方 | 用途 |
|---|---|---|
| `~/.mirasim/review-assistants.json` | `manage_reviewers.py` 读写；`trigger_review.py` 只读 | 存放复核助手映射、自定义家族和主/备用模型来源（可用 `--config` 指定其他路径） |
| `~/.mirasim/magpie-catalog.json` | `manage_reviewers.py --discover-models` 只读 | 探测本机可用的 Magpie 模型目录（可用 `--catalog-path` 指定） |
| `~/.mirasim/executor-dispatcher-state.json`（及 `.lock`） | `dispatch_executor.py` 读写；`manage_sessions.py` 只读 | 记录执行派发台账、返修链与授权预算（可用 `--state-dir` / `--state` / `--dispatch-ledger` 指定） |
| `~/.mirasim/review-trigger-state.json`（及 `.lock`） | `trigger_review.py` 读写；`manage_sessions.py` 只读 | 记录独立复核派发台账与会话绑定（可用 `--state-dir` / `--state` / `--review-ledger` 指定） |
| `~/.mirasim/dispatch-confirmations/<nonce>.json` | `dispatch_executor.py` 读写 | 保存 `--dry-run` 生成的一次性确认令牌（`nonce`），核销即失效 |
| `~/.mirasim/locks/` | `dispatch_executor.py`、`trigger_review.py` 读写 | 存放防并发重入的 `O_EXCL` 锁文件（如 `review_<fp>.lock` 与卡级锁） |
| `~/.mirasim/hmac.key` | `dispatch_executor.py` 自动生成并读取 | 本地随机 256-bit 密钥，用于给确认令牌契约做 HMAC 签名防篡改 |

---

## 截图预览

| `AGENTS.md` 总览页（`v0.1.5` 锚点与分级体检） | `任务卡_README.md` 状态与载体筛选 | 右栏协同助手（`v0.1.5` 云盘协同与纯黑适配） |
|---|---|---|
| ![AGENTS 总览](pro.mira/screenshots/shot-1-agents.png) | ![任务卡索引](pro.mira/screenshots/shot-2-cards.png) | ![右栏助手](pro.mira/screenshots/shot-3-app.png) |

---

## 开源协议

[MIT](LICENSE)（上游技能本体见 [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill)）
