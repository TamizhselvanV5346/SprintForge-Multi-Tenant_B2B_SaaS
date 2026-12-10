# UI_DESIGN_SYSTEM.md — SprintForge Design System

## 1. Visual Direction & Principles

SprintForge adopts an **enterprise productivity SaaS** aesthetic inspired by Linear, Jira, and ClickUp:
- High signal-to-noise ratio, compact information-dense views, crisp 1px borders, restrained elevation.
- Zero decorative clutter, zero emoji-based navigation, zero fake metrics, and full parity between **Light** and **Dark** themes.
- Full keyboard accessibility (`Tab`, `Enter`, `Esc`, arrow keys for Kanban accessibility, visible `:focus-visible` focus rings).

---

## 2. Color Tokens

### Brand & Semantic Palette (Light Mode)
| Token | Hex | Usage |
|---|---|---|
| `--color-primary` | `#4F46E5` | Primary CTA buttons, active nav accent, focus rings |
| `--color-primary-hover` | `#3730A3` | Primary hover/pressed states |
| `--color-accent` | `#0D9488` | Secondary highlights, active sprint badge, telemetry accent |
| `--color-bg` | `#F8FAFC` | App canvas background |
| `--color-surface` | `#FFFFFF` | Cards, Kanban columns, modals, drawers |
| `--color-surface-muted` | `#F1F5F9` | Subtle table headers, hover rows, secondary badges |
| `--color-border` | `#E2E8F0` | 1px hairlines, dividers |
| `--color-text-primary` | `#0F172A` | Headings, primary labels, issue titles |
| `--color-text-secondary` | `#64748B` | Metadata, issue keys, timestamps, breadcrumbs |
| `--color-success` | `#16A34A` | Completed status, passing checks, healthy usage |
| `--color-warning` | `#D97706` | WIP limit warnings, upcoming deadlines, medium-high alerts |
| `--color-danger` | `#DC2626` | Critical priority, overdue badges, destructive actions |

### Dark Mode Overrides
| Token | Hex | Usage |
|---|---|---|
| `--color-bg` | `#0B1120` | Deep slate app canvas |
| `--color-surface` | `#111827` | Cards, panels, drawers |
| `--color-surface-elevated` | `#1E293B` | Dropdowns, popovers, active drag cards |
| `--color-border` | `#1E293B` | Subtle dark hairlines |
| `--color-text-primary` | `#F8FAFC` | High-contrast text (WCAG AA+) |
| `--color-text-secondary` | `#94A3B8` | Muted metadata |
| `--color-primary` | `#6366F1` | Adjusted indigo for dark-surface contrast |

---

## 3. Typography & Spacing

- **Font Family:** `Inter` (UI) + `JetBrains Mono` (issue keys like `SFG-101`, API tokens, correlation IDs, webhook signatures).
- **Scale:**
  - Page Title: `20px / 600` (`text-xl font-semibold tracking-tight`)
  - Section Heading: `15px / 600`
  - Body / Table Cell: `14px / 400` (`leading-5`)
  - Compact Metadata / Badge: `12px / 500`
- **Spacing Grid:** Base `4px` (`4, 8, 12, 16, 20, 24, 32`). Standard card padding `16px`; compact Kanban card padding `12px`.

---

## 4. Core Reusable Component Catalog (`apps/web/src/components/`)

- **App Shell:** `AppSidebar` (collapsible), `TopNavbar`, `WorkspaceSwitcher`, `Breadcrumbs`, `ThemeToggle`, `GlobalSearchCommand` (`Ctrl+K` / `Cmd+K`).
- **Primitives (shadcn/ui):** `Button`, `Input`, `Textarea`, `Select`, `Dialog`, `Sheet` (Issue Detail Drawer), `DropdownMenu`, `Tabs`, `Badge`, `Avatar`, `Tooltip`, `Popover`, `Calendar` / `DatePicker`, `Toast` (`sonner`), `ConfirmDialog`.
- **Data & Feedback:** `DataTable` (sortable, filterable, paginated), `PaginationBar`, `SkeletonLoader`, `EmptyState`, `ErrorState`, `ChartCard` (Recharts wrapper).
- **Domain Badges & Inputs:** `StatusBadge` (category-colored), `PriorityIndicator` (`Critical`, `High`, `Medium`, `Low` icons), `IssueTypeIcon` (`Epic`, `Story`, `Task`, `Bug`, `Subtask`), `FileUploadDropzone` (progress + quota errors), `MentionTextarea`.

---

## 5. Complete Application Page Map

### Public Routes
- `/` — Landing Page (Brand, Value Prop, Product Preview, CTAs)
- `/features` — Capabilities Overview
- `/pricing` — Free / Pro / Business Plan Comparison (₹0 / ₹999 / ₹2,999)
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`
- `/invitations/:token` — Workspace Invitation Acceptance

### Onboarding Routes
- `/onboarding/workspaces` — Choose or Create Workspace
- `/onboarding/invite` — Invite Initial Team
- `/onboarding/first-project` — Guided Project Setup

### Authenticated Workspace Routes (`/w/:slug/...`)
- `/w/:slug/dashboard` — Workspace Dashboard
- `/w/:slug/my-tasks` — Assigned Issues Across Projects
- `/w/:slug/projects` — All Projects + Create Project Modal/Page
- `/w/:slug/projects/:projectKey/overview` — Project Overview & Analytics
- `/w/:slug/projects/:projectKey/board` — Interactive `dnd-kit` Kanban Board
- `/w/:slug/projects/:projectKey/issues` — Filterable Issue List
- `/w/:slug/projects/:projectKey/issues/:issueKey` — Full Issue Detail Page (plus Drawer access from board/list)
- `/w/:slug/projects/:projectKey/backlog` — Product Backlog & Sprint Planning
- `/w/:slug/projects/:projectKey/sprints` — Sprint Management & Reports (Velocity & Burndown)
- `/w/:slug/projects/:projectKey/settings` — Project Settings & Workflows
- `/w/:slug/team` — Team Directory & Member Management
- `/w/:slug/notifications` — Notification Center
- `/w/:slug/activity` — Workspace Activity History
- `/w/:slug/analytics` — Workspace Analytics
- `/w/:slug/reports` — Scheduled & Exportable Reports (CSV/PDF)
- `/w/:slug/search` — Global Search Results

### Settings Routes
- `/settings/profile` — Personal Profile & Avatar
- `/settings/security` — Change Password & Active Sessions
- `/w/:slug/settings/general` — Workspace Settings & Logo
- `/w/:slug/settings/roles` — Roles & Permissions View
- `/w/:slug/settings/workflows` — Workflow Configuration
- `/w/:slug/settings/webhooks` — Outgoing Webhooks & Delivery Logs
- `/w/:slug/settings/billing` — Subscription, Usage Limits & Stripe Portal
- `/w/:slug/settings/audit-logs` — Immutable Audit Log Explorer
- `/settings/notifications` — Notification Preferences

### System Routes
- `/403`, `/404`, `/session-expired`, `/503`, `/500`
