# OpSeeky Studio CE

**OpSeeky Studio CE**（社区版）是一款面向一人公司 / 独立创作者的本地优先 AI 工作台：记录想法、做快速诊断、把机会拆成可执行计划，并用 AI 人设访谈做验证，全部在本地完成，数据留在本机，无强制云端。

[English](README.md)

---

## 产品做什么

OpSeeky Studio CE 面向个人（独立创始人、创作者、早期创业者），从零散想法到可验证的下一步，围绕以下模块：

- **想法** — 记录和整理想法，运行 **3 步快速诊断**（输入、动态提问、报告），并可将想法升级为机会。
- **机会** — 对每个机会做 **12 步深度分析**：目标用户、假设、MVP 范围、验证顺序等；步骤按阶段推进，产出结构化内容。
- **人设（虚拟角色）** — 每个机会可生成目标用户、投资人等画像；支持 **人设访谈**：与这些虚拟角色对话，验证假设。
- **对话工作台** — 与不同智能体对话，将对话关联到想法或机会并沉淀；任意页面可唤起 **全局对话** 面板。
- **模型中心** — 配置一个或多个 LLM 后端（兼容 OpenAI 的 API）。API 密钥与配置仅存本地 SQLite，不上传至 OpSeeky 服务器。

产品强调 **可落地**：可执行的下一步、该访谈谁、先验证哪条假设，而不是仅产出文档。当前未接入第三方行业数据库，分析依赖你的输入与所配置的模型。

---

## 技术栈

| 层级       | 技术 |
|------------|------|
| 桌面壳     | Tauri 2 |
| 前端       | React 19、React Router 7、Vite 7、TypeScript |
| 样式       | 单文件 App.css + CSS 变量（设计令牌） |
| 图表与图标 | Recharts；图标：Lucide React |
| 后端/本地  | Rust：SQLite（rusqlite）、HTTP（reqwest）、serde、uuid、anyhow |
| 数据       | 仅本地 SQLite；表结构预留未来同步字段（如 cloud_id、sync_status） |

所有 LLM 调用经 Rust 侧完成；前端通过 `invoke` 调用 Tauri 命令，类型在 `src/types/storage.ts` 与 Rust 侧保持一致。

---

## 环境要求

- **Node**：18+（建议 20+）
- **pnpm**：8+
- **Rust**：stable（用于 Tauri 2）
- **平台**：macOS、Windows、Linux（Tauri 支持）

---

## 快速开始

### 安装依赖

```bash
pnpm install
```

### 开发模式运行

```bash
pnpm tauri dev
```

### 生产构建

```bash
pnpm build
pnpm tauri build
```

产物位于 `src-tauri/target/release/bundle/`（如 macOS 的 .app、Windows 安装包）。

### 提交前检查

```bash
pnpm build
cd src-tauri && cargo check
```

---

## 项目结构

```
src/                 # 前端（React）
├── components/      # 共享组件（工作台布局、全局对话等）
├── contexts/        # 全局状态（如全局对话）
├── views/           # 页面：对话工作台、想法、机会、人设访谈、设置
├── lib/             # storage-api（Tauri invoke）、工具函数
├── data/            # 导航、步骤、文案
├── prompts/        # 专家/机会/诊断等提示词
└── types/           # storage.ts、导航类型

src-tauri/           # Rust 后端
├── src/lib.rs       # Tauri 命令：存储、模型配置、对话、想法、机会、诊断
└── ...
```

---

## 配置说明

- **模型**：应用内「设置 → 模型中心」添加端点（base URL、模型名、API Key）。密钥仅存本地 SQLite。
- **档案**：设置 → 档案（如语言：中文/英文）。

---

## 许可与品牌

OpSeeky Studio CE 为 OpSeeky Studio 的 **社区版**。具体许可见仓库中的 license 文件。产品名称与品牌仅用于标识。

---

## 相关链接

- **文档**：`docs/`（产品规划、架构、功能说明）
- **开发规约**：见 `AGENTS.md` 与 `.cursor/rules/project-spec.mdc`。
