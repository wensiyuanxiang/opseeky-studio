# OpSeeky Studio CE

**OpSeeky Studio CE** (Community Edition) is a local-first AI workbench for solo ventures: capture ideas, run quick diagnosis, turn opportunities into actionable plans, and validate with AI-driven persona interviews—all from one desktop app. Data stays on your machine; no mandatory cloud.

[中文说明](README.zh-CN.md)

---

## What it does

OpSeeky Studio CE helps individuals (solo founders, creators, early-stage entrepreneurs) go from raw ideas to validated next steps. It is built around:

- **Ideas** — Capture and organize ideas, then run a **3-step quick diagnosis** (input, dynamic questions, report) and optionally promote an idea to an opportunity.
- **Opportunities** — Manage each opportunity with a **12-step deep analysis**: target users, assumptions, MVP scope, validation order, and more. Steps are phase-based and drive structured LLM outputs.
- **Persona (virtual roles)** — For each opportunity, the app can suggest target-user and investor personas. You can run **persona interviews**: chat with these virtual personas to stress-test your assumptions.
- **Chat studio** — Talk to different AI agents, attach conversations to ideas or opportunities, and capture outputs. A **global chat** panel (e.g. via shortcut) is available from any view.
- **Model center** — Configure one or more LLM backends (OpenAI-compatible APIs). API keys and config live only in local SQLite; nothing is sent to OpSeeky servers.

The product focuses on **actionable outcomes**: concrete next steps, who to interview, what to validate first—not just documents. It does not rely on third-party industry databases; analysis is based on your input and the configured models.

---

## Tech stack

| Layer        | Stack |
|-------------|--------|
| Desktop shell | Tauri 2 |
| Frontend   | React 19, React Router 7, Vite 7, TypeScript |
| Styling    | Single `App.css` + CSS variables (design tokens) |
| Charts     | Recharts; icons: Lucide React |
| Backend / local | Rust: SQLite (rusqlite), HTTP (reqwest), serde, uuid, anyhow |
| Data       | Local SQLite only; schema includes fields ready for future sync (e.g. `cloud_id`, `sync_status`) |

All LLM calls go through the Rust side. The frontend uses `invoke` to Tauri commands; types are aligned in `src/types/storage.ts` and Rust.

---

## Requirements

- **Node**: 18+ (recommend 20+)
- **pnpm**: 8+
- **Rust**: stable (for Tauri 2)
- **Platform**: macOS, Windows, Linux (Tauri targets)

---

## Getting started

### Install dependencies

```bash
pnpm install
```

### Run in development

```bash
pnpm tauri dev
```

### Build for production

```bash
pnpm build
pnpm tauri build
```

Artifacts are under `src-tauri/target/release/bundle/` (e.g. macOS `.app`, Windows installer).

### Checks before commit

```bash
pnpm build
cd src-tauri && cargo check
```

---

## Project layout

```
src/                 # Frontend (React)
├── components/      # Shared UI (workspace layout, global chat, etc.)
├── contexts/        # Global state (e.g. global chat)
├── views/           # Pages: chat studio, ideas, opportunities, persona chat, settings
├── lib/             # storage-api (Tauri invoke), utilities
├── data/            # Nav, steps, copy
├── prompts/        # Expert / opportunity / diagnosis prompts
└── types/           # storage.ts, navigation types

src-tauri/           # Rust backend
├── src/lib.rs       # Tauri commands: storage, model config, chat, ideas, opportunities, diagnosis
└── ...
```

---

## Configuration

- **Models**: In-app Settings → Model center. Add endpoints (base URL, model name, API key). Keys are stored only in local SQLite.
- **Profile**: Settings → Profile (e.g. locale: Chinese / English).

---

## License and branding

OpSeeky Studio CE is the **Community Edition** of OpSeeky Studio. See repository license file for terms. Product name and branding are used for identification only.

---

## Links

- **Documentation**: `docs/` (product plan, architecture, features)
- **Conventions**: See `AGENTS.md` and `.cursor/rules/project-spec.mdc` for dev and AI-collab rules.
