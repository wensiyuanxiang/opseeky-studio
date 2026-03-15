# Function Calling vs MCP -- 架构对比与实现总结

日期: 2026-03-15
目的: 总结 OpSeeky Desktop 中两种 AI 工具调用方案的差异、技术选型、调用原理与代码实现。

---

## 一、两种方案的定位

| 维度 | Function Calling (应用内置) | MCP Server (外部接入) |
|---|---|---|
| **使用场景** | 用户在 OpSeeky 应用内的任何聊天窗口中说"帮我保存这个想法" | 用户在 Cursor / Claude Desktop 等外部 AI 客户端中说"保存到 OpSeeky" |
| **调用发起方** | OpSeeky 的 Rust 后端（作为 LLM 请求的组织者） | 外部 AI 客户端（作为 MCP Client） |
| **工具执行方** | Rust 后端直接操作 SQLite | Node.js MCP Server 直接操作同一个 SQLite |
| **通信协议** | OpenAI Chat Completions API（tools 参数） | MCP 协议（JSON-RPC over stdio） |
| **网络暴露** | 无，Rust 进程内执行 | 无，stdio 本地进程 |
| **谁决定调用工具** | LLM 自行判断（基于 system prompt + tools 定义） | 外部 AI 客户端的 LLM 自行判断 |
| **数据库** | 同一个 `opseeky.sqlite3`（WAL 模式并发安全） | 同一个 `opseeky.sqlite3` |

**一句话总结**：Function Calling 让"内置 AI 有手"，MCP 让"外部 AI 有手"。两者操作的是同一份数据。

---

## 二、Function Calling 方案

### 2.1 调用原理

```
用户输入 ──> 前端 sendMessage()
               │
               ▼
         invoke("stream_model_chat_completion")
         payload: { messages, tools, stream: true }
               │
               ▼
         Rust 后端 ──HTTP──> LLM API (OpenAI 兼容)
               │
               ▼
         LLM 流式返回 ──> 两种可能的 finish_reason:
               │
     ┌─────────┴─────────┐
     │                   │
  "stop"            "tool_calls"
  (纯文本)          (要调用工具)
     │                   │
     ▼                   ▼
  直接输出         Rust 解析 tool_calls
                         │
                         ▼
                  execute_chat_tool()
                  (直接操作 SQLite)
                         │
                         ▼
                  构建 tool result 消息
                         │
                         ▼
                  再次请求 LLM (带 tool 结果)
                         │
                         ▼
                  LLM 返回最终文字回复
                         │
                         ▼
                  前端显示完整响应
```

### 2.2 核心技术栈

- **后端**: Rust + Tauri 2.x
- **LLM 通信**: reqwest HTTP 客户端，SSE 流式解析
- **数据库**: rusqlite (SQLite 3, WAL 模式)
- **前后通信**: Tauri Commands (`invoke`) + Tauri Events (`emit` / `listen`)
- **前端**: React 19 + TypeScript

### 2.3 Rust 端关键代码

#### 数据结构扩展

```rust
// src-tauri/src/lib.rs

// 输入增加 tools 和 messages 支持
struct ModelChatInput {
    config_id: Option<String>,
    system: String,
    user: String,
    max_tokens: Option<i64>,
    temperature: Option<f32>,
    tools: Option<Value>,      // OpenAI tools 格式
    messages: Option<Value>,   // 多轮对话（含 tool results）
}

// 事件增加 tool_call / tool_result
struct ModelChatStreamEvent {
    stream_id: String,
    event: String,             // "delta" | "reasoning" | "done" | "error"
                               // | "tool_call" | "tool_result"  <-- 新增
    delta: Option<String>,
    reasoning: Option<String>,
    content: Option<String>,
    error: Option<String>,
    tool_call: Option<Value>,  // { name, arguments }
    tool_result: Option<Value>,// { name, success, data }
}

// 累积流式 tool_calls 数据
struct PendingToolCall {
    id: String,        // call_xxx
    name: String,      // "save_idea"
    arguments: String, // 逐 chunk 拼接的 JSON 字符串
}
```

#### 流式 tool_calls 解析

在 `stream_model_chat_completion` 的 SSE 解析循环中：

```rust
// 每个 SSE chunk 中检测 tool_calls
let delta_obj = choice.get("delta").unwrap_or(choice);
if let Some(tool_calls_arr) = delta_obj
    .get("tool_calls")
    .and_then(|v: &Value| v.as_array())
{
    for tc in tool_calls_arr {
        // 按 index 累积 id / name / arguments
        let idx = tc.get("index")...;
        pending_tool_calls[idx].arguments.push_str(args);
    }
}

// 检测 finish_reason
if let Some(fr) = choice.get("finish_reason")... {
    if fr == "tool_calls" { finish_reason_tool_calls = true; }
}
```

#### 工具执行

```rust
fn execute_chat_tool(conn: &Connection, tool_name: &str, args: &Value) -> Result<Value> {
    match tool_name {
        "save_idea" => {
            // 直接 INSERT / UPDATE idea_items 表
            conn.execute("INSERT INTO idea_items ...", params![...])?;
            Ok(json!({"action": "created", "id": id, "title": title}))
        }
        "list_ideas" => { /* SELECT 查询 */ }
        "search" => { /* 跨表搜索 */ }
        // ... 共 9 个工具
    }
}
```

#### 工具执行后的二次 LLM 调用

```rust
// 1. 构建包含 tool results 的消息历史
follow_up_messages.push(json!({
    "role": "assistant",
    "tool_calls": assistant_tool_calls_json
}));
follow_up_messages.push(json!({
    "role": "tool",
    "tool_call_id": ptc.id,
    "content": serde_json::to_string(&result_json)?
}));

// 2. 再次请求 LLM，流式输出最终回复
let follow_up_response = client
    .post(&endpoint)
    .json(&follow_up_payload)
    .send().await?;
// 继续 SSE 流式解析并 emit delta 事件
```

### 2.4 前端关键代码

#### 工具定义 (`src/data/chat-tools.ts`)

```typescript
export const CHAT_TOOLS = [
  {
    type: "function",
    function: {
      name: "save_idea",
      description: "Save a new idea or update an existing one...",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          rawDescription: { type: "string" },
          // ...
        },
        required: ["title"],
      },
    },
  },
  // save_note, save_opportunity, save_project,
  // list_ideas, list_notes, list_opportunities, list_projects,
  // search
];
```

#### 注入工具 (`src/contexts/global-chat-context.tsx`)

```typescript
const fullContent = await streamModelChatCompletion(streamId, {
  system,
  user: conversation,
  maxTokens: 1200,
  temperature: 0.4,
  tools: CHAT_TOOLS,  // <-- 注入工具定义
});
```

#### 事件监听

```typescript
const unlisten = await listen("model-chat-stream", (event) => {
  if (event.payload.event === "tool_call") {
    // 显示"正在保存想法..."芯片
    updateToolActions([...actions, { name, status: "calling" }]);
  }
  if (event.payload.event === "tool_result") {
    // 更新为绿色"保存想法"芯片
    updateToolActions(actions.map(a => ({ ...a, status: "done" })));
  }
  if (event.payload.event === "delta") {
    // 正常流式文字输出
    setStreaming(prev => prev + event.payload.delta);
  }
});
```

---

## 三、MCP Server 方案

### 3.1 调用原理

```
用户在 Cursor / Claude Desktop 中输入
"帮我保存一个想法: AI菜单生成器"
               │
               ▼
         外部 AI 客户端的 LLM 判断需要调用工具
               │
               ▼
         MCP Client ──stdio──> OpSeeky MCP Server
         (JSON-RPC request: tools/call)
               │
               ▼
         MCP Server (Node.js)
         better-sqlite3 直接操作 opseeky.sqlite3
               │
               ▼
         返回 JSON-RPC response
               │
               ▼
         外部 LLM 收到结果，生成最终回复
```

### 3.2 核心技术栈

- **运行时**: Node.js 18+ (ES Module)
- **MCP SDK**: `@modelcontextprotocol/sdk` (McpServer + StdioServerTransport)
- **Schema 验证**: Zod v3 (MCP SDK 要求)
- **数据库**: `better-sqlite3` (同步 SQLite，适合 MCP 的请求-响应模式)
- **传输**: stdio (标准输入/输出, JSON-RPC)

### 3.3 关键代码

#### 数据库定位 (`mcp-server/src/db.ts`)

```typescript
function resolveDbPath(): string {
  // 支持 OPSEEKY_DB_PATH 环境变量覆盖
  if (process.env.OPSEEKY_DB_PATH) return process.env.OPSEEKY_DB_PATH;

  // 否则自动定位 Tauri 应用数据目录
  if (platform === "darwin") {
    return join(homedir(), "Library", "Application Support",
                "com.opseeky.desktop", "opseeky.sqlite3");
  }
  // Windows / Linux 同理
}
```

#### 工具注册 (`mcp-server/src/index.ts`)

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod/v3";

const server = new McpServer({ name: "opseeky", version: "0.1.0" });

server.tool(
  "save_idea",
  "Save a new idea or update an existing one...",
  {
    id: z.string().optional(),
    title: z.string(),
    rawDescription: z.string().optional(),
    tagsJson: z.string().optional(),
    status: z.enum(["draft", "exploring", "validated", "archived"]).optional(),
  },
  async (args) => {
    if (args.id) {
      return textResult({ action: "updated", idea: updateIdea(args) });
    }
    return textResult({ action: "created", idea: createIdea(args) });
  }
);
// ... 13 个工具

const transport = new StdioServerTransport();
await server.connect(transport);
```

#### 配置到 AI 客户端 (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "opseeky": {
      "command": "node",
      "args": ["mcp-server/dist/index.js"]
    }
  }
}
```

---

## 四、对比总结

```
                    ┌─────────────────────────────────────────┐
                    │          opseeky.sqlite3 (WAL)          │
                    │    idea_items / creative_items /         │
                    │    opportunity_sessions / project_items  │
                    └──────────────┬──────────┬───────────────┘
                                   │          │
                 ┌─────────────────┘          └─────────────────┐
                 │                                              │
    ┌────────────▼────────────┐               ┌─────────────────▼──────────┐
    │   Function Calling      │               │   MCP Server               │
    │   (Rust / Tauri 进程内)  │               │   (Node.js / 独立进程)      │
    │                         │               │                            │
    │   execute_chat_tool()   │               │   server.tool("save_idea") │
    │   直接 rusqlite 操作     │               │   better-sqlite3 操作       │
    └────────────▲────────────┘               └─────────────────▲──────────┘
                 │                                              │
    ┌────────────┴────────────┐               ┌─────────────────┴──────────┐
    │  stream_model_chat_     │               │  stdio (JSON-RPC)          │
    │  completion             │               │  MCP Protocol              │
    │  (SSE 流式 + tool loop) │               │                            │
    └────────────▲────────────┘               └─────────────────▲──────────┘
                 │                                              │
    ┌────────────┴────────────┐               ┌─────────────────┴──────────┐
    │  OpenAI Chat API        │               │  MCP Client                │
    │  (tools 参数)           │               │  (AI 客户端内置)             │
    └────────────▲────────────┘               └─────────────────▲──────────┘
                 │                                              │
    ┌────────────┴────────────┐               ┌─────────────────┴──────────┐
    │  OpSeeky 应用内聊天      │               │  Cursor / Claude Desktop   │
    │  (全局面板/ChatStudio/   │               │  / 任何 MCP Client         │
    │   Persona Chat)         │               │                            │
    └─────────────────────────┘               └────────────────────────────┘
```

| 对比项 | Function Calling | MCP Server |
|---|---|---|
| 进程模型 | Tauri Rust 进程内，零额外开销 | 独立 Node.js 子进程 |
| 延迟 | 极低（进程内函数调用） | 低（stdio IPC） |
| 工具数量 | 9 个 | 13 个 (含 get_* 单条查询) |
| Schema 定义 | OpenAI tools JSON Schema | Zod v3 + MCP SDK |
| LLM 决策 | 用户配置的 LLM（通过应用设置） | 外部客户端自带的 LLM |
| UI 反馈 | 实时芯片（calling/done/error） | 由外部客户端自行展示 |
| 安全边界 | Tauri 沙箱 + Rust 校验 | 本地 stdio，无网络 |
| 多轮工具调用 | 支持（tool loop） | 由 MCP Client 管理 |
| 适用人群 | OpSeeky 终端用户 | 开发者 / 高级用户 |

---

## 五、文件清单

### Function Calling

| 文件 | 角色 |
|---|---|
| `src-tauri/src/lib.rs` | Rust 后端：ModelChatInput 扩展、PendingToolCall、execute_chat_tool、流式解析与 tool loop |
| `src/data/chat-tools.ts` | 前端工具定义（OpenAI tools 格式 + 中英文标签） |
| `src/types/storage.ts` | TypeScript 类型（ModelChatInput.tools、ToolCallEvent、ToolResultEvent） |
| `src/contexts/global-chat-context.tsx` | 全局聊天上下文注入 tools、处理 tool_call/tool_result 事件 |
| `src/views/chat-studio-view.tsx` | ChatStudio 主聊天视图注入 tools、显示工具调用芯片 |
| `src/components/global-chat-panel.tsx` | 全局小窗口聊天显示工具调用芯片 |
| `src/App.css` | 工具芯片样式 (.global-chat-tool-chip) |

### MCP Server

| 文件 | 角色 |
|---|---|
| `mcp-server/src/index.ts` | MCP Server 入口：注册 13 个 tools，stdio 传输 |
| `mcp-server/src/db.ts` | 数据库操作层：自动定位 DB、CRUD 函数、跨实体搜索 |
| `mcp-server/package.json` | 依赖：@modelcontextprotocol/sdk、better-sqlite3、zod |
| `mcp-server/tsconfig.json` | TypeScript 编译配置 |
| `.cursor/mcp.json` | Cursor 项目级 MCP 配置 |
| `docs/deployment/20260315-mcp-server-setup.md` | 部署与使用说明 |
