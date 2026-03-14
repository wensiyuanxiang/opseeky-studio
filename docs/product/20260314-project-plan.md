# OpSeeky Desktop 项目规划

**日期**：2026-03-14  
**目的**：在界面深度优化与风格统一完成后，沉淀当前工程状态与后续规划。

---

## 1. 项目概述

**项目名称**：opseeky-desktop  
**类型**：桌面端应用（Tauri + React）  
**定位**：本地优先的 AI 工作台，支持想法管理、机会立项、多步分析、对话与创意沉淀。

| 维度 | 说明 |
|------|------|
| 前端 | React 19 + Vite 7 + TypeScript，HashRouter，单页多视图 |
| 后端/本地 | Tauri 2，Rust 侧 SQLite 存储与 LLM 调用 |
| 数据 | 本地 SQLite，无强制云端依赖；支持模型配置、档案、想法、机会会话、对话线程等 |

---

## 2. 技术栈

| 层级 | 技术 |
|------|------|
| 桌面壳 | Tauri 2 |
| 构建 | Vite 7 |
| UI | React 19、React Router 7 |
| 样式 | 单文件 App.css + CSS 变量（设计令牌） |
| 图表 | Recharts |
| 图标 | Lucide React |
| 工具 | clsx |
| 后端 | Rust（rusqlite、reqwest、serde、uuid、anyhow、futures 等） |

---

## 3. 功能模块与路由

### 3.1 主导航（侧栏）

| 模块 | 路径 | 说明 |
|------|------|------|
| 对话首页 | `/chat` | ChatStudioView，与不同智能体沟通、沉淀灵感 |
| 想法管理 | `/ideas` | IdeasView，想法记录与 3 步快速诊断 |
| 机会管理 | `/opportunities` | OpportunitiesView / OpportunityDetailView，机会立项与 12 步深度分析 |
| 设置 | `/settings` | SettingsView，模型中心与档案（语言等） |

### 3.2 子路由

| 路径 | 视图 | 说明 |
|------|------|------|
| `/` | 重定向 | → `/chat` |
| `/opportunities/:id` | OpportunityDetailView | 单机会详情与深度分析 |
| `/opportunities/:id/persona/:personaId` | PersonaChatView | 人设访谈对话 |
| `/analysis/quick` | QuickAnalysisView | 快速分析入口 |
| `/analysis/deep` | RedirectDeepAnalysis | 根据 sessionId 重定向到对应机会详情 |
| `*` | 重定向 | → `/chat` |

### 3.3 全局能力

- **GlobalChat**：全局对话面板（Context + FAB），可在任意页面唤起对话并沉淀到想法/创意。

---

## 4. 后端能力概览（Tauri Commands）

Rust 侧（`src-tauri/src/lib.rs`）主要提供：

- **存储与配置**：`init_storage`、模型配置 CRUD、档案设置读写
- **对话**：聊天线程 CRUD、流式/非流式模型补全
- **想法**：想法 CRUD（ideas）
- **创意**：创意 CRUD（creatives）
- **机会**：机会会话 CRUD、步骤推进、引导数据、人设访谈等
- **快速诊断**：快速诊断会话与报告相关命令

前端通过 `src/lib/storage-api.ts` 统一 `invoke` 调用，类型定义在 `src/types/storage.ts`。

---

## 5. 界面与风格现状（已完成的优化）

- **设计系统**：`App.css` 内 CSS 变量统一了颜色、字体、圆角、阴影、图表色板等（如 `--bg-shell`、`--accent`、`--chart-1`～`--chart-5`）。
- **布局**：`WorkspaceLayout` 固定侧栏 + 主内容区；侧栏支持折叠；各视图共用 `workspace-header` / `workspace-content` 等结构。
- **组件与样式**：按钮（`.btn-primary` / `.btn-secondary` / `.btn-ghost`）、面板（`.panel`）、卡片（`.card` / `.card-grid`）、表单控件等已统一，便于各界面风格一致。

当前可视为：**所有界面已完成深度优化，并统一了相关风格**，适合作为后续迭代的基线。

---

## 6. 模糊点澄清与定义 (Vague Points)

以下五项在产品与规划中曾缺乏明确定义，此处给出当前项目的澄清与边界，便于研发与产品对齐。

### 6.1 「一人公司」定义

| 维度 | 澄清 |
|------|------|
| **法律注册** | 不要求必须完成工商/法律注册。产品面向「个人独立验证想法、打磨机会」的创作者与创业者，是否注册由用户自行决定。 |
| **阶段范围** | **包含**未产生收入的创意阶段个体（想法记录、机会立项、人设访谈等均为此阶段服务）；也支持已有收入或已注册的一人公司使用。 |
| **产品表述** | 在 Prompt 与文案中统一使用「solo-venture / 一人公司」指代：以个人为单位进行机会验证与执行的创作者或创业者，不绑定法律形态。 |

### 6.2 「可落地的商业计划」标准

| 维度 | 澄清 |
|------|------|
| **当前形态** | 以**步骤化引导 + 结构化产出**为主：想法侧为 3 步快速诊断与报告；机会侧为 12 步深度分析（含目标用户/投资人画像、人设访谈等）。 |
| **交付物** | 不限于「模板填充」；强调**MVP 路线图、验证顺序、人设视角验证**。是否包含财务模型、融资适配性等作为后续迭代选项，需产品单独排期。 |
| **落地标准** | 「可落地」在本项目中定义为：用户能按步骤完成分析、得到可执行的下一步动作（如访谈谁、先验证哪条假设），而非仅得到一份文档。 |

### 6.3 行业数据：来源、更新频率与覆盖范围

| 维度 | 澄清 |
|------|------|
| **现状** | 当前版本**未接入**第三方行业数据源；分析依赖用户输入与 LLM 推理，无结构化行业库、地域或细分赛道数据。 |
| **待定义** | 若后续引入行业数据，需单独约定：数据来源（开放数据/采购/爬取）、更新频率、覆盖范围（地域、细分赛道、数据粒度），并写入 `docs/product/` 或 `docs/architecture/`。 |
| **可选方向** | 可考虑：公开统计数据引用、用户自行上传/标注、或与指定数据供应商集成；均需合规与隐私评估。 |

### 6.4 「角色管理」含义

| 维度 | 澄清 |
|------|------|
| **本项目所指** | **虚拟角色（Persona）**：模拟目标用户、投资人等画像，用于辅助决策与人设访谈，**不是**系统内的用户权限/角色管理。 |
| **实现形态** | 12 步深度分析中的「人设」由 LLM 生成（如 3 个用户 + 1 个投资人）；用户可在「人设访谈」中与这些虚拟角色对话，验证想法。全局对话面板也可按机会绑定并选择 persona 进行对话。 |
| **不做** | 不提供多用户账号、RBAC、团队权限等「用户角色权限」功能；若未来需要，需单独立项。 |

### 6.5 核心交互形态

| 维度 | 澄清 |
|------|------|
| **形态** | **桌面端独立应用**（Tauri），以**聊天 + 多视图工作台**为核心：对话首页、想法管理、机会管理、设置等。 |
| **非当前形态** | 不是 Notion/钉钉等平台内嵌的文档协作工具或插件；若未来做插件/集成，需单独规划并在此处更新。 |
| **统一表述** | 对外与对内文档中，将「核心交互」描述为：桌面端聊天与工作台（Chat + Ideas + Opportunities + Persona Chat）。 |

---

## 7. 前端结构速览

```
src/
├── App.tsx              # 根组件、路由、启动与错误态
├── App.css              # 全局样式与设计令牌
├── main.tsx
├── components/          # 共享组件
│   ├── workspace-layout.tsx
│   ├── global-chat-panel.tsx / global-chat-fab.tsx
│   ├── deep-step-content.tsx
│   ├── dropdown-select.tsx
│   └── placeholder-view.tsx
├── contexts/
│   └── global-chat-context.tsx
├── views/               # 页面级视图
│   ├── chat-studio-view.tsx
│   ├── ideas-view.tsx
│   ├── opportunities-view.tsx
│   ├── opportunity-detail-view.tsx
│   ├── persona-chat-view.tsx
│   ├── quick-analysis-view.tsx
│   ├── settings-view.tsx
│   ├── model-center-view.tsx
│   ├── creativity-view.tsx
│   └── deep-analysis-view.tsx
├── lib/
│   ├── storage-api.ts   # Tauri invoke 封装
│   ├── persona-chat.ts
│   └── json-extract.ts
├── data/                # 导航、步骤、提示等静态数据
├── prompts/             # 专家/机会/诊断等提示词
├── types/
│   ├── storage.ts
│   └── navigation.ts
└── vite-env.d.ts
```

---

## 8. 后续规划建议

### 8.1 产品与体验

- 明确各模块的优先级（如想法 vs 机会 vs 对话）和下一阶段功能目标。
- 如需多端同步，可单独规划「同步/账号」方案，避免与当前本地优先架构冲突。

### 8.2 工程与质量

- **测试**：为关键路径补充单元测试（如 `storage-api`、核心视图逻辑）；若 Tauri 已配置，可考虑 E2E。
- **文档**：在 `docs/` 下按需补充架构说明（`docs/architecture/`）、API/命令说明（`docs/api/`）、部署说明（`docs/deployment/`）。
- **规范**：若团队扩大，可引入 ESLint/Prettier 与提交规范（如 Conventional Commits），与现有全局标准对齐。

### 8.3 性能与安全

- 对 LLM 流式输出、大列表（机会/想法列表）做必要优化（虚拟列表、分页等）。
- 确保 API Key、Token 等仅存本地、不写日志；任何导出/备份功能需做安全审查。

### 8.4 发布与迭代

- 确定版本号策略与发布节奏（如 0.1.x 内测、0.2.x 功能迭代）。
- 规划打包与分发（安装包、更新机制），并记录在 `docs/deployment/`。

---

## 9. 文档索引（建议后续按需创建）

| 分类 | 路径示例 | 用途 |
|------|----------|------|
| 产品 | `docs/product/` | 本文档、PRD、需求说明 |
| 架构 | `docs/architecture/` | 技术选型、数据流、Tauri 命令清单 |
| API | `docs/api/` | 前端 invoke 与 Rust 命令对照 |
| 部署 | `docs/deployment/` | 构建、打包、发布与更新 |
| 复盘 | `docs/retrospective/` | 迭代复盘、问题与改进 |

---

**文档维护**：随大版本或重大功能变更时更新本文档中的「当前状态」与「后续规划」章节。
