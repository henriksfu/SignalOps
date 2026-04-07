# SignalOps: Distributed Uptime Monitor & Alerting System

SignalOps is a production-minded, backend-heavy monitoring platform that checks websites/APIs on a schedule, tracks incidents over time, and sends Discord alerts on outages and recovery.

This project is built to showcase software engineering fundamentals for new-grad backend/full-stack roles: architecture, reliability, correctness, testability, and developer experience.

## Why This Project

Most tutorial uptime checkers stop at "ping URL every N seconds." SignalOps goes further with:
- threshold-based state transitions (`UP`, `DEGRADED`, `DOWN`, `PAUSED`)
- incident lifecycle tracking (`OPEN` -> `RESOLVED`)
- alert deduplication/cooldown to reduce noise
- resilient startup and graceful shutdown behavior
- clear API boundaries and typed contracts

## Tech Stack

- Backend: Node.js, TypeScript, Fastify
- Frontend: Next.js (App Router), React, TypeScript, Recharts
- Database: PostgreSQL + Prisma ORM
- Queue/Workers: Redis + BullMQ
- Validation: Zod
- Auth: Email/password + JWT (Fastify JWT)
- Testing: Vitest (unit + integration/API)
- Tooling: pnpm workspaces, Turborepo, ESLint, Prettier
- Infra: Docker Compose, GitHub Actions CI

## Features

### Monitoring and Alerting
- Create, edit, pause, resume, and delete monitors
- Configurable monitor settings:
  - URL, HTTP method, timeout, interval
  - expected status mode (`EXACT` or `RANGE`)
  - optional headers/body
  - degraded latency threshold
  - failure/recovery thresholds
  - region tag for future distributed checks
- Worker-based scheduled checks via BullMQ repeatable jobs
- Check result history with timestamp, status code, latency, outcome, error reason
- State machine transitions: `UP`, `DEGRADED`, `DOWN`, `PAUSED`
- Incident timeline per monitor
- Discord webhook alerts for:
  - outage (`UP -> DOWN`)
  - recovery (`DOWN/DEGRADED -> UP`)
- Alert dedupe/cooldown using persisted `notifications_sent`

### Product and API
- Auth endpoints: register, login, me
- Monitor CRUD + pause/resume endpoints
- Dashboard summary endpoint (uptime %, latency, status counts)
- Incident history and recent check-result endpoints
- Alert channel management + webhook test endpoint
- Service health endpoint
- OpenAPI docs at `/docs`

### Frontend Dashboard
- Auth (login/register)
- Dashboard overview
- Monitors list
- Monitor create/edit form
- Monitor details page with latency chart + recent checks
- Monitor incidents page
- Alert channel settings page

## Architecture

```mermaid
flowchart LR
  UI["Next.js Web App"] --> API["Fastify API (apps/api)"]
  API --> DB["PostgreSQL via Prisma"]
  API --> Q["BullMQ Queue (Redis)"]
  Worker["Checker Worker (workers/checker)"] --> Q
  Worker --> DB
  Worker --> Discord["Discord Webhooks"]
  API --> Docs["OpenAPI /docs"]
```

### Monorepo Structure

```text
apps/
  api/              Fastify API server and modules
  web/              Next.js dashboard
workers/
  checker/          Background check processor + alerting
packages/
  shared/           Shared types, Zod schemas, state/uptime utilities
  config/           Shared config package
prisma/
  schema.prisma     Data model
  migrations/       SQL migrations
  seed.ts           Demo seed
infra/docker/
  api.Dockerfile
  web.Dockerfile
  worker.Dockerfile
.github/workflows/
  ci.yml
  deploy-template.yml
```

## Reliability and Correctness Notes

- Distributed-safe check execution:
  - per-monitor Redis lock (`monitor:lock:<id>`) prevents duplicate concurrent checks
- Scheduler resilience:
  - API starts even if DB/Redis is temporarily unavailable
  - scheduler bootstrap retries every 10s until dependencies recover
- Alert noise control:
  - failure threshold before DOWN
  - recovery threshold before UP
  - cooldown + dedupe key persisted in DB
- Incident consistency:
  - state update + transition + incident open/resolve done in Prisma transaction
- Graceful shutdown:
  - API closes HTTP server, queue connections, Redis, and Prisma cleanly

## Data Model (Prisma)

Core tables:
- `users`
- `alert_channels`
- `monitors`
- `monitor_check_results`
- `monitor_incidents`
- `monitor_state_transitions`
- `notifications_sent`

Notable schema details:
- monitor status enums and expected-status mode enums
- indexed read paths for timeline queries (`monitorId + checkedAt desc`, incidents by status/time)
- unique dedupe key for notifications: `@@unique([monitorId, dedupeKey])`

See [schema.prisma](/Users/henriksachdeva/Desktop/Projects/SignalOps/uptime-monitor/prisma/schema.prisma).

## Local Setup

### Prerequisites
- Node.js 22+
- pnpm 9+
- PostgreSQL 16
- Redis 7

### 1) Configure environment

```bash
cp .env.example .env
```

If using Homebrew Postgres on macOS, set your username in `DATABASE_URL`:

```env
DATABASE_URL=postgresql://YOUR_MAC_USERNAME@localhost:5432/uptime_monitor
```

### 2) Install dependencies

```bash
pnpm install
```

### 3) Start Postgres and Redis

Option A (Docker):
```bash
docker compose up -d postgres redis
```

Option B (Homebrew):
```bash
brew services start postgresql@16
brew services start redis
createdb uptime_monitor
```

### 4) Prepare database

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

### 5) Start the app

```bash
pnpm dev
```

App URLs:
- Web: [http://localhost:3000](http://localhost:3000)
- API: [http://localhost:4000](http://localhost:4000)
- API Docs: [http://localhost:4000/docs](http://localhost:4000/docs)

Demo account from seed:
- Email: `demo@uptime.local`
- Password: `DemoPassword123!`

## Makefile Shortcuts

```bash
make help
make install
make dev
make db-migrate
make db-seed
make test
make build
```

Useful local ops:
- `make services-up`
- `make services-status`
- `make restart-ports` (kills processes on 3000/4000)

## API Surface (Key Routes)

Auth:
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`

Monitors:
- `GET /api/v1/monitors`
- `POST /api/v1/monitors`
- `GET /api/v1/monitors/:id`
- `PUT /api/v1/monitors/:id`
- `DELETE /api/v1/monitors/:id`
- `POST /api/v1/monitors/:id/pause`
- `POST /api/v1/monitors/:id/resume`
- `GET /api/v1/monitors/:id/check-results`
- `GET /api/v1/monitors/:id/incidents`

Dashboard and alerts:
- `GET /api/v1/dashboard/summary`
- `GET /api/v1/alert-channels`
- `POST /api/v1/alert-channels`
- `POST /api/v1/alert-channels/:id/test`
- `GET /api/v1/health`

## Testing and Quality

Run quality gates:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Current test coverage includes:
- monitor state transition logic (unit)
- uptime calculation logic (unit)
- worker alert dedupe behavior (unit)
- API route behavior and validation (integration via Fastify inject)

## CI/CD

GitHub Actions workflow: [ci.yml](/Users/henriksachdeva/Desktop/Projects/SignalOps/uptime-monitor/.github/workflows/ci.yml)
- installs dependencies
- generates Prisma client
- runs migrations
- runs lint, typecheck, tests, build

Deployment starter template: [deploy-template.yml](/Users/henriksachdeva/Desktop/Projects/SignalOps/uptime-monitor/.github/workflows/deploy-template.yml)

## Engineering Decisions and Tradeoffs

- Fastify over Express:
  - better performance and built-in schema-friendly ergonomics for typed APIs
- Prisma for speed of iteration and schema safety
- BullMQ for durable scheduling + queue semantics
- JWT (stateless) for MVP simplicity

Known MVP tradeoffs:
- single-tenant user model (no org/team RBAC yet)
- no refresh-token rotation/session revocation table yet
- Discord is primary alert provider (abstraction exists for additional providers)
- region is currently a metadata field (foundation for true multi-region workers)

## Resume Talking Points

You can describe this project as:
- Built a distributed uptime monitoring platform using Fastify, Prisma, PostgreSQL, Redis, and BullMQ, supporting configurable health checks, incident timelines, and Discord alerting.
- Implemented threshold-based state machine transitions (`UP/DEGRADED/DOWN/PAUSED`) with transactional incident open/resolve flows and alert deduplication.
- Designed a monorepo architecture (API, worker, web, shared package) with strict TypeScript, Zod validation, and CI gates for lint/typecheck/test/build.
- Delivered a production-style developer workflow with Docker Compose, seed data, Makefile commands, OpenAPI docs, and graceful startup/shutdown behavior.

## Future Improvements

- public status page and shareable incident feed
- true multi-region check workers and quorum-based outage confirmation
- additional alert providers (Slack, PagerDuty, email)
- SLO reports and burn-rate alerting
- team workspaces and RBAC

## Screenshots

Add screenshots under `docs/screenshots/` for portfolio presentation.

Suggested captures:
- dashboard overview
- monitors table with statuses
- monitor detail with latency chart
- incident history page
- alert-channel settings page
