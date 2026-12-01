# KAN-109 — User & Student Status Management and Audit History

> Latest owner decision: Viet's merged Manage Sessions workflow is explicitly accepted as the current Schedule Management implementation. The previous recurring-template/monthly-preview regression finding below is historical and superseded by this acceptance. Compatibility verification now targets Single/Makeup and selected-week recurring sessions, conflict review and Class Details navigation; the old interface will not be restored. See the final accepted-workflow section for current verification and delivery status.

Implemented on `Duy` and accepted by the owner, pending explicit approval to commit. No commit, push, merge, or pull request was created. Final read-only verification on December 1, 2026 confirms that development database `edutrack_dev_fresh` **now has** `20261201024648_AddUserStatusLogs` applied and `user_status_logs` exists. No development migration was performed during this verification.

Latest delivery adds individual enrollment actions to Class Details and standardizes existing search placeholders across all six roles. Approved All Statuses defaults, shared account badges, account actions, menus and validation remain intact. The final section records current behavior; earlier implementation details remain as delivery history.

The **Final acceptance and pre-commit readiness** section supersedes earlier migration-pending and frontend-failure statements. The complete frontend suite now passes after correcting a stale assertion about the previously removed profile address field.

## Baseline and focused preflight (historical)

- Baseline HEAD: `87dd4f5fdb0d5953b084caa2c52fa18a6a580981`; initial working tree clean.
- Live `git ls-remote` confirmed `origin/main` and `origin/Duy` both at that commit. The initial sandboxed fetch could not write `FETCH_HEAD`; read-only remote verification subsequently succeeded. No branch was changed.
- Local Development configuration resolves to `edutrack_dev_fresh`, MySQL 8.0.44, localhost:3306. Configuration files and credentials were not edited or printed.
- Read-only database inspection confirmed all 14 existing migrations through `20261130143750_AddAssignmentIsClosed` were applied.
- Account status counts: `active`: **11**; no inactive, locked, on_hold, blocked, or other legacy values. No reconciliation or historical log backfill was performed.
- Persisted roles: 1 Center Manager, 1 Admin Staff, 3 Teachers, 1 Teaching Assistant, 3 Students, 2 Parents.
- The earlier read-only inspection confirmed the same migration history and status counts, with `AddUserStatusLogs` then unapplied. The final acceptance check below supersedes this migration state.
- Inspected account creation/profile/status/delete paths, JWT/login, student enrollment/drop, class enrollment/staff assignments, attendance, grading, notifications, parent links, and monthly tuition generation.

## Permission decision

The existing account controller permitted both management roles without inspecting the target account's roles. The owner explicitly approved enforcing the recommended target-role scope for KAN-109 transitions and history:

- Center Manager may manage accounts, subject to self-protection and manager availability.
- Admin Staff may manage only targets with at least one role, all of which are Student and/or Parent. Any staff or unknown role prevents access, including mixed Student/Teacher accounts.
- Teacher, Teaching Assistant, Student, and Parent cannot transition accounts or read status history.

Endpoint role attributes and service checks both apply. The service obtains actor identity from the authenticated principal and reloads the actor's active status and complete persisted role set. Client-supplied actor fields do not control audit attribution. The frontend mirrors the same target-role scope and hides self-disable actions.

## Database and persistence

Additive migration: `Capstone2/backend/Migrations/20261201024648_AddUserStatusLogs.cs`, with generated designer and model snapshot update. Existing migrations and `users.status` are unchanged.

`user_status_logs` contains:

| Column | MySQL type | Behavior |
|---|---|---|
| log_id | bigint | Auto-increment primary key |
| user_id | int | Required FK to users.user_id, ON DELETE RESTRICT |
| previous_status / new_status | varchar(20) | Canonical account status strings |
| reason | varchar(500) | Required, trimmed by the transition service |
| changed_by | int | Required FK to users.user_id, ON DELETE RESTRICT |
| changed_at | datetime(6) | Server-generated UTC; EF restores UTC Kind for JSON output |

Indexes: `(user_id, changed_at, log_id)` for account history and `(changed_by)` for actor references. There are no fabricated entries for pre-existing statuses. EF application saves reject edits/deletions of audit rows. There are no audit update/delete endpoints. Existing account deletion rejects accounts referenced as either the subject or actor; database restrict FKs provide additional protection. Hard deletion also rejects self-deletion and targets outside the approved role scope, so it cannot serve as an alternative disable action. Repository guards preserve the last active Center Manager during deletion or generic role editing, coordinated with status transactions through the same role lock.

`AccountStatusService` writes the account and log in one Serializable InnoDB transaction. A common Center Manager role-row lock serializes status commands; actor and target user rows are locked in ID order. This protects expected-status checks and competing managers. Parent user locks and Serializable relationship reads coordinate with existing enrollment and assignment transactions. Deadlock/lock-timeout conflicts return a reload/retry business response; no automatic force action is available. This deliberately favors correctness over maximum status-command throughput.

The generated review SQL is in ignored `tmp/kan109/migration-review.sql`. It creates only the audit table and indexes and inserts its migration-history record. MySQL DDL is not assumed to be transactionally reversible; development rollout still requires owner review and a verified backup. No development backup or migration was performed in this task.

## Implemented business rules

- Canonical statuses: `active`, `inactive`, `locked`; display: Active, Inactive, Locked.
- Only Active→Inactive, Inactive→Active, Active→Locked, and Locked→Active are accepted.
- Unknown, same-status, Inactive→Locked, Locked→Inactive, and stale expected-status requests are rejected independently of the UI.
- Every transition requires a non-whitespace reason. Input is limited to 500 UTF-16 characters on both clients and server; saved reasons are trimmed.
- Self-deactivation and self-locking are forbidden. The last operational Center Manager is protected, including competing status requests from two managers.
- Deactivation checks active, non-dropped enrollments in non-completed/non-cancelled classes whose end date has not passed or is open-ended. Future enrollment dates do not exempt an enrollment. Completed/dropped history and classes that have ended do not block by themselves.
- Staff deactivation checks active Teacher/TA relationships for effective classes, unresolved sessions, and assignment creators' open or ungraded work. Blocking responses identify class and responsibility and direct the administrator to existing management.
- Locking changes access only. It does not drop enrollment, end staff assignments, cancel sessions/invoices, alter grades/attendance, remove parent links, or change financial obligations.
- Reactivation and unlock change the account only. Dropped enrollment and ended staff assignments remain ended; no invoice is recreated. Zero active enrollments do not trigger any automatic account-status update.
- Existing Drop Enrollment remains the class-withdrawal workflow; there is no new enrollment management system.
- Existing enrollment and staff-assignment services continue to require an active account for new relationships. Existing relationships involving locked students remain operational.
- Monthly tuition already follows enrollment and billing periods independently of user account status. No tuition formula, proration, debt, payment, refund, notification, or receipt behavior was changed. Outstanding debt alone does not block deactivation.
- Profile editing no longer changes account status. Legacy callers can submit an unchanged status, but a different value is rejected; omitting status preserves the stored value. The old unrestricted status repository/service methods were removed. Subject/Grade shared status DTOs and endpoints are unchanged.

## API contracts

Both endpoints require authentication and the approved management scope.

`PATCH /api/users/{id}/status`

```json
{
  "expectedStatus": "active",
  "targetStatus": "locked",
  "reason": "Security review requested by the center."
}
```

Success: `200 { success, status, logId, changedAt }`. The acting user and timestamp are server-controlled. Validation uses 400; forbidden scope uses 403; missing account uses 404; invalid/stale/blocked/concurrent transitions use 409. Unauthenticated or non-active actors receive 401.

Operational blockers return `{ code: "operational_relationships", message, blockers: [{ classId, className, responsibility, workflow }] }`, where workflow is `enrollments` or `classes`.

`GET /api/users/{id}/status-history?page=1&pageSize=20`

Returns `{ items, page, pageSize, total }`; each item contains `logId`, `previousStatus`, `newStatus`, `reason`, `changedBy`, `actorName`, `actorCode`, `actorAvatarUrl`, and UTC `changedAt`. Ordering is descending timestamp then descending log ID, including timestamp ties. Page must be 1–1,000,000; page size 1–100. Reads use a consistent RepeatableRead snapshot.

## Authentication and token lifecycle

The existing JWT handler now checks the persisted account status on every authenticated API request. Missing, inactive, and locked accounts cannot use previously issued tokens to access protected endpoints. Existing anonymous endpoints retain their prior behavior.

**Known token limitation:** an unexpired token becomes usable again after unlock/reactivation. This was verified over HTTP. The existing seven-day token lifetime is unchanged. There is no token-version or persisted-session store in the current architecture. For permanent revocation following a security lock, a separately reviewed follow-up should persist a per-account token version or `tokens_valid_after` timestamp, include/validate that value during token issue and authentication, and invalidate it during the status transaction. Existing tokens without the new version would need rejection or a defined migration window. This requires additional schema/session policy approval and was not silently added to KAN-109.

## Frontend and screenshots

Both management pages use shared `AccountStatusControl`, `accountStatusPolicy`, and `accountStatusApi`:

- A compact native Manage Status action menu offers only current-status actions plus View Status History.
- Shared ModalSurface and ModalIcon provide focus trapping, Escape behavior, identity, statuses, required reason, and guarded confirmation. Deactivate uses neutral accents, lock red, and reactivate/unlock green.
- The submit button remains disabled for invalid input or in-flight work; an immediate ref guard prevents duplicate submissions. Success is shown only after server confirmation, and server failures preserve the reason.
- Blocked deactivation lists actual server-provided relationships. Student Management opens its existing Edit/Enrollment workflow; staff blockers link to the existing class detail route. No force-deactivate action exists.
- Shared read-only history provides a vertical timeline, actor/code, local date/time, pagination, loading, confirmed-empty, error, and retry states. It consumes backend responses only.
- User and Student profile status dropdowns and the obsolete binary-toggle API/DAL helpers were removed.

Thirty screenshots are retained outside documentation under ignored `tmp/kan109/browser/`. Browser API responses are synthetic test fixtures, separate from production code; backend/database acceptance uses real isolated MySQL and the production JWT handler.

| Workflow | Screenshot |
|---|---|
| User Management table | [users-table.png](../tmp/kan109/browser/users-table.png) |
| Lock account | [users-lock.png](../tmp/kan109/browser/users-lock.png) |
| Staff deactivation blocked | [users-blocked.png](../tmp/kan109/browser/users-blocked.png) |
| Student deactivation blocked | [students-blocked.png](../tmp/kan109/browser/students-blocked.png) |
| Student status history | [students-history.png](../tmp/kan109/browser/students-history.png) |
| Reactivation | [students-reactivate.png](../tmp/kan109/browser/students-reactivate.png) |
| Unlock | [students-unlock.png](../tmp/kan109/browser/students-unlock.png) |
| Mobile confirmation | [students-mobile.png](../tmp/kan109/browser/students-mobile.png) |
| Admin Staff workflow | [admin-students-lock.png](../tmp/kan109/browser/admin-students-lock.png) |

Additional screenshots cover history loading, empty, and error states for all three page/role combinations.

## Validation results

| Check | Result |
|---|---|
| API Release build | PASS; existing nullable warnings in teammate TeachingRequestService/LearnerDashboardService remain |
| KAN-109 offline policy/model/migration checks | PASS, 36 assertions |
| KAN-109 isolated MySQL + real Kestrel/JWT HTTP checks | PASS, 95 total assertions including offline checks |
| Existing CI TuitionPolicy | PASS, 27 |
| Existing CI StudentEnrollment policy | PASS, 26 |
| Existing CI TuitionIntegration policy | PASS, 18 |
| Existing CI ScheduleRead | PASS, 8 |
| Existing CI ScheduleManagement | PASS, 27 |
| Existing CI Notifications | PASS, 2 |
| Existing CI ScheduleCompatibility | PASS, 13 |
| Additional ClassOperations policy regression | PASS, 19 |
| Frontend `npm run lint` | PASS with existing warnings; no new component warning |
| Frontend `npm run typecheck` and `npm run build` | PASS; existing large-bundle warning remains |
| Frontend `npm test` | 264/265 pass, including all 4 new KAN-109 tests; one baseline failure below |
| Chromium production-build acceptance | PASS, 3 page/role groups at desktop and mobile; no uncaught exceptions |
| Additional existing StudentEnrollment `--mysql` | FAIL at existing migration fingerprint assertion; reproduced on untouched baseline |
| `git diff --check` | PASS |

The isolated suite migrates a newly generated database from AddAssignmentIsClosed to AddUserStatusLogs, verifies existing statuses remain unchanged and history initially empty, injects an audit-insert failure to verify rollback, tests competing status requests and managers, checks actual monthly tuition preview, and exercises existing attendance, grading, enrollment, and staff services. It verifies reason/status validation, persisted actor attribution despite a supplied client actor, role/scope restrictions, generic-edit bypass protection, append-only logs, referenced-account deletion, privileged/self-delete bypass prevention, last-manager role preservation, historical-only deactivation despite debt, dropped/ended relationship preservation, pagination including equal timestamps, and existing-token behavior. Test servers bind only to port 33308 with a newly initialized data directory, validate server identity before writes, and are shut down afterward. No application configuration or development credentials are used by those tests. Final integration evidence: `tmp/kan109/mysql-tests-acceptance.log`; browser evidence: `tmp/kan109/browser-final.log` and `tmp/kan109/browser/results.json`.

The existing StudentEnrollment `--mysql` harness stops at `Migration preserves all original table values, including legacy profile and enrollment history` (Program.cs:204 at the baseline). The identical failure reproduces from an untouched archive of `87dd4f5`, before KAN-109. Its pre-grade/latest-schema fingerprint comparison already spans later additive migrations. It was not skipped, weakened, or modified. Later checks in that legacy run were not reached; KAN-109 directly exercises the affected current enrollment/staff services separately.

The frontend failure is `productionData.test.mjs:88`, “missing optional profile fields stay blank after load and confirmed update,” with `undefined !== ''` at line 91. The same test fails from an untouched baseline archive with the same assertion. It was not edited or suppressed. Full frontend CI therefore remains red on this pre-existing failure.

Reproduction commands:

```powershell
dotnet build Capstone2/backend/EduTrack.API.csproj --configuration Release
dotnet run --project Capstone2/backend.Tests/AccountStatus/AccountStatus.Tests.csproj --configuration Release
powershell.exe -NoProfile -ExecutionPolicy Bypass -File Capstone2/backend.Tests/StudentEnrollment/Run-IsolatedMySql.ps1 -TestAssemblyPath Capstone2/backend.Tests/AccountStatus/bin/Release/net8.0/AccountStatus.Tests.dll
# From Capstone2/frontend:
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
node tests/accountStatus.browser.mjs
```

All CI-equivalent backend projects were built and run in Release. The local machine has SDK 10.0.301 only; projects and executions target .NET 8, but the CI runner's exact SDK 8 selection was not reproduced locally. Frontend verification used Node 24.19.0, matching the repository's Node 24 requirement. CI now includes the database-free KAN-109 checks; isolated SQL/HTTP/browser checks remain explicit local commands. Local logs, baseline archives, review SQL, scripts, and screenshots stay ignored in `tmp/kan109/`.

## Changed files and handoff

- Backend: new account-specific DTOs, status entity/policy/service; UsersController endpoints; JWT handler; management DI; DbContext mapping and append-only guard; profile/status/delete repository/service changes and interfaces; additive migration/designer/snapshot.
- Frontend: shared status policy/API/control/CSS; User Management and Student Management integrations; removal of old status mutation helpers and profile payload status fields.
- Verification: new backend AccountStatus console project, frontend policy tests and Chromium acceptance script; CI registration and ignore exceptions for the new test source. The root TuitionPolicy project excludes the new standalone harness and nested generated `obj` source; no test assertions were removed.
- Documentation: this is the single consolidated KAN-109 report. Existing KAN-108 documentation and unrelated files remain intact.

Remaining acceptance items are owner review of the implementation, the additive migration, and UI screenshots; then a verified backup and separately authorized development migration. Token revocation beyond the non-active period is the documented follow-up decision. The two reproduced baseline test failures remain outside this implementation scope.

## Actions column and More Actions refinement — December 1, 2026

Frontend-only refinement of the current KAN-109 implementation. Backend, migrations, API contracts, account policy, reasons, permissions, persistence, authentication, enrollment, staff assignment, and financial behavior were not changed in this round.

Changed components and styles:

- `AccountStatusControl.tsx`: replaced the native selector with a 32px vertical-ellipsis SVG trigger, tooltip “More Actions,” per-account accessible name, expanded state, and a custom portal menu. Actions appear directly, with a divider before history. Existing confirmation and history components remain unchanged.
- New `AccountActionIcon.tsx`: one 16px outline SVG family for View, Link, Edit, More, user-minus, lock, user-check, lock-open, and history.
- `account-status.css`: scoped row-action styles with 32px square controls, 7px radii, 6px gaps, visible neutral borders, darker icons, mint hover/open states, focus rings, 150ms transitions and reduced-motion support. Menu items use neutral, red lock, and green restore accents.
- User Management and shared Student/Parent Management pages: opt into the scoped action styles and outline icons. Quick actions retain their original order and handlers. Unrelated pages and the shared TableActionButton implementation were not changed.
- `accountStatus.browser.mjs`: targets accessible More Actions buttons and menu items. Retains reason validation, failed-request reason preservation, duplicate-submit prevention, server-confirmed success, blocker/navigation, profile status removal, and all history-state assertions. Adds both Parent tabs, exact status menus, self/mixed-role restrictions, keyboard navigation, dismissal, one-open-menu behavior, dimensions and viewport checks.

The fixed-position portal avoids clipping inside scrollable tables. Placement clamps horizontally and flips above the last row when required. Outside pointer interaction, Escape, Tab, resizing, and table/page scrolling dismiss the menu; internal menu scrolling remains available. Selection closes the menu and restores trigger focus before opening the existing modal. Escape restores trigger focus. Menu events do not propagate to row actions.

Before/after visual evidence (all ignored local QA artifacts):

| View | Before | After |
|---|---|---|
| User Actions column | [Original selector](../tmp/kan109/ui-before/users-table.png) | [Compact actions](../tmp/kan109/browser/users-table.png) |
| Student Actions column | [Original selector](../tmp/kan109/ui-before/students-table.png) | [Compact actions](../tmp/kan109/browser/students-table.png) |
| Open menu | Native selector shown in the before table | [User More Actions](../tmp/kan109/browser/users-more-open.png) |
| Student open menu | Native selector shown in the before table | [Student More Actions](../tmp/kan109/browser/students-more-open.png) |
| Parent menu | Same original shared selector | [Center Manager Parents](../tmp/kan109/browser/center-manager-parents-Parker-menu.png) |
| Mobile Parent menu | Same original shared selector | [Admin Staff Parents](../tmp/kan109/browser/admin-staff-parents-mobile-menu.png) |

Verification: frontend type checking and production build pass; lint passes with existing warnings and no warnings from the changed components. Unit tests remain 264/265 passing, with the previously reproduced optional-profile-fields baseline failure unchanged. Chromium acceptance covers Center Manager Users, Center Manager Students, Center Manager Parents, Admin Staff Students, and Admin Staff Parents, including desktop/mobile, all account statuses, protected actions, existing modals, and menu positioning. Evidence: `tmp/kan109/ui-browser-acceptance.log`, `ui-build-final.log`, `ui-typecheck.log`, `ui-lint-final.log`, and `ui-tests.log`.

No remaining menu-specific visual issue was identified. Browser coverage uses Chromium and intercepted synthetic responses confined to the test harness. Existing narrow-screen page/table layout remains outside this refinement; the menu and modal fit the viewport. No commits, pushes, merges, or database migrations were performed.

## Final action button visual refinement — Option A

Applied the owner's selected lightweight styling through `account-status.css` only. View uses green `#078844`, Link cyan `#0EA5C6`, Edit slate `#64748B`, and More dark slate `#475569`. White surfaces and subtle `#DFE4EA` borders replace the previous green-gray borders. Quick-action outline strokes are reduced to 1.5; the approved vertical-ellipsis icon and dropdown icons remain unchanged. Colors stay distinct during hover, with a faint mint background and neutral hover/open borders. Existing 32px dimensions, 7px radii, 6px gaps, alignment, accessible focus rings, and reduced-motion handling are retained.

No component behavior, quick-action ordering, permissions, dropdown accessibility, confirmation/history modals, backend, API, migration, or business rules changed in this round. Styling applies to Center Manager Users and both management roles' Student and Parent tabs through their existing scoped row-action class.

Focused verification passes: TypeScript, lint (existing warnings), production build, all four account-status unit tests, and all five Chromium page/tab groups. Browser checks retain status availability, permission restrictions, keyboard/focus and dismissal, one-menu behavior, edge/mobile positioning, reason validation, duplicate prevention, blockers, and history/modal workflows. Screenshots use the existing intercepted test fixtures; no production mock data was added.

| Visual review | Before Option A | Current Option A |
|---|---|---|
| User Actions | [Before](../tmp/kan109/option-a-before/users-table.png) | [After](../tmp/kan109/option-a-after/users-table.png) |
| Student Actions and menu | [Before](../tmp/kan109/option-a-before/students-more-open.png) | [After](../tmp/kan109/option-a-after/students-more-open.png) |
| Center Manager Parents | [Before](../tmp/kan109/option-a-before/center-manager-parents-Parker-menu.png) | [After](../tmp/kan109/option-a-after/center-manager-parents-Parker-menu.png) |
| Admin Staff Parents, mobile | [Before](../tmp/kan109/option-a-before/admin-staff-parents-mobile-menu.png) | [After](../tmp/kan109/option-a-after/admin-staff-parents-mobile-menu.png) |

Evidence: ignored `tmp/kan109/option-a-{typecheck,lint,build,tests,browser}.log` and screenshot directories above. No remaining action-button visual issue was observed. Ready for owner visual acceptance; no commit, push, or database migration was performed.

## Restore original action icons

Verified `TableActionButton.tsx` directly against Git baseline `87dd4f5`: View uses `bi bi-eye`, Link uses `bi bi-link-45deg`, and Edit uses `bi bi-pencil`. Both management page components now use the existing TableActionButton glyph rendering without SVG children. This restores the original Bootstrap Icons library, font glyph shapes, inherited sizes, and intrinsic weights. The custom quick-action SVG stroke override was removed. More now renders `bi bi-three-dots-vertical` from the same library. Dropdown item icons, menu behavior, modals, authorization, API, backend, and database remain unchanged. Approved colors, borders, backgrounds, spacing, hover and focus styles remain intact.

Typecheck, lint, production build, four focused status unit tests, and all five Chromium management page/tab groups pass. Browser verification explicitly checks that row actions use Bootstrap icon elements without custom SVG replacements and waits for the original font to load. The screenshot harness now serves the existing baseline CDN Bootstrap Icons 1.11.3 CSS/font instead of returning empty external assets; cached assets remain ignored under `tmp/kan109/`. Production dependencies and font configuration were not modified.

Current screenshots: [Users](../tmp/kan109/original-icons-after/users-table.png), [Students with More menu](../tmp/kan109/original-icons-after/students-more-open.png), [Center Manager Parents](../tmp/kan109/original-icons-after/center-manager-parents-Parker-menu.png), [Admin Staff Parents mobile](../tmp/kan109/original-icons-after/admin-staff-parents-mobile-menu.png). Logs: `tmp/kan109/original-icons-{typecheck,lint,build,tests,browser}.log`. No commit or push performed.

## Status change modal presentation refinement

Removed the “Required for the status history” helper and character counter, including its now-unused accessibility description reference. The Reason label, required textarea, 500-character limit, trimmed/non-whitespace validation, disabled confirmation, duplicate-submit guard, and retained reason after server failure are unchanged.

The shared modal now reuses DotStatusBadge within a scoped transition-summary row: Active is green, Inactive gray, and Locked red, separated by a muted arrow. Badge presentation is scoped to the modal, so table badge semantics and colors remain untouched. Explanatory descriptions are shorter while retaining consequences about access, operational responsibilities, preserved balances/relationships, and the absence of automatic enrollment/assignment/invoice restoration. The approved Deactivate Account, Lock Account, Reactivate Account, and Unlock Account labels remain consistent between titles and confirmation buttons.

Changes are limited to modal markup in `AccountStatusControl.tsx`, scoped summary styles in `account-status.css`, and description strings in `accountStatusPolicy.ts`. No transition rules, permissions, backend, API, database, or history implementation changed. All shared User/Student/Parent management flows receive the same presentation.

Verification passes: typecheck, lint with existing warnings, production build, all four focused status tests, and all five Chromium page/tab groups including validation, failure retention, duplicate prevention, confirmation/history workflows, and mobile layout. Visually inspected the rendered green Active and red Locked summary and absence of the helper line. Evidence: `tmp/kan109/modal-{typecheck,lint,build,tests,browser}.log`.

Screenshots: [User lock modal](../tmp/kan109/modal-after/users-lock.png), [Student reactivation](../tmp/kan109/modal-after/students-reactivate.png), [Student deactivation on mobile](../tmp/kan109/modal-after/students-mobile.png), [Admin Staff lock modal](../tmp/kan109/modal-after/admin-students-lock.png). Prior modal screenshots remain under `tmp/kan109/original-icons-after/`. No commit or push performed.

## Final modal polish and actual runtime failure investigation

UI changes:

- Pointer opening no longer automatically focuses the first menu item. Keyboard opening still focuses the first item (last for Arrow Up). Arrow keys can also enter a pointer-opened menu, and Escape/Tab dismissal remain supported. Removed the generic `:focus` background selector; only actual pointer hover applies item background highlighting, while keyboard focus retains its visible outline.
- Applied the owner's exact descriptions: Deactivate “Disables account access while preserving historical records.”; Lock “Restricts account access without affecting existing enrollments or assignments.”; Reactivate “Restores account access without restoring previous enrollments or assignments.”; Unlock “Restores account access.”
- Confirmation buttons now have their own scoped solid styling, avoiding the shared ModalSurface rule that rendered `.btn-secondary` as an outline. Deactivate is slate-gray, Lock red, and Reactivate/Unlock EduTrack green, with darker enabled hover states, visible focus rings and reduced disabled opacity. Cancel remains neutral outline. Required reason validation, loading, duplicate protection, colored badges, specific operational blocker responses and hidden helper/counter remain unchanged.

### Confirmed runtime cause

Read-only inspection again confirmed local `edutrack_dev_fresh` on MySQL 8.0.44, with migration history ending at `20261130143750_AddAssignmentIsClosed`. **`20261201024648_AddUserStatusLogs` is not applied; `information_schema.tables` confirms `user_status_logs` is absent.** No development migration was performed.

The existing Vite proxy directs `/api` to `http://localhost:5036`. The running API is process 23184 using `Capstone2/backend/bin/Debug/net8.0/EduTrack.API.exe`. Its live endpoints and exception traces execute the KAN-109 status service, so the failure is not an absent/old binary-status endpoint. The owner-managed backend was not restarted. A full byte-for-byte comparison of the already loaded assembly with the latest build was not performed; restart the latest build after the approved schema update.

Authenticated against the live API using the existing seeded active Center Manager: login returned **200**. A read-only request to `GET http://localhost:5036/api/users/9/status-history?page=1&pageSize=20` returned **500**, `text/plain; charset=utf-8`, with:

```text
MySqlConnector.MySqlException: Table 'edutrack_dev_fresh.user_status_logs' doesn't exist
```

A deliberately stale PATCH returned **409** and the expected JSON `stale_status` business message, proving authentication, role scope, request routing and business-error responses are functional. After independently confirming the missing table in both MySQL and the running API, reproduced the valid failing request:

```text
PATCH http://localhost:5036/api/users/9/status
{"expectedStatus":"active","targetStatus":"locked","reason":"KAN-109 missing-audit-table diagnostic; transaction is expected to roll back."}
```

Response: **500**, plain-text Development exception body containing `DbUpdateException` → `MySqlException: Table 'edutrack_dev_fresh.user_status_logs' doesn't exist`, at `AccountStatusService.Transition` during SaveChanges. The account was verified **active afterward**, consistent with transactional rollback. No successful status change or audit bypass occurred. The frontend expects JSON error messages, so this non-JSON infrastructure failure falls back to “Account status request failed. Please try again.” Existing JSON business messages and blocker details remain visible; error handling was not masked or replaced with mock success.

The Development exception response supplies the backend stack trace. Sanitized request/status/body excerpts are retained in ignored `tmp/kan109/runtime-diagnostic.log`; Authorization tokens and credentials were not recorded. No persisted server log directory was available in the backend workspace, and the existing process's console stream was not attached.

### Required corrective action — owner approval and verified backup first

Run from the repository root **only after reviewing the migration, satisfying backup requirements, and approving the development schema update**:

```powershell
Set-Location Capstone2/backend
dotnet ef database update 20261201024648_AddUserStatusLogs --context EduTrackDbContext --configuration Release
```

Working directory matters: the existing design-time factory loads `appsettings.json` and `appsettings.Development.json` from the current directory. The verified configuration there targets `edutrack_dev_fresh`; do not run from an unrelated directory or supply credentials in a command. Restart the backend using the latest implementation afterward and retest a permitted transition/history read. The migration creates the audit table and indexes; it does not backfill historical transitions. No backend/business-rule changes are needed to resolve this confirmed failure.

Verification: frontend build (including TypeScript), lint with existing warnings, four focused status unit checks, and all five Chromium page/tab groups pass. Browser coverage now explicitly verifies pointer opening has no item autofocus/background, keyboard entry into a pointer-opened menu, keyboard focus/navigation, existing reason/error/blocker/modal workflows, and mobile/edge positioning. Actual local HTTP diagnostics separately verified the 200/409/500 responses and Active status after rollback. Browser fixtures remain confined to the test harness.

Evidence: `tmp/kan109/final-polish-{build,lint,tests,browser}.log`; [pointer-opened menu](../tmp/kan109/final-polish-after/users-pointer-menu.png), [solid Deactivate button and badges](../tmp/kan109/final-polish-after/students-mobile.png), [Lock modal](../tmp/kan109/final-polish-after/users-lock.png), [Reactivate modal](../tmp/kan109/final-polish-after/students-reactivate.png). No commit, push, development migration, or backend restart performed.

## Default account visibility and status badge consistency

Frontend-only display refinement across Center Manager Users and both roles' Student/Parent tabs:

- Initial status-filter state is internally `default`, distinct from explicit `All`. The initial selector displays **Active & Locked** and excludes Inactive accounts. The four selectable choices remain All Statuses, Active, Inactive and Locked; a disabled state label displays the effective default without claiming All Statuses is selected.
- A nonblank search in the default state includes inactive accounts and changes the displayed status label to **All Statuses (Search)**. Name/code/phone search and existing email matching remain available. Explicit status choices take precedence over search. Whitespace-only searches retain the normal default.
- Clear Filters resets search, status, role/grade, link status, sort and pagination to the initial view. Existing filter/sort logic and combinations remain in place.
- Confirmed deactivation removes a record from the default list without a search; confirmed locking keeps it visible. Search and explicit All/Inactive filters can still retrieve the account. No records are removed or altered by filtering.
- List totals and pagination use filtered results; page selection clamps to available pages when the result set shrinks. Student and Parent tab counts are derived from each tab's filtered dataset, using the same filter logic.
- Existing DotStatusBadge now supports an opt-in account presentation with one shared stylesheet: Active green, Inactive gray, Locked red. Both management tables, account details, status confirmations and Status History opt into it. History transitions now display the same badges. Other entity/financial badges retain their existing appearance.

Changed frontend files: new `BLL/services/accountListVisibility.ts`; both management list pages; `DotStatusBadge.tsx` and new `account-status-badge.css`; shared AccountStatusControl history/confirmation markup; removal of duplicate modal badge styles in `account-status.css`; focused policy tests and expanded existing browser acceptance checks. No API contracts, authorization, status transitions, backend, database records, enrollment, or financial logic changed.

Focused validation: TypeScript, lint with existing warnings, production build, and **7/7** account status/visibility unit checks pass. Chromium passes all five page/tab groups, two default-list post-transition scenarios, and a final-page deactivation scenario with zero uncaught exceptions. Coverage includes hidden inactive defaults, explicit All/Inactive/Locked choices, name/code/phone search, explicit Active precedence, effective labels, clearing, and inactive-record retention after a confirmed deactivation. The final-page check verifies the list clamps from page 2 to page 1, row numbering restarts at 1, pagination reports 10 matching students, and the Student tab count also becomes 10. Existing permission, reason validation, duplicate prevention, blocker, keyboard and modal/history assertions remain intact. Full frontend tests: **267/268 pass**, with the previously established optional-profile-fields baseline failure unchanged and not suppressed.

Screenshots: [User default list and filtered total](../tmp/kan109/visibility-after/users-default.png), [Student default list](../tmp/kan109/visibility-after/students-default.png), [Center Manager Parent default list](../tmp/kan109/visibility-after/center-manager-parents-default.png), [shared history badges](../tmp/kan109/visibility-after/students-history.png). QA evidence stays ignored under `tmp/kan109/visibility-{typecheck,build,lint,tests,full-tests,browser}.log` and `visibility-after/`.

No commit, push, migration, or development data mutation performed in this round. The previously documented missing development audit-table migration remains a separate pending owner-approved corrective action.

## Final approved status filter and search placeholder refinement

Supersedes the previous default-visibility refinement. Center Manager Users and both roles' Student/Parent tabs now initialize to **All Statuses**, showing Active, Inactive and Locked accounts. There are exactly four status choices: All Statuses, Active, Inactive, Locked. Removed the special default state, combined Active & Locked option, search-dependent labels, and inactive visibility exception. The shared predicate now simply matches All or the selected status, independently of search.

Confirmed transitions leave accounts visible with their updated badges when All Statuses is selected. Specific status filters apply normally, including removing newly inactive/locked accounts from an Active-only list. Existing search matching (including account code), role/grade/link filters, sorting, filtered counts and pagination remain intact.

Placeholders are now exactly “Search users...”, “Search students...” and “Search parents...”. Only placeholder wording changed; searchable fields and matching logic remain unchanged.

Clear Filters is hidden when search, status, role/grade/link and sorting are at their defaults. When needed it is compact and rendered through an optional action slot in the existing TableToolbar beside the count, rather than in an extra row. Other toolbar consumers retain their existing rendering. Clearing restores All Statuses and resets the other filters, sort and page.

Approved Bootstrap action icons/colors, More Actions behavior, green Active/gray Inactive/red Locked badges, status confirmation modals and history timeline are preserved. No backend, API, database, authorization, or status-transition rules changed.

Verification: TypeScript, lint (existing warnings), production build and **7/7** focused status/filter unit tests pass. Chromium passes all five page/tab groups plus All Statuses transition-retention scenarios for both management roles and an Active-filter final-page deactivation/count/pagination check. Updated filter assertions verify inactive accounts are initially visible, exactly four choices, no default Clear Filters button, concise placeholders, preserved name/code/phone searching and explicit status precedence. Full frontend tests remain **267/268 passing**, with the previously reproduced optional-profile-fields baseline failure unchanged.

Evidence: `tmp/kan109/simple-filters-{typecheck,build,lint,tests,full-tests,browser}.log`; [User default list](../tmp/kan109/all-statuses-after/users-default.png), [Student default list](../tmp/kan109/all-statuses-after/students-default.png), [Center Manager Parents](../tmp/kan109/all-statuses-after/center-manager-parents-default.png), [Admin Staff Parents](../tmp/kan109/all-statuses-after/admin-staff-parents-default.png). QA artifacts remain ignored. No commit, push or database migration performed.

## Class enrollment management and global search placeholder consistency

Both management roles' Class Details → Students now use **Student | Status | Join Date | Actions**. The visible code column and redundant active/total eyebrow were removed; original names and initials avatars, enrollment history, join dates, active tab counts and Enroll Students remain. Student codes still arrive in existing API responses, identify records internally, and participate in the unchanged roster name/code search. Enrollment badges use the existing enrollment-specific status presentation, separate from account badges.

Added `ClassEnrollmentActions.tsx` and reusable `RowActionMenu.tsx`, using the approved lightweight Bootstrap View/More icons and existing action/menu styling. Management-role users can open **View Student** through the existing Student Management profile modal, reached via a frontend-only `?studentId=` link. StudentManagementPage fetches that identity through the existing user DAL and opens its existing details surface; no duplicate profile modal or API was introduced.

**Drop Enrollment** is offered only for the canonical active enrollment state, using the existing `enrollmentStatus(...).canDrop` policy. Completed, dropped, and unknown enrollment states have no Drop action. Existing backend DropAsync has no additional class-status prohibition; this UI does not invent one or change class lifecycle rules. Backend management authorization remains authoritative.

The confirmation uses ModalSurface/ModalIcon, student and class names, Active → Dropped enrollment badges, the requested concise consequence description, Cancel and solid red Drop Enrollment. Existing optional drop reason and its 500-character limit are preserved. An immediate ref guard plus disabled controls prevent duplicate submissions. Backend errors stay in the modal with the entered reason retained. It calls the existing `studentEnrollmentApi.drop`, which validates the returned dropped enrollment from the existing PATCH `/api/users/{studentId}/enrollments/{scId}/drop` route. There are no new enrollment endpoints, client-side mock successes, account-status changes, or financial side effects.

After confirmed persistence, the existing class-student relation query reloads actual server data and updates the roster and active counts; dropped history remains visible. If the refresh fails, the existing relation error/retry UI reports the read failure. A repeated request retains the backend's original drop date/reason. Other student enrollments and account status are untouched.

### Search review

Reviewed existing search placeholders in shared components and all six role areas; changed wording in **27 source files**. The review includes management classes/subjects/grades/schedules/invoices/requests/reports, notification inbox and recipient selection, staff/student selection modals, Teacher/TA class/submission/progress/request/attendance searches, and Student coursework/feedback search. Existing concise Student/Parent notifications and account-list placeholders remain unchanged. Shared components cover role-specific interfaces without adding search fields to pages that had none.

Examples now use “Search classes...”, “Search students...”, “Search teachers...”, “Search teaching assistants...”, “Search users...”, “Search notifications...”, “Search submissions...”, “Search coursework...”, “Search requests...” and “Search records...” according to the existing input's purpose. Only placeholder literals were changed in these search fields: handlers, searchable fields (including codes), filtering, input labels/IDs and accessibility attributes remain intact. The 27-file inventory is kept in ignored `tmp/kan109/search-placeholder-files.json`.

### Verification and evidence

- Typecheck and production build pass; lint passes with existing warnings, with no new warnings from the enrollment components/profile-link effect.
- Full frontend unit suite: **267/268 pass**. The same previously reproduced optional-profile-fields baseline failure remains unchanged; no assertion was suppressed.
- New `classEnrollmentActions.browser.mjs`: **both management roles pass**, desktop and mobile. Checks table columns, retained initials/name structure, hidden-code search, active-only Drop availability, rejection, reason retention, duplicate submission prevention, confirmed refresh/counts, retained history, unchanged other enrollment/account status in the fixture, and navigation into the existing student detail modal. All API fixtures are isolated in this test harness.
- Existing Class Details functional browser: **9 groups pass**, including lifecycle/staff/enrollment/schedule and responsive regression coverage. Its obsolete active/total text assertion was updated to verify the real active tab count, retained history row count and approved four columns.
- Existing account-status browser acceptance also passes all five page/tab groups plus its transition-retention and pagination scenarios, confirming that the approved All Statuses, menu, badges, reasons and history workflows remain intact (`tmp/kan109/account-preservation-browser.log`).
- Real isolated MySQL enrollment integration: **6 checks pass** using the current StudentClassRepository.DropAsync against a newly migrated synthetic database on verified loopback port 33308. After drop, every non-enrollment table value is identical to the pre-drop snapshot, including users, academic/attendance/grading data, parent links, tuition/invoices/payments. Other enrollment rows remain identical; the test student's account remains Locked. Repeated drop preserves original reason/date; completed enrollment rejects withdrawal. The isolated server was shut down afterward. The driver and output remain local QA artifacts under `tmp/kan109/EnrollmentRegression/` and `drop-integration.log`.

Screenshots: [Center Manager roster](../tmp/kan109/class-enrollment-browser/center-manager-roster.png), [drop confirmation](../tmp/kan109/class-enrollment-browser/center-manager-drop.png), [mobile confirmation](../tmp/kan109/class-enrollment-browser/admin-staff-drop-mobile.png), [retained dropped history and refreshed count](../tmp/kan109/class-enrollment-browser/admin-staff-dropped-history.png), [existing student detail workflow](../tmp/kan109/class-enrollment-browser/center-manager-student-details.png).

Changed workflow files: ClassDetailsPage, StudentManagementPage profile-link handling, new ClassEnrollmentActions and RowActionMenu; placeholder-only edits in the reviewed role/shared components; new enrollment browser test and updated Class Details roster assertion. Evidence: `tmp/kan109/enrollment-ui-{typecheck,build,lint,tests}.log`, `class-enrollment-browser.log`, `class-regression.log`, `drop-integration.log`, and the screenshot directories linked above.

Limits: placeholder consistency across all six roles was reviewed in source; full page-by-page browser acceptance across every role was not performed. Browser workflow checks use Chromium fixtures; preservation integration uses real isolated MySQL. View Student navigates to the existing Student Management profile workflow rather than duplicating it inline. At that review the development audit-table migration was still pending; the final read-only check below confirms it has since been applied. No backend source, API contracts, authorization rules, account status/audit/token behavior, financial policies, or schema were changed in this round. No development database writes, commit or push performed.

## Final acceptance and pre-commit readiness — December 1, 2026

Owner acceptance covers the functional implementation and final UI refinements. No additional features or business-rule changes were introduced during commit preparation.

### Git verification and scope

- Current branch: `Duy`; HEAD: `87dd4f5fdb0d5953b084caa2c52fa18a6a580981`.
- `git fetch origin` succeeded. Both `origin/main` and `origin/Duy` remain at that commit; `HEAD...origin/main` reports **0 ahead / 0 behind**.
- Reviewed the tracked diff and untracked source inventory: **69 files** — 15 backend files, 3 backend test/project files, 42 frontend source/style files, 6 frontend test files, 1 consolidated report, and 2 repository/CI configuration files. All belong to KAN-109, the approved Class Details enrollment workflow, global search wording, or supporting verification/documentation.
- Global search changes preserve handlers and searchable fields. The Subject page diff is placeholder-only; Class Details also contains the approved enrollment workflow.
- `git diff --check` passes. No staged files, commit, push, merge, or pull request.

### Current development database state

Read-only inspection of the configured `edutrack_dev_fresh` database on local MySQL 8.0.44 confirms **15 applied migrations**, including `20261130143750_AddAssignmentIsClosed` and **`20261201024648_AddUserStatusLogs`**. The **`user_status_logs` table exists**. All 11 current accounts are active; no unexpected legacy statuses were found. The previous migration-pending statement is obsolete. No database migration, reset, recreation, or development data write was performed during final verification; credentials and local configuration were neither changed nor exposed.

### Frontend failure diagnosis and smallest correction

The failure at `productionData.test.mjs:88` was an outdated test expectation. Existing commit `407634a07a3c3f4f4fe2753e74a702c2af8b5f6c` intentionally removed address fields from Teacher, TA, Student, and Parent profiles. The current learner profile contract, mapper, save payload, and UI no longer contain `address`; expecting `profile.address === ''` contradicted that approved implementation.

Only the test was corrected: all six supported optional fields must still load as blank strings, and new assertions require the retired `address` field to be absent from both the loaded model and submitted payload. Confirmed-update equality and failed-save rejection assertions remain. No profile application logic or teammate business behavior changed; no test was skipped or weakened.

### Final verification results

| Check | Result |
|---|---|
| Backend API and all eight configured test projects, Release build | PASS |
| TuitionPolicy / StudentEnrollment / TuitionIntegration | PASS: 27 / 26 / 18 checks |
| ScheduleRead / ScheduleManagement / Notifications / ScheduleCompatibility | PASS: 8 / 27 / 2 / 13 checks |
| AccountStatus configured offline policy/model checks | PASS: 36 checks |
| Frontend lint / typecheck / production build | PASS; existing warnings remain |
| Complete frontend unit suite | **268/268 PASS**, zero failures or skips |
| Account status browser acceptance rerun | PASS across CM Users and both roles' Student/Parent tabs, including transition retention and pagination |
| Class enrollment action browser acceptance rerun | PASS for Center Manager and Admin Staff, including rejection, confirmed drop, refresh/counts, code search, and mobile checks |
| Git diff whitespace check | PASS |

GitHub Actions explicitly builds and runs `backend.Tests/AccountStatus/AccountStatus.Tests.csproj` in Release. Existing Class Details functional acceptance (9 groups) and isolated MySQL enrollment-preservation acceptance (6 checks), recorded above, remain valid; this preparation changed only the stale profile test, ignore rules, and this report. Browser tests use isolated HTTP fixtures, not development database writes.

Local verification used SDK 10.0.301 targeting .NET 8; the hosted workflow's exact SDK 8/Linux environment has not been executed locally. Backend local restore/build disabled NuGet vulnerability auditing to avoid network lookup, without changing project or workflow settings. Existing compiler/lint warnings and frontend bundle-size advisory do not fail the checks. Evidence is retained locally in ignored `tmp/kan109/precommit-*.log`, `commit-inventory.json`, and `commit-paths.txt`.

### Explicit follow-up tasks outside this commit

1. **Existing StudentEnrollment MySQL migration fingerprint failure.** The optional `--mysql` harness fails its original-table preservation fingerprint assertion at baseline `Program.cs:204`, reproduced on untouched `87dd4f5`. The comparison spans later additive migrations. Its correction requires a separate review; no assertions were weakened or skipped. The configured offline CI harness passes all 26 checks. This optional integration failure remains unresolved and is not represented as passing.
2. **Permanent JWT revocation after lock/deactivation.** Persisted non-active status currently denies protected API access, but an unexpired previously issued token becomes usable again after Unlock or Reactivate. A separately approved token-version or `tokens_valid_after` design should invalidate pre-transition tokens during lock/deactivation and retain that invalidation across reactivation, with an explicit policy for existing unversioned tokens. No additional schema/session architecture was added here.

### Commit hygiene and handoff

Added repository-level `/tmp/` exclusion so local screenshots, logs, preview scripts, test databases and other QA evidence remain excluded on every checkout. The 69-file candidate inventory contains no credentials, appsettings files, database backups/dumps, screenshots, test logs, QA artifacts, or build output. Relevant automated test source and this single consolidated KAN-109 report are retained. AccountStatus source/project ignore exceptions allow its test project to be committed while generated output stays ignored.

No new failing tests or commit-preparation blockers were found. The two follow-up tasks above remain explicitly outside the accepted scope. All changes remain unstaged and ready for owner review. **Do not commit or push until the owner confirms this readiness report.**

Proposed commit message: `CM & AD - Implement account status management and audit history`.

## Post-merge CI compatibility and focused regression — December 1, 2026

This section covers the merged KAN-108/KAN-109 integration and supersedes earlier local readiness counts for this checkout. Branch `Duy` is at expected baseline `041097de1ea77284ad488ba12ad861b48053e432`; comparison with the existing local `origin/main` reference is **0 ahead / 0 behind**. The starting working tree was clean. No fetch, commit or push was performed.

### Root cause and scoped changes

Node 24 runs the unit tests directly against TypeScript using native ESM resolution. The new runtime import from `classManagementService.ts` used extensionless `./scheduleViewService`, which Vite resolves but Node does not. Reproduced `ERR_MODULE_NOT_FOUND` in both reported test files. The only application-code change is the explicit `./scheduleViewService.ts` extension, already supported by the frontend TypeScript configuration. Viet's business logic and UI remain intact.

Once module loading succeeded, stale test expectations became visible: Active creation, a default Active payload, and fixed November dates that now fail the merged past-date rule. Tests now freeze the Vietnam clock, require Upcoming creation, reject Active creation, preserve edit lifecycle states, and explicitly check past/today/future date behavior. No tests were removed, skipped or weakened.

Changed files:

- `Capstone2/frontend/src/BLL/services/classManagementService.ts`: explicit runtime import extension.
- `Capstone2/frontend/tests/classManagement.test.mjs` and `tests/gradeManagement.test.mjs`: deterministic clock and merged creation contract.
- `Capstone2/frontend/tests/classDetailsFunctional.browser.mjs`: merged Teaching Staff/Enrolled Students labels, retained Students tab count, separate missing-teacher/missing-schedule activation assertions, and actual Class Details navigation versus direct schedule entry.
- `Capstone2/frontend/tests/notificationInbox.test.mjs`: UTC, legacy timestamp, explicit-offset and Vietnam midnight/24-hour formatting assertions.
- This existing consolidated report; no additional task document was created.

### Focused preservation review

- KAN-108: frontend and backend agree on Upcoming-only creation and Vietnam date validation. Activation requires the existing active teacher assignment and weekly schedule records; Upcoming classes remain eligible for schedule setup. Existing transition graph, date/reference checks, stale-status rejection, unfinished-session/academic checks and guarded suspension/reactivation remain intact.
- KAN-109: account transition authorization, required reasons, deactivation blockers, atomic status/audit persistence and paginated history were retained. Account-status and Drop Enrollment implementations were not changed by this fix.
- Class Details Drop Enrollment: both management roles retain active-only availability, confirmation, optional reason, error/retry, duplicate prevention, confirmed roster/count refresh, history and account preservation.
- Locked students' linked parents: source review confirms schedule reads require an active viewing parent and retained parent/student links and enrollment evidence; they do not require the linked child's account to be active. Account locking does not delete those links or enrollments. This was a source-level verification, not a new database mutation scenario.
- Student/Parent dashboards: merged Student DTO fields flow through the DAL and stats grid; nullable score/older-response defaults remain supported. Parent child selection and dashboard reads remain compatible. Existing dashboard fixture acceptance covers recovery and independent notification failures.
- Notifications: retained Vietnam civil dates, 24-hour output and UTC interpretation, including explicit offsets and unzoned legacy values. No notification application code was changed.

One confirmed workflow conflict was found in schedule management, described below. No application policy was silently changed.

### Validation and database state

- Complete frontend unit suite: **270/270 PASS**, zero failures or skips.
- Frontend lint, typecheck and production build: **PASS**; existing lint warnings remain.
- Existing Release backend harnesses: **131 checks PASS** — ClassOperations 19, StudentEnrollment 26, ScheduleRead 8, ScheduleManagement 27, ScheduleCompatibility 13, AccountStatus 36 and Notifications 2. Default offline modes only; no relational `--mysql` mode or database creation/reset was invoked.
- Account status/history Chromium acceptance: **PASS**, all five management page/tab groups, including blockers, reasons, failed/confirmed transitions, history/pagination and mobile behavior.
- Drop Enrollment Chromium acceptance: **PASS**, both management roles.
- Existing dashboard/notification Chromium acceptance: **PASS**, 71 checks, including Student and Parent dashboard cases.
- Class Details functional Chromium acceptance: **FAIL** at the retained recurring/monthly schedule workflow assertion. The preceding shared picker/status-menu checks, Center Manager missing-teacher/missing-schedule activation guards, confirmed activation, enrollment/reconciliation and actual Class Details-to-schedule navigation executed successfully. The suite stopped at this failure; remaining Admin Staff and responsive groups are not claimed as passing in this round.
- `git diff --check`: **PASS**.
- Read-only SELECT probe of configured local `edutrack_dev_fresh` on MySQL 8.0.44: **15 applied migrations**, matching all 15 repository migration IDs, latest `20261201024648_AddUserStatusLogs`; `user_status_logs` exists. All 11 current accounts are active. No migrations or database writes were performed.

Local validation uses Node 24.19.0 and .NET SDK 10.0.301 targeting .NET 8 on Windows; hosted Linux/.NET 8 CI has not been rerun. NuGet vulnerability network auditing was disabled for local backend builds only. Initial concurrent backend builds contended for the same output DLL; sequential rerun passed. Sandboxed database/Chrome restrictions were resolved by running the same SELECT-only probe and intercepted-API browser harnesses outside the sandbox.

Evidence stays ignored under `tmp/postmerge/`; existing browser harnesses also write ignored artifacts under `tmp/kan109/` and `tmp/kan120/`. Previous optional MySQL migration-fingerprint and persistent JWT revocation follow-ups remain outside this compatibility fix; this round makes no claim that they are resolved.

### Historical finding, superseded by owner acceptance: previous recurring/monthly workflow is unreachable

The production-build browser reaches Schedule from the actual Class Details link, then fails at the existing **Manage Recurring Schedule & Generate Monthly Schedule** action. This is more than a renamed button: the merge removed the `ScheduleManagement` import/render from `ScheduleWorkspace.tsx`, replacing it with `ManageSessionsModal`. A source search confirms that `ScheduleManagement` has no remaining import/render caller. Its template edit/retire and monthly preview/apply interfaces therefore cannot be reached from the current management schedule page. The new modal provides single/makeup creation and selected-week recurring creation, which does not expose those existing interfaces.

The original recurring/monthly workflow assertion remains in the test. It was not skipped or replaced with acceptance of a different flow. Restoring the approved entry point or approving its replacement requires an owner/teammate workflow decision; no schedule UI or backend policy was modified here. This remains a focused-regression blocker even though all requested unit, lint, typecheck, build and offline backend checks pass. Evidence: `tmp/postmerge/class-details-browser.log` and `tmp/postmerge/class-details/failure.json`/`failure.png`.

No commit, push, migration, database reset/recreation, or database data write was performed.

## Owner-accepted Schedule Management compatibility finalization

The owner explicitly accepted Viet's new Schedule Management implementation and authorized updating the outdated browser regression, committing as `CI - Restore frontend test compatibility`, pushing to `origin/Duy` after verification, and checking GitHub Actions. This supersedes the preceding workflow blocker and older instructions to wait for commit/push approval. The accepted `ManageSessionsModal` implementation is unchanged. No previous ScheduleManagement interface, recurring-template controls or monthly preview/apply workflow was restored.

The existing Class Details functional browser now verifies the accepted workflow for each management role using intercepted API fixtures: Single/Makeup time validation, default/custom room, conflict rejection with retained input, successful retry and calendar refresh; selected recurring weeks and request payloads; successful recurring creation; mixed-conflict review without persistence, Back to Edit with retained selections, explicit valid-only creation/skipping; all-conflict disabled confirmation and cancellation. Separate browser mouse events verify busy-state duplicate prevention. Synchronous same-task programmatic double submission is not represented as a verified guarantee of the production modal.

Class Details-to-Schedule entry follows the real link and its navigation state, then returns through Back to Class Details. Direct schedule entry, class-list return/history, invalid selection, unavailable capabilities and responsive coverage remain in the existing harness. Unrelated picker, avatar, roster/history/count, enrollment/reconciliation, lifecycle/references, failure/retry and responsive assertions are retained. Only obsolete schedule-specific expectations are replaced with checks of the owner's accepted behavior; no tests are skipped.

Application changes remain limited to the explicit `.ts` import extension. There are no production business-logic/UI changes, backend changes, migrations or database writes in this compatibility delivery. QA scripts, screenshots and logs stay ignored under `tmp/`.

Final local verification:

| Check | Result |
|---|---|
| Complete frontend unit suite | **270/270 PASS**, zero failures/skips |
| Class Details functional Chromium regression | **11 groups PASS**, both roles, accepted Manage Sessions workflow and all retained responsive groups |
| Drop Enrollment Chromium regression | **PASS**, both management roles |
| Account status/history Chromium regression | **PASS**, all five management page/tab groups |
| Frontend lint / typecheck / production build | **PASS**, existing warnings remain |
| Git diff whitespace check | **PASS** |

The earlier backend **131 offline checks**, database SELECT-only confirmation and dashboard/notification **71 browser checks** remain the focused post-merge evidence; this finalization changes test code and documentation only beyond the already validated import extension. The previous Class Details browser failure is resolved against the owner's accepted contract. There is no remaining compatibility blocker. Test evidence is retained in ignored `tmp/postmerge/accepted-*.log` and `accepted-class-details/results.json`. Hosted GitHub Actions status will be verified for the pushed commit and reported separately; the local results above do not claim a hosted CI result.

Authorized delivery scope: the one import-extension fix, four frontend regression test files and this consolidated report. Commit message: `CI - Restore frontend test compatibility`. Push target: `origin/Duy`; no automatic merge into `main`.
