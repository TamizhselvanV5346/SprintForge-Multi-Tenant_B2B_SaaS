# DATABASE_DESIGN.md — SprintForge Database Architecture

## 1. Design Principles

- **Engine:** PostgreSQL (16–18 compatible).
- **Schema Ownership Separation:**
  - `public` schema: Exclusively owned and migrated by **Django ORM** (`sprintforge_api_user`).
  - `gateway` schema: Exclusively owned and migrated by **Prisma ORM** (`sprintforge_gateway_user`).
- **Primary Keys:** UUIDv4/v7 across domain tables to prevent enumeration attacks and support distributed IDs.
- **Multi-Tenancy:** Shared-schema isolation keyed by `workspace_id` on all tenant-owned tables, reinforced with composite indexes, application queryset scoping, and transaction-scoped PostgreSQL Row-Level Security (`SET LOCAL app.current_workspace_id`).
- **Timestamps & Currency:** All timestamps stored in UTC (`TIMESTAMPTZ`). All monetary values stored in integer minor units (e.g., INR paise: `99900` = ₹999.00).
- **Atomic Issue Numbering:** `Project.next_issue_seq` incremented inside `transaction.atomic()` with `SELECT ... FOR UPDATE` on the `Project` row to guarantee collision-free keys (`SFG-101`).

---

## 2. Entity Relationship Diagram (Core Domain)

```mermaid
erDiagram
    User ||--|| UserProfile : "has"
    User ||--o{ WorkspaceMembership : "joins"
    Workspace ||--o{ WorkspaceMembership : "contains"
    Workspace ||--o{ WorkspaceInvitation : "issues"
    Workspace ||--o{ Project : "owns"
    Workspace ||--|| WorkspaceSubscription : "subscribes"
    SubscriptionPlan ||--o{ WorkspaceSubscription : "defines"
    Workspace ||--|| SubscriptionUsage : "tracks"
    Workspace ||--o{ AuditLog : "records"
    Workspace ||--o{ WebhookEndpoint : "configures"

    Project ||--o{ ProjectMembership : "restricts"
    Project ||--o{ Board : "contains"
    Project ||--o{ Workflow : "uses"
    Project ||--o{ Sprint : "plans"
    Project ||--o{ Issue : "tracks"

    Workflow ||--o{ WorkflowStatus : "has"
    Workflow ||--o{ WorkflowTransition : "allows"
    Board ||--o{ BoardColumn : "organizes"
    BoardColumn }o--|| WorkflowStatus : "maps_to"

    Issue }o--|| IssueType : "categorized_as"
    Issue }o--|| WorkflowStatus : "current_status"
    Issue }o--o| Sprint : "assigned_to"
    Issue }o--o| Issue : "parent_of"
    Issue ||--o{ IssueLabelAssignment : "tagged"
    IssueLabel ||--o{ IssueLabelAssignment : "applied"
    Issue ||--o{ IssueDependency : "depends_on"
    Issue ||--o{ IssueHistory : "logs"
    Issue ||--o{ Comment : "discusses"
    Issue ||--o{ Attachment : "attaches"

    Sprint ||--o{ SprintIssue : "includes"
    Sprint ||--o{ SprintEvent : "records_history"
    Comment ||--o{ CommentMention : "mentions"
    WebhookEndpoint ||--o{ WebhookDelivery : "dispatches"
```

---

## 3. Core Django Tables (`public` schema)

### 3.1 Identity & Tenancy (`accounts`, `workspaces`, `memberships`)
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `accounts_user` | `id` (UUID PK), `email` (CITEXT/EmailField unique), `password`, `is_active`, `is_verified`, `is_staff`, `created_at`, `updated_at` | `UNIQUE(email)` |
| `accounts_user_profile` | `id` (UUID PK), `user_id` (FK -> `accounts_user` unique), `full_name`, `avatar_key`, `timezone`, `date_format`, `theme_preference` (`light`/`dark`/`system`), `updated_at` | `UNIQUE(user_id)` |
| `workspaces_workspace` | `id` (UUID PK), `name`, `slug` (unique), `logo_key`, `owner_id` (FK -> `accounts_user`), `settings_json` (JSONB), `is_archived`, `archived_at`, `created_at`, `updated_at` | `UNIQUE(slug)`, `INDEX(owner_id)` |
| `memberships_workspace_membership` | `id` (UUID PK), `workspace_id` (FK), `user_id` (FK), `role` (`OWNER`/`ADMIN`/`PROJECT_MANAGER`/`MEMBER`/`VIEWER`), `status` (`ACTIVE`/`SUSPENDED`), `joined_at`, `updated_at` | `UNIQUE(workspace_id, user_id)`, `INDEX(user_id, workspace_id)` |
| `memberships_workspace_invitation` | `id` (UUID PK), `workspace_id` (FK), `email`, `role`, `token_hash` (SHA-256 unique), `invited_by_id` (FK), `expires_at`, `accepted_at`, `status` (`PENDING`/`ACCEPTED`/`REVOKED`/`EXPIRED`), `created_at` | `UNIQUE(token_hash)`, `INDEX(workspace_id, email)` |

### 3.2 Projects, Boards & Workflows (`projects`, `boards`, `workflows`)
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `projects_project_template` | `id` (UUID PK), `workspace_id` (UUID FK nullable for system templates), `name`, `description`, `config_json` (JSONB), `created_at` | `INDEX(workspace_id)` |
| `projects_project` | `id` (UUID PK), `workspace_id` (FK), `name`, `key` (2–10 uppercase alnum), `description`, `lead_id` (FK -> User nullable), `icon`, `color`, `start_date`, `target_date`, `visibility` (`WORKSPACE`/`RESTRICTED`), `status` (`PLANNED`/`ACTIVE`/`ON_HOLD`/`COMPLETED`/`ARCHIVED`), `next_issue_seq` (int default 1), `archived_at`, `created_at`, `updated_at` | `UNIQUE(workspace_id, key)`, `CHECK(next_issue_seq >= 1)`, `INDEX(workspace_id, status)` |
| `projects_project_membership` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK), `user_id` (FK), `role` (`MANAGER`/`MEMBER`/`VIEWER`), `created_at` | `UNIQUE(project_id, user_id)`, `INDEX(workspace_id, project_id)` |
| `workflows_workflow` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK nullable for workspace templates), `name`, `is_default`, `created_at`, `updated_at` | `INDEX(workspace_id, project_id)` |
| `workflows_status` | `id` (UUID PK), `workspace_id` (FK), `workflow_id` (FK), `name`, `category` (`TODO`/`IN_PROGRESS`/`DONE`), `color`, `position` (int), `is_initial`, `is_terminal` | `UNIQUE(workflow_id, name)`, `INDEX(workspace_id, workflow_id)` |
| `workflows_transition` | `id` (UUID PK), `workspace_id` (FK), `workflow_id` (FK), `from_status_id` (FK), `to_status_id` (FK), `name`, `allowed_roles` (JSONB array), `required_fields` (JSONB array) | `UNIQUE(workflow_id, from_status_id, to_status_id)` |
| `boards_board` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK), `workflow_id` (FK), `name`, `is_default`, `created_at`, `updated_at` | `INDEX(workspace_id, project_id)` |
| `boards_column` | `id` (UUID PK), `workspace_id` (FK), `board_id` (FK), `status_id` (FK -> `workflows_status`), `name`, `position` (Decimal/int), `wip_limit` (int nullable) | `UNIQUE(board_id, status_id)`, `CHECK(wip_limit IS NULL OR wip_limit > 0)` |

### 3.3 Issues, Sprints & Collaboration (`issues`, `sprints`, `comments`, `attachments`)
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `issues_issue_type` | `id` (UUID PK), `workspace_id` (FK), `name` (`Epic`/`Story`/`Task`/`Bug`/`Subtask`), `icon`, `color`, `is_subtask` | `UNIQUE(workspace_id, name)` |
| `issues_label` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK nullable), `name`, `color` | `UNIQUE(workspace_id, project_id, name)` |
| `issues_issue` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK), `issue_number` (int), `issue_key` (varchar e.g. `SFG-101`), `title`, `description`, `issue_type_id` (FK), `priority` (`CRITICAL`/`HIGH`/`MEDIUM`/`LOW`), `status_id` (FK), `assignee_id` (FK nullable), `reporter_id` (FK), `sprint_id` (FK nullable), `parent_id` (FK self nullable), `story_points` (Decimal nullable), `board_rank` (Decimal/varchar fractional key), `start_date`, `due_date`, `version` (int default 1), `is_archived`, `archived_at`, `created_at`, `updated_at` | `UNIQUE(project_id, issue_number)`, `UNIQUE(workspace_id, issue_key)`, `INDEX(workspace_id, project_id, status_id)`, `INDEX(workspace_id, assignee_id)`, `INDEX(workspace_id, sprint_id)` |
| `issues_label_assignment` | `id` (UUID PK), `workspace_id` (FK), `issue_id` (FK), `label_id` (FK) | `UNIQUE(issue_id, label_id)` |
| `issues_dependency` | `id` (UUID PK), `workspace_id` (FK), `source_issue_id` (FK), `target_issue_id` (FK), `link_type` (`BLOCKS`/`RELATES_TO`/`DUPLICATES`), `created_by_id` (FK), `created_at` | `UNIQUE(source_issue_id, target_issue_id, link_type)`, `CHECK(source_issue_id <> target_issue_id)` |
| `issues_history` | `id` (UUID PK), `workspace_id` (FK), `issue_id` (FK), `actor_id` (FK nullable), `field_name`, `old_value` (JSONB), `new_value` (JSONB), `created_at` | `INDEX(workspace_id, issue_id, created_at DESC)` |
| `sprints_sprint` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK), `name`, `goal`, `status` (`PLANNED`/`ACTIVE`/`COMPLETED`), `capacity_points` (Decimal nullable), `start_date`, `end_date`, `started_at`, `completed_at`, `created_at`, `updated_at` | Partial `UNIQUE(project_id) WHERE status = 'ACTIVE'`, `INDEX(workspace_id, project_id, status)` |
| `sprints_sprint_issue` | `id` (UUID PK), `workspace_id` (FK), `sprint_id` (FK), `issue_id` (FK), `committed_points` (Decimal nullable), `added_at`, `removed_at` | `INDEX(workspace_id, sprint_id, issue_id)` |
| `sprints_sprint_event` | `id` (UUID PK), `workspace_id` (FK), `sprint_id` (FK), `issue_id` (FK nullable), `event_type` (`SPRINT_STARTED`/`ISSUE_ADDED`/`ISSUE_REMOVED`/`POINTS_CHANGED`/`ISSUE_COMPLETED`/`SPRINT_COMPLETED`), `points_delta` (Decimal), `remaining_points_snapshot` (Decimal), `occurred_at` | `INDEX(workspace_id, sprint_id, occurred_at)` |
| `comments_comment` | `id` (UUID PK), `workspace_id` (FK), `issue_id` (FK), `author_id` (FK), `body`, `is_edited`, `edited_at`, `is_deleted`, `created_at`, `updated_at` | `INDEX(workspace_id, issue_id, created_at)` |
| `comments_mention` | `id` (UUID PK), `workspace_id` (FK), `comment_id` (FK), `mentioned_user_id` (FK), `created_at` | `UNIQUE(comment_id, mentioned_user_id)` |
| `attachments_attachment` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK), `issue_id` (FK), `uploaded_by_id` (FK), `original_filename`, `content_type`, `size_bytes` (BigInt), `storage_key` (unique), `created_at` | `UNIQUE(storage_key)`, `CHECK(size_bytes > 0)`, `INDEX(workspace_id, issue_id)` |

### 3.4 Notifications, Audit, Billing, Webhooks & Reports
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `notifications_notification` | `id` (UUID PK), `workspace_id` (FK), `recipient_id` (FK), `event_type`, `title`, `body`, `resource_type`, `resource_id` (UUID nullable), `is_read`, `read_at`, `created_at` | `INDEX(workspace_id, recipient_id, is_read, created_at DESC)` |
| `notifications_preference` | `id` (UUID PK), `workspace_id` (FK nullable), `user_id` (FK), `in_app_enabled`, `email_enabled`, `digest_frequency` (`INSTANT`/`DAILY`/`WEEKLY`), `muted_events` (JSONB) | `UNIQUE(workspace_id, user_id)` |
| `audit_audit_log` | `id` (UUID PK), `workspace_id` (FK), `actor_id` (FK nullable), `action`, `resource_type`, `resource_id`, `previous_values` (JSONB redacted), `updated_values` (JSONB redacted), `correlation_id`, `ip_address`, `created_at` | Append-only (model/service blocks `UPDATE`/`DELETE`), `INDEX(workspace_id, created_at DESC)` |
| `billing_subscription_plan` | `id` (UUID PK), `code` (`FREE`/`PRO`/`BUSINESS` unique), `name`, `currency` (`INR`), `price_monthly_minor` (int), `stripe_price_id` (nullable), `max_members`, `max_active_projects`, `max_active_issues`, `max_storage_bytes` (BigInt), `features_json` (JSONB), `is_active` | `UNIQUE(code)` |
| `billing_workspace_subscription` | `id` (UUID PK), `workspace_id` (FK unique), `plan_id` (FK), `stripe_customer_id`, `stripe_subscription_id`, `status` (`ACTIVE`/`TRIALING`/`PAST_DUE`/`CANCELED`), `current_period_start`, `current_period_end`, `cancel_at_period_end`, `updated_at` | `UNIQUE(workspace_id)`, `INDEX(stripe_customer_id)`, `INDEX(stripe_subscription_id)` |
| `billing_subscription_usage` | `id` (UUID PK), `workspace_id` (FK unique), `member_count`, `active_project_count`, `active_issue_count`, `storage_bytes_used` (BigInt), `recalculated_at` | `UNIQUE(workspace_id)` |
| `billing_billing_event` | `id` (UUID PK), `workspace_id` (FK nullable), `stripe_event_id` (unique), `event_type`, `payload_json` (JSONB), `processed_at`, `status` (`PROCESSED`/`IGNORED`/`FAILED`), `error_message` | `UNIQUE(stripe_event_id)` |
| `webhooks_endpoint` | `id` (UUID PK), `workspace_id` (FK), `name`, `url`, `events` (JSONB array), `secret_encrypted`, `is_active`, `created_by_id` (FK), `created_at`, `updated_at` | `INDEX(workspace_id, is_active)` |
| `webhooks_delivery` | `id` (UUID PK), `workspace_id` (FK), `endpoint_id` (FK), `event_id` (UUID unique per delivery attempt group), `event_type`, `payload_json` (JSONB), `status` (`PENDING`/`DELIVERED`/`FAILED`), `http_status`, `attempt_count`, `next_retry_at`, `response_excerpt`, `created_at`, `delivered_at` | `INDEX(workspace_id, endpoint_id, created_at DESC)` |
| `reports_report` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK nullable), `created_by_id` (FK), `report_type` (`WEEKLY_SUMMARY`/`SPRINT_EXPORT`/`ISSUE_CSV`/`AUDIT_EXPORT`), `format` (`CSV`/`PDF`/`JSON`), `storage_key`, `status`, `created_at` | `INDEX(workspace_id, created_at DESC)` |
| `issues_saved_filter` | `id` (UUID PK), `workspace_id` (FK), `project_id` (FK nullable), `owner_id` (FK), `name`, `query_params_json` (JSONB), `is_shared`, `created_at` | `INDEX(workspace_id, owner_id)` |

---

## 4. Gateway Prisma Tables (`gateway` schema)

```prisma
// Owned strictly by apps/gateway/prisma/schema.prisma
model GatewayRequestLog {
  id            String   @id @default(uuid()) @db.Uuid
  correlationId String   @map("correlation_id") @db.VarChar(64)
  method        String   @db.VarChar(10)
  path          String   @db.VarChar(512)
  statusCode    Int      @map("status_code")
  durationMs    Int      @map("duration_ms")
  clientIpHash  String?  @map("client_ip_hash") @db.VarChar(64)
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  @@index([correlationId])
  @@index([createdAt])
  @@map("gateway_request_logs")
  @@schema("gateway")
}
```

---

## 5. PostgreSQL Row-Level Security (RLS) Strategy

1. Create a non-superuser Django runtime DB role (`sprintforge_api_user` with `NOBYPASSRLS`) and a migration role (only during `migrate`).
2. Enable RLS on tenant-owned tables (`projects_project`, `issues_issue`, `sprints_sprint`, `comments_comment`, `attachments_attachment`, `audit_audit_log`, etc.):
   ```sql
   ALTER TABLE projects_project ENABLE ROW LEVEL SECURITY;
   CREATE POLICY tenant_isolation_policy ON projects_project
     USING (
       current_setting('app.current_workspace_id', true) IS NOT NULL
       AND workspace_id = current_setting('app.current_workspace_id', true)::uuid
     );
   ```
3. Inside Django tenant-scoped requests and Celery tasks, execute `SET LOCAL app.current_workspace_id = '<uuid>';` inside `transaction.atomic()` so connection pooling (`CONN_MAX_AGE`) never leaks tenant context across requests.
