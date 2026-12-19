# 多 Agent 协同工作台（Multi-Agent Workbench）

[English](README.md) | 简体中文

一个面向 **Mira** 的**纯只读**多智能体项目总览与快速初始化插件：回归「**主控统一调度派发与跨家族复核、插件专注只读总览 + 快速初始化 + 随包内置技能**」主线，仅申请 `artifact:read` 最小只读权限，让你一键看清项目进度、决策台账与健康状态，开箱即用 `/multi-agent-project` 完整协同工作流。

![多 Agent 协同工作台封面](pro.mira/cover.png)

---

## 核心设计理念：项目一切放本地，不依赖任何智能体，随时自由切换

很多多智能体工具把项目记忆锁死在某一家产品的会话历史或云端状态里——一旦换模型、换客户端，新智能体立刻“失忆”，反复问同样的问题甚至互相覆盖。

我们的设计理念恰好相反：**把一个项目的全部真相（北极星、决策台账、任务卡、交接记录与校验脚本）都以纯 Markdown + 相对路径放在你自己的本地目录里**：

- **不依赖任何单一智能体**：Claude Code、Codex、Antigravity、Cursor、Copilot、DeepSeek 等任意工具都可以随时接棒、自由混编切换，彻底告别平台锁定。
- **插件只读不绑架、主控统一调度**：建卡、确认派发、跨家族独立复核与收口仍由主控统筹；本插件只申请 `artifact:read` 只读权限，把本地 Markdown 变成清爽的可视化驾驶舱。
- **卸掉插件资产仍 100% 完整**：即使换电脑、停用插件或只用纯文本编辑器打开仓库，你的决策登记表、任务卡与交接历史依然原样可用。

---

## 三步使用说明（安装即用）

1. **一键安装插件**：在 Mira 打开 **设置 → 插件 → Mira 插件**，搜索 **多 Agent 协同工作台（`multi-agent-project`）** 点击安装（上架审核期间，也可在右上角 **添加自定义 → 来源** 中填入 `aduhappy/multi-agent-project-plugin` 直接安装）。
2. **用右栏助手初始化骨架（可选一键配 Mira 脚本）**：打开右侧应用栏 **多 Agent 协同助手**，一键复制 `/multi-agent-project` 启动词发给主控，通过 Grill 逐题对齐生成唯一入口 `AGENTS.md`、`STATUS.md`、`文档/协作规矩.md`、任务卡模板与零依赖检查脚本；若想启用主控原子开窗派发与三轨跨家族自动复核，直接复制右栏「**进阶一键配置引导词**」让主控按本机环境无损配好即可。
3. **打开三类总览入口只读看全局**：点开 `AGENTS.md`、`ROOT_AGENTS.md` 或 `任务卡_README.md` 自动进入只读总览驾驶舱，顶部折叠徽章一眼看体检状态，支持按状态筛选任务卡并一键跳转原生 `STATUS.md` 与 `T*_*.md` 任务卡（`STATUS.md` 与任务卡本身保持 Mira 原生编辑体验不抢占）。

---

## 核心功能一览

| 模块 | 匹配入口 | 能力说明 |
|---|---|---|
| **三类总览查看器** | `AGENTS.md` / `ROOT_AGENTS.md` / `任务卡_README.md` | **AGENTS.md**：顶条折叠健康徽章（`H004/H008/A001/A003/A013/A014`）+ 源码切换（`Mod+Shift+M`）、任务数/各状态分布/进度条、TL;DR（阻塞醒目提示）、§4 看板卡片（带跳转 `STATUS.md`/`任务卡_README.md`/`协作规矩.md`）、§3.5 决策表（`ALL/ACTIVE/SUPERSEDED` 筛选）、§3 快照与 §5 铁律。<br>**ROOT_AGENTS.md**：多线课题概况与线目录表，一键跳转各线 `AGENTS.md` / `STATUS.md` / 任务卡索引。<br>**任务卡_README.md**：顶部状态统计与进度条、按状态筛选（全部 / 未收口 / 待复核 / 已收口）、点击直达原生任务卡文件。 |
| **顶部只读统计动作** | 三类总览文件动作条 | **项目总览统计与体检（`summarizeOverview`）**：沙箱内纯只读计算任务完成率、阻塞提示与合规项，零写入、零派发。 |
| **右栏协同助手 App** | Mira 右侧应用栏 | ① 核心设计理念（本地纯 Markdown · 零智能体锁定）与通用骨架 3 组一键复制启动词（新项目 Grill 建骨架 / 老项目无损补齐 / 旧骨架预览升级）；② 进阶可选：一键配置 Mira 自动派发与跨家族复核脚本引导词；③ 四角色分工（人/主控/执行方/复核方）与任务卡状态流转速查。 |
| **内置 `/multi-agent-project` 技能** | 对话 `/` 菜单 | 随插件自动安装完整跨软件技能（含 Grill 逐题对齐协议、全套模板、`assets/mirasim/` 自动派发与跨家族复核脚本及零依赖 Python 自检脚本）。 |

---

## 权限与安全说明

本插件严格遵循最小只读权限原则，所有页面与分析函数均在 Mira 沙箱内完全离线运行：

- 仅申请 `artifact:read`：只读解析当前打开的 `AGENTS.md`、`ROOT_AGENTS.md` 或 `任务卡_README.md`，用于可视化总览与体检统计；
- **不申请 `artifact:handoff`**、**不申请文件写入/目录权限**、**零联网（无外部资源）**、**不启动任何本机后台进程、Hook 或 MCP 服务**；
- 执行派发与跨家族冷读复核由主控按确认 `nonce` 统一调度，插件绝不越权开窗。

---

## 截图预览

| `AGENTS.md` 只读总览与折叠体检 | `任务卡_README.md` 状态筛选 | `ROOT_AGENTS.md` 与右栏协同助手 |
|---|---|---|
| ![AGENTS 总览](pro.mira/screenshots/shot-1-agents.png) | ![任务卡索引](pro.mira/screenshots/shot-2-cards.png) | ![右栏助手](pro.mira/screenshots/shot-3-app.png) |

---

## 开源协议

[MIT](LICENSE)（上游技能本体见 [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill)）
