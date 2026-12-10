# Changelog

All notable changes to **SprintForge (FS-04)** are documented in this file.

## [0.1.0-cp1] - Checkpoint 1: Project Foundation (In Progress)
- Initialized monorepo layout (`apps/web`, `apps/gateway`, `apps/api`, `packages/api-client`, `infrastructure`, `scripts`, `tests/e2e`).
- Added Docker Compose local infrastructure (`postgres`, `redis`, `minio`, `mailpit`, `api`, `celery_worker`, `celery_beat`, `gateway`, `web`) and least-privilege PostgreSQL schema init script (`public` vs `gateway`).
- Scaffolded Django + DRF + Channels + Celery backend with `/api/v1/health/` and OpenAPI schema endpoints.
- Scaffolded Express + TypeScript + Prisma gateway with correlation IDs, Helmet, rate limiting, raw-body Stripe passthrough, and `/health` aggregation.
- Scaffolded React + TypeScript (strict) + Vite + Tailwind web client with light/dark theme toggle and system health status card.

## [0.0.1-cp0] - Checkpoint 0: Planning & Environment Audit
- Completed local environment audit and created governance, architecture, database, API, RBAC, and UI design system documentation.
