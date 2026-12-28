# 多 Agent 协同工作台（Multi-Agent Workbench）

[English](README.md) | 简体中文

这是一个给 **Mira** 用的多 Agent 项目总览插件，随包带上 `/multi-agent-project`（`v0.6.0`）技能（当前插件版本 `v0.1.3`）。

先把边界说清楚：
- **插件页面本身是只读的**（只申请 `artifact:read`），负责把 `AGENTS.md`、`ROOT_AGENTS.md`、`任务卡_README.md` 渲染成好读的看板，并在右栏帮你拼装发给主控的常用指令。
- **随包附带的本机 Python 脚本会读写文件、调用本机 CLI**：通用校验脚本只操作当前项目目录；`assets/mirasim/` 里的 4 个可选脚本在你或主控主动调用时，会通过本机 `mirasim ui-cli` 开新窗口、发复核、删或归档子会话，并默认读写 `~/.mirasim/` 下的配置、账本与锁文件。详细行为见下文「权限与安全说明」。

![多 Agent 协同工作台封面](pro.mira/cover.png)

---

## 为什么把项目记忆放回本地 Markdown

多 Agent 协作最常见的问题是上下文被锁在某一个工具的聊天记录里，换个模型或换个客户端就接不上，甚至把前面做好的文件覆盖掉。

本工具的做法很简单：把项目目标、决策记录、任务卡、交接日志和检查脚本都用纯 Markdown 和相对路径存在你自己的项目目录里。

- **随时换工具**：Claude Code、Codex、Antigravity、Cursor、Copilot、DeepSeek 等都能直接读同一套 `AGENTS.md` 和任务卡接着干。
- **插件不代做决策**：建卡、派发新窗口、跨家族复核、收口清子窗仍由你和主控按规矩决定，插件页面只做展示和填词。
- **卸掉插件也能继续用**：所有文档都在本地目录里，用任意纯文本编辑器照样能看能改。

---

## `v0.1.3` 改动与功能

- **补全权限与随包脚本透明说明（`v0.1.3`）**：在 `plugin.json` 和中英文 README 里把随包 10 个本机脚本（尤其是 `assets/mirasim/` 4 个可选脚本）的行为、本机 `mirasim ui-cli` 调用、`--apply` 清理风险以及 `~/.mirasim/` 下的文件用途一次写清。
- **随包同步 `/multi-agent-project` `v0.6.0`（39 个实体文件，0 符号链接）**：包含 14 个内置模型家族、工作区自定义家族 `custom_families`（`handoff_config.json`）、百卡级归档分层（`--recent-closed` / `--split-decisions`）和可选的 `assets/mirasim/` 自动化脚本。
- **总览页支持折叠归档与分卷决策表**：`viewer.html` 与 `functions.js` 能直接解析 `AGENTS.md` §4 和 `任务卡_README.md` 里的 `--recent-closed` 折叠汇总行（不会把汇总行算成假任务卡），也支持 `§3.5` 的 `--split-decisions` 分卷索引与 `--archive-decisions` 归档表。
- **右栏助手（2 张主卡 + 2 个折叠抽屉）**：
  - **卡片 1「🚀 项目起步」**：按「新建项目（空白目录 / 参考老项目）」「老项目接入」「升级到 v0.6.0」生成 1 句启动词，支持一键填入主控输入框（`window.space.ui.fillComposer`）或复制。
  - **卡片 2「🎯 复核模型与来源」**：支持先让主控探测本机可用模型和已启用复核助手，粘贴导入后按来源（自己账号 / Magpie / Mira 官方 / 仅已启用）和模型家族筛选，再把选中的模型放进可拖拽排序的复核池生成差异同步指令；不导入时也能直接用预设按钮。
  - **2 个默认折叠抽屉**：「💬 日常 3 句」（拆卡派发、跨家族复核与切备用模型、收口清理子会话）和「⚡ `/mu` 自检与速查」（`/mu` 排查补装、四角色分工与状态流转）。
- **窄屏适配**：已在 `280px` 到 `1280px` 视口下验证，右栏窄窗下不出现横向溢出或按钮裁切。

---

## 三步上手

1. **安装插件**：在 Mira 打开 **设置 → 插件 → Mira 插件**，搜索 **多 Agent 协同工作台（`multi-agent-project`）** 安装（或在 **添加自定义 → 来源** 填入 `aduhappy/multi-agent-project-plugin`）。
2. **建骨架并选复核模型**：在右栏卡片 1 选好场景，点「填入主控」发给主控；再用卡片 2 探测或点选自己账号 / Magpie / Mira 官方里的异家族复核模型，按需把配置写进 `review-assistants.json`。
3. **打开总览文件看进度**：直接点开 `AGENTS.md`、`ROOT_AGENTS.md` 或 `任务卡_README.md` 查看体检项、进度、归档计数和决策表，点击链接跳转到原生 `STATUS.md` 或具体任务卡。

### Windows 敲 `/mu` 弹不出 `/multi-agent-project` 怎么办

- **推荐直接更新 Mira**：Mira 从 `v0.0.928` 起已修复 Windows 随包技能的权限问题，更新并重启 Mira 后，**不用开「开发人员模式」也不用管理员权限**即可直接用。
- **旧版 Mira 兜底**：如果还在旧版 Mira，可先在插件详情里确认勾选了当前 Agent，或在「Windows 设置 → 系统 → 开发者选项」打开开发人员模式后重启；也可以展开右栏「⚡ `/mu` 自检与速查」复制补装词让主控从本地缓存目录补齐。

---

## 核心功能一览

| 模块 | 匹配入口 | 说明 |
|---|---|---|
| **项目总览查看器** | `AGENTS.md` / `ROOT_AGENTS.md` / `任务卡_README.md` | **AGENTS.md**：顶部体检条（`H004/H008/A001/A003/A013/A014`）与源码切换（`Mod+Shift+M`）、进度条、TL;DR 阻塞提醒、兼容折叠归档的 §4 看板、可筛选和分卷查看的 §3.5 决策表、§3 快照与 §5 铁律。<br>**ROOT_AGENTS.md**：多线课题导航表，一键跳各线入口。<br>**任务卡_README.md**：状态统计、折叠归档行支持、按状态筛选、复制指令与跳转原任务卡。 |
| **总览体检动作** | 三类文件顶部动作条 | **项目总览统计与体检（`summarizeOverview`）**：在沙箱内统计任务完成率、阻塞项和体检结果，不改文件。 |
| **右栏协同助手** | Mira 右侧应用栏 | 2 张交互卡（项目起步 + 复核模型与来源选配）+ 2 个折叠抽屉（日常 3 句、`/mu` 排查），支持一键填入主控输入框。 |
| **内置技能** | 对话 `/` 菜单 | 随包安装 `/multi-agent-project` `v0.6.0`（39 个实体文件），含逐题对齐协议、模板、通用校验脚本与可选 Mirasim 脚本。 |

---

## 权限与安全说明

请把「**插件 UI 页面**」和「**随包本机 Python 脚本**」分开看，两者的运行环境与权限边界不同：

### 1. 插件 UI 页面与沙箱函数（仅申请 `artifact:read`）

- 只在 Mira 沙箱内离线运行，仅申请 `artifact:read` 读取当前打开的 `AGENTS.md`、`ROOT_AGENTS.md` 或 `任务卡_README.md`。
- 不申请 `artifact:write`、`artifact:handoff` 或 `artifact:folder`，不联网（页面零 `http(s)://` 外链），源码零 `<form>/<input>/<textarea>/<select>` 标签，也不启动后台常驻进程、Hook 或 MCP 服务。
- 点击「填入主控」仅调用 `window.space.ui.fillComposer` 把提示词填进输入框，**不会替你发送**，也不会自动执行任何命令。

### 2. 随包本机 Python 脚本（在你或主控显式运行时于本机执行）

随包 `skills/multi-agent-project/assets/` 内含 10 个 Python 标准库脚本，位于 Mira 沙箱之外，仅在你或主控明确运行时执行：

- **6 个通用核心脚本**（`handoff_lib.py`、`check_handoff.py`、`sync_board.py`、`archive_status.py`、`upgrade.py`、`fingerprint.py`）：只读写当前项目目录里的 Markdown 文档、脚本和可选 `handoff_config.json`，不调用 `mirasim ui-cli`，不碰 `~/.mirasim/`。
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

| `AGENTS.md` 总览页（支持 `v0.6.0` 归档与分卷） | `任务卡_README.md` 状态筛选 | 右栏协同助手（`v0.1.3`） |
|---|---|---|
| ![AGENTS 总览](pro.mira/screenshots/shot-1-agents.png) | ![任务卡索引](pro.mira/screenshots/shot-2-cards.png) | ![右栏助手](pro.mira/screenshots/shot-3-app.png) |

---

## 开源协议

[MIT](LICENSE)（上游技能本体见 [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill)）
