# AGENTS.md — SprintForge Engineering & Agent Guidelines

This file defines repository conventions, architectural invariants, and execution rules for AI coding agents and contributors working on **SprintForge** (`FS-04`).

---

## 1. Project Identity

- **Product Name:** SprintForge
- **Project Code:** FS-04
- **Tagline:** Plan Together. Execute Smarter.
- **Architecture:** Modular monolith core backend (Django + DRF + Channels + Celery) behind a thin Express/TypeScript API Gateway (with Prisma for gateway operational metadata) and a React/TypeScript SPA (`apps/web`).
- **Database:** PostgreSQL (shared-schema multi-tenancy keyed by `workspace_id`, strict schema isolation between Django core tables and Prisma `gateway` schema).

---

## 2. Non-Negotiable Architectural Invariants

1. **Django Owns Business Logic & Core Tables:**
   - All authentication, RBAC, multi-tenant isolation, projects, boards, issues, sprints, workflows, comments, attachments, notifications, audit logs, webhooks, billing rules, and analytics live in `apps/api`.
   - Never duplicate business rules, authorization checks, or core database models in `apps/gateway` (Express/Prisma).
2. **Prisma Owns Gateway Operational Schema Only:**
   - Prisma in `apps/gateway` manages **only** the `gateway` PostgreSQL schema (`RequestLog`, `GatewayHealthEvent`, etc.).
   - Never allow Prisma and Django to migrate or modify the same database tables.
   - Gateway and Django must use separate PostgreSQL credentials with least-privilege schema permissions.
3. **Tenant Isolation (`workspace_id`):**
   - Every tenant-owned resource must reference `workspace_id`.
   - Always resolve the active workspace from the authenticated user's verified `WorkspaceMembership` and the URL route (`/api/v1/workspaces/{workspace_id}/...`).
   - Never trust an arbitrary `workspace_id` / `X-Workspace-ID` from headers or request payloads without verifying membership and cross-object consistency (e.g., `issue.project.workspace_id == issue.workspace_id`).
   - All Celery tasks, Django Channels groups, S3/MinIO object keys, exports, search queries, and analytics must be scoped by `workspace_id`.
4. **Raw Stripe Webhook Body Preservation:**
   - `apps/gateway` must forward `/api/v1/webhooks/stripe/` with the **unparsed raw request bytes** intact so Django can verify the `Stripe-Signature` header accurately.
5. **Security & Auth Hygiene:**
   - Use HttpOnly cookies (`access_token`, `refresh_token`) + CSRF protection (`csrftoken` / `X-CSRFToken`) for browser sessions. Never store long-lived auth tokens in `localStorage`.
   - Never commit real secrets, `.env` files, API keys, or private keys. Use `.env.example` with descriptive placeholders.
   - Keep `DEBUG=False` in production configurations.
   - Redact tokens, passwords, signing secrets, and cookies from structured logs and audit logs.
6. **Type Safety & Code Quality:**
   - Frontend (`apps/web`) and Gateway (`apps/gateway`) must compile cleanly with TypeScript `"strict": true`. Never disable strict mode or use `@ts-ignore` to hide errors.
   - Backend (`apps/api`) must pass linting (`ruff`) and full `pytest` suite against real PostgreSQL.

---

## 3. Repository Layout

```text
SprintForge-SaaS/
  apps/
    web/          # React + TypeScript + Vite + Tailwind + shadcn/ui
    gateway/      # Node.js + Express + TypeScript + Prisma (gateway schema)
    api/          # Python + Django + DRF + Channels + Celery
  packages/
    api-client/   # Shared TypeScript API types & client
  infrastructure/ # Dockerfiles, Nginx/Caddy configs, deployment scripts
  docs/           # Architecture, Database, API, Testing, Deployment, Presentation
  scripts/        # Deterministic seeders, setup scripts, k6/Locust perf scripts
  tests/e2e/      # Playwright end-to-end tests
  .github/        # GitHub Actions CI/CD workflows
```

---

## 4. Checkpoint Workflow Rules

1. Work strictly checkpoint-by-checkpoint (`Checkpoint 0` through `Checkpoint 12`).
2. Inspect existing files before modifying; preserve previously verified work.
3. Never silently remove features or relax assertions to make failing tests pass.
4. Never fabricate test counts, coverage, latencies, or live third-party integrations. Clearly distinguish **live verified** integrations from **local development fixtures**.
5. After every checkpoint:
   - Run relevant linters, type checks, builds, and automated tests.
   - Update `PROJECT_STATUS.md` and `REQUIREMENTS_MATRIX.md` with exact file paths, commands executed, and verified results.
   - Report using the standard Checkpoint Completion Format.

---

## 5. Local Environment Notes (Windows Host)

- On this Windows host, `python` on `PATH` may resolve to the Microsoft Store alias (`WindowsApps\python.exe`). Always use the concrete Python 3.13 executable (`C:\Users\selva\AppData\Local\Programs\Python\Python313\python.exe`) when creating the `apps/api/.venv` virtual environment.
- Ensure all shell setup and test instructions support both **Windows PowerShell** and **Linux/macOS** (and Docker Compose when Docker Desktop is available).

---

## 6. Developer-Led, AI-Assisted Development Standards

1. **Developer Ownership:**
   - SprintForge is an individual internship capstone project developed by **Tamizhselvan V** with AI-assisted engineering support.
   - AI acts as a development assistant, technical mentor, and code reviewer. Keep implementations understandable, maintainable, practical, and aligned with requirements, explaining architectural and implementation choices in clear, simple technical language.
2. **Strict Git and GitHub Restrictions:**
   - The developer manually manages all Git and GitHub operations that mutate repository or remote state.
   - **Never execute:** `git init`, `git checkout`, `git switch`, `git add`, `git commit`, `git push`, `git pull`, `git merge`, `git rebase`, `git reset`, `git stash`, branch creation/deletion, or GitHub repo/PR creation, approval, or merging.
   - **Permitted (read-only):** `git status`, `git diff`, `git log`, `git branch --show-current`.
   - Before implementing any checkpoint, inspect the current Git status/branch, notify the developer if the repository or feature branch is not yet created, and wait for the developer to create it before modifying checkpoint implementation files.
   - Provide suggested Git commands separately for manual execution; never commit or push automatically.
3. **Code Quality and Originality:**
   - Write original code following actual project requirements and repository conventions.
   - Prefer simple, readable functions, meaningful names, clear module boundaries, appropriate error handling, reusable components, practical design patterns, concise comments, and consistent formatting.
   - Avoid unnecessary abstractions, excessive comments, repetitive boilerplate, unused dependencies, artificial complexity, generic generated documentation, decorative fluff, redundant wrappers, and overengineering.
   - Do not intentionally introduce flaws or degrade quality. Always check license and attribution requirements before reusing any third-party code.
4. **Documentation Style:**
   - Use natural, concise, professional technical English reflecting verified implementation only—explain what was implemented, why it was needed, how it works, challenges faced, resolutions, and pending work without exaggerated marketing claims or fabricated experiences.
5. **Developer Learning (End of Every Checkpoint):**
   - Always include a **Developer Understanding** section covering:
     1. Main concepts used
     2. Important files to review
     3. How the implementation works
     4. Why the chosen approach was used
     5. Alternative approaches considered
     6. Five relevant technical interview questions
     7. Suggested manual verification steps
     8. Meaningful tasks the developer can personally implement, review, or improve
6. **Pull Request Preparation (End of Every Checkpoint):**
   - Always include a **Pull Request Preparation** section covering:
     - Recommended branch name
     - Files suitable for staging and files to exclude
     - Suggested conventional commit message(s)
     - Suggested PR title & concise factual PR description
     - Actual changes made, tests executed & results, manual testing checklist, and known limitations
7. **Honest Reporting:**
   - Never fabricate test results, implementation evidence, authorship, performance metrics, or Git history. Clearly disclose AI-assisted contributions where required and prioritize genuine developer understanding.

