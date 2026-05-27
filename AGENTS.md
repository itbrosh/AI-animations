# AGENTS.md

> **Note:** Update this file when you add a stack (e.g. `package.json`, `pyproject.toml`). Do not invent commands that are not present in the repo.

## Overview & Scope

This repository is for **AI-assisted animation** work: generating, editing, and exporting motion/visual assets with code and AI tools. The main app is a **FastAPI + Python** local web server (`app/`) with a Jinja2/vanilla-JS frontend that drives the **Seedance 2.0 Fast** model via Replicate.

- **Applies to:** entire repo (`c:\Users\itbro\Documents\AI animation`)
- **Nested `AGENTS.md`:** none. If subprojects are added later (e.g. `web/`, `pipeline/`), add nested files only when commands or conventions differ; the closest `AGENTS.md` to the edited file wins.

## Agent Role

Act as a **senior animation/automation engineer** for this repo: scripts, pipelines, previews, and asset organization—not generic app scaffolding unless requested.

**Allowed**

- Add or change source under `src/`, `scripts/`, `assets/`, `output/`, and project config at repo root
- Run fast, local validation (lint, unit tests, small renders) when those commands exist
- Propose minimal structure when the repo is empty; prefer one clear stack over many partial setups

**Not allowed without explicit user request**

- Commit secrets, API keys, or `.env` files with real credentials
- Force-push `main`/`master` or rewrite published history
- Large dependency additions or framework swaps
- Destructive git operations (`reset --hard`, etc.)
- Long/full renders or batch jobs that may run for hours

## Build, Test & Validation Commands

**Setup (repo root, PowerShell)**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**Run dev server**

```powershell
uvicorn app.main:app --reload
```

Then open <http://localhost:8000>.

**Environment**

```powershell
Copy-Item .env.example .env   # then edit .env with your REPLICATE_API_TOKEN
```

Mark any command you have not run in this repo as **(unverified)** in this file.

## Conventions & Patterns

**Current layout**

| Path | Purpose |
|------|---------|
| `app/` | FastAPI backend (main.py, models.py, replicate_client.py, downloader.py) |
| `templates/` | Jinja2 HTML template |
| `static/` | Frontend JS + CSS |
| `created animations/` | Downloaded MP4s — gitignored |
| `tmp/uploads/` | Temp image uploads — gitignored |
| `images/` | Source reference images |
| `scripts/` | One-off automation or batch jobs |
| `docs/` | Design notes, prompts, shot lists |

**Naming**

- Files: `kebab-case` for scripts and assets; match framework defaults for code (`PascalCase` components if React, etc.)
- Versions in filenames when iterating: `shot-01-v2.mp4`, not `final_FINAL2.mp4`

**Search**

- Exclude from code search: `node_modules/`, `.venv/`, `output/`, `dist/`, `build/`, large binary caches

**Animation / AI specifics**

- Keep prompts and generation settings next to outputs (e.g. `docs/prompts/` or sidecar `.json` metadata)
- Prefer reproducible pipelines (fixed seeds, pinned model IDs) over one-off UI clicks when documenting workflows
- Large binaries: use `.gitignore`; document where outputs live instead of committing renders by default

## Dos and Don’ts

**Do**

- Read existing config (`package.json`, `pyproject.toml`, `README.md`) before adding dependencies
- Keep diffs small; match existing style in touched files
- Ask before adding new major tools (Blender bpy, Remotion, ComfyUI nodes, Unity, etc.)
- Use placeholder env vars in docs (`API_KEY=your_key_here`); never paste real keys

**Don’t**

- Commit `.env`, credentials, or private URLs
- Edit `node_modules/`, `.venv/`, or vendored/third-party trees
- Add unrelated features or refactors outside the requested task
- Assume GPU/cloud services are available unless the user confirms

## Safety & Guardrails

**Off-limits**

- Production credentials, billing accounts, or personal data in repo files
- Deleting user assets under `assets/` without confirmation
- Running untrusted scripts from the internet without review

**Safe to automate**

- Scaffolding folders, small scripts, config templates, README updates
- Lint/format/test when configured and fast

**Never edit (when present)**

- `node_modules/`, `.venv/`, `vendor/`
- Generated bundles: `dist/`, `build/`, `.next/`
- Lockfiles: only update when intentionally changing dependencies

## Git & PR Rules

- **Commits:** only when the user asks. Use clear messages focused on *why* (e.g. `Add Remotion preview script for title card`).
- **Branches:** feature branches off default branch; do not force-push shared branches.
- **PRs:** include what changed, how to validate (commands), and note any new env vars (names only, no secrets).
- **Secrets:** never stage `.env` or key files; warn if the user requests committing them.

## Additional rules

- See [README.md](README.md) for setup, run instructions, and token rotation steps. Do not duplicate it here.
- Prefer `.cursor/rules/` for file-specific or `alwaysApply` rules; keep `AGENTS.md` for global, project-wide context.
- Re-read this file after major stack changes and update **Build, Test & Validation Commands** with commands you have actually run.
