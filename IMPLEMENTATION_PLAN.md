# IMPLEMENTATION_PLAN.md — SprintForge (FS-04)

## 1. Overview

This plan breaks the end-to-end engineering of **SprintForge** into 13 verifiable checkpoints (`Checkpoint 0` through `Checkpoint 12`), progressing from foundation and multi-tenant isolation to core agile workflows, collaboration, async jobs, Stripe billing, analytics, QA, Docker/CI/CD deployment, and submission deliverables.

---

## 2. Technology Stack & Compatibility Strategy

| Layer | Technologies | Target Versions (Compatible LTS/Stable) |
|---|---|---|
| **Frontend** | React, TypeScript (strict), Vite, Tailwind CSS, shadcn/ui, Lucide React, React Router, TanStack Query, Zustand, React Hook Form, Zod, dnd-kit, Recharts, Vitest, React Testing Library | Node 24.x, React 19.x (or 18.3 if peer-dep gated by dnd-kit/shadcn; verify at Checkpoint 1), TypeScript 5.x, Vite 6.x, Tailwind CSS 3.4/4.x |
| **API Gateway** | Node.js, Express.js, TypeScript, Prisma ORM, Helmet, Zod, Pino, express-rate-limit, http-proxy-middleware, Vitest, Supertest | Node 24.18 LTS, Express 4.21/5.x, Prisma 6.x, TypeScript 5.x |
| **Core Backend** | Python, Django, DRF, SimpleJWT, Django Channels, daphne, drf-spectacular, django-filter, Celery, Celery Beat, Redis, psycopg (v3), boto3, stripe, Pytest, pytest-django, python-dotenv | Python 3.13.3, Django 5.2 LTS, DRF 3.15+, Celery 5.4+, Redis 7.x |
| **Database & Infra** | PostgreSQL 16/17/18, Redis 7, MinIO (S3-compatible), Mailpit (SMTP), Docker & Docker Compose, Nginx/Caddy | PostgreSQL 18.6 (local) / PG 16-18 (Docker/CI), Redis 7-alpine |
| **QA & Perf** | Vitest, React Testing Library, Supertest, Pytest, Playwright, k6 or Locust | Latest stable |

> **Compatibility Verification Gate (Checkpoint 1):** Before committing lockfiles, verify `dnd-kit` peer dependencies with React version (React 18.3 vs 19.x) and `psycopg[binary]` wheel availability for Python 3.13 on Windows/Linux.

---

## 3. Phased Checkpoint Roadmap

### Checkpoint 0 — Planning and Environment Audit (Current)
- Audit local environment & tools.
- Produce `AGENTS.md`, `IMPLEMENTATION_PLAN.md`, `PROJECT_STATUS.md`, `REQUIREMENTS_MATRIX.md`.
- Produce architecture, database design, API contract, RBAC matrix, and UI design system docs.
- **Gate:** User approval of planning deliverables before Checkpoint 1 begins.

### Checkpoint 1 — Project Foundation
- Initialize Git repository, `.gitignore`, `.env.example`, and monorepo skeleton (`apps/web`, `apps/gateway`, `apps/api`, `packages/api-client`, `infrastructure`, `scripts`, `tests/e2e`).
- Scaffold React + Vite + Tailwind + shadcn/ui + TypeScript strict app with layout shell and health status view.
- Scaffold Express + TypeScript + Prisma (`gateway` schema) gateway with correlation IDs, Helmet, Pino structured logging, rate limiting, health aggregation (`/health`, `/api/v1/health`), and reverse proxy to Django.
- Scaffold Django 5.2 + DRF + Channels + Celery + `drf-spectacular` project with health check (`/api/v1/health/`).
- Provision `docker-compose.yml` (Postgres, Redis, MinIO, Mailpit, API, Celery worker/beat, Gateway, Web).
- Initial Vitest, Supertest, and Pytest smoke tests.

### Checkpoint 2 — Authentication and Multi-Tenancy
- Custom `User` + `UserProfile` models (`accounts` module).
- Registration, login, logout, email verification (Mailpit), forgot/reset/change password, avatar upload, HttpOnly JWT cookies + rotating refresh tokens + CSRF protection + login rate limiting.
- `Workspace`, `WorkspaceMembership` (5 roles: `OWNER`, `ADMIN`, `PROJECT_MANAGER`, `MEMBER`, `VIEWER`), `WorkspaceInvitation` (`workspaces`, `memberships` modules).
- Workspace creation, slug uniqueness, workspace switching, settings, logo upload, membership management, ownership transfer, archival.
- Tenant isolation middleware/permissions + PostgreSQL RLS policy setup (with transaction-scoped `app.current_workspace_id`) and negative cross-tenant tests.
- Frontend auth pages, onboarding flow, workspace switcher, and team/member management pages.

### Checkpoint 3 — Project and Issue Management
- `Project`, `ProjectMembership` (for restricted visibility), `IssueType`, `IssueLabel`, `IssueLabelAssignment`, `Issue`, `IssueDependency`, `IssueHistory` (`projects`, `issues` modules).
- Atomic per-project issue key generation (`SFG-101`) using row-level locking (`SELECT FOR UPDATE`) on a project sequence counter.
- Full Project CRUD, archive/restore, project member management, default board & workflow auto-creation.
- Full Issue CRUD, archive/restore, subtasks, dependencies (with cycle detection), duplicate, bulk updates, activity history.
- Frontend project list, create project, project overview, issue list, and issue detail drawer/page.

### Checkpoint 4 — Interactive Kanban Board and Custom Workflows
- `Board`, `BoardColumn`, `Workflow`, `WorkflowStatus`, `WorkflowTransition` (`boards`, `workflows` modules).
- Fractional indexing / deterministic position ordering for cards and columns; WIP limit enforcement/warnings; optimistic locking (`version` field) for concurrent updates.
- Custom workflow editor: statuses, categories, colors, allowed transitions, role-based transition guards, required fields on transition, safe status migration/reassignment.
- React Kanban board using `dnd-kit` with optimistic updates + rollback, keyboard accessibility, column add/rename/reorder, quick issue create, filters (assignee, priority, labels, sprint, search), and conflict resolution modal/toast.

### Checkpoint 5 — Agile Sprint and Backlog Management
- `Sprint`, `SprintIssue`, `SprintEvent` (`sprints` module) capturing immutable historical scope/point snapshots.
- Product backlog view, sprint CRUD, capacity, add/remove issues, start sprint (enforcing 1 active sprint per project), complete sprint with rollover of unfinished items.
- Real database-derived analytics: committed/completed/remaining story points, completion %, sprint velocity, burndown chart (Recharts).

### Checkpoint 6 — Collaboration, Attachments, Audit Logs & Real-Time Sync
- `Comment`, `CommentMention` with XSS-safe Markdown rendering and workspace/project authorization validation for `@mentions`.
- `Attachment` backed by S3/MinIO with file size/MIME validation, safe UUID storage keys (`workspaces/{workspace_id}/...`), upload progress, storage quota enforcement, and short-lived presigned download URLs.
- Append-only `AuditLog` capturing actor, action, resource, redacted before/after diffs, timestamp, and correlation ID; immutable at app layer + filters + RBAC-restricted view.
- Real-time Kanban board updates and live activity via Django Channels (Redis channel layer) with tenant-isolated WebSocket group authorization.

### Checkpoint 7 — Asynchronous Processing, Notifications & Webhooks
- Celery + Redis + Celery Beat configuration with tenant-aware, idempotent tasks dispatched via `transaction.on_commit()`.
- `Notification` + `NotificationPreference` (in-app + Mailpit email delivery for assignments, status changes, mentions, comments, deadlines, overdue tasks, invites, sprint completion, billing changes).
- Scheduled Beat tasks: daily overdue checks, weekly project/workspace summaries, webhook retries, temp file cleanup.
- `WebhookEndpoint` + `WebhookDelivery` with event selection, HMAC-SHA256 signing, SSRF protection (blocking private/loopback/link-local IPs in prod), timeouts, delivery history, and manual authorized replay.

### Checkpoint 8 — Stripe Subscription Billing & Resource Limits
- `SubscriptionPlan` (Free ₹0, Pro ₹999, Business ₹2,999 in minor units/paise), `WorkspaceSubscription`, `SubscriptionUsage`, `BillingEvent`.
- Enforce member, active project, active issue, storage quota, and feature gates (custom workflows, webhooks, audit export) in backend services under concurrency.
- Stripe test-mode Checkout Session, Customer Portal, cancellation/downgrade without silent data loss, and `/api/v1/webhooks/stripe/` signature-verified idempotent webhook handler (plus clearly labeled local dev fixture when Stripe test keys are absent).
- Pricing page, billing settings, usage dashboard, invoice history.

### Checkpoint 9 — Dashboards, Analytics, Search & UI Polish
- Workspace Dashboard and Project Dashboard backed by real SQL aggregations and Recharts visualizations.
- Global search across projects, issues, comments (tenant & project-permission scoped), saved filters.
- CSV and PDF report exports (`reports` module).
- Complete dark/light theme support, responsive mobile/tablet/desktop polish, keyboard accessibility, WCAG contrast audit, 403/404/Session Expired/503/500 pages, and verification that zero dead links or non-functional buttons remain.

### Checkpoint 10 — Quality Assurance, Security & Performance Testing
- Target >=80% line coverage across backend (`apps/api`) and gateway (`apps/gateway`) with meaningful tests against real PostgreSQL.
- Cross-tenant negative test suite across all resource types, WebSockets, attachments, exports, and background tasks.
- Playwright end-to-end suite covering critical user journeys.
- Reproducible load tests (k6 or Locust) measuring P50/P95 latency, throughput, error rate, board load time, and concurrent issue creation.
- Security audit & defect remediation.

### Checkpoint 11 — Production Docker & CI/CD Deployment
- Multi-stage production Dockerfiles, `docker-compose.prod.yml`, Nginx/Caddy TLS reverse proxy config.
- GitHub Actions CI/CD workflows (lint, typecheck, unit/integration tests with Postgres/Redis services, migration check, Docker builds, Trivy/pip-audit/npm-audit security checks, E2E smoke tests, gated deploy).
- Backup, migration, and rollback procedures; live smoke verification if cloud host is authorized.

### Checkpoint 12 — Final Submission & Presentation Deliverables
- Deterministic seed command (`Nexus Technologies`, `Vertex Digital`, `Horizon Systems`, 150+ realistic issues, multi-workspace user).
- Complete documentation suite: ER diagram, DB dictionary, OpenAPI/API guide, troubleshooting, demo script, 10-minute presentation outline, reflection template, known limitations.
- Final requirements traceability sign-off against the Definition of Done.

---

## 4. Risks and Mitigation Summary

| Risk | Impact | Mitigation |
|---|---|---|
| Docker Desktop / WSL2 not installed on current Windows workstation | Blocks local multi-container `docker compose up` until installed | Author full Docker Compose stack for CI & Docker hosts; verify native execution path using Python 3.13 venv + Node 24 + local PostgreSQL 18 (and document Redis/MinIO/Mailpit alternatives or Docker requirement clearly). |
| `python` on Windows PATH resolves to Microsoft Store stub | Breaks naive `python` scripts | Explicitly target Python 3.13 (`C:\Users\selva\AppData\Local\Programs\Python\Python313\python.exe`) in setup docs and PowerShell helper scripts. |
| React 19 vs `dnd-kit` peer dependency conflicts | Install/build errors in `apps/web` | Check `@dnd-kit/core` and `shadcn/ui` peer dependency compatibility at Checkpoint 1; pin React 18.3.x LTS if needed before writing UI code. |
| Gateway + Django dual-ORM migration collision | Corrupted PostgreSQL schema | Enforce strict schema split (`public` for Django, `gateway` for Prisma) and separate DB roles (`sprintforge_api_user` vs `sprintforge_gateway_user`). |
| Stripe test-mode INR currency/India account constraints | Checkout/Price creation failure in Stripe test mode | Verify Stripe test account currency capabilities before creating Prices; store currency/plan config in DB/env and provide isolated local test fixture when keys are unavailable. |
| Cross-tenant data leakage via cache/WebSockets/attachments | Critical security failure | Mandatory `workspace_id` resolution from verified membership, tenant-prefixed S3 keys & channel groups, DB RLS defense-in-depth, and automated negative tests on every resource. |
