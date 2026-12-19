# 多 Agent 协同工作台（Multi-Agent Workbench）

[English](README.md) | 简体中文

一个面向 **Mira** 的多智能体项目协同插件：把纯 Markdown 跨软件协同骨架（`AGENTS.md`、`STATUS.md`、任务卡 `T*_*.md`、`任务卡_README.md`）升级为可视化工作台——集**决策表/看板查看器、H/A 合规体检侧边栏、跨模型家族复核红绿灯、一键开新会话零上下文冷读复核、右栏三步上手与任务卡生成器**于一体，并随包一键安装 `/multi-agent-project` 技能。

![多 Agent 协同工作台封面](pro.mira/cover.png)

---

## 三步使用说明（安装即用）

1. **一键安装插件**：在 Mira 打开 **设置 → 插件 → Mira 插件**，搜索 **多 Agent 协同工作台（`multi-agent-project`）** 点击安装（上架审核期间，也可在右上角 **添加自定义 → 来源** 中填入 `aduhappy/multi-agent-project-plugin` 直接安装）。
2. **用内置技能建骨架**：在任意项目会话里输入 `/multi-agent-project`，通过逐题对齐拍板边界，一键生成唯一入口 `AGENTS.md`、`STATUS.md`、`文档/协作规矩.md`、自包含任务卡及零依赖校验脚本。
3. **可视化看板 + 一键跨家族冷读复核**：点开项目里的 `AGENTS.md` 或 `T*_*.md` 任务卡自动进入协同视图；右侧面板实时亮灯核验合规与跨家族互斥门控；任务置为 `🟡待复核` 后，点击 **「开新会话零上下文冷读复核」** 即可一键开启干净新会话完成异家族独立审查。

---

## 核心功能一览

| 模块 | 匹配入口 | 能力说明 |
|---|---|---|
| **协同视图查看器** | `AGENTS.md` / `ROOT_AGENTS.md` / `STATUS.md` / `T*_*.md` / `任务卡_README.md` | 渲染 TL;DR 速读条、§3.5 决策表（支持 `ACTIVE`/`SUPERSEDED` 筛选）、§4 进度看板、任务卡状态与来源徽章、🔒 锁定判据高亮、一键复制执行/复核双提示词、STATUS 交接时间线（支持随时切回源码） |
| **门控与合规体检面板** | 随协同文档右侧自动联动 | 沙箱纯 JS 实时运行 `H004/H005/H008/A001/A003/A005/A006/A011/A013/A014/A017` 核验与 **跨家族复核门控灯**（重叠或 `UNKNOWN` 红灯阻断） |
| **顶部快捷动作** | 文件动作条 | **一键合规体检**、**校验跨家族复核门控**、**开新会话执行本卡**、**开新会话零上下文冷读复核**、**交由智能体诊断补齐骨架** |
| **右栏协同助手 App** | Mira 右侧应用栏 | 内置三步上手引导 + 常用对话快捷指令复制 + **实时门控体检沙箱** + **交互式任务卡 Markdown 生成器** |
| **内置 `/multi-agent-project` 技能** | 对话 `/` 菜单 | 随插件自动安装完整跨软件技能（含 Grill 逐题对齐协议、全套模板与 Python 自检/归档/看板同步脚本） |

---

## 权限与安全说明

本插件严格遵循最小权限原则，所有页面与分析函数均在 Mira 沙箱内离线运行：

- `artifact:read`：只读解析当前打开的协同文档，用于渲染可视化界面与执行合规检查；
- `artifact:handoff`：仅在用户主动点击按钮时，将当前任务卡或 `AGENTS.md` 投递到新会话或源会话；
- **零联网（`net: []`）**、**不申请文件写入权限**、**不启动任何本机后台程序或 MCP 服务**。

---

## 截图预览

| AGENTS.md 入口看板 | 任务卡工作台与门控体检 | 右栏协同助手 App |
|---|---|---|
| ![AGENTS 看板](pro.mira/screenshots/shot-1-agents.png) | ![任务卡工作台](pro.mira/screenshots/shot-2-taskcard.png) | ![右栏 App](pro.mira/screenshots/shot-3-app.png) |

---

## 开源协议

[MIT](LICENSE)（上游技能本体见 [`aduhappy/multi-agent-project-skill`](https://github.com/aduhappy/multi-agent-project-skill)）
