# OpSeeky Desktop

Desktop-first opportunity management workspace built with:

- Tauri 2 + Rust
- React 19 + Vite + TypeScript
- SQLite (local-first with cloud-sync-ready metadata fields)

## Current Scope

- Expandable/collapsible sidebar workspace layout
- Modules: idea management, opportunity workspace
- Default locale: Chinese (`zh-CN`), switchable to English in settings
- Analysis entries:
  - 3-step quick diagnosis: input -> dynamic questions -> report -> upgrade to opportunity
  - 12-step deep analysis: phase-based step cards with per-step model execution
- Personal model center with local model endpoint CRUD:
  - OpenAI
  - Alibaba DashScope
  - GLM
  - Kimi
  - ByteDance Ark
  - Custom compatible API
- Local command layer implemented:
  - Model chat completion
  - Idea/opportunity/diagnosis CRUD
- Local storage schema prepared for future web sync (`cloud_id`, `sync_status`, `sync_version`)

## Debug (Development)

```bash
pnpm install
pnpm tauri dev
```


## Build Checks

```bash
pnpm build
cd src-tauri && cargo check
```
