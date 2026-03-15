# OpSeeky MCP Server 部署与使用说明

日期: 2026-03-15
目的: 本地 MCP Server 配置指南，使外部 AI 客户端 (Cursor / Claude Desktop 等) 可直接读写 OpSeeky 的本地存储。

---

## 概述

OpSeeky MCP Server 是一个基于 stdio 协议的本地 MCP 服务，直接操作 Tauri 应用的 SQLite 数据库 (`opseeky.sqlite3`)。它不暴露任何网络端口，所有通信通过标准输入/输出完成，安全性等同于本地文件读写。

## 前置条件

1. 至少启动过一次 OpSeeky Desktop（以初始化数据库）
2. Node.js >= 18

## 编译

```bash
cd mcp-server
npm install
npm run build
```

## 提供的 Tools

| Tool | 说明 |
|---|---|
| `save_idea` | 创建或更新想法（title 必填） |
| `list_ideas` | 列出所有想法，可按关键字过滤 |
| `get_idea` | 按 ID 获取单个想法 |
| `save_note` | 创建或更新笔记/灵感（title 必填） |
| `list_notes` | 列出所有笔记 |
| `get_note` | 按 ID 获取单个笔记 |
| `save_opportunity` | 创建机会（title 必填） |
| `list_opportunities` | 列出所有机会 |
| `get_opportunity` | 按 ID 获取单个机会 |
| `save_project` | 创建项目（title 必填） |
| `list_projects` | 列出所有项目 |
| `get_project` | 按 ID 获取单个项目 |
| `search` | 跨实体全文搜索（keyword 必填） |

## 配置到 Cursor

在 `.cursor/mcp.json`（项目级）或 `~/.cursor/mcp.json`（全局级）中添加：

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

## 配置到 Claude Desktop

编辑 `~/Library/Application Support/Claude/claude_desktop_config.json`：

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

## 自定义数据库路径

默认自动定位 Tauri 应用数据目录。如需覆盖，设置环境变量：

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

## 安全说明

- 仅本地 stdio 通信，无网络端口暴露
- 进程权限等同于启动用户的文件系统权限
- 数据库使用 WAL 模式，与 Tauri 应用并发读写安全
- API Key 等敏感字段不在 MCP tools 中暴露
