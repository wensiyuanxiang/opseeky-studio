# LLM 请求伪装 OpenClaw User-Agent

**日期**: 2026-03-15  
**目的**: 说明为何在模型 API 请求中设置 OpenClaw 风格 User-Agent，以及 OpenClaw 官方/社区的用法。

## 背景

部分上游或代理（如国内转发的 OpenAI 兼容 API）会根据 User-Agent 做限流或路由：非「已知客户端」的请求可能被拦截（403）或走较慢链路，导致官方 API 调用很卡。将请求「伪装」成 OpenClaw 等已知客户端，有时能获得更稳定、更快的响应。

## OpenClaw 的用法（联网与文档结论）

- **OpenClaw 是什么**  
  [openclaw/openclaw](https://github.com/openclaw/openclaw) 是开源个人 AI 助手（Gateway），支持多通道（WhatsApp/Telegram/Slack 等）和多 LLM 提供商，模型配置与文档见 [Models](https://docs.openclaw.ai/concepts/models)、[Model providers](https://docs.openclaw.ai/concepts/model-providers)。

- **OpenClaw 本身不默认伪装**  
  OpenClaw 源码/文档里没有「默认对所有请求带固定 OpenClaw User-Agent」的设定。它是**按提供商可配置**：在 `models.providers.<name>.headers` 里为每个自定义 provider 设置 `User-Agent` 等头。

- **社区推荐用法**  
  当用户配置**自定义 API/代理**时，若遇到 403 或限流，文档与社区（如 [OpenClaw User-Agent 问题](https://oneszhang.com/archives/openclaw-user-agent-fix.html)）建议在对应 provider 下增加：

  ```json
  "headers": {
    "User-Agent": "OpenClaw-Agent/1.0 (compatible; Anthropic-API-Client)"
  }
  ```

  其他常见取值：`Mozilla/5.0 (compatible; OpenClaw/1.0)`、`OpenClaw-Client/1.0`、`Anthropic-API-Client/1.0`。  
  也就是说，**「伪装成 OpenClaw」是用户在 OpenClaw 里为绕过代理限制而做的配置**，不是 OpenClaw 服务端默认行为。

## 本项目的实现

- 仅对**编程模型**（当前仅字节系）在发往模型 API 的请求上增加请求头：
  - `User-Agent: OpenClaw-Agent/1.0 (compatible; OpenAI-API-Client)`
- 判定逻辑：根据 `ModelConfig.provider` 是否在允许列表内。当前列表：`volcengine`（火山引擎）、`byteplus`（国际）。后续若增加其他编程模型，在 `use_openclaw_user_agent()` 中扩展即可。
- 与 OpenClaw 社区推荐格式一致，仅将 `Anthropic-API-Client` 改为 `OpenAI-API-Client`，以更好匹配当前使用的 OpenAI 兼容 API。
- 实现位置：`src-tauri/src/lib.rs` 中常量 `OPENCLAW_USER_AGENT`、函数 `use_openclaw_user_agent(provider)`，以及非流式/流式/follow-up 三处仅在条件成立时添加该 header。

## 小结

- OpenClaw **没有**在服务端默认「伪装成 OpenClaw」发请求，而是**支持**用户在配置里为每个 provider 设置自定义 headers（含 User-Agent）。
- 本应用直接在所有模型请求上带上与 OpenClaw 社区推荐一致的 User-Agent 字符串，以达到「伪装成 OpenClaw 客户端」的效果，缓解部分代理对非知名客户端的限流或慢路由问题。
