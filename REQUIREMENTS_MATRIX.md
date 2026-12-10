# REQUIREMENTS_MATRIX.md — SprintForge (FS-04)

This traceability matrix tracks every official assignment requirement, architectural rule, and deliverable from Planning (`Checkpoint 0`) through Implementation, Testing, and Verification.

**Legend:** `Planned` | `In Progress` | `Implemented` | `Verified` | `Blocked`

---

## 1. Official Assignment Requirements (1–12)

| ID | Requirement Description | Target Checkpoint | Planned Implementation Paths | Verification / Test Evidence | Status |
|---|---|---|---|---|---|
| **REQ-01** | Shared-schema multi-tenant isolation strategy using `workspace_id` (plus optional PostgreSQL RLS) | CP 2 | `apps/api/common/tenancy/`, `apps/api/modules/workspaces/`, `apps/api/modules/memberships/` | Cross-tenant negative test suite (`tests/test_tenant_isolation.py`) | Planned |
| **REQ-02** | Normalized models for workspace, project, board, issue, sprint, and supporting entities | CP 2–8 | `apps/api/modules/*/models.py`, `docs/database/DATABASE_DESIGN.md` | Django migrations check + PostgreSQL integration tests | Planned |
| **REQ-03** | REST APIs using Django REST Framework with role-based permissions (`OWNER`, `ADMIN`, `PROJECT_MANAGER`, `MEMBER`, `VIEWER`) | CP 2–3 | `apps/api/modules/*/views.py`, `apps/api/common/permissions.py` | DRF permission & RBAC matrix test suite | Planned |
| **REQ-04** | Functional drag-and-drop Kanban board using React (`dnd-kit`) with optimistic updates & persistence | CP 4 | `apps/web/src/features/boards/`, `apps/api/modules/boards/` | Vitest/RTL board tests + Playwright E2E board drag test | Planned |
| **REQ-05** | Custom workflows (custom statuses, colors, categories, transitions, role rules, required fields) | CP 4 | `apps/api/modules/workflows/`, `apps/web/src/features/workflows/` | Transition guard API tests + workflow UI tests | Planned |
| **REQ-06** | Comments, `@mentions`, S3/MinIO attachments, and append-only audit logs | CP 6 | `apps/api/modules/comments/`, `attachments/`, `audit/` | XSS sanitization, signed URL auth, immutability tests | Planned |
| **REQ-07** | Incoming Stripe webhooks (raw body signature verification) and outgoing configurable webhooks (HMAC + SSRF protection) | CP 7–8 | `apps/gateway/src/routes/`, `apps/api/modules/webhooks/`, `billing/` | Supertest raw-body test + SSRF & HMAC delivery tests | Planned |
| **REQ-08** | Asynchronous notifications and scheduled reports using Celery, Celery Beat, Redis, and Mailpit | CP 7 | `apps/api/config/celery.py`, `apps/api/modules/notifications/`, `reports/` | Celery task unit/retry tests + Mailpit delivery check | Planned |
| **REQ-09** | Stripe Billing in test mode with Free/Pro/Business plans and backend-enforced resource limits | CP 8 | `apps/api/modules/billing/`, `apps/web/src/features/billing/` | Quota concurrency tests + Stripe webhook idempotency tests | Planned |
| **REQ-10** | Containerize full application (Web, Gateway, API, Postgres, Redis, Celery, Beat, Mailpit, MinIO) using Docker & Docker Compose | CP 1, 11 | `docker-compose.yml`, `docker-compose.prod.yml`, `apps/*/Dockerfile` | `docker compose up --build` + health checks | Planned |
| **REQ-11** | GitHub Actions pipeline for automated linting, testing, building, security checks, and deployment | CP 11 | `.github/workflows/*.yml` | CI workflow validation & run logs | Planned |
| **REQ-12** | Complete architecture, API, database, testing, setup, security, demo, and presentation documentation | CP 0, 12 | `README.md`, `docs/**/*` | File existence & review checklist | In Progress (CP 0 docs created) |

---

## 2. Technology Stack & Architecture Requirements

| ID | Requirement | Target Checkpoint | Planned Implementation Paths | Verification Evidence | Status |
|---|---|---|---|---|---|
| **TECH-01** | React + TypeScript (strict) + Vite + Tailwind + shadcn/ui + TanStack Query + Zustand + RHF + Zod + Recharts + Vitest/RTL | CP 1–9 | `apps/web/` | `tsc --noEmit`, `npm run lint`, `vitest run`, `vite build` | Planned |
| **TECH-02** | Express.js + TypeScript gateway with Helmet, Zod validation, Pino logging, rate limiting, correlation IDs, health aggregation, reverse proxy | CP 1 | `apps/gateway/` | `tsc --noEmit`, Vitest + Supertest suite | Planned |
| **TECH-03** | Prisma ORM managing separate `gateway` schema exclusively; Django ORM managing core tables exclusively | CP 1 | `apps/gateway/prisma/schema.prisma`, `apps/api/` | Schema privilege & migration isolation verification | Planned |
| **TECH-04** | Django Channels + Redis for real-time Kanban board synchronization | CP 6 | `apps/api/modules/boards/consumers.py`, `apps/gateway/` WS proxy | WebSocket auth & tenant group isolation tests | Planned |
| **TECH-05** | drf-spectacular OpenAPI schema + Swagger UI/ReDoc + typed `@sprintforge/api-client` | CP 1, 9 | `apps/api/config/urls.py`, `packages/api-client/` | OpenAPI schema validation (`spectacular --validate`) | Planned |
| **TECH-06** | Deterministic demo dataset (`Nexus Technologies`, `Vertex Digital`, `Horizon Systems`, >=150 issues, multi-workspace user) | CP 12 (seeders built progressively CP 2–8) | `apps/api/scripts/seed_demo.py` | Idempotent re-run test + count assertions | Planned |
| **TECH-07** | >=80% backend & gateway line coverage + Playwright E2E + k6/Locust performance benchmarks | CP 10 | `apps/api/tests/`, `apps/gateway/src/tests/`, `tests/e2e/`, `scripts/perf/` | Actual coverage & latency reports in `docs/testing/` | Planned |
