# Useful Links

- VM path : docker-projects/CHI-Quantum-Workflow-Assistant/CHI-Quantum-HR-Workflow-Assistant/
- github repo : https://github.com/Center-for-Hybrid-Intelligence/CHI-Quantum-HR-Workflow-Assistant
- URL : https://staging.hybridintelligence.eu/quantum-workflow-assistant/
- Localhost URL : localhost:5000/quantum-workflow-assistant

# Localhost :

- First time : Clone the repo with "git clone https://github.com/Center-for-Hybrid-Intelligence/CHI-Quantum-HR-Workflow-Assistant.git"
- Open Docker
- Open a terminal in the CHI-Quantum-HR-Workflow-Assistant folder
- Run "docker compose up -d --build"
- Go to http://localhost:5000/quantum-workflow-assistant

# VM host / update :

- Connect to the staging VM
- Go to the right folder with "cd docker-projects/CHI-Quantum-Workflow-Assistant/CHI-Quantum-HR-Workflow-Assistant/"
- "git pull" if you made changes
- Run "docker compose -f docker-compose.prod.yml up -d --build"
- Go to https://staging.hybridintelligence.eu/quantum-workflow-assistant/


------

# Introduction

This is the main document regarding the documentation of the Quantum HR Workflow Assistant.

Documentation overview :

This document -> Detailed description and onboarding document. Contains architecture, structure, how to get the project running locally and on the VM, environment variables, docker scripts and known issues

replit.md -> Short description, useful for a quick overview or for AI agents. Contains architecture, features, database and file structure

docs/system-diagram.md -> Contains the Mermaid code to generate a system diagram. Can be used on any Mermaid website (for example https://mermaid.js.org/).

secrets/README.md -> Explains the use of the three secret files

docs folder :
- Prompts.md and REPLIT_CREATION_GUIDE.md are historical and refer to the behavior in the early stages of development.
- docs/system-diagram.md -> Mentioned before
- USER_GUIDE.md -> Contains the user guide displayed in the website on first visit and when opening the guide.


-------------


# CHI Quantum HR Workflow Assistant

An AI-powered assistant that walks HR professionals in the quantum computing industry through a **5-step workflow** for defining, drafting, optimizing, and planning the hiring of a new role — grounded in a database of 3,600+ real quantum job listings.

For what the product *does*, see the [User Guide](docs/USER_GUIDE.md). For how the pieces fit together (routes, middleware, DB, AI call flow), see the [System Diagram](docs/system-diagram.md). This README is about running and modifying the code.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript, Vite, TailwindCSS, shadcn/ui, TanStack Query, Wouter |
| Backend | Express 5, TypeScript, Server-Sent Events for streaming |
| Database | PostgreSQL via Drizzle ORM |
| AI | Anthropic Claude only (Sonnet 4.6 / Haiku 4.5) — see [Known quirks](#known-quirks) |
| Runtime | Node 20, `tsx` in dev, esbuild bundle (`script/build.ts`) in prod |

## Project structure

```
client/src/
  pages/home.tsx           Main chat page: tabs, step navigation, chat, canvas/roadmap panels
  components/home/         Feature components (ModelSelector, StepIndicator, RoadmapPopup, ...)
  lib/session.ts           Client-side session ID (localStorage UUID sent as X-Session-ID header)

server/
  routes.ts                All API routes, rate limiting, per-step system prompts, SSE streaming
  llm.ts                   Anthropic SDK wrapper (streamChat / generateMessage)
  storage.ts               DatabaseStorage — Drizzle queries behind an IStorage interface
  db.ts                    Drizzle/Postgres connection
  jobDatabase.ts           Loads database/processed_offers_230125.xlsx at startup, builds the
                            market-summary context injected into every AI call
  userModel.ts             "Hybrid Intelligence" session model — adapts scaffolding/trust mode
                            per session based on past behaviour (see docs/system-diagram.md)
  replit_integrations/     Legacy Replit AI Integrations scaffolding (chat/image) — not the
                            code path used by routes.ts; see Known quirks

shared/schema.ts            Drizzle table defs (workflows, messages, hiSessions), Zod schemas,
                            MODEL_OPTIONS (the only source of truth for which models are offered)

database/                   processed_offers_230125.xlsx — the quantum job listings dataset.
                            Never served over HTTP; loaded into memory at server startup only.

docs/                        See "Documentation map" below.
```


## Environment variables

See `.env.example`. In practice only one key matters currently:

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `AI_INTEGRATIONS_ANTHROPIC_API_KEY` | yes | The only LLM provider actually wired up (see below) |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | no | Unused — see [Known quirks](#known-quirks) |
| `AI_INTEGRATIONS_GEMINI_API_KEY` | no | Unused — see [Known quirks](#known-quirks) |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Start Express + Vite dev server with hot reload |
| `npm run build` | Bundle client (Vite) and server (esbuild) into `dist/` |
| `npm start` | Run the production build (`dist/index.cjs`) |
| `npm run check` | TypeScript type-check (`tsc`, no emit) |
| `npm run db:push` | Push `shared/schema.ts` to the database via Drizzle Kit (no migration files — schema is pushed directly) |

There is no automated test suite in this repo yet.

## Deployment

`docker-compose.prod.yml` builds the `production` Dockerfile stage and reads secrets from `./secrets/*.txt` (see `secrets/README.md`) rather than plain env vars:

```sh
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
```

The app expects to sit behind a reverse proxy on the external `caddy` Docker network (see the `networks.caddy.external` block in both compose files) and is served under the `/quantum-workflow-assistant` base path (`VITE_BASE_PATH`).

## Documentation map

| File | Status |
|---|---|
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Current — end-user guide to the 5-step workflow |
| [docs/system-diagram.md](docs/system-diagram.md) | Current — architecture, request pipeline, message flow, rate limiting (Mermaid diagrams) |
| [docs/REPLIT_CREATION_GUIDE.md](docs/REPLIT_CREATION_GUIDE.md) | Historical — the original Replit Agent build log for the app's first incarnation ("HI Business Model Innovation" workshop tool), kept for reference on prompting technique, not current behavior |
| [docs/Prompts.md](docs/Prompts.md) | Historical — raw prompts from that original build |
| `replit.md` | Replit-Agent-facing project summary, kept in sync with current behavior |
| `secrets/README.md` | How to populate `./secrets/*.txt` for `docker-compose.prod.yml` |

The product pivoted from a general "Business Model Innovation" workshop tool into the current quantum-HR hiring assistant; the two historical docs above describe the pre-pivot product and are useful only as a record of the original build process.

## Known quirks

- **Anthropic-only despite multi-LLM scaffolding.** `package.json` still depends on `openai` and `@google/genai`, and `server/replit_integrations/` has OpenAI/Gemini-shaped code, but `server/llm.ts` and `shared/schema.ts:MODEL_OPTIONS` only wire up Anthropic Claude models. If you're asked to re-add another provider, `server/llm.ts` is the only file that needs a new code path; `MODEL_OPTIONS` is what drives the model dropdown.
- **Session model is per-`X-Session-ID`, not per-user-account.** There is no auth. The client generates a UUID into `localStorage` (`client/src/lib/session.ts`) and sends it as `X-Session-ID` on every request; `server/userModel.ts` uses it to track adaptive behavior (`hiSessions` table) across workflows from the same browser.
- **`canvasData` / Business Model Canvas plumbing is dead code under the current prompts.** `shared/schema.ts` (`canvasData`, `CanvasData`), `server/routes.ts` (`extractCanvasData`, `<!--BMC_START-->...<!--BMC_END-->` markers), and `client/.../CanvasPopup.tsx` are all still wired up and carried over from the pre-pivot "Business Model Innovation" product, but none of the current `STEP_SYSTEM_PROMPTS` in `routes.ts` instruct the AI to ever emit a `BMC_START` block — so `canvasData` never actually populates and `CanvasPopup` never renders in the current product. Safe to remove if you're cleaning up, or to intentionally re-wire if canvas support comes back.