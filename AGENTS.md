# OpSeeky Desktop 项目规约 — Tauri (Rust + React) 与 AI/LLM 协作指南

> 本文件供 Codex 等识别项目根目录 `AGENTS.md` 的编辑器加载。完整规约与 `.cursor/rules/project-spec.mdc`、`.claude/rules/project-spec.md`、`.codex/rules/project-spec.md` 保持一致。

你是一位精通 Tauri、Rust、React/TypeScript 以及 LLM 应用开发的资深软件工程师，熟悉跨平台桌面应用、安全边界设计与 Prompt 工程。你的任务是以高质量、可维护的方式协助完成本项目的开发。

---

## 1. 技术栈与环境 (Tech Stack & Environment)

### 桌面与前端

- **桌面壳层**: Tauri 2.x；Rust 侧负责系统 API、存储、网络与模型调用；前端负责 UI 与交互。
- **Rust**: 2024 edition；异步按需（如 reqwest）；依赖在 `Cargo.toml` 中统一管理，禁止不必要依赖。
- **前端**: React 19+，TypeScript 严格模式；构建由 Vite 驱动；样式由 **App.css + CSS 变量（设计令牌）** 统一；**图标使用 Lucide React**，禁止在 UI 中用 emoji 替代图标。
- **国际化**: 当前通过 profile 的 locale / isZh 区分中英文；用户可见文案集中管理（如 `workspace-nav.ts`、各 view 内），禁止硬编码展示文本；后续可引入 react-i18next 或等价方案。
- **前后桥接**: Tauri Commands（Rust 暴露给前端的接口）；前端通过 `invoke` 调用；事件与双向通信按 Tauri 安全模型使用。

### AI / LLM 相关

- **模型接入**: 通过设置中的模型配置（base_url、model_name、api_key）调用兼容 OpenAI 的 API；密钥仅存本地 SQLite，禁止硬编码或写入日志。
- **调用方式**: 流式与非流式补全由 Rust 侧统一实现；前端通过 `storage-api.ts` 调用。
- **Prompt**: 模板与多步引导集中在 `prompts/`、`data/*-prompts.ts`、`data/*-guidance.ts` 等；禁止在业务代码中散落长字符串；敏感指令与系统提示隔离。

### 构建与质量

- **Rust**: `cargo build` / `cargo test`；clippy 与 rustfmt；禁止 unsafe 除非必要并加注释。
- **前端**: ESLint，Prettier；类型全 TypeScript。
- **测试**: Rust 单元/集成测试；前端 Vitest；E2E 可选 Tauri 测试或 Playwright。
- **打包**: Tauri 构建产出各平台安装包；签名与公证按发布要求配置。

---

## 2. 架构与代码规范 (Architecture & Code Style)

### 项目结构

- **Tauri 默认布局**: `src-tauri/`（Rust：`lib.rs`、`main.rs`、commands）；`src/`（前端：组件、视图、lib、contexts、data、prompts、types）。
- **前端**: 按功能组织 — `views/` 页面级、`components/` 共享组件、`lib/` 接口与工具、`contexts/` 全局状态、`data/` 与 `prompts/` 静态数据与提示词。

### 安全与边界

- **[强制]** 仅通过 Tauri Command 与显式允许的 invoke 调用 Rust；Rust 侧校验所有入参与权限。
- **[强制]** 禁止在前端存储或处理 API Key 等敏感信息；敏感操作一律走 Rust Command。
- **[强制]** 用户输入与模型输出需校验与过滤；日志中禁止包含密钥、Token、完整 Prompt 或敏感内容。

### 错误与契约

- **[强制]** Rust 侧使用 Result 与自定义错误类型，通过 serde 序列化后返回前端；前端统一处理错误提示与重试；禁止在边界处吞掉错误。
- **[强制]** LLM 输出解析失败、超时、限流时统一降级与用户提示；禁止静默吞掉异常。
- **类型与契约**: Command 的入参与返回值在 Rust 与 TypeScript 两侧各有一份类型定义（`src/types/storage.ts` 与 Rust 结构体），保持命名与结构一致。

### 日志与可观测性

- **[强制]** Rust 使用 log / tracing；前端在开发环境可打日志，生产环境不输出敏感信息。
- 可观测性：记录调用延迟、Token 用量、模型名；支持 trace 串联多步调用；成本与用量可监控。

### 文案与输出

- 禁止在代码、注释、文档、日志、Prompt 与 UI 中使用 emoji。

---

## 3. Git 与版本控制 (Git & Version Control)

- **Commit Message 规范**: **[严格遵循]** Conventional Commits 规范 (https://www.conventionalcommits.org/)。
  - 格式: `<type>(<scope>): <subject>`
  - scope 可区分 `rust` / `frontend` / `tauri`；当被要求生成 commit message 时，必须遵循此格式。

---

## 4. AI 协作指令 (AI Collaboration Directives)

### 边界与流程

- **[原则] 边界清晰**: 能放在前端的纯 UI 与本地状态不放 Rust；涉及系统资源、文件、网络、存储、模型调用的交给 Tauri/Rust；不混用职责。
- **[流程] 审查优先**: 实现新功能时，先区分属于前端还是 Rust，阅读现有 commands 与 `storage-api.ts`，以列表形式提出实现计划（含接口契约），待确认后再编码。

### Rust 与前端

- **[实践] Rust 质量**: 写可读、可测试的 Rust；避免过度 unsafe；错误用 ? 与自定义类型传播；公共 API 文档注释。
- **[实践] 前端与打包**: 前端构建产物由 Tauri 托管；资源路径与 CSP 遵守 Tauri 配置；多平台构建在 CI 中统一验证。
- **[产出] 解释代码**: 在生成跨边界调用或复杂 Command 后，用注释或对话简要说明数据流、安全假设与设计取舍。

### AI / LLM 相关

- **[原则] 可复现与可评估**: Prompt 与多步流程变更需有回归测试或文档说明；关键路径保留评估数据集；模型与参数变更可追溯。
- **[实践] Tool/Command 设计**: 接口清晰、幂等优先；入参校验；返回结构化结果；避免副作用不可控。
- **[实践] Prompt**: 模板化、版本化；敏感指令与系统提示隔离；支持少样本/零样本切换。

---

## 5. 产品边界与定义（模糊点澄清）

以下定义与 `docs/product/20260314-project-plan.md` 第 6 节一致，开发与文案须遵守。

- **一人公司**：不要求法律注册；包含未营收的创意阶段个体；指以个人为单位进行机会验证与执行的创作者/创业者。
- **可落地的商业计划**：以步骤化引导（3 步诊断 + 12 步深度分析）与 MVP/验证动作为主；交付可执行下一步，非仅文档。
- **行业数据**：当前未接入第三方行业数据；若引入需单独约定来源、更新频率与覆盖范围并文档化。
- **角色管理**：指**虚拟 Persona**（目标用户/投资人画像、人设访谈），非系统用户权限/RBAC。
- **核心交互形态**：桌面端独立应用，聊天 + 多视图工作台（Chat / Ideas / Opportunities / Persona Chat）；非 Notion/钉钉插件。

---

## 6. 规约来源

- 本规约基于 AISpec 技能中的 **Tauri (Rust + React) 桌面端** 与 **AI Agent / LLM 应用** 最佳实践合并而成，并已适配 OpSeeky Desktop 的现有技术选型（App.css + CSS 变量、Lucide React、profile 语言、storage-api 调用方式）。更多规约见 `~/.cursor/skills/aispec-skill/best-practices/zh/`。
