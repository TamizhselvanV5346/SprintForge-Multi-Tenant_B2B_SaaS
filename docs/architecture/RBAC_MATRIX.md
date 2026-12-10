# RBAC_MATRIX.md — SprintForge Role-Based Access Control Matrix

SprintForge enforces **backend-first authorization** across five workspace roles plus project-level membership for restricted projects.

---

## 1. Workspace Roles

| Role | Code | Summary |
|---|---|---|
| **Owner** | `OWNER` | Full workspace, billing, ownership transfer, workspace deletion/archival, and all project permissions. At least one active `OWNER` must always exist. |
| **Admin** | `ADMIN` | Manages workspace settings, members (below `OWNER`), projects, workflows, webhooks, and audit logs. Cannot manage billing ownership transfer or promote anyone (including self) to `OWNER`. |
| **Project Manager** | `PROJECT_MANAGER` | Creates and manages assigned projects, boards, sprints, workflows on managed projects, issue assignments, and project analytics. |
| **Member** | `MEMBER` | Views permitted projects, creates issues, edits permitted issues, transitions issues through allowed workflow rules, adds comments, and uploads attachments. |
| **Viewer** | `VIEWER` | Strict read-only access to permitted projects and boards. Zero mutation privileges. |

---

## 2. Permission Matrix

Legend: `Y` = Allowed | `Assigned` = Allowed only on projects where user is Project Lead or `ProjectMembership` manager/member | `Own` = Allowed only on own authored/assigned items | `N` = Denied (`403 Forbidden`)

| Capability / Resource | OWNER | ADMIN | PROJECT_MANAGER | MEMBER | VIEWER |
|---|---|---|---|---|---|
| **Workspace & Settings** | | | | | |
| View workspace details & members | Y | Y | Y | Y | Y |
| Update workspace name, slug, logo, settings | Y | Y | N | N | N |
| Archive / Delete workspace | Y | N | N | N | N |
| Transfer workspace ownership | Y | N | N | N | N |
| **Memberships & Invitations** | | | | | |
| Invite member (as `ADMIN`..`VIEWER`) | Y | Y (non-Owner) | N | N | N |
| Invite / Promote to `OWNER` | Y | N | N | N | N |
| Change member role (within bounds) | Y | Y (cannot modify `OWNER`) | N | N | N |
| Remove member (never last `OWNER`) | Y | Y (non-Owner) | N | N | N |
| **Billing & Subscriptions** | | | | | |
| View current plan & usage meters | Y | Y | Y | N | N |
| Create Checkout / Portal / Upgrade / Cancel | Y | N | N | N | N |
| **Audit Logs & Webhooks** | | | | | |
| View & filter workspace audit logs | Y | Y | N | N | N |
| Export audit logs (Business plan) | Y | Y | N | N | N |
| Manage outgoing webhooks & test/replay | Y | Y | N | N | N |
| **Projects** | | | | | |
| Create project (subject to plan quota) | Y | Y | Y | N | N |
| View workspace-visible projects | Y | Y | Y | Y | Y |
| View `RESTRICTED` projects | Y | Y | Assigned | Assigned | Assigned |
| Edit / Archive / Restore project | Y | Y | Assigned (Lead) | N | N |
| Manage project members (`ProjectMembership`) | Y | Y | Assigned (Lead) | N | N |
| **Boards & Workflows** | | | | | |
| View board & columns | Y | Y | Assigned | Assigned | Assigned |
| Add / Rename / Reorder columns & WIP limits | Y | Y | Assigned | N | N |
| Create / Edit custom workflow & transitions | Y | Y | Assigned | N | N |
| **Sprints & Backlog** | | | | | |
| Create / Edit / Start / Complete sprint | Y | Y | Assigned | N | N |
| Assign issues to sprint / prioritize backlog | Y | Y | Assigned | N | N |
| View sprint history, velocity & burndown | Y | Y | Assigned | Assigned | Assigned |
| **Issues** | | | | | |
| Create issue (subject to plan quota) | Y | Y | Assigned | Assigned | N |
| Edit any issue in permitted project | Y | Y | Assigned | Y (or Own* configurable; default Assigned project) | N |
| Assign issue / Change priority / Bulk update | Y | Y | Assigned | Assigned (single edit) | N |
| Archive / Restore / Delete issue | Y | Y | Assigned | Own (reporter) | N |
| Transition issue status | Y | Y | Assigned (subject to transition rules) | Assigned (subject to transition rules) | N |
| **Collaboration & Files** | | | | | |
| Add comment / `@mention` permitted members | Y | Y | Assigned | Assigned | N |
| Edit / Delete own comment | Y | Y | Own | Own | N |
| Delete any comment in permitted project | Y | Y | Assigned | N | N |
| Upload attachment | Y | Y | Assigned | Assigned | N |
| Download attachment (presigned URL) | Y | Y | Assigned | Assigned | Assigned |
| Delete attachment | Y | Y | Assigned | Own (uploader) | N |
| **Reports & Analytics** | | | | | |
| View workspace & project dashboards | Y | Y | Y (scoped) | Y (scoped) | Y (scoped) |
| Export CSV / PDF project reports | Y | Y | Assigned | N | N |

---

## 3. Project-Level Visibility Rules

Each `Project` has a `visibility` attribute:
- `WORKSPACE` (default): All active workspace members can access the project according to their workspace role.
- `RESTRICTED`: Only `OWNER`, `ADMIN`, the project's `lead`, and users explicitly listed in `ProjectMembership` can view or mutate the project's boards, issues, sprints, comments, attachments, and analytics.

---

## 4. Security Guards & Anti-Escalation Rules

1. **Last Owner Protection:** Any mutation attempting to demote or remove the final `OWNER` of a workspace fails with `400 Bad Request` (`ERR_LAST_OWNER`).
2. **No Self-Promotion:** Users cannot elevate their own `WorkspaceMembership.role`. `ADMIN` cannot assign `OWNER` role to any user.
3. **Workflow Transition Role Guards:** Even if a user has `MEMBER` permission to edit an issue, specific `WorkflowTransition.allowed_roles` (e.g., `In Review -> Done` restricted to `PROJECT_MANAGER`, `ADMIN`, `OWNER`) are enforced server-side and return `403 Forbidden` if violated.
4. **Mention Authorization:** `@mention` parsing validates that the mentioned user holds active access to the target workspace and (if restricted) the target project; unauthorized mentions do not leak user existence or send notifications.
