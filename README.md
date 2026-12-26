# NEXUS AI

### One Platform. Multiple Intelligence Systems. Smarter Decisions.

NEXUS AI is an integrated AI-powered intelligence platform for government tender discovery, procurement analysis, supplier and entity research, market intelligence, and trading analytics. It brings conversational AI, document analysis, eligibility checks, risk review, reporting, and structured data workflows into one application.

The project is designed to be **local-first and cost-conscious**: the default path uses local infrastructure and deterministic engines, with optional Ollama and an explicitly gated Gemini integration for richer AI responses.

---

## Project links

| Resource | Link |
| --- | --- |
| **Live application** | [https://nexus-ai-piq4.onrender.com](https://nexus-ai-piq4.onrender.com) |
| **GitHub repository** | [https://github.com/rahulvarmazwork/NEXUS-AI-](https://github.com/rahulvarmazwork/NEXUS-AI-) |
| **API documentation** | [https://nexus-ai-piq4.onrender.com/api/docs](https://nexus-ai-piq4.onrender.com/api/docs) |
| **OpenAPI spec** | [https://nexus-ai-piq4.onrender.com/api/openapi.json](https://nexus-ai-piq4.onrender.com/api/openapi.json) |
| **Health check** | [https://nexus-ai-piq4.onrender.com/api/v1/health](https://nexus-ai-piq4.onrender.com/api/v1/health) |
| **Project documentation** | [`docs/`](docs/) |
| **Issue tracker** | [GitHub Issues](https://github.com/rahulvarmazwork/NEXUS-AI-/issues) |

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-ES2022-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Deploy](https://img.shields.io/badge/Render-Free%20tier-46E3B7?logo=render&logoColor=white)
![License](https://img.shields.io/badge/License-Not%20specified-lightgrey)

---

## Table of contents

- [About NEXUS AI](#about-nexus-ai)
- [Problem statement](#problem-statement)
- [Project solution](#project-solution)
- [Key features](#key-features)
- [Detailed module explanations](#detailed-module-explanations)
- [System architecture](#system-architecture)
- [NEXUS AI Agent flow](#nexus-ai-agent-flow)
- [Government tender workflow](#government-tender-workflow)
- [Technology stack](#technology-stack)
- [Application architecture](#application-architecture)
- [API integrations and external services](#api-integrations-and-external-services)
- [Database and data flow](#database-and-data-flow)
- [Environment variables](#environment-variables)
- [Installation guide](#installation-guide)
- [Local development](#local-development)
- [Render deployment](#render-deployment)
- [Security and privacy](#security-and-privacy)
- [Project directory structure](#project-directory-structure)
- [Current limitations](#current-limitations)
- [Future roadmap](#future-roadmap)
- [Screenshots](#screenshots)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

---

## About NEXUS AI

### What NEXUS AI is

NEXUS AI is a full-stack intelligence platform that combines several specialized workspaces:

1. **NEXUS AI Agent / BidMitra** — a conversational assistant for tender research, eligibility analysis, document Q&A, risk review, solution planning, and action tracking.
2. **TenderIQ procurement intelligence** — tender discovery, saved tenders, company profiles, eligibility comparison, document checklists, risk analysis, financial calculations, and structured reports.
3. **Trader and market intelligence** — sample market terminal data, charts, technical indicators, FII/DII context, risk calculations, portfolio journaling, and an AI-assisted research assistant.
4. **Procurement market intelligence** — sector/state demand views, historical award records, competition analysis, forecasts, and entity directories.
5. **Overview and entity tools** — government entity classification, department directories, procurement dashboards, supplier/company/material browsers, and an interactive impact graph.
6. **Account and workspace management** — authentication, roles, MFA, sessions, private saved workspace data, document uploads, admin tools, and review/audit screens.

### Why it was developed

Government procurement information is often fragmented across portals, PDFs, corrigenda, and department-specific websites. Suppliers and analysts must manually search notices, extract requirements, verify eligibility, compare options, and prepare bids. Market and company information is similarly spread across filings, portals, and spreadsheets.

NEXUS AI was built to provide a single workspace where users can:

- discover and organize tender opportunities;
- upload and analyze tender documents;
- evaluate eligibility against a company profile;
- identify risks and missing documents;
- generate structured recommendations and reports;
- research suppliers, government entities, awards, and market signals;
- use AI assistance without requiring a paid API by default.

### Who can use it

- **Businesses and suppliers** preparing for government tenders.
- **Procurement teams** tracking notices, deadlines, vendors, and documents.
- **Analysts** reviewing tender risk, award history, and market context.
- **Traders and investors** exploring the market intelligence modules.
- **Administrators and reviewers** managing accounts, roles, audit records, and verification queues.
- **Developers and hackathon judges** evaluating a full-stack AI platform with a documented architecture.

### How NEXUS AI works

At a high level, the application follows this flow:

```text
USER INPUT
    ↓
NEXUS AI FRONTEND
    ↓
AUTHENTICATION / SESSION CHECK
    ↓
EXPRESS BACKEND ROUTES
    ↓
INTELLIGENCE MODULES
    ├── NEXUS AI AGENT
    ├── TENDER INTELLIGENCE
    ├── TRADING INTELLIGENCE
    ├── MARKET / ENTITY INTELLIGENCE
    └── ANALYTICS & REPORTS
    ↓
LOCAL DATA / AI PROVIDERS / FILE PROCESSING
    ↓
STRUCTURED RESULTS
    ↓
FRONTEND RESPONSE
    ↓
USER DECISION
```

The frontend is a React single-page application. The backend is an Express server that serves the API and, in production, the built frontend. Persistent account, agent, and TenderIQ data is stored in SQLite through Node's built-in `node:sqlite` module. Uploaded files are stored on the local filesystem.

---

## Problem statement

NEXUS AI addresses several practical information problems:

| Problem | How NEXUS AI responds |
| --- | --- |
| Tender information is spread across multiple portals and PDFs. | Provides a searchable tender catalog, custom tender upload, official portal links, saved tenders, and source metadata. |
| Eligibility rules are buried in long tender documents. | Uses structured clauses, company profiles, deterministic eligibility checks, risk analysis, and cited evidence where available. |
| Manual document review is slow and error-prone. | Provides document upload, text/page extraction, clause extraction, checklist generation, and document Q&A. |
| Suppliers need to compare companies, vendors, and award history. | Includes company profiles, supplier directories, historical winner records, competition analysis, and an impact graph. |
| Financial planning requires EMD, PBG, fees, and working-capital estimates. | Includes deterministic procurement calculators and a trading risk calculator with estimated Indian charges. |
| Users need separate tools for research, analysis, and reporting. | Combines chat, structured reports, dashboards, charts, checklists, watchlists, alerts, and saved workspace data in one app. |
| AI features can be expensive or unavailable. | Defaults to local/zero-cost processing, optional Ollama, and a hard billing lock for paid cloud AI. |

NEXUS AI does **not** claim to eliminate manual verification. Official tender terms, eligibility decisions, market data, and bid submissions still require review on the issuing authority's portal or licensed data source.

---

## Project solution

NEXUS AI is organized as a unified intelligence workspace rather than a collection of unrelated tools.

- The **NEXUS AI Agent** is the primary conversational interface for open-ended questions, tender analysis, document reasoning, and guided workflows.
- **TenderIQ** provides structured procurement workflows: discovery, company profiles, eligibility, risks, reports, checklists, and saved tenders.
- **Trader intelligence** focuses on market snapshots, technical charts, risk planning, and AI-assisted research.
- **Overview and entity modules** provide broader procurement context through dashboards, directories, and relationship graphs.
- **Account and admin modules** make the platform multi-user, role-aware, auditable, and suitable for private workspaces.

The platform supports two broad data modes:

1. **Structured application data** — user accounts, sessions, workspace state, agent threads, uploaded documents, company profiles, saved tenders, and custom tenders stored in SQLite/filesystem.
2. **Demo/catalog intelligence** — bundled tender, project, company, supplier, material, market, award, and source-registry records used to demonstrate workflows. Records marked `isDemoData` or sample/delayed/unverified should be treated as illustrative until connected to authorized live sources.

---

## Key features

| Module | Implemented capabilities | Important caveat |
| --- | --- | --- |
| NEXUS AI Agent / BidMitra | Conversational chat, agent modes, thread history, attachments, SSE streaming, provider status, evidence viewer, feedback, share links, task/solution/approval workflows. | Uses optional Ollama or gated Gemini; otherwise deterministic local engines produce structured results. |
| Tender discovery | Search, filters, tender details, official portal links, saved tenders, custom tender uploads. | Bundled catalog contains demo records; no live CPPP/GeM scraping is implemented. |
| Tender analysis | Eligibility checks, two-profile comparison, risk analysis, 10-section reports, checklists, document Q&A, EMD/financial calculator. | Eligibility output is decision support, not a guarantee of qualification. |
| Document intelligence | Text/PDF page extraction, clause extraction, cited retrieval, upload scanning, prompt-injection redaction. | No OCR/vision for scanned PDFs or images; scanned content remains unverified. |
| Trader terminal | Sample EOD/delayed quotes, indices, FII/DII sample flows, market score, charts, technical indicators. | Not a licensed live NSE/BSE feed; no broker integration. |
| Trading tools | Risk calculator, Indian charge estimate, portfolio holdings, trade journal, AI research assistant. | Portfolio/journal data is manual and stored in browser local storage. |
| Market intelligence | Sector/state procurement charts, historical award records, competition analysis, forecast scenarios, impact graph. | Based on bundled demo/catalog data; inferred records are explicitly labelled. |
| Accounts and admin | Registration, login, demo login, email verification/reset, Google OAuth option, TOTP MFA, sessions, roles, admin/review/audit pages. | Google OAuth and SMTP require external credentials; admin bootstrap is optional. |
| Workspace | Private saved items, document uploads, agent history, shared conversations, Phase 1 sample workspace. | Some legacy workspace slices persist in browser local storage rather than the account database. |
| API and docs | REST-style `/api/*` endpoints, health endpoints, OpenAPI JSON, Swagger-style `/api/docs`. | Machine-readable spec is available at `/api/openapi.json`. |

---

## Detailed module explanations

### A. NEXUS AI Agent — primary feature

The NEXUS AI Agent is the central conversational experience. It is available through the `/nexus-ai` and `/agent` frontend routes and is branded in the UI as **BidMitra**.

#### Implemented capabilities

- Natural-language prompts in English and Hinglish-aware intent handling.
- Agent modes: `quick`, `research`, `analysis`, and `agent`.
- Conversation threads with titles, pin/archive/delete controls, history search, and message feedback.
- Optional company profile and tender context.
- Document attachments for supported file types.
- Server-sent events for live status, streamed text, reset, completion, and error states.
- Evidence viewer for citations and uploaded document pages.
- Structured reports containing eligibility checks, probability/readiness assessment, risks, solutions, tasks, events, and messages.
- Optional read-only share links with expiry and optional document inclusion controls.
- Provider status display showing whether the active path is Gemini, Ollama, local fallback, or blocked.

#### Actual request lifecycle

1. The user enters a prompt in `IntelligenceAgentPage`.
2. The frontend validates the request and sends `POST /api/agent/bidmitra/stream` with the session cookie, `X-Requested-With: NEXUS-AI`, CSRF-compatible origin, thread ID, message, optional tender ID, company profile, and agent mode.
3. The backend applies authentication, CSRF origin checks, input validation, and a per-user rate limit.
4. The backend loads or creates an `agent_investigations` thread and stores the user message.
5. `resolveAiProviderStatus()` determines the configured provider:
   - `AI_PROVIDER=gemini` is blocked if `ALLOW_PAID_CLOUD_AI` is not `true` or `GEMINI_API_KEY` is missing.
   - `AI_PROVIDER=ollama` checks whether the configured Ollama server is reachable.
   - `AI_PROVIDER=local` always uses the deterministic local path.
6. For non-Gemini providers, the backend runs `runSupervisorPipeline()`, a deterministic multi-step workflow covering intent understanding, tender matching, evidence retrieval, eligibility/risk checks, solutions/tasks, and report generation. Ollama may optionally polish an executive summary when reachable.
7. For a ready Gemini provider, the backend builds context from the company profile, selected tender, uploaded document excerpts, deterministic eligibility pre-checks, historical award lookup, EMD calculations when requested, and recent conversation history. It then streams a Gemini response and can request Google Search grounding.
8. The backend emits SSE events (`thread`, `status`, `delta`, `reset`, `done`, or `error`) and persists messages, evidence, workflow events, checkpoints, and report state in SQLite.
9. The frontend renders markdown responses, sources, activity events, structured analysis sections, and report actions.

#### Supporting agent APIs

The agent API also includes non-streaming and management endpoints such as:

- `POST /api/agent/start` and `POST /api/agent/chat` for structured investigation workflows.
- `GET /api/agent/report/:threadId`, `GET /api/agent/history`, and `GET /api/agent/stream/:threadId`.
- `POST /api/agent/upload` for thread document uploads.
- `POST /api/agent/reassess/:threadId`, task completion, solution selection, and approval decisions.
- Thread patch/delete, message feedback, evidence detail, document download, and share-link management.
- `GET /api/shared/:token` for public read-only shared conversations.

#### AI provider behavior

| Provider setting | Behavior |
| --- | --- |
| `AI_PROVIDER=ollama` | Default. Uses local Ollama when reachable; otherwise deterministic local engines. |
| `AI_PROVIDER=local` | Forces the deterministic local engine path. |
| `AI_PROVIDER=gemini` | Requires `ALLOW_PAID_CLOUD_AI=true` and `GEMINI_API_KEY`; otherwise requests are blocked before any paid call. |
| `ALLOW_PAID_CLOUD_AI=false` | Hard billing lock. Paid cloud AI cannot be invoked accidentally. |

The deterministic fallback is **not** presented as a generative model. It is a rule-based/local extraction and analysis engine (`local-rule-engine-v1` in provider metadata). Ollama is an optional local model path. Gemini is the only configured paid cloud path and is disabled unless explicitly enabled.

### B. Government tender intelligence

TenderIQ provides structured procurement workflows:

- **Tender discovery** — browse and filter catalog/custom tenders by query, state, category, department, status, and estimated value.
- **Tender details** — view authority, portal, dates, estimated value, EMD, tender fee, summary, clauses, and official source links.
- **Custom tender upload** — upload supported document files, scan them, extract text/pages, and store parsed tender records with clauses.
- **Saved tenders** — save tenders for authenticated users and track them through workspace/pipeline views.
- **Eligibility analysis** — compare one or more company profiles against tender clauses using deterministic checks.
- **Risk analysis** — review categorized risks, evidence, readiness scores, and remediation hints.
- **Document checklists** — generate and update mandatory document checklist items per tender.
- **Reports** — generate structured recommendation reports through `/api/ai/report/:id`.
- **Financial calculator** — estimate EMD, performance bank guarantee, tender fee, and working-capital requirements.
- **Tender comparison** — compare catalog/custom tender attributes.
- **Document assistant** — upload or paste document text, extract fields, ask cited questions, and review unresolved fields.

Important boundaries:

- Official bid submission remains on the issuing authority's portal.
- Bundled tender records may be marked `isDemoData`; verify current terms, corrigenda, and deadlines externally.
- Uploaded binary PDFs are parsed through the implemented text-layer extractor; scanned/image-only PDFs require a text layer or external OCR before reliable clause extraction.

### C. Trading intelligence

The trading modules provide market research and planning tools using bundled sample/delayed data:

- **Trader terminal** — instrument selector, quote cards, NIFTY/BANKNIFTY/SENSEX references, FII/DII sample flow cards, 52-week range, market intelligence score, announcements, and links to charts/AI/risk tools.
- **Charts workstation** — candlestick visualization and calculated indicators including RSI, EMA, MACD, VWAP, Bollinger Bands, support/resistance, and volume profile utilities.
- **Risk calculator** — position sizing, stop-loss/target validation, risk/reward presets, lot-size handling, estimated Indian statutory charges, breakeven points, and local calculation history.
- **Portfolio journal** — manual holdings, unrealized/realized P&L, allocation chart, trade journal entries, win rate, and mistake tracking.
- **AI trading assistant** — asks questions against instrument context, technicals, financial ratios, institutional flow samples, announcements, and optional comparison instruments.

All trading outputs are informational. They are not guaranteed returns, broker recommendations, or licensed live market data.

### D. Trader intelligence / procurement market intelligence

The `/trader-intelligence` pages focus on procurement and award context:

- **Market Intelligence** — aggregates indexed tender/project/material data into sector-wise and state-wise charts.
- **Historical Winners** — lists award records and clearly separates `confirmed`, `inferred`, and `candidate` records.
- **Competition Analysis** — compares recorded award values versus estimates and summarizes listed players and suppliers without inventing bidder counts.
- **Opportunities** — surfaces relevant tender opportunities from the available catalog/context.
- **Forecast Lab** — combines analytics dashboard data with scenario-style forecast views.

These modules are intentionally transparent about data quality: missing award values, inferred matches, and absent historical bidder counts are labelled rather than fabricated.

### E. Overview and entities

The overview modules organize broader procurement context:

- **Dashboard** — KPI cards and charts for tenders, projects, companies, suppliers, materials, RFQs, alerts, and review queues using the bundled workspace dataset.
- **Government Entities** — groups procuring authorities into categories such as central government, state government, railways, PSUs, municipal bodies, defence, and educational/research institutions.
- **Department Directory** — browses departments and linked portal/source information.
- **Procurement Overview** — department/state charts, tender lifecycle counts, and project context.
- **Sources registry** — lists official portals and datasets such as CPPP, GeM, GePNIC, MoSPI PAIMANA, data.gov.in, Union Budget, SEBI, MCA, RBI, NSE, BSE, and state e-procurement portals with access/connector status.
- **Companies, Suppliers, Materials** — browses listed-company exposures, supplier profiles, and material price/series data.
- **Impact Graph** — interactive project → tender → entity → material graph with confirmed, inferred, candidate, and needs-review relationship statuses.

### F. Analytics and reports

Implemented analytics/reporting includes:

- `/api/analytics/dashboard` KPIs for tenders analysed, eligibility distribution, high-risk notices, saved tenders, uploaded documents, category breakdown, disqualification reasons, and upcoming deadlines.
- TenderIQ recommendation reports with structured sections.
- Agent investigation reports with messages, evidence, eligibility checks, probability/readiness assessment, risks, solutions, tasks, events, and checkpoints.
- ForecastLab charts and scenario ranges.
- ImpactGraph relationship visualization.
- Checklists, saved tenders, watchlists, alerts, and workspace exports where implemented.

Reports are decision-support artifacts. They should be reviewed against official documents before commercial or legal reliance.

### G. Other implemented modules

- **Authentication pages** — login, registration, demo login, email verification, password reset, admin bootstrap, account settings, MFA, sessions, login history, and account deletion requests.
- **Workspace page** — private saved projects, tenders, companies, materials, reports, research, notification preferences, and scanned user documents.
- **Phase 1 workspace** — sample-data dashboard, search, tender detail, projects, library, chats, and settings persisted in browser local storage.
- **Admin pages** — user management, role assignment, email verification controls, deletion approvals, source registry, review queue, and audit trail.
- **Shared conversations** — public read-only shared agent threads via secure tokens.
- **Landing and privacy pages** — public marketing/privacy content and cookie consent.
- **Theme system** — dark/light theme persisted in the browser.
- **OpenAPI/Swagger UI** — `/api/docs` and `/api/openapi.json`.
- **Standalone Python `agent_service/`** — a FastAPI/LangGraph-oriented service skeleton exists in the repository, but the main Node server and Render deployment do not call it. Treat it as an optional/reference component unless run separately.

---

## System architecture

```mermaid
flowchart TD
    U["User / Browser"] --> FE["React 19 SPA - Vite - Tailwind"]
    FE -->|"fetch /api/* with session cookie"| API["Express 4 API - server.ts"]
    API --> SEC["Security layer - headers, CSRF origin, auth, RBAC, rate limits"]
    SEC --> RT["Route modules"]
    RT --> AUTH["Auth, account, workspace, admin"]
    RT --> TENDER["TenderIQ routes"]
    RT --> AGENT["Agent routes"]
    RT --> AI["Zero-cost AI routes"]
    RT --> HEALTH["Health and OpenAPI"]
    AGENT --> ENGINE["ai-engine/agent - supervisorGraph, documentParser, domainEngines"]
    TENDER --> ENGINE
    AI --> ORCH["ai-engine/services - aiOrchestrator"]
    ENGINE --> LLM["ai-engine/llm - providerConfig, ollamaClient, geminiClient"]
    ORCH --> LLM
    LLM --> OL["Ollama HTTP API - optional local model"]
    LLM --> GE["Gemini API - optional paid cloud"]
    LLM --> FB["Deterministic local engines - extractor, RAG, market analyzer"]
    AUTH --> DB[("SQLite via node:sqlite")]
    TENDER --> DB
    AGENT --> DB
    AI --> DB
    API --> FS[("local_uploads - avatars, documents, agent_documents")]
    API --> VITE["Vite middleware in development"]
    API --> DIST["dist static SPA in production"]
```

### Architecture notes

- `server.ts` is the thin process entrypoint. It initializes SQLite, creates the Express app, attaches Vite middleware in development, serves `dist/` in production, and listens on `PORT`.
- `backend/src/app.ts` mounts route modules and applies JSON parsing, cookies, and security headers.
- `backend/src/middleware/authMiddleware.ts` provides `requireAuth`, `requireRole`, and `requireCsrfOrigin`.
- `ai-engine/` contains the agent pipeline, document parsing, LLM clients, retrieval-style document Q&A, market analysis, and orchestration fallbacks.
- `shared/` contains shared TypeScript types and catalog/intelligence data used by both frontend and backend.
- `src/` contains the React SPA, pages, components, contexts, services, data, utilities, and styles.

---

## NEXUS AI Agent flow

```mermaid
flowchart TD
    S["Start - user submits chat"] --> V["Frontend validation - mode, message, attachments"]
    V --> P["POST /api/agent/bidmitra/stream - cookie auth, CSRF, rate limit"]
    P --> Z{"Provider status"}
    Z -->|"Gemini blocked or key missing"| E1["SSE error - no paid call is made"]
    Z -->|"Ollama or local provider"| L["runSupervisorPipeline - intent, tender match, evidence, eligibility/risk, solutions/tasks, report"]
    L --> O{"Ollama reachable?"}
    O -->|"Yes"| OL["Optional local Ollama executive-summary polish"]
    O -->|"No"| FB["Deterministic local-rule-engine-v1 structured report"]
    OL --> P1["Persist thread, messages, evidence, report"]
    FB --> P1
    P1 --> SSE1["SSE delta + done - frontend renders report"]
    Z -->|"Gemini ready"| CTX["Build context - profile, tender, documents, pre-checks, history"]
    CTX --> GEM["streamBidMitraResponse - configured Gemini model, optional google_search"]
    GEM --> STREAM["SSE status, delta, reset, done"]
    STREAM --> P2["Persist assistant message, citations, evidence, execution status"]
    P2 --> END["End"]
    SSE1 --> END
    E1 --> END
```

The diagram reflects the actual provider gate in `agentRoutes.ts`: paid Gemini is never called unless both `AI_PROVIDER=gemini` and `ALLOW_PAID_CLOUD_AI=true` are set and a valid `GEMINI_API_KEY` exists. The non-Gemini path uses the deterministic supervisor pipeline rather than pretending to be generative AI.

---

## Government tender workflow

```mermaid
flowchart TD
    U["User"] --> Q["Search or filter tenders"]
    U --> UP["Upload tender document"]
    Q --> API["GET /api/tenders"]
    API --> CAT["Shared catalog + custom_tenders SQLite rows"]
    CAT --> DET["Tender detail page"]
    UP --> VAL["File validation and malware heuristic scan"]
    VAL --> PAR["Text/page extraction - no OCR for scanned files"]
    PAR --> CUST["custom_tenders + clauses_json"]
    CUST --> CAT
    DET --> WORK["Eligibility, risk, checklist, report, EMD calculator"]
    WORK --> OUT["Structured result + official portal link"]
    OUT --> U
```

Typical user journey:

1. Open the tender discovery page.
2. Search or filter by keyword, state, category, status, or value.
3. Open a tender and review authority, dates, value, EMD, fee, clauses, and portal link.
4. Save the tender or upload a custom tender document.
5. Run eligibility, risk, checklist, document Q&A, or report generation.
6. Use the agent for conversational analysis or ask follow-up questions.
7. Complete any official action on the issuing authority's portal.

---

## Technology stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Language | TypeScript / JavaScript | Application development across frontend and backend. |
| Frontend | React 19 | SPA UI and component architecture. |
| Build tool | Vite 8 | Dev server, production bundling, manual vendor chunks. |
| Styling | Tailwind CSS 4 | Utility-first UI styling and theme tokens. |
| Backend | Express 4 | REST-style API, middleware, routing, static hosting. |
| Runtime | Node.js 22 | Server runtime and built-in SQLite support. |
| Database | SQLite via `node:sqlite` | Local persistent storage for auth, workspace, agent, and TenderIQ data. |
| AI - local | Ollama HTTP API | Optional local model inference at zero API cost. |
| AI - cloud | Google Gemini via `@google/genai` | Optional paid copilot path with search grounding. |
| AI - fallback | Deterministic TypeScript engines | Local extraction, cited Q&A, market analysis, eligibility/risk logic. |
| Authentication | Custom session auth | Cookie sessions, scrypt passwords, TOTP MFA, Google OAuth option. |
| Validation | Zod | Request payload validation. |
| Charts | Recharts + custom SVG | Dashboards, analytics, candlestick charts, impact graph. |
| Icons | lucide-react | UI icon set. |
| Markdown/diagrams | react-markdown + Mermaid | Rich AI responses and diagram rendering. |
| Email | Nodemailer | Optional SMTP verification/reset emails. |
| Deployment | Render | Hosted web service using `render.yaml`. |
| Optional infra | Docker Compose | Local PostgreSQL schema container and optional Ollama container. |
| Optional service | Python FastAPI/LangGraph skeleton | Standalone `agent_service/` reference component, not wired into the main server. |

### Official documentation links

- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [Express](https://expressjs.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [TypeScript](https://www.typescriptlang.org/)
- [Node.js](https://nodejs.org/)
- [SQLite](https://www.sqlite.org/)
- [Node.js `node:sqlite`](https://nodejs.org/api/sqlite.html)
- [Ollama](https://ollama.com/)
- [Google Gemini API / GenAI](https://ai.google.dev/)
- [Render](https://render.com/docs)
- [Docker Compose](https://docs.docker.com/compose/)

---

## Application architecture

NEXUS AI uses a single Node.js process:

- In **development**, `server.ts` creates the Express app and attaches Vite middleware so frontend and API share one origin.
- In **production**, the same process serves the API and static files from `dist/`, with an SPA fallback for frontend routes.
- The frontend uses hash-based routing through `src/routes/AppRouter.tsx`, so deep links do not require server-side route configuration.
- Context providers manage authentication, theme, legacy workspace state, and the Phase 1 sample workspace.
- Backend route modules are mounted in `backend/src/app.ts`.

### Backend route groups

| Route group | Main responsibilities |
| --- | --- |
| `/api/auth/*`, `/auth/callback` | Registration, login, demo login, MFA, logout, email verification/reset, Google OAuth, session lookup. |
| `/api/account/*` | Profile, photo, password, MFA settings, sessions, login history, OAuth unlink, deletion request. |
| `/api/workspace/*` | Private workspace state and user document uploads/download/delete. |
| `/api/admin/*`, `/api/review/*` | User management, role changes, deletion approvals, audit logs, review status. |
| `/api/tenders*`, `/api/company/profile`, `/api/ai/*`, `/api/checklists/*`, `/api/analytics/dashboard` | TenderIQ catalog, custom tenders, profiles, eligibility, risk, reports, checklists, analytics, OpenAPI/docs. |
| `/api/agent/*`, `/api/shared/:token` | Agent investigations, chat, streaming, uploads, reports, evidence, tasks, solutions, approvals, history, feedback, sharing. |
| `/api/v1/documents/*`, `/api/v1/assistant/*`, `/api/v1/eligibility/*`, `/api/v1/trader/*` | Zero-cost document analysis, tender Q&A, eligibility summaries, market Q&A, news summaries. |
| `/api/v1/health`, `/api/v1/infra/status` | Health and infrastructure/provider status. |

### API surface notes

- Public/read endpoints include health, auth config/session lookup, public tender catalog/detail, analytics dashboard, OpenAPI/docs, auth callbacks, and shared conversation tokens where applicable.
- Most mutating endpoints require authentication and `requireCsrfOrigin`.
- Sensitive endpoints use Zod validation and per-user/IP rate limits.
- Admin endpoints are role-protected; audit/review endpoints require `reviewer` or `administrator`.
- The complete machine-readable API surface is served at `/api/openapi.json` and rendered at `/api/docs`.

---

## API integrations and external services

| Service | Status | How it is used |
| --- | --- | --- |
| Google OAuth 2.0 | Optional | `/api/auth/google/url` and `/auth/callback`; requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. |
| SMTP email | Optional | Verification and password-reset emails through Nodemailer; local preview fallback when SMTP is not configured. |
| Ollama | Optional/default local AI | `OLLAMA_BASE_URL` and `OLLAMA_MODEL`; used for local model calls when reachable. |
| Google Gemini | Optional paid cloud | `AI_PROVIDER=gemini`, `ALLOW_PAID_CLOUD_AI=true`, and `GEMINI_API_KEY`; supports streaming and Google Search grounding. |
| Official procurement portals | Reference/outbound links | Sources such as CPPP, GeM, GePNIC, and state portals are linked or listed in the source registry; no live scraping integration is implemented. |
| Market data providers | Not integrated | Trader pages use bundled sample/delayed data; licensed exchange feeds are not connected. |
| Broker/exchange APIs | Not integrated | Portfolio and journal features are manual/local. |
| Python `agent_service` | Standalone only | FastAPI service skeleton exists but is not invoked by `server.ts` or Render. |

---

## Database and data flow

### Database technology

The application uses **SQLite through Node's built-in `node:sqlite` module**. The database file is controlled by `AUTH_DB_PATH` and defaults to `./data/nexus_auth.db`. The database is initialized with WAL mode, foreign keys, and a busy timeout.

Migrations in `database/migrations/` create and evolve tables for:

- Users, OAuth accounts, sessions, email/reset/MFA tokens, login history, workspaces, user documents, deletion requests, and audit logs.
- Agent investigations, messages, documents, evidence, eligibility checks, probability assessments, risks, solutions, tasks, events, checkpoints, feedback, and shared conversations.
- TenderIQ company profiles, document checklists, saved tenders, and custom tenders.

### File storage

Uploaded avatars, workspace documents, and agent documents are stored under `UPLOAD_STORAGE_DIR`, default `./local_uploads`. Uploads are validated, scanned heuristically, hashed with SHA-256, and stored with metadata in SQLite.

### Browser-local state

Some frontend experiences intentionally persist state in `localStorage`, including:

- `nexus_ai_workspace_state_v1` — legacy workspace preferences and demo slices.
- `nexus_phase1_sample_state_v1` — Phase 1 sample workspace.
- `nexus_trader_portfolio_v1` — manual holdings and trade journal.
- `nexus_risk_calc_history_v1` — risk calculator history.
- Theme and auth-related client state where applicable.

These browser-local records are not a substitute for account-level persistence.

### PostgreSQL note

`docker-compose.yml` can start a local PostgreSQL 16 container and mount `database/schemas/schema.sql`, and health reporting can recognize PostgreSQL-related environment variables. However, the inspected Express runtime persists application data through SQLite; PG variables are not a verified runtime database switch for the main app.

### Render persistence caveat

Render free-tier web services use ephemeral filesystems. SQLite data and uploaded files can be lost on redeploy, restart, or instance replacement unless a persistent disk or external database/object storage strategy is added.

---

## Environment variables

Copy `.env.example` to `.env` for local development. Never commit real secrets.

| Variable | Purpose | Required | Default |
| --- | --- | --- | --- |
| `NODE_VERSION` | Node runtime version for Render | Render recommended | `22` |
| `NODE_ENV` | Runtime environment | Recommended | development unless set; Render uses `production` |
| `PORT` | Server port | Optional | `3000` / Render-managed |
| `AI_PROVIDER` | AI provider selection: `ollama`, `gemini`, or `local` | Optional | `ollama` |
| `ALLOW_PAID_CLOUD_AI` | Hard gate for paid cloud AI | Safety-critical | `false` |
| `OLLAMA_BASE_URL` | Ollama server URL | Optional | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Ollama model name | Optional | `llama3.2:3b` |
| `GEMINI_API_KEY` | Gemini API credential | Conditional | empty |
| `AUTH_DB_PATH` | SQLite database file path | Optional | `./data/nexus_auth.db` |
| `UPLOAD_STORAGE_DIR` | Uploaded file storage directory | Optional | `./local_uploads` |
| `APP_URL` | Public application URL for links/OAuth/CORS | Recommended in production | request-host fallback |
| `CORS_ORIGIN` | Allowed separate frontend origin(s) | Conditional | empty |
| `FRONTEND_URL` | Separate frontend URL / CORS fallback | Conditional | empty |
| `VITE_API_BASE_URL` | Frontend API base for split deployments | Conditional | same-origin empty |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Optional | empty |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Optional secret | empty |
| `ADMIN_BOOTSTRAP_PASSCODE` | Optional initial admin claim passcode | Optional | empty |
| `SMTP_HOST` | SMTP host for email delivery | Optional | empty |
| `SMTP_PORT` | SMTP port | Optional | `587` |
| `SMTP_USER` | SMTP username | Optional | empty |
| `SMTP_PASS` | SMTP password/app password | Optional secret | empty |
| `SMTP_FROM` | Sender identity | Optional | empty |
| `PGHOST` | Optional local Postgres host for Docker/health reporting | Optional | `127.0.0.1` in example |
| `PGPORT` | Optional local Postgres port | Optional | `5432` in example |
| `PGDATABASE` | Optional local Postgres database name | Optional | `nexus_ai` in example |
| `PGUSER` | Optional local Postgres user | Optional | `nexus_dev` in example |
| `PGPASSWORD` | Optional local Postgres password | Optional secret | example-only value |
| `DATABASE_URL` | Optional Postgres/Supabase-style connection string reference | Optional | empty |
| `AGENT_INTERNAL_SECRET` | Shared secret for the standalone Python `agent_service` only | Optional | empty |
| `DISABLE_HMR` | Disables Vite HMR/file watching in development | Dev only | unset |

### Secret-handling rules

- Never upload real API keys, OAuth secrets, SMTP passwords, or `.env` files to GitHub.
- Keep `.env` local; `.env.example` is the safe template.
- Store production secrets in Render Environment variables, not in source code.
- Do not set `ALLOW_PAID_CLOUD_AI=true` or add `GEMINI_API_KEY` unless paid cloud usage is explicitly approved.
- Treat `ADMIN_BOOTSTRAP_PASSCODE`, `GOOGLE_CLIENT_SECRET`, `SMTP_PASS`, `PGPASSWORD`, and `GEMINI_API_KEY` as secrets.

---

## Installation guide

### Prerequisites

- Git
- Node.js 22+
- Bun 1.x — recommended because the repository uses `bun.lock` and Render builds with Bun
- Optional: Ollama for local model inference
- Optional: Docker Desktop for the optional PostgreSQL/Ollama containers

`npm`/`package-lock.json` files are present, but Bun is the verified package-manager path for this repository because the Render blueprint uses `bun install --frozen-lockfile`.

### Step 1 — clone the repository

```bash
git clone https://github.com/rahulvarmazwork/NEXUS-AI-.git
cd NEXUS-AI-
```

### Step 2 — install dependencies

```bash
bun install --frozen-lockfile
```

### Step 3 — configure environment variables

Linux/macOS:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
copy .env.example .env
```

For a basic zero-cost local run, the defaults are usually enough. Set `APP_URL=http://localhost:3000` if you want stable local links. Add Google, SMTP, Ollama, or Gemini values only when those optional integrations are needed.

### Step 4 — run the application

See the next section for development and production-like commands.

---

## Local development

### Start the development server

```bash
bun run dev
```

This runs `tsx server.ts`. The Express API and Vite frontend are served together at:

```text
http://localhost:3000
```

Open the app and verify the backend with:

```bash
curl http://localhost:3000/api/v1/health
```

Expected response includes `"status":"ok"` and provider/database metadata.

### Useful scripts

| Command | What it runs |
| --- | --- |
| `bun run dev` | `tsx server.ts` — development server with Vite middleware. |
| `bun run build` | `vite build` — production frontend build into `dist/`. |
| `bun run start` | `node server.ts` — production-style server used by Render. |
| `bun run lint` | `tsc --noEmit` — TypeScript check. |
| `bun run test` | Backend tests through `tsx --test`. |
| `bun run preview` | `vite preview` — Vite preview server. |

### Optional local Ollama

Install Ollama, pull the configured model, and ensure `OLLAMA_BASE_URL` points to it:

```bash
ollama pull llama3.2:3b
```

Or use the optional Docker profile:

```bash
docker compose --profile ai up -d
docker exec -it nexus-ollama ollama pull llama3.2:3b
```

If Ollama is unavailable, NEXUS AI uses deterministic local processing and reports `local-fallback`/`ollama_unavailable_fallback` in health/provider status.

### Optional local PostgreSQL container

```bash
docker compose up -d postgres
```

This starts a local PostgreSQL container for development/reference use. The main Express app currently persists through SQLite; do not assume the app reads/writes this PostgreSQL database without additional integration work.

### Verify the app

1. Open `http://localhost:3000`.
2. Check `http://localhost:3000/api/v1/health`.
3. Check `http://localhost:3000/api/docs`.
4. Try Demo Mode or register a local account.
5. Run `bun run lint`, `bun run test`, and `bun run build` before submitting changes.

---

## Render deployment

The repository includes `render.yaml`, a Render Blueprint for a free-tier Node web service.

### Deployment workflow

1. Push the repository to GitHub.
2. Sign in to Render.
3. Create a new **Blueprint** or **Web Service**.
4. Connect the GitHub repository.
5. Let Render read `render.yaml`.
6. Confirm the service configuration:
   - Runtime: Node
   - Region: Singapore
   - Plan: Free
   - Build command: `bun install --frozen-lockfile && bun run build`
   - Start command: `npm start`
   - Health check: `/api/v1/health`
7. Configure environment variables in the Render dashboard.
8. Deploy and monitor build/deploy logs.
9. Open the generated `onrender.com` URL.
10. Verify `/api/v1/health` and `/api/docs`.

### Render environment recommendations

Set at minimum:

```text
NODE_VERSION=22
NODE_ENV=production
AI_PROVIDER=ollama
ALLOW_PAID_CLOUD_AI=false
AUTH_DB_PATH=./data/nexus_auth.db
UPLOAD_STORAGE_DIR=./local_uploads
APP_URL=https://your-service.onrender.com
```

Add optional secrets only when needed:

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `ADMIN_BOOTSTRAP_PASSCODE`
- `OLLAMA_BASE_URL` and `OLLAMA_MODEL` if using an external Ollama endpoint
- `GEMINI_API_KEY` only with explicit approval for paid cloud AI

### Current live deployment

- **Live app:** https://nexus-ai-piq4.onrender.com
- **Health endpoint:** https://nexus-ai-piq4.onrender.com/api/v1/health
- **API docs:** https://nexus-ai-piq4.onrender.com/api/docs

At the time of documentation, the health endpoint returned `200 OK` and reported `aiProviderStatus: "ollama_unavailable_fallback"` because no reachable Ollama server was configured for the Render instance. This is expected fallback behavior, not an application outage.

### Free-tier limitations

- Services may sleep after inactivity and take time to wake.
- The filesystem is ephemeral; SQLite data and uploads can disappear on redeploy/restart.
- External AI providers have their own quotas, costs, and availability.
- A public Ollama URL must be reachable if local-model inference is desired; `127.0.0.1` inside Render will not reach a developer's local machine.

---

## Security and privacy

The following controls are implemented in the inspected codebase:

| Area | Implemented controls |
| --- | --- |
| Passwords | OWASP-style scrypt hashing with random salt and timing-safe comparison. |
| Sessions | HttpOnly cookies, secure cookies on HTTPS, SameSite policy, session expiry, revocation, login history, and suspicious-login checks. |
| MFA | TOTP setup/enable/disable, backup codes, short-lived MFA challenges. |
| OAuth | Google OAuth state/nonce validation and timing-safe checks; credentials remain server-side. |
| CSRF | Origin/host validation for mutating requests plus `X-Requested-With` support. |
| Headers/CORS | Security headers, restrictive CORS origin allowlist, credentials only for allowed origins. |
| Rate limits | In-memory rate limits on auth, agent, upload, share, and other sensitive endpoints. |
| Login protection | Failed-attempt tracking, temporary lockout after repeated failures, login audit events. |
| Roles | Visitor, individual user, business supplier, analyst, reviewer, and administrator roles with route guards. |
| Uploads | 5 MB limit, allowed extensions, magic-byte checks, executable/EICAR detection, PDF heuristic flags, filename sanitization, safe path resolution, SHA-256 hashing. |
| Prompt safety | Untrusted document text is sanitized for common prompt-injection phrases before model context use. |
| Auditability | Auth audit logs, login history, workflow events, agent checkpoints, and review/admin pages. |
| Secrets | `.env` ignored; `.env.example` contains placeholders; production secrets intended for hosting environment variables. |

### Privacy notes

- User documents and agent threads are scoped by authenticated user ID.
- Shared conversations use opaque tokens and can be read-only with optional expiry.
- Account deletion requests are reviewed by administrators.
- Browser-local demo/workspace data stays in the user's browser unless sent to the backend.

### Not claimed

- NEXUS AI is not represented as security-certified.
- Upload scanning is heuristic/magic-byte based, not a replacement for enterprise antivirus such as ClamAV.
- Rate limits are process-local and reset when the server restarts or scales horizontally.
- AI outputs can be incomplete, stale, or incorrect and require human verification.

---

## Project directory structure

```text
NEXUS-AI-
├── agent_service/                  # Optional standalone Python FastAPI/LangGraph service skeleton
│   ├── app/
│   │   ├── engines/
│   │   ├── graph/
│   │   ├── schemas/
│   │   └── main.py
│   ├── requirements.txt
│   └── tests/
├── ai-engine/
│   ├── agent/                      # Supervisor pipeline, NLP, domain engines, document parser
│   ├── document-processing/        # Tender text extraction and cited chunks
│   ├── llm/                        # Provider config, Ollama client, Gemini client
│   ├── rag/                        # Local document Q&A
│   └── services/                   # AI orchestrator and market analyzer
├── backend/
│   └── src/
│       ├── app.ts                  # Express app factory and route mounting
│       ├── config/                 # Environment, SQLite, CORS settings
│       ├── middleware/             # Security headers and auth/CSRF/RBAC middleware
│       ├── routes/                 # Auth, account, workspace, admin, health, AI, agent, TenderIQ
│       └── services/               # Sessions, security, OAuth, mailer
├── database/
│   ├── migrations/                 # SQLite migration modules 001-004
│   └── schemas/                    # Optional PostgreSQL reference schema
├── docs/                           # Architecture, API, auth, backend, DB, deployment, env, frontend guides
├── public/                         # Static assets, icons, logo, favicons
├── scripts/                        # Utility scripts
├── shared/
│   ├── data/                       # Tender catalog and platform intelligence data
│   └── types/                      # Shared frontend/backend TypeScript types
├── src/
│   ├── components/                 # UI components, charts, agent UI, layout, auth
│   ├── context/                    # Auth, theme, Nexus, Phase 1 workspace providers
│   ├── data/                       # Demo database, trader data, source registry, Phase 1 samples
│   ├── pages/                      # Route-level feature pages
│   ├── routes/                     # Hash router and route guards
│   ├── services/                   # API clients and frontend service wrappers
│   ├── styles/                     # Global CSS and theme tokens
│   ├── types/                      # Frontend domain types
│   └── utils/                      # Formatters, technical indicators, risk calculator
├── tests/backend/                  # Backend/API/AI tests
├── .env.example                    # Safe environment template
├── .gitignore                      # Ignores env, data, uploads, DB files, dist
├── bun.lock                         # Bun lockfile used by Render
├── docker-compose.yml               # Optional local Postgres and Ollama containers
├── index.html                       # SPA HTML entrypoint
├── metadata.json                    # Project metadata
├── package-lock.json                # npm lockfile present in repo
├── package.json                     # Scripts and dependencies
├── render.yaml                      # Render Blueprint
├── server.ts                        # Main server entrypoint
├── tsconfig.json                    # TypeScript configuration
└── vite.config.ts                   # Vite configuration
```

---

## Current limitations

- **Demo/catalog data:** many tender, project, company, market, and award records are bundled samples or marked `isDemoData`. Live government procurement feeds and licensed market data are not integrated.
- **No live portal scraping:** CPPP, GeM, state portals, NSE, BSE, and similar sources are referenced or linked, but the app does not continuously crawl or sync them.
- **Document intelligence limits:** the implemented parser extracts text layers from PDFs and plain text. Scanned PDFs and images are stored/flagged but not OCR'd or visually understood.
- **AI provider availability:** Ollama must be reachable for local model calls; otherwise deterministic fallback is used. Gemini requires paid credentials and explicit opt-in.
- **Deterministic fallback is not generative AI:** local fallback produces structured/rule-based analysis, not free-form human-like generation.
- **Ephemeral Render storage:** SQLite and uploaded files may not persist across redeploys on the free tier.
- **Single-process architecture:** the app is a single Express/Node process with in-memory rate limits; horizontal scaling would require shared state/rate-limit storage.
- **Browser-local modules:** some workspace, Phase 1, portfolio, and risk-history data is stored only in the browser.
- **Python service not integrated:** `agent_service/` is not called by the main server or Render blueprint.
- **Lockfile split:** Render uses `bun.lock`; `package-lock.json` is present, so Bun is the recommended reproducible install path.
- **Compliance responsibility:** users remain responsible for verifying tender terms, eligibility, financial calculations, market data, and official submissions.

---

## Future roadmap

The following are **future plans**, not implemented features:

- Persistent managed database and object storage for production deployments.
- Authorized live connectors for CPPP, GeM, state procurement portals, MoSPI/PAIMANA, data.gov.in, NSE, BSE, and other licensed sources.
- OCR and vision-capable document processing for scanned PDFs and images.
- Stronger antivirus integration and malware scanning pipeline.
- Improved AI provider orchestration, model routing, caching, evaluations, and cost controls.
- Richer agent memory, scheduling, notifications, and collaborative review workflows.
- More comprehensive frontend/backend test coverage and CI checks.
- Mobile/PWA improvements and offline-tolerant workflows.
- Enterprise administration features such as SSO, audit exports, data-retention controls, and multi-tenant isolation.
- Clearer separation or integration path for the standalone Python `agent_service`.

---

## Screenshots

No project screenshots were found in the repository at the time this README was written, so no image links are included.

To add screenshots later:

1. Create a folder such as `docs/screenshots/`.
2. Capture representative screens:
   - `dashboard.png` — main dashboard/overview.
   - `nexus-ai-agent.png` — BidMitra chat with a structured response.
   - `tender-intelligence.png` — tender discovery or eligibility/report view.
   - `trader-terminal.png` — market terminal or charts.
   - `mobile.png` — responsive mobile view if available.
3. Add Markdown image links using relative paths, for example:

```markdown
![NEXUS AI dashboard](docs/screenshots/dashboard.png)
![BidMitra agent](docs/screenshots/nexus-ai-agent.png)
![Tender intelligence](docs/screenshots/tender-intelligence.png)
![Trader terminal](docs/screenshots/trader-terminal.png)
```

---

## Contributing

Contributions are welcome through the standard GitHub workflow.

### Reporting issues

- Use [GitHub Issues](https://github.com/rahulvarmazwork/NEXUS-AI-/issues) for bugs, documentation problems, and feature requests.
- Include reproduction steps, expected behavior, actual behavior, environment details, and relevant logs/screenshots.
- Do not include secrets, real API keys, personal data, or uploaded confidential documents.

### Development workflow

1. Fork or branch from the latest `main`.
2. Install dependencies with `bun install --frozen-lockfile`.
3. Copy `.env.example` to `.env` and configure only local/test values.
4. Run the app with `bun run dev`.
5. Run checks before opening a pull request:

```bash
bun run lint
bun run test
bun run build
```

6. Keep changes focused and follow existing TypeScript/React/Express conventions.
7. Update relevant files under `docs/` when behavior or setup changes.
8. Do not commit `.env`, `data/`, `local_uploads/`, database files, secrets, or generated `dist/` output.

### Pull requests

Pull requests should describe the problem, implementation approach, testing performed, and any deployment/env changes. Security-sensitive changes should be reviewed carefully and should not weaken existing auth, CSRF, upload, or billing-lock controls.

---

## License

No `LICENSE` file was found in this repository, so no open-source license is claimed. Please contact the repository owner for licensing or reuse permissions. If you are the maintainer and want to publish the project openly, add an appropriate `LICENSE` file and update this section.

---

## Acknowledgements

NEXUS AI is built with and inspired by open-source tools and public-sector information ecosystems, including:

- React, Vite, Express, TypeScript, Tailwind CSS, Recharts, lucide-react, Mermaid, Zod, Nodemailer, QR code generation, and Node.js `node:sqlite`.
- Ollama for optional local model inference.
- Google Gemini API for the optional paid copilot path.
- FastAPI and LangGraph-oriented dependencies in the standalone Python `agent_service/`.
- Public procurement and government data portals referenced in the source registry, including CPPP, GeM, GePNIC, MoSPI PAIMANA, data.gov.in, Union Budget India, SEBI, MCA, RBI, NSE, BSE, and state e-procurement portals.

All external data and AI outputs should be independently verified before use.
