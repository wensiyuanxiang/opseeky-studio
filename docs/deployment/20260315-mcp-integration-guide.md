# OpSeeky MCP Local 接入指南 - Cursor / Claude / Codex 全平台配置

日期: 2026-03-15
目的: 指导如何将 Cursor、Claude Desktop、Claude Code、OpenAI Codex 等外部 AI 客户端接入 OpSeeky 的本地 MCP 服务，实现跨工具的想法、笔记、机会、项目统一管理。

---

## 1. 架构概述

```
+------------------+     stdio      +---------------------+     SQLite      +-------------------+
|  Cursor / Claude |  <==========>  |  opseeky-mcp-server |  <==========>  |  opseeky.sqlite3  |
|  / Codex / ...   |   (本地进程)    |    (Node.js)        |    (WAL mode)   |  (Tauri 应用数据)  |
+------------------+                +---------------------+                +-------------------+
```

**核心原理**：MCP Server 以 stdio 子进程方式运行，AI 客户端通过标准输入/输出与它通信。数据库与 OpSeeky Desktop 共用同一个 SQLite 文件（WAL 模式保证并发安全），不暴露任何网络端口。

---

## 2. 前置条件

| 条件 | 说明 |
|---|---|
| OpSeeky Desktop | 至少启动过一次（初始化数据库和表结构） |
| Node.js | >= 18 |
| MCP Server 已编译 | 见下方编译步骤 |

---

## 3. 编译 MCP Server

```bash
cd /Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server

# 安装依赖
npm install

# 编译 TypeScript -> JavaScript
npm run build
```

编译后入口文件位于：

```
mcp-server/dist/index.js
```

验证是否可运行（按 Ctrl+C 退出）：

```bash
node dist/index.js
# 应在 stderr 输出: OpSeeky MCP Server started (stdio)
```

---

## 4. 可用 Tools 速查表

| Tool | 类别 | 说明 | 必填参数 |
|---|---|---|---|
| `save_idea` | 想法 | 创建/更新想法 | `title` |
| `list_ideas` | 想法 | 列出所有想法 | - |
| `get_idea` | 想法 | 按 ID 获取 | `id` |
| `save_note` | 笔记 | 创建/更新笔记 | `title` |
| `list_notes` | 笔记 | 列出所有笔记 | - |
| `get_note` | 笔记 | 按 ID 获取 | `id` |
| `save_opportunity` | 机会 | 创建机会 | `title` |
| `list_opportunities` | 机会 | 列出所有机会 | - |
| `get_opportunity` | 机会 | 按 ID 获取 | `id` |
| `save_project` | 项目 | 创建项目 | `title` |
| `list_projects` | 项目 | 列出所有项目 | - |
| `get_project` | 项目 | 按 ID 获取 | `id` |
| `search` | 全局 | 跨实体全文搜索 | `keyword` |

---

## 5. Cursor 接入配置

### 5.1 项目级配置（推荐）

在项目根目录创建 `.cursor/mcp.json`：

```json
{
  "mcpServers": {
    "opseeky": {
      "command": "node",
      "args": ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]
    }
  }
}
```

### 5.2 全局配置

编辑 `~/.cursor/mcp.json`（对所有 Cursor 项目生效）：

```json
{
  "mcpServers": {
    "opseeky": {
      "command": "node",
      "args": ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]
    }
  }
}
```

### 5.3 验证

1. 重启 Cursor 或重新加载窗口
2. 在聊天面板输入：`帮我列出所有想法` 或 `save an idea: AI-powered menu generator`
3. Cursor 会自动调用 `list_ideas` 或 `save_idea` 工具

### 5.4 自定义数据库路径

如数据库不在默认 Tauri 数据目录，可通过环境变量指定：

```json
{
  "mcpServers": {
    "opseeky": {
      "command": "node",
      "args": ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"],
      "env": {
        "OPSEEKY_DB_PATH": "/path/to/custom/opseeky.sqlite3"
      }
    }
  }
}
```

---

## 6. Claude Desktop 接入配置

### 6.1 配置文件位置

| 平台 | 路径 |
|---|---|
| macOS | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Windows | `%APPDATA%\Claude\claude_desktop_config.json` |
| Linux | `~/.config/Claude/claude_desktop_config.json` |

也可通过 Claude Desktop 菜单进入：**Settings -> Developer -> Edit Config**。

### 6.2 添加配置

```json
{
  "mcpServers": {
    "opseeky": {
      "command": "node",
      "args": ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]
    }
  }
}
```

> 如已有其他 MCP 服务器，将 `opseeky` 条目添加到现有的 `mcpServers` 对象中即可。

### 6.3 验证

1. **完全退出** Claude Desktop（Cmd+Q / 任务栏右键退出），重新启动
2. 对话输入框底部应出现锤子图标（表示 MCP 工具已加载）
3. 输入：`我现在有哪些想法？` — Claude 会调用 `list_ideas` 返回结果
4. 输入：`帮我记录一个想法：用 AI 自动生成菜谱` — Claude 会调用 `save_idea`

### 6.4 常见问题

| 问题 | 解决方案 |
|---|---|
| 锤子图标未出现 | 检查 JSON 语法（多余逗号、缺少括号）；确认 `node` 在 PATH 中 |
| "Database not found" | 先启动一次 OpSeeky Desktop 初始化数据库 |
| 配置不生效 | 必须完全退出再重启，不是关闭窗口 |

---

## 7. Claude Code (CLI) 接入配置

### 7.1 CLI 命令方式（最简单）

```bash
claude mcp add --transport stdio opseeky -- node /Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js
```

### 7.2 项目级配置

在项目根目录创建 `.mcp.json`（可提交到 git，团队共享）：

```json
{
  "mcpServers": {
    "opseeky": {
      "command": "node",
      "args": ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]
    }
  }
}
```

### 7.3 用户级配置

编辑 `~/.claude.json`，在 `mcpServers` 下添加：

```json
{
  "mcpServers": {
    "opseeky": {
      "command": "node",
      "args": ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]
    }
  }
}
```

### 7.4 验证

```bash
# 查看已注册的 MCP 服务器
claude mcp list

# 在对话中测试
claude
> 列出我所有的想法
```

### 7.5 从 Claude Desktop 导入

如已在 Claude Desktop 配置好，可一键导入：

```bash
claude mcp add-from-claude-desktop
```

---

## 8. OpenAI Codex (CLI) 接入配置

### 8.1 CLI 命令方式

```bash
codex mcp add opseeky -- node /Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js
```

### 8.2 全局配置文件

编辑 `~/.codex/config.toml`，添加：

```toml
[mcp_servers.opseeky]
command = "node"
args = ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]
```

### 8.3 项目级配置

在项目根目录创建 `.codex/config.toml`（需要项目为 trusted）：

```toml
[mcp_servers.opseeky]
command = "node"
args = ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]
```

### 8.4 带环境变量

```toml
[mcp_servers.opseeky]
command = "node"
args = ["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]

[mcp_servers.opseeky.env]
OPSEEKY_DB_PATH = "/custom/path/opseeky.sqlite3"
```

### 8.5 验证

```bash
# 查看 MCP 服务器状态
codex
/mcp

# 或直接对话测试
codex "列出我所有的想法"
```

### 8.6 单次运行（不修改配置文件）

```bash
codex exec -c 'mcp_servers.opseeky.command="node"' -c 'mcp_servers.opseeky.args=["/Users/fwding/000-ai-product/S16-opseeky-idea/mcp-server/dist/index.js"]' "帮我保存一个想法"
```

---

## 9. 使用场景示例

### 9.1 保存想法

在任意接入的 AI 客户端中：

```
用户: 我有个想法，做一个基于 AI 的智能食谱推荐引擎，可以根据冰箱里的食材推荐菜品

AI: [调用 save_idea] 已保存想法「AI 智能食谱推荐引擎」到你的 OpSeeky 工作台。
```

### 9.2 查看已有想法

```
用户: 我之前记录过哪些和 AI 相关的想法？

AI: [调用 list_ideas keyword="AI"] 找到以下想法：
1. AI 智能食谱推荐引擎 (draft, 2026-03-15)
2. AI 驱动的个人健康助手 (exploring, 2026-03-10)
...
```

### 9.3 全局搜索

```
用户: 搜一下和"教育"相关的所有内容

AI: [调用 search keyword="教育"] 找到 3 条结果：
- [想法] K12 在线编程教育平台
- [机会] 企业内训 AI 课程生成器
- [笔记] 教育行业 TAM 调研笔记
```

### 9.4 创建机会

```
用户: 把"AI 食谱推荐"这个想法转化为一个机会，目标用户是忙碌的上班族

AI: [调用 save_opportunity] 已创建机会：
- 标题: AI 智能食谱推荐
- 目标用户: 忙碌的上班族
- 类型: startup
```

---

## 10. 数据库路径参考

MCP Server 会自动定位 Tauri 应用的数据目录：

| 平台 | 默认数据库路径 |
|---|---|
| macOS | `~/Library/Application Support/com.opseeky.desktop/opseeky.sqlite3` |
| Windows | `%APPDATA%\com.opseeky.desktop\opseeky.sqlite3` |
| Linux | `~/.local/share/com.opseeky.desktop/opseeky.sqlite3` |

如需使用自定义路径，所有客户端均支持通过 `OPSEEKY_DB_PATH` 环境变量覆盖。

---

## 11. 安全说明

| 维度 | 保障措施 |
|---|---|
| 网络隔离 | 纯 stdio 通信，不监听任何端口 |
| 权限范围 | 进程权限等同于启动用户的文件系统权限 |
| 并发安全 | SQLite WAL 模式，MCP Server 与 Tauri 应用可同时读写 |
| 敏感数据 | API Key 等配置字段不通过 MCP tools 暴露 |
| 数据完整性 | 所有写入操作使用参数化 SQL，防注入 |

---

## 12. 多客户端配置速查

| 客户端 | 配置文件 | 格式 | 热重载 |
|---|---|---|---|
| Cursor | `.cursor/mcp.json` 或 `~/.cursor/mcp.json` | JSON | 重载窗口 |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | JSON | 完全重启 |
| Claude Code | `.mcp.json` 或 `~/.claude.json` | JSON | 即时生效 |
| OpenAI Codex | `.codex/config.toml` 或 `~/.codex/config.toml` | TOML | 新会话生效 |

---

## 13. 故障排查

```bash
# 1. 确认 Node.js 版本
node --version  # 需要 >= 18

# 2. 确认 MCP Server 编译成功
ls mcp-server/dist/index.js

# 3. 手动运行 MCP Server 检查报错
node mcp-server/dist/index.js
# 正常输出: OpSeeky MCP Server started (stdio)

# 4. 确认数据库存在
ls ~/Library/Application\ Support/com.opseeky.desktop/opseeky.sqlite3

# 5. Codex 查看 MCP 状态
codex mcp list

# 6. Claude Code 查看 MCP 状态
claude mcp list
```
