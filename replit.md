# CHI Quantum HR Workflow Assistant

## Overview
An AI-powered chat application for HR professionals in the quantum computing industry. Users create workflow tabs, each guiding them through a 5-step hiring process (define → analyze → draft → optimize → strategize), grounded in a database of 3,600+ real quantum job listings.

This project pivoted from an earlier "HI Business Model Innovation" workshop tool (5 generic workshop steps, Business Model Canvas). Some legacy scaffolding from that version remains in the code but is inert — see "Legacy carryover" below. Full architecture detail (diagrams, request pipeline, rate limiting) lives in `docs/system-diagram.md`; the end-user guide is `docs/USER_GUIDE.md`.

## Architecture
- **Frontend**: React + TypeScript with Vite, TailwindCSS, shadcn/ui components
- **Backend**: Express.js with streaming SSE responses
- **Database**: PostgreSQL via Drizzle ORM
- **AI**: Anthropic Claude only (Sonnet 4.6 / Haiku 4.5) — see `MODEL_OPTIONS` in `shared/schema.ts`. `openai` and `@google/genai` packages are still installed but unused by the active code path.

## Key Features
- Tabbed interface for multiple concurrent workflows (up to 10 per session)
- 5-step guided hiring process per workflow (one conversation with full cross-step context)
- Real-time AI response streaming via SSE
- Step navigation with progress indicators; "Next Step" gated on an AI-emitted `<!--NEXT_STEP_READY-->` marker
- Markdown rendering for AI responses (including table support)
- Company URL input in Step 1 for contextual AI guidance (fetched + summarized server-side, cached)
- Quantum job-market database (Excel, loaded at startup) grounds every step's suggestions in real listing statistics
- Step 5 ends every response with a complete, updated hiring roadmap table (Phase / Action / Timeline / Type / Owner / Dependencies), viewable full-page via `RoadmapPopup`
- "Hybrid Intelligence" adaptive session model (`server/userModel.ts`, `hiSessions` table) — tracks trust mode and scaffold level per session and adjusts prompt tone accordingly
- Rate limiting: 30 msg/min, 150 msg/day, 500 msg/workflow, 2000 chars/message (all per session ID, no auth)

## The 5 Steps
1. Define the Hiring Need
2. Analyze Job Requirements (against the quantum job-market database)
3. Generate Job Post Draft
4. Optimization (LinkedIn, D&I, ATS/SEO, social)
5. HR Strategy — Implementation Roadmap

## Database Schema
- `workflows` — id, sessionId, title, workflowName, companyUrl, selectedModel, currentStep (1-5), canvasData (JSONB, legacy/unused), timestamps
- `messages` — id, workflowId (FK, cascade delete), role (user/assistant), content, step, createdAt
- `hiSessions` — id (= session ID), workflowCount, avgTurnsPerStep, trustMode, scaffoldLevel, sessionContext, timestamps — backs the adaptive session model

## File Structure
- `client/src/pages/home.tsx` — Main chat page with tabs, step navigation, roadmap panel, company URL input
- `server/routes.ts` — API routes, per-step system prompts, rate limiting, SSE streaming, canvas extraction (legacy)
- `server/llm.ts` — Anthropic SDK wrapper (`streamChat` / `generateMessage`)
- `server/jobDatabase.ts` — Loads the quantum job Excel file at startup, builds the market-summary context
- `server/userModel.ts` — Hybrid Intelligence adaptive session model
- `server/storage.ts` — Database storage layer
- `server/db.ts` — Drizzle database connection
- `shared/schema.ts` — Database schema, types, and `MODEL_OPTIONS`

## Legacy carryover (from the pre-pivot Business Model Innovation app)
- `canvasData` field, `CanvasData` interface, `extractCanvasData()`, and `CanvasPopup.tsx` still exist and are wired up end-to-end, but none of the current `STEP_SYSTEM_PROMPTS` instruct the AI to emit the `<!--BMC_START-->...<!--BMC_END-->` markers they parse — so canvas data never actually populates today. Safe to remove during cleanup.
- `docs/REPLIT_CREATION_GUIDE.md` and `docs/Prompts.md` document the original build and are kept for historical reference only.

## Environment
- `AI_INTEGRATIONS_ANTHROPIC_API_KEY` required
- PostgreSQL via `DATABASE_URL`
- Port 5000
