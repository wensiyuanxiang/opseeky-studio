# OpSeeky Desktop (Scaffold)

Desktop-first opportunity management workspace built with:

- Tauri 2 + Rust
- React 19 + Vite + TypeScript
- SQLite (local-first with cloud-sync-ready metadata fields)

## Current Scope

- Expandable/collapsible sidebar workspace layout
- Modules: idea management, creativity management, opportunity workspace
- Analysis entries: 3-step quick validation and 12-step deep analysis (UI placeholders wired)
- Personal model center with local model endpoint CRUD:
  - OpenAI
  - Alibaba DashScope
  - GLM
  - Kimi
  - ByteDance Ark
  - Custom compatible API
- Local storage schema prepared for future web sync (`cloud_id`, `sync_status`, `sync_version`)

## Run

```bash
pnpm install
pnpm tauri dev
```

## Build Checks

```bash
pnpm build
cd src-tauri && cargo check
```

## Next Integration Steps

1. Port S12 quick diagnosis pages into `/analysis/quick`.
2. Port phase cards and step orchestration UI into `/analysis/deep`.
3. Add Rust-side AI gateway command that routes calls using default model config.
4. Add sync service layer for local SQLite <-> web API.
