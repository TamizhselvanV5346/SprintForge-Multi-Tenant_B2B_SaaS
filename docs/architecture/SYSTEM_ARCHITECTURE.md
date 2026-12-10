# SYSTEM_ARCHITECTURE.md — SprintForge (FS-04)

## 1. Architectural Style

SprintForge uses a **Modular Monolith** core backend (`apps/api`, Django + DRF + Channels + Celery) fronted by a **Thin API Gateway** (`apps/gateway`, Node.js + Express + Prisma) and a **Single-Page Application** (`apps/web`, React + TypeScript + Vite).

This separation satisfies both enterprise modularity and strict non-duplication of business logic:

- **React SPA (`apps/web`):** Presentation, client-side routing, optimistic Kanban interactions (`dnd-kit`), form validation (Zod + React Hook Form), server state caching (TanStack Query), UI state (Zustand), and data visualization (Recharts).
- **Express API Gateway (`apps/gateway`):** Same-origin edge ingress for `/api/*` and `/ws/*`, security headers (`helmet`), correlation ID injection (`X-Correlation-ID`), structured request logging (`pino`), distributed/edge rate limiting, coarse envelope validation, aggregated `/health` checks, raw-body preservation for Stripe webhooks, and operational metadata persistence in PostgreSQL (`gateway` schema via Prisma).
- **Django Core Backend (`apps/api`):** Single source of truth for authentication, RBAC, multi-tenant isolation, domain models, business rules, workflow transitions, sprint analytics, audit logs, Celery background jobs, WebSocket channels, S3/MinIO signed URLs, and Stripe billing state.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    Browser["Browser (React SPA - apps/web)"]
    Proxy["Reverse Proxy (Nginx / Caddy in Prod)"]
    Gateway["Express API Gateway (apps/gateway - Node/TS)"]
    API["Django REST + Channels (apps/api - Python)"]
    CeleryW["Celery Workers"]
    CeleryB["Celery Beat Scheduler"]
    PG[("PostgreSQL (public: Django | gateway: Prisma)")]
    Redis[("Redis (Broker, Channel Layer, Cache/Limits)")]
    MinIO[("MinIO / S3 Object Storage")]
    Mailpit["Mailpit / SMTP"]
    Stripe["Stripe Billing API (Test Mode)"]

    Browser -->|"HTTPS / WSS (Same-Origin)"| Proxy
    Proxy -->|"Static Assets"| Browser
    Proxy -->|"/api/* & /ws/*"| Gateway
    Gateway -->|"Operational Logs (Prisma - gateway schema)"| PG
    Gateway -->|"HTTP / WS Proxy + X-Correlation-ID"| API
    API -->|"Core Domain ORM (public schema)"| PG
    API -->|"Channels Layer & Cache"| Redis
    API -->|"Presigned S3 Ops"| MinIO
    API -->|"Dispatch on_commit"| Redis
    Redis --> CeleryW
    CeleryB -->|"Periodic Schedules"| Redis
    CeleryW -->|"ORM & Audit/Billing Updates"| PG
    CeleryW -->|"Transactional Emails"| Mailpit
    CeleryW -->|"Outgoing Webhooks (HMAC)"| Browser
    Stripe -->|"POST /api/v1/webhooks/stripe/ (Raw Body)"| Gateway
    API -->|"Checkout / Portal API"| Stripe
```

---

## 3. Database Schema & Credential Separation

Django ORM and Prisma ORM **never** share tables or migrations:

| Component | PostgreSQL Role | Default Schema | Owned Tables | Privileges |
|---|---|---|---|---|
| **Django (`apps/api`)** | `sprintforge_api_user` | `public` | All core business tables (`accounts_*`, `workspaces_*`, `projects_*`, `issues_*`, `sprints_*`, `billing_*`, etc.) | Full DML/DDL on `public`; `NOBYPASSRLS` for runtime role so Row-Level Security applies |
| **Express (`apps/gateway`)** | `sprintforge_gateway_user` | `gateway` | `gateway.gateway_request_logs`, `gateway.gateway_rate_limit_events`, `gateway.gateway_health_checks` | DML/DDL strictly restricted to `gateway` schema; zero access to `public` |

---

## 4. Authentication & CSRF Flow (Cookie-First Security)

Browser sessions avoid `localStorage` for sensitive tokens:

```mermaid
sequenceDiagram
    actor User
    participant Web as React SPA
    participant GW as Express Gateway
    participant API as Django API

    User->>Web: Submit Login Form
    Web->>GW: POST /api/v1/auth/login/ (with X-Correlation-ID)
    GW->>API: Proxy request + forward headers
    API-->>GW: 200 OK + Set-Cookie: sf_access (HttpOnly), sf_refresh (HttpOnly), csrftoken
    GW-->>Web: Forward cookies + user summary JSON

    Note over Web,API: Subsequent Mutations (POST/PATCH/DELETE)
    Web->>GW: POST /api/v1/workspaces/{id}/issues/ + Cookie + X-CSRFToken
    GW->>API: Proxy cookies & CSRF header intact
    API->>API: Validate JWT cookie, CSRF token, WorkspaceMembership & RBAC
    API-->>GW: 201 Created
    GW-->>Web: 201 Created

    Note over Web,API: Token Refresh on 401
    Web->>GW: POST /api/v1/auth/refresh/ (sf_refresh cookie)
    GW->>API: Proxy refresh request
    API->>API: Rotate refresh token, blacklist old jti
    API-->>GW: 200 OK + new sf_access & sf_refresh cookies
```

---

## 5. Multi-Tenant Request & Isolation Flow

```mermaid
flowchart TD
    Req["Incoming Request: /api/v1/workspaces/{workspace_id}/..."]
    GW["Express Gateway: Attach Correlation-ID, Rate Limit, Log Metadata"]
    Auth["Django JWT Cookie Authentication -> request.user"]
    Resolve["Tenant Middleware / View Mixin: Load Workspace by UUID (not archived/deleted)"]
    Member["Verify Active WorkspaceMembership(user, workspace)"]
    RLS["Set PostgreSQL Transaction Context: SET LOCAL app.current_workspace_id = workspace_id"]
    RBAC["Evaluate Workspace Role + ProjectMembership (if project-restricted)"]
    Service["Domain Service: Validate cross-object workspace_id equality"]
    Resp["Scoped Response (No cross-tenant records or leaked existence)"]

    Req --> GW --> Auth --> Resolve --> Member --> RLS --> RBAC --> Service --> Resp
```

### Tenant Isolation Defense-in-Depth Layers
1. **Route-Derived Tenant Context:** `workspace_id` comes strictly from the verified URL path matched against an active `WorkspaceMembership` (never trusted blindly from request body or custom headers).
2. **Queryset Scoping:** Base tenant manager/queryset helper filters `.filter(workspace_id=workspace.id)` on all domain models.
3. **Cross-Object Integrity:** Serializers and services verify that linked entities (`board.project`, `issue.project`, `sprint.project`, `parent_issue`, `assignee` membership) belong to the exact same `workspace_id`.
4. **PostgreSQL Row-Level Security (RLS):** Transaction-scoped `SET LOCAL app.current_workspace_id` enforced on core tenant tables for the non-superuser runtime DB role (`NOBYPASSRLS`), safely reset at transaction end to prevent connection-pool bleed.
5. **Channel & Storage Isolation:**
   - Django Channels WebSocket groups use `board_{workspace_id}_{board_id}` after verifying membership in the ASGI handshake.
   - MinIO/S3 keys are generated as `workspaces/{workspace_id}/projects/{project_id}/issues/{issue_id}/{uuid}_{safe_filename}` and served only via short-lived presigned URLs after authorization.

---

## 6. Stripe Webhook Raw-Body Preservation

Express JSON middleware (`express.json()`) corrupts the exact byte payload needed by `stripe.Webhook.construct_event(payload, sig_header, endpoint_secret)`.

**Gateway Rule:**
- Mount the `/api/v1/webhooks/stripe/` proxy route **before** global `express.json()` middleware (or skip JSON parsing on that path) and stream/pipe the raw bytes with `Content-Type` and `Stripe-Signature` intact directly to Django.

---

## 7. Real-Time & Async Architecture

- **WebSockets (`/ws/workspaces/{workspace_id}/boards/{board_id}/`):** Express proxies WebSocket upgrades (`ws: true`) to Django Daphne/ASGI; Redis acts as the Channels backing layer. Board mutations commit to PostgreSQL first, then broadcast minimal delta events inside `transaction.on_commit()`.
- **Celery + Redis + Beat:** Heavy/external work (emails via Mailpit/SMTP, outgoing HMAC webhooks with SSRF guards, daily overdue checks, weekly summary reports, PDF/CSV exports, attachment cleanup) runs asynchronously with exponential backoff retries (`max_retries=5`) and idempotency keys.
