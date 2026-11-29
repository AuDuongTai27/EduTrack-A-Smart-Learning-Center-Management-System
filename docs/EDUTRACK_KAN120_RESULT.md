# EduTrack - KAN-120: Unified Animated Error, Empty and Not Found States

## Scope and repository snapshot

- Date: 2026-11-28 (Asia/Bangkok). Branch: `Duy`. Starting HEAD: `2baac9971248042c10d305065762291841a2b6e2`. Starting working tree was clean.
- Read repository `AGENTS.md` and the consolidated KAN-94 report before implementation. No existing KAN-120 document was found; this is its single consolidated report.
- Final manual UI/UX acceptance passed on 2026-11-29 (Asia/Bangkok). The user authorized the final local KAN-120 commit; see the final acceptance and commit delivery section below. Earlier delivery-state entries are historical snapshots.
- Frontend presentation and safe load-state handling only. No Backend, schema, migration, role permissions, or business command implementation changed.

## Shared architecture and design

- Extended KAN-94's existing `GUIs/components/Common/DataState.tsx`; existing `message`, `error`, `onRetry`, and `dataError` imports continue working.
- `dataStateModel.ts` centralizes semantic variants, default English copy, and conservative error classification. Known status/network information survives KAN-94's string error contract. Endpoint 404/missing records never become route-level 404s. Generic unavailable records are not classified as an unavailable feature.
- `StateIllustration.tsx` supplies local SVG artwork: cloud/server, disconnected network, searching document, inbox, account shield, locked shield, and unavailable window. Rounded Lucide-style strokes share the EduTrack mint palette; no dependency or remote artwork was added.
- `data-state.css` supplies scoped surface, border, typography, actions, focus styles, responsive sizes, and motion. Page artwork is 150px (124px on small screens); section artwork 88px; compact static outline icons 20px.
- Page and section illustration groups float vertically by 5px over 4.6 seconds with smooth easing. Sparkle opacity is subtle. State entrance fades/translates 4px over 250ms. Static shadows stay in place; the main page never loops or shifts. Reduced-motion media rules disable all three animations.
- `StateRecoveryContext` lets the route layer supply navigation without coupling the shared presentation to roles or endpoints. Retry actions are supplied explicitly by callers; transactional error feedback never introduces an automatic page reload. Sign In explicitly clears the invalid session and returns to the existing public login entry; Back to Dashboard resolves the authenticated workspace.
- `NotFoundPage` reuses the system for public and authenticated wildcards. Authenticated wildcards retain their shell and avoid nesting a viewport-height page inside it. Public unknown URLs offer Go Home; signed-in users receive Go to Dashboard.

## Semantics, recovery, and accessibility

| Variant | Presentation and recovery |
|---|---|
| error | Server/cloud illustration; contextual failure copy; Try Again |
| network | Disconnected illustration; Connection problem; connection-specific guidance only when the client exposes evidence |
| not-found | Searching document; route-only Page not found; Go Home or Go to Dashboard |
| empty | Soft inbox; existing business-specific copy; no default Retry |
| unauthorized | Account shield; Sign in required; Sign In |
| forbidden | Locked shield; Access denied; Back to Dashboard; no default Retry |
| unavailable | Neutral window/clock; feature unavailable copy; no default Retry |

- Three sizes: `compact`, `section`, `page`. Titles, descriptions, callback/link actions, secondary actions, and externally controlled retry progress are supported.
- Buttons are native buttons and links are native anchors. Keyboard focus is visible. Promise-returning retries are disabled while pending and a synchronous ref guards duplicate invocation. Existing callbacks that switch to a loader retain that behavior.
- One polite, atomic status region contains the text. Repeated identical parent renders do not remount a changing alert region; controls stay outside the announcement region. Decorative SVG is hidden from assistive technology.
- Successful independent dashboard/class sections remain visible when another section fails. Parent child lookup failures stay distinct from a confirmed unlinked account. Existing loading branches remain responsible for state priority.
- Existing role guards and redirect destinations are unchanged: missing sessions still redirect to the public page; an authenticated user without workspace access still redirects to their own dashboard. API 401/403 states use the new presentations before an explicit recovery action. No auth subsystem rewrite was made.

## Integration by role

| Role | Updated state presentation |
|---|---|
| Center Manager | Dashboard aggregate errors and pending approvals failures; users, students, classes and details; grades; reports; requests; settings; notifications; schedule. Subject/staff/student initial-load failures now show explicit errors instead of appearing as an empty success. Staff reference lookup failures have independent notices. |
| Admin Staff | Dashboard partial-load notices; shared students/classes/details, tuition and schedule; reports; requests; teaching monitoring; shared notifications. |
| Teacher | Dashboard, My Classes, class details and independent participants/assignment/session errors, attendance, assignment detail, student progress, requests, profile; shared schedule and notification sections. My Classes keeps its breadcrumb/title on failure. |
| Teaching Assistant | Same shared state coverage as Teacher, with TA routes and existing actions preserved. |
| Student | Dashboard, classes, class details and evaluations, assignment detail, profile, feedback, notifications; shared schedule and tuition history. |
| Parent | Shared linked-child lookup failure and existing onboarding flow; classes/details/evaluations, notifications, profile, feedback; tuition load failure and retry; shared schedule. Existing well-designed unlinked-parent and caught-up notification illustrations are retained. |

All seven wildcard route presentations (six workspaces plus public) reuse NotFoundPage. Existing form validation, transaction feedback, small per-KPI unavailable markers, and useful existing empty/onboarding designs were retained where replacing them would add noise. Load-error presentation inside a few shared modals is compact; fields, validation and commands are unchanged.

## Account-selection investigation

The reported teacher screen can arise from three independent failures:

1. `useSelectedUser` calls `loadSelection`, which requests `/api/user-selection?role=teacher`. On failure it publishes no selected user plus an error. Teacher/TA topbars previously interpreted every missing selected user as "No account selected", even with a valid stored session.
2. `CenterSettingsProvider` separately requests center settings. Its failure causes the sidebar's existing "Failed to load center name" text; a successful settings response without a configured name correctly shows "Center name not configured".
3. `teachingDAL.getMyClasses` uses the authenticated user and independently requests classes. It can fail at the same time as either shell request.

Teacher/TA and shared admin account triggers now distinguish loading and failed account information. When a lookup fails, a real name already supplied by the current authenticated session can identify that session; no synthetic identity or sample account is introduced. A settings or network failure does not invalidate the session. The controlled combined-failure fixture confirms that a valid teacher session is not labeled expired or "No account selected".

Deeper pre-existing limitation: `loadSelection` still selects a persisted account ID or the first real account returned by the selection endpoint, while teaching DAL requests use the authenticated account. If those identities disagree, that is an auth/selection consistency defect outside this presentation task; the selection subsystem was not rebuilt. `/auth/me` 401 clearing and existing guard behavior remain unchanged. No screenshot alone can establish which production service actually failed; reproduction here is controlled-fixture evidence.

## KAN-94 integrity

- No mock datasets, fake successful responses, sample identities, counts, upload URLs or submission results were introduced.
- DataState remains display-only: no requests, sample data or business mutations.
- Existing API/DAL validation remains in place. Empty-state replacements retain their original conditions. Failed initial management list requests now set explicit errors; failed optional staff lookups are disclosed separately from loaded account records.
- Parent tuition now separates load failure from payment-operation feedback, with retry using the existing read effect. Payment commands and callback behavior are unchanged.
- KAN-94 real-data unit tests and its fixture browser action regression cover failed and confirmed uploads/submissions/deletions, failed evaluations/requests, duplicate-command protection, Parent isolation and child selection.

## Browser and responsive QA

- `tests/dataStates.browser.mjs` runs against the production build with intercepted API fixtures. It blocks live external requests and records any attempted writes. No live Backend/database integration is claimed.
- Route smoke covers 76 registered page declarations, including aliases, across all six roles. Redirect-only learning-progress/progress entries and index redirects are source-audited separately; wildcards are exercised explicitly.
- Controlled failures cover 500, network, 401 and 403 plus successful retries on representative Teacher/TA and Student/Parent pages and management lists. Success/empty fixtures do not fabricate production data.
- A notification-only dashboard failure preserves successful KPIs/classes. Retrying restores the section. The combined account/settings/class failure scenario remains a valid session.
- Public/authenticated unknown routes, missing-session guard, wrong-role guard, Sign In, dashboard recovery, real empty data and Parent unlinked onboarding are exercised.
- Responsive assertions use 1920, 1440, 1280, 768, 390 and 360px. Public 404, teacher API error and Student empty views have no horizontal overflow at every width. Captured desktop views are 1440px; mobile views include 390 and 360px.
- Computed transforms are sampled at different times to verify floating motion. Reduced-motion emulation verifies animation-name:none on both artwork and state container. Keyboard action focus is checked.
- A separate final console probe covers teacher failure/partial sections, Student empty classes, Parent profile/tuition errors and management list failures: zero console errors, zero runtime exceptions, and zero interception errors (`tmp/kan120/console-probe/results.json`).
- Runtime exceptions, API interception errors and business writes in the presentation suite must all be empty for PASS. Screenshots were visually inspected for full-page errors, section failures, authentication, public 404 and mobile wrapping.
- CDN styles/fonts/scripts are blocked by the offline fixture harness except locally served Bootstrap CSS. Existing Bootstrap font icons can therefore be absent in screenshots; the new error artwork is local SVG and is fully rendered. Existing CDN availability is outside this task.
- Chrome initially stalled at Page.enable; the final isolated browser uses headless mode with extensions disabled and no sandbox. No production browser configuration was changed.

### Representative screenshots

All artifacts are ignored, local-only files under `tmp/kan120/`.

| Scenario | Screenshot |
|---|---|
| Full-page 500 | [Desktop](../tmp/kan120/browser/full-page-500-desktop.png) |
| Partial section error | [Dashboard](../tmp/kan120/browser/section-error-desktop.png) |
| Public 404 | [Desktop](../tmp/kan120/browser/404-public-desktop.png), [390px](../tmp/kan120/browser/404-public-390.png), [360px](../tmp/kan120/browser/404-public-360.png) |
| Authenticated 404 | [Teacher shell](../tmp/kan120/browser/404-authenticated-desktop.png) |
| Empty Student classes | [Desktop](../tmp/kan120/browser/student-empty-desktop.png), [Mobile](../tmp/kan120/browser/student-empty-mobile.png) |
| 401 | [Sign in required](../tmp/kan120/browser/401-desktop.png) |
| 403 | [Access denied](../tmp/kan120/browser/403-desktop.png) |
| Original teacher scenario | [Account/settings/classes failure](../tmp/kan120/browser/teacher-account-and-api-failure-desktop.png) |
| Teacher mobile error | [390px](../tmp/kan120/browser/teacher-500-mobile.png) |
| Parent unlinked state | [Desktop](../tmp/kan120/browser/parent-unlinked-desktop.png) |
| Reduced motion | [Static artwork](../tmp/kan120/browser/reduced-motion-static.png) |

## Automated validation (initial implementation snapshot)

| Check | Result |
|---|---|
| Frontend lint | PASS, exit 0; warnings remain (including Fast Refresh warnings for the legacy dataError export and recovery context). No lint errors. |
| TypeScript typecheck | PASS, exit 0 |
| Production build | PASS, exit 0; existing large-chunk warning remains |
| Entire unit suite | 221 tests: 180 passed, 41 failed |
| Untouched HEAD unit baseline | 217 tests: 176 passed, the same 41 failed; failure names/paths compared; no new failing test |
| Dedicated KAN-120 + KAN-94 integrity unit selection | 19/19 passed (4 state tests plus 15 integrity tests) |
| KAN-94 browser action regression | PASS, 7 scenario groups; intercepted fixtures only |
| KAN-120 browser matrix | PASS, 115 scenario groups; no runtime exceptions, interception errors or business writes. Results in `tmp/kan120/browser/results.json` and `browser.log` |
| git diff --check | PASS after whitespace cleanup |

The pre-existing failures include English/Vietnamese copy expectations, notification timing/policy assertions, class/grade/schedule validation assertions, and an outdated dashboard request-code assertion. They are preserved rather than hidden or changed outside task scope. Exact failing test names and paths are recorded in `tmp/kan120/test-comparison.json`.

The normal npm test process can remain open because existing Vite-based tests leave handles; the complete comparison uses Node's `--test-force-exit` after tests finish. Checks, baseline snapshot, logs, scripts, browser profiles and screenshots stay under ignored `tmp/kan120/`.

## Route audit inventory

Paths below are relative to the corresponding role prefix. Duplicate parameter-name aliases are deliberately retained in the declaration count.

| Role | Page declarations smoke-tested | Paths |
|---|---:|---|
| Center Manager | 13 | `schedule`, `dashboard`, `user-accounts`, `students`, `subjects`, `grades`, `classes`, `classes/:id`, `tuition`, `approval-requests`, `notifications`, `reports`, `settings` |
| Admin Staff | 11 | `schedule`, `dashboard`, `students`, `classes`, `classes/:id`, `teaching-monitoring`, `tuition`, `approval-requests`, `feedback`, `notifications`, `reports` |
| Teacher | 17 | `dashboard`, `classes`, `classes/:id`, `classes/:classId/student/:studentId`, `classes/:id/student/:studentId`, `classes/:id/attendance`, `classes/:classId/attendance`, `classes/:classId/assignment/:assignmentId`, `classes/:id/assignment/:id`, `classes/:id/assignment/new-assignment`, `classes/:classId/assignment/new-assignment`, `schedule`, `learning-progress/class/:classId/student/:studentId`, `learning-progress/student/:studentId`, `notifications`, `request`, `profile` |
| Teaching Assistant | 15 | `dashboard`, `classes`, `classes/:id`, `classes/:classId/student/:studentId`, `classes/:id/student/:studentId`, `classes/:id/attendance`, `classes/:classId/attendance`, `classes/:classId/assignment/:assignmentId`, `classes/:id/assignment/:id`, `schedule`, `learning-progress/class/:classId/student/:studentId`, `learning-progress/student/:studentId`, `notifications`, `request`, `profile` |
| Student | 11 | `dashboard`, `classes`, `schedule`, `tuition`, `notifications`, `profile`, `feedback`, `classes/:id`, `class-detail`, `assignments/:id`, `assignment-detail` |
| Parent | 9 | `dashboard`, `classes`, `schedule`, `tuition`, `notifications`, `profile`, `feedback`, `classes/:id`, `class-detail` |

## Changed files

Paths are repository-relative. These include the original implementation and the layout refinement. This report is the only KAN-120 document.

- `Capstone2/frontend/src/GUIs/components/Common/DataState.tsx`
- `Capstone2/frontend/src/GUIs/components/Common/StateIllustration.tsx`
- `Capstone2/frontend/src/GUIs/components/Common/data-state.css`
- `Capstone2/frontend/src/GUIs/components/Common/dataStateModel.ts`
- `Capstone2/frontend/src/GUIs/components/admin/CenterManager/PendingApprovalRequestsCard.tsx`
- `Capstone2/frontend/src/GUIs/components/management/GenerateTuitionModal.tsx`
- `Capstone2/frontend/src/GUIs/components/management/StudentCenterClassesSection.tsx`
- `Capstone2/frontend/src/GUIs/components/management/StudentGradeSelect.tsx`
- `Capstone2/frontend/src/GUIs/components/management/classes/ClassFormModal.tsx`
- `Capstone2/frontend/src/GUIs/components/management/classes/ClassStaffAssignments.tsx`
- `Capstone2/frontend/src/GUIs/components/management/grades/GradeFormModal.tsx`
- `Capstone2/frontend/src/GUIs/components/parent/ChildSwitcher.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/ComposeNotificationModal.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/NotificationInboxPage.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/NotificationQuickViews.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/TeachingDashboardNotifications.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/TopbarNotificationContent.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/schedule/ScheduleSessionDetail.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/schedule/ScheduleWorkspace.tsx`
- `Capstone2/frontend/src/GUIs/components/student/assignmentDetail/AssignmentAttachedFiles.tsx`
- `Capstone2/frontend/src/GUIs/components/student/assignmentDetail/AssignmentInstructions.tsx`
- `Capstone2/frontend/src/GUIs/components/student/classes/ClassesGridSection.tsx`
- `Capstone2/frontend/src/GUIs/components/student/feedback/FeedbackView.tsx`
- `Capstone2/frontend/src/GUIs/components/student/tuition/TuitionHistorySection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/Teacher/attendance/AttendanceTable.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/Teacher/classDetails/AssignmentsSection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/Teacher/classDetails/SessionsSection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/Teacher/classes/ClassListTable.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/Teacher/dashboard/TodayClassesSection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/Teacher/learningProgress/StudentAssignmentsSection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/TeachingAssistant/attendance/AttendanceTable.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/TeachingAssistant/classDetails/AssignmentsSection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/TeachingAssistant/classDetails/SessionsSection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/TeachingAssistant/classes/ClassListTable.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/TeachingAssistant/dashboard/TodayClassesSection.tsx`
- `Capstone2/frontend/src/GUIs/components/teacher/TeachingAssistant/learningProgress/StudentAssignmentsSection.tsx`
- `Capstone2/frontend/src/GUIs/layouts/admin/AdminStaffSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/admin/CenterManagerSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/parent/ParentLayout.tsx`
- `Capstone2/frontend/src/GUIs/layouts/teacher/TeacherSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/teacher/TeacherTopBar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/teacher/TeachingAssistantSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/teacher/TeachingAssistantTopBar.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffApprovalRequestPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffDashboardPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffReportPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffTeachingMonitoring.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerApprovalRequestPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerDashboardPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerGradePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerReportPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerSettingPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerSubjectPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerUserAccountPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/ClassDetailsPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/ClassManagementPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/ManagementSchedulePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/StudentManagementPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/TuitionManagementPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/parent/ParentClassDetailPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/parent/ParentClassesPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/parent/ParentNotificationsPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/parent/ParentProfilePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/parent/ParentTuitionPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/shared/NotFoundPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/student/StudentAssignmentDetailPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/student/StudentClassDetailPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/student/StudentClassesPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/student/StudentDashboardPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/student/StudentNotificationsPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/student/StudentProfilePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherAssignmentPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherAttendancePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherClassDetailsPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherClassesPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherDashboardPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherProfilePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherRequestPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherStudentProgressDetailPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantAssignmentPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantAttendancePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantClassDetailsPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantClassesPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantDashboardPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantProfilePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantRequestPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantStudentProgressDetailPage.tsx`
- `Capstone2/frontend/src/routes/index.tsx`
- `Capstone2/frontend/tests/centerManagerDashboard.test.mjs`
- `Capstone2/frontend/tests/dashboardNotificationPresentation.test.mjs`
- `Capstone2/frontend/tests/dataStateLayout.browser.mjs`
- `Capstone2/frontend/tests/dataStates.browser.mjs`
- `Capstone2/frontend/tests/dataStates.test.mjs`
- `Capstone2/frontend/tests/helpers/dataStateModules.mjs`
- `Capstone2/frontend/tests/topbarNotificationPresentation.test.mjs`

## Global layout and sizing refinement (2026-11-28)

This section records the requested global refinement and supersedes the original sizing implementation. The existing uncommitted KAN-120 work was preserved; branch and HEAD remain unchanged. No business/API/authentication/selection/payment/submission/attendance/relationship implementation was changed.

### Root cause and corrections

- Page states previously used a fixed 380px minimum (330px on mobile), so taller shell regions left the state near the top. Some blocked content, especially Parent layout and shared feedback, still relied on implicit section sizing.
- Compact states were smaller versions of the same centered card with a continuously animated 52px illustration. ChildSwitcher omitted a compact context and displayed a full section card inside navigation. These were layout-context errors, independent of HTTP classification.
- Page states now participate in the available shell's flex layout. Only hosts with a direct blocking page state receive the flex-region rules. Parent/Student error branches use the existing scrollable main-content/content-container structure; staff/teaching page-content allocates the remaining space after headers. Public 404 remains centered by its public grid host. A full viewport is never nested inside an authenticated shell.
- The page treatment has a transparent surface rather than an extremely wide, shallow bordered card. Text and actions keep a readable maximum width; artwork remains 150px/124px. Natural content height and scrolling preserve access in short windows.
- Existing static headings and breadcrumbs are retained in blocking error branches. Failed assignment, participant, evaluation and session subsections keep their own section titles and containers. Section illustrations remain 88px, and existing card hosts suppress redundant nested state borders/shadows.
- Compact states now render a static 20px inline outline icon, short text and an optional discreet Retry action. They have no large card surface, large illustration, entrance animation or continuous motion. Narrow permission recovery uses the shorter Dashboard label with the same callback; page recovery keeps Back to Dashboard.
- Four staff/teaching center notices use the existing CenterSettingsProvider error and refresh callback. Teacher/TA account panels and the shared admin account panel use their existing account error/reload callback. Actual error strings are still supplied for 401/403/network classification; presentation size never determines semantics.
- Parent sidebar and main failures are deliberately distinct: its sidebar request is the linked-child lookup, not center settings. Child profiles unavailable is compact; the blocked Dashboard uses a centered page state with Couldn't load your dashboard. No nonexistent Parent center-settings dependency was invented.
- Expanded and collapsed sidebar notices stay within navigation width. In the collapsed staff sidebar the text remains accessible to screen readers and the static icon has a contextual tooltip; retry controls reappear on expansion. The existing Parent collapsed-child-selector behavior is unchanged.
- Approved 5px/4.6s floating artwork and reduced-motion rules remain unchanged for page/section states. No animation or visual library was added.

### Classification and role coverage

Reviewed all **112 pre-refinement DataState call sites** and all related shell/empty components. There are now **119 explicit call sites** after adding seven compact center/account notices: **32 page, 61 section, 26 compact**. Counts refer to static JSX call sites, not runtime instances or routes; shared sites can serve several roles. Every DataState call has an explicit size.

| Context | Usage |
|---|---|
| Page (32) | Blocking Teacher/TA, Student/Parent, management-list and feedback loads; Parent linked-child gate; public/authenticated 404. Static page headings/breadcrumbs retained where available; failed record names are not invented. |
| Section (61) | Dashboard subsections, notification cards/lists, class participants/sessions/assignments/evaluations, attendance/class tables, schedule workspaces, report/tuition read warnings, and confirmed empty datasets. Neighboring valid content is preserved. |
| Compact (26) | Staff/teaching center notices; account panels; Parent child selector; small modal/load/validation information; narrow grade pickers and assignment instructions/material metadata. Static icon, minimal spacing. |

Center Manager and Admin Staff share the refined management sections and now have compact center/account notices. Teacher and TA share the same refined page/section sizing and title preservation. Student and Parent use their scrollable shell content areas, with explicit page headers on blocking failures. Parent child selection is compact in both desktop and offcanvas navigation. Public and authenticated NotFound use the same page component in their respective hosts. Existing well-designed caught-up notifications and Parent unlinked onboarding remain intact.

### Before/after visual evidence

All captures are controlled API fixtures and remain ignored under `tmp/kan120/refinement/`. Each linked pair uses the same scenario and viewport. Existing CDN icon fonts are blocked by the offline fixture harness; the KAN-120 SVG artwork/icons are local and fully visible.

| Scenario | Before | After |
|---|---|---|
| Parent sidebar and main failure, desktop | [1440px](../tmp/kan120/refinement/before/parent-combined-errors-1440.png) | [1440px](../tmp/kan120/refinement/after/parent-combined-errors-1440.png) |
| Parent combined failure, mobile | [390px](../tmp/kan120/refinement/before/parent-combined-errors-390.png) | [390px](../tmp/kan120/refinement/after/parent-combined-errors-390.png) |
| Teacher My Classes | [Desktop](../tmp/kan120/refinement/before/teacher-classes-1440.png), [Mobile](../tmp/kan120/refinement/before/teacher-classes-390.png) | [Desktop](../tmp/kan120/refinement/after/teacher-classes-1440.png), [Mobile](../tmp/kan120/refinement/after/teacher-classes-390.png) |
| TA My Classes | [Desktop](../tmp/kan120/refinement/before/ta-classes-1440.png) | [Desktop](../tmp/kan120/refinement/after/ta-classes-1440.png) |
| Student Classes page failure | [Desktop](../tmp/kan120/refinement/before/student-classes-1440.png), [Mobile](../tmp/kan120/refinement/before/student-classes-390.png) | [Desktop](../tmp/kan120/refinement/after/student-classes-1440.png), [Mobile](../tmp/kan120/refinement/after/student-classes-390.png) |
| Center Manager dashboard section | [Desktop](../tmp/kan120/refinement/before/manager-section-1440.png) | [Desktop](../tmp/kan120/refinement/after/manager-section-1440.png) |
| Admin Staff blocked list | [Desktop](../tmp/kan120/refinement/before/staff-list-1440.png) | [Desktop](../tmp/kan120/refinement/after/staff-list-1440.png) |
| Sidebar center and topbar account notices | [Desktop](../tmp/kan120/refinement/before/shell-notices-1440.png) | [Desktop](../tmp/kan120/refinement/after/shell-notices-1440.png), [Mobile](../tmp/kan120/refinement/after/shell-notices-390.png), [Collapsed](../tmp/kan120/refinement/after/collapsed-shell-1440.png) |
| Authenticated 404 | [Desktop](../tmp/kan120/refinement/before/authenticated-404-1440.png) | [Desktop](../tmp/kan120/refinement/after/authenticated-404-1440.png) |
| Public 404 | [Desktop](../tmp/kan120/refinement/before/public-404-1440.png), [Mobile](../tmp/kan120/refinement/before/public-404-390.png) | [Desktop](../tmp/kan120/refinement/after/public-404-1440.png), [Mobile](../tmp/kan120/refinement/after/public-404-390.png) |
| Section-level empty classes | [Desktop](../tmp/kan120/refinement/before/section-empty-1440.png) | [Desktop](../tmp/kan120/refinement/after/section-empty-1440.png) |

### Refinement verification

- New `tests/dataStateLayout.browser.mjs`: six requested widths (1920, 1440, 1280, 768, 390, 360px), 42 role/width page cases plus independent-retry/collapsed/short-window recovery checks; 69 geometry measurements.
- Assertions inspect computed rectangle heights, content/region centers, illustration widths, static compact icons, absence of compact floating artwork, compact height, and horizontal overflow. They do not rely on message text alone.
- Center retry is verified not to reload account selection; an independent account failure remains until its own Retry. Parent main retry restores the linked-child resource and its selector. Short 360x440 windows allow recovery controls to be reached by scrolling. Reduced-motion remains static.
- The original semantic browser regression assertion now checks successful main-content recovery separately from the Parent child-selector failure on Profile/Feedback. A successful unrelated request must not erase or falsely resolve the independent sidebar error.
- New compact unit assertions cover the static icon/no large artwork, explicit context, discreet Retry, and semantic 401/403 recovery independent of compact sizing.
- Final layout suite: PASS, 43 scenario groups and 69 geometry measurements, zero console errors/runtime exceptions/interception errors/business writes. Semantic regression: PASS, 115 groups. KAN-94 action regression: PASS, 7 groups. The broader semantic suite records 39 existing application catch logs for controlled HTTP/network failures and missing assignment context in legacy alias fixtures; all match the fixture failure classes, with no unexpected console error (`console-review.json`).
- `git diff --check` passes after trimming whitespace introduced by the preserved header markup.
- Lint, TypeScript and production build pass. The full unit suite is 221 tests: 180 passed and the same 41 baseline failures; no new failing test names. Dedicated KAN-120 + KAN-94 integrity selection is 19/19. Exact final browser results and console/error counts are in `tmp/kan120/refinement/after/results.json`; original semantic regression and KAN-94 action regression logs are in `refinement/regression.log` and `refinement/actions.log`.
- Browser testing uses controlled fixtures only. Live Backend behavior and other browser engines are not claimed. Existing unit failures and build/lint warnings remain outside this refinement.

### Complete call-site classification

The following inventory includes every current DataState JSX call site. Surrounding business branches, API calls and recovery callbacks are preserved. Source paths are relative to `Capstone2/frontend/src/`.

| File and line | Context |
|---|---|
| `GUIs/components/admin/CenterManager/PendingApprovalRequestsCard.tsx:20` | section |
| `GUIs/components/management/classes/ClassFormModal.tsx:100` | compact |
| `GUIs/components/management/classes/ClassFormModal.tsx:118` | compact |
| `GUIs/components/management/classes/ClassFormModal.tsx:119` | compact |
| `GUIs/components/management/classes/ClassFormModal.tsx:124` | compact |
| `GUIs/components/management/classes/ClassFormModal.tsx:125` | compact |
| `GUIs/components/management/classes/ClassStaffAssignments.tsx:83` | section |
| `GUIs/components/management/classes/ClassStaffAssignments.tsx:108` | compact |
| `GUIs/components/management/classes/ClassStaffAssignments.tsx:130` | compact |
| `GUIs/components/management/GenerateTuitionModal.tsx:87` | compact |
| `GUIs/components/management/grades/GradeFormModal.tsx:48` | compact |
| `GUIs/components/management/StudentCenterClassesSection.tsx:61` | section |
| `GUIs/components/management/StudentCenterClassesSection.tsx:96` | section |
| `GUIs/components/management/StudentGradeSelect.tsx:26` | compact |
| `GUIs/components/parent/ChildSwitcher.tsx:68` | compact |
| `GUIs/components/shared/notifications/ComposeNotificationModal.tsx:98` | compact |
| `GUIs/components/shared/notifications/ComposeNotificationModal.tsx:99` | compact |
| `GUIs/components/shared/notifications/ComposeNotificationModal.tsx:102` | compact |
| `GUIs/components/shared/notifications/NotificationInboxPage.tsx:64` | section |
| `GUIs/components/shared/notifications/NotificationInboxPage.tsx:81` | section |
| `GUIs/components/shared/notifications/NotificationQuickViews.tsx:26` | section |
| `GUIs/components/shared/notifications/NotificationQuickViews.tsx:71` | compact |
| `GUIs/components/shared/notifications/TeachingDashboardNotifications.tsx:31` | section |
| `GUIs/components/shared/notifications/TopbarNotificationContent.tsx:17` | compact |
| `GUIs/components/shared/schedule/ScheduleSessionDetail.tsx:109` | section |
| `GUIs/components/shared/schedule/ScheduleWorkspace.tsx:327` | section |
| `GUIs/components/student/assignmentDetail/AssignmentAttachedFiles.tsx:55` | compact |
| `GUIs/components/student/assignmentDetail/AssignmentInstructions.tsx:16` | compact |
| `GUIs/components/student/classes/ClassesGridSection.tsx:39` | section |
| `GUIs/components/student/classes/ClassesGridSection.tsx:62` | section |
| `GUIs/components/student/feedback/FeedbackView.tsx:181` | page |
| `GUIs/components/student/tuition/TuitionHistorySection.tsx:27` | section |
| `GUIs/components/teacher/Teacher/attendance/AttendanceTable.tsx:43` | section |
| `GUIs/components/teacher/Teacher/classDetails/AssignmentsSection.tsx:228` | section |
| `GUIs/components/teacher/Teacher/classDetails/SessionsSection.tsx:41` | section |
| `GUIs/components/teacher/Teacher/classDetails/SessionsSection.tsx:74` | section |
| `GUIs/components/teacher/Teacher/classes/ClassListTable.tsx:99` | section |
| `GUIs/components/teacher/Teacher/dashboard/TodayClassesSection.tsx:108` | section |
| `GUIs/components/teacher/Teacher/learningProgress/StudentAssignmentsSection.tsx:135` | section |
| `GUIs/components/teacher/TeachingAssistant/attendance/AttendanceTable.tsx:43` | section |
| `GUIs/components/teacher/TeachingAssistant/classDetails/AssignmentsSection.tsx:173` | section |
| `GUIs/components/teacher/TeachingAssistant/classDetails/SessionsSection.tsx:41` | section |
| `GUIs/components/teacher/TeachingAssistant/classDetails/SessionsSection.tsx:74` | section |
| `GUIs/components/teacher/TeachingAssistant/classes/ClassListTable.tsx:79` | section |
| `GUIs/components/teacher/TeachingAssistant/dashboard/TodayClassesSection.tsx:108` | section |
| `GUIs/components/teacher/TeachingAssistant/learningProgress/StudentAssignmentsSection.tsx:135` | section |
| `GUIs/layouts/admin/AdminStaffSidebar.tsx:33` | compact |
| `GUIs/layouts/admin/CenterManagerSidebar.tsx:34` | compact |
| `GUIs/layouts/parent/ParentLayout.tsx:90` | page |
| `GUIs/layouts/teacher/TeacherSidebar.tsx:37` | compact |
| `GUIs/layouts/teacher/TeacherTopBar.tsx:85` | compact |
| `GUIs/layouts/teacher/TeachingAssistantSidebar.tsx:37` | compact |
| `GUIs/layouts/teacher/TeachingAssistantTopBar.tsx:85` | compact |
| `GUIs/pages/admin/AdminStaff/AdminStaffApprovalRequestPage.tsx:484` | section |
| `GUIs/pages/admin/AdminStaff/AdminStaffApprovalRequestPage.tsx:873` | section |
| `GUIs/pages/admin/AdminStaff/AdminStaffDashboardPage.tsx:115` | section |
| `GUIs/pages/admin/AdminStaff/AdminStaffReportPage.tsx:128` | section |
| `GUIs/pages/admin/AdminStaff/AdminStaffTeachingMonitoring.tsx:145` | section |
| `GUIs/pages/admin/AdminStaff/AdminStaffTeachingMonitoring.tsx:193` | section |
| `GUIs/pages/admin/AdminStaff/AdminStaffTeachingMonitoring.tsx:217` | section |
| `GUIs/pages/admin/CenterManager/CenterManagerApprovalRequestPage.tsx:292` | section |
| `GUIs/pages/admin/CenterManager/CenterManagerDashboardPage.tsx:113` | section |
| `GUIs/pages/admin/CenterManager/CenterManagerGradePage.tsx:67` | section |
| `GUIs/pages/admin/CenterManager/CenterManagerReportPage.tsx:128` | section |
| `GUIs/pages/admin/CenterManager/CenterManagerSettingPage.tsx:214` | section |
| `GUIs/pages/admin/CenterManager/CenterManagerSubjectPage.tsx:230` | page |
| `GUIs/pages/admin/CenterManager/CenterManagerUserAccountPage.tsx:502` | page |
| `GUIs/pages/admin/CenterManager/CenterManagerUserAccountPage.tsx:506` | section |
| `GUIs/pages/admin/CenterManager/CenterManagerUserAccountPage.tsx:1026` | compact |
| `GUIs/pages/admin/CenterManager/CenterManagerUserAccountPage.tsx:1315` | compact |
| `GUIs/pages/admin/shared/ClassDetailsPage.tsx:15` | section |
| `GUIs/pages/admin/shared/ClassDetailsPage.tsx:16` | section |
| `GUIs/pages/admin/shared/ClassDetailsPage.tsx:34` | section |
| `GUIs/pages/admin/shared/ClassManagementPage.tsx:86` | section |
| `GUIs/pages/admin/shared/ClassManagementPage.tsx:87` | section |
| `GUIs/pages/admin/shared/ClassManagementPage.tsx:88` | section |
| `GUIs/pages/admin/shared/ManagementSchedulePage.tsx:115` | section |
| `GUIs/pages/admin/shared/StudentManagementPage.tsx:458` | page |
| `GUIs/pages/admin/shared/TuitionManagementPage.tsx:335` | section |
| `GUIs/pages/admin/shared/TuitionManagementPage.tsx:337` | section |
| `GUIs/pages/admin/shared/TuitionManagementPage.tsx:995` | section |
| `GUIs/pages/parent/ParentClassDetailPage.tsx:107` | page |
| `GUIs/pages/parent/ParentClassDetailPage.tsx:122` | section |
| `GUIs/pages/parent/ParentClassDetailPage.tsx:394` | section |
| `GUIs/pages/parent/ParentClassesPage.tsx:48` | section |
| `GUIs/pages/parent/ParentNotificationsPage.tsx:288` | page |
| `GUIs/pages/parent/ParentNotificationsPage.tsx:443` | section |
| `GUIs/pages/parent/ParentProfilePage.tsx:221` | page |
| `GUIs/pages/parent/ParentProfilePage.tsx:530` | section |
| `GUIs/pages/parent/ParentTuitionPage.tsx:175` | page |
| `GUIs/pages/shared/NotFoundPage.tsx:14` | page |
| `GUIs/pages/student/StudentAssignmentDetailPage.tsx:126` | page |
| `GUIs/pages/student/StudentClassDetailPage.tsx:84` | page |
| `GUIs/pages/student/StudentClassDetailPage.tsx:131` | section |
| `GUIs/pages/student/StudentClassesPage.tsx:48` | page |
| `GUIs/pages/student/StudentDashboardPage.tsx:56` | page |
| `GUIs/pages/student/StudentNotificationsPage.tsx:227` | page |
| `GUIs/pages/student/StudentNotificationsPage.tsx:391` | section |
| `GUIs/pages/student/StudentProfilePage.tsx:86` | page |
| `GUIs/pages/teacher/Teacher/TeacherAssignmentPage.tsx:81` | page |
| `GUIs/pages/teacher/Teacher/TeacherAttendancePage.tsx:194` | page |
| `GUIs/pages/teacher/Teacher/TeacherClassDetailsPage.tsx:77` | page |
| `GUIs/pages/teacher/Teacher/TeacherClassDetailsPage.tsx:115` | section |
| `GUIs/pages/teacher/Teacher/TeacherClassDetailsPage.tsx:122` | section |
| `GUIs/pages/teacher/Teacher/TeacherClassesPage.tsx:91` | page |
| `GUIs/pages/teacher/Teacher/TeacherDashboardPage.tsx:96` | page |
| `GUIs/pages/teacher/Teacher/TeacherProfilePage.tsx:82` | page |
| `GUIs/pages/teacher/Teacher/TeacherRequestPage.tsx:69` | page |
| `GUIs/pages/teacher/Teacher/TeacherStudentProgressDetailPage.tsx:82` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantAssignmentPage.tsx:73` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantAttendancePage.tsx:194` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantClassDetailsPage.tsx:77` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantClassDetailsPage.tsx:115` | section |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantClassDetailsPage.tsx:123` | section |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantClassesPage.tsx:91` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantDashboardPage.tsx:96` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantProfilePage.tsx:81` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantRequestPage.tsx:69` | page |
| `GUIs/pages/teacher/TeachingAssistant/TeachingAssistantStudentProgressDetailPage.tsx:82` | page |

## Delivery limits and Git state

- Live Backend integration, production authentication expiry and real service availability: not verified. Browser fixtures are deliberately isolated from real business data.
- Route guard redirects remain the established behavior; KAN-120 does not interpose a new login or permission flow.
- Network-specific UI depends on the error information retained by existing clients. Opaque generic failures stay generic.
- Existing account-selection identity mismatch risk described above remains outside this task.
- Existing baseline unit failures and frontend build/lint warnings remain documented above.
- Working tree contains unstaged KAN-120 source/test changes and this report; no staged changes or commits. `tmp/kan120/` is ignored and contains no deliverables intended for a commit.
- Stop here for the user's final UI/UX review before any commit.

## Error State Aggregation & Contextual Presentation Refinement

### Snapshot and root cause

- Continued KAN-120 on 2026-11-28, branch `Duy`, HEAD `2baac9971248042c10d305065762291841a2b6e2`. Read `AGENTS.md`, this report and the consolidated KAN-94 report. Preserved all 96 pre-existing working-tree entries; the clean-tree statement above describes the initial implementation, not this refinement.
- Previous pages rendered one state per failed request without accounting for dependencies. Classes added three section cards and a legacy list error; tuition stacked finance/reference failures before unusable statistics. Dashboard code concatenated raw errors above the welcome banner while independently rendering illustrated child failures.
- Optional references sometimes participated in the primary loading boundary or were caught as empty arrays. That obscured the difference between an unavailable lookup and confirmed empty data. Some retries cleared errors before success or refreshed successful unrelated reads.
- Reviewed the original 119 DataState call sites and their loading branches across all six roles. The final AST inventory contains 120 DataState sites and 7 ReadFailureNotice sites, including replacements and new scoped notices: `tmp/kan120/aggregation/callsite-audit-final.json`. The preceding sizing inventory is a historical snapshot.

### Architecture, aggregation and messages

- `DataState` remains presentation-only. Its new optional `context` supplies concise resource-specific titles/descriptions. Unsafe raw exception text is excluded from rendered descriptions, titles and tooltips; original diagnostic values remain in caller error state and existing logging. Known 401/403/network/unavailable semantics override generic contextual copy. HTTP 502 is a server failure even if its text mentions an upstream fetch problem.
- `dataStateModel` provides compatible failure grouping, functional-impact counting and represented-resource keys. `ReadFailureNotice` renders those caller-selected groups compactly by default. Authentication, permission, network and validation failures remain distinct where combining them would misrepresent the problem. There is no global outage detector, global error store, or rule hiding all errors after the first.
- Pages choose essential resources and independent modules. Essential list failures return one Page State after the header; optional lookups use Compact State; isolated modules retain Section State. Related failed reference requests share one compact notice and recovery action.
- `useReadQuery` and `useReadRecovery` provide local GET recovery, concurrent-request deduplication, owner/scope guards and error retention until confirmed success. Existing DAL/API validators still determine whether a response is valid.
- Contextual copy now identifies classes, tuition, approval requests, schedule, notifications, accounts, students, subjects, grades, attendance, assignments, reports, profile, feedback and settings. Examples include "Couldn't load classes", "Couldn't load tuition information", "Couldn't load approval requests" and "Grade information unavailable". Optional financial notices explain that payment balances could not be verified. No synthetic error code is shown.
- Approved SVGs are byte-for-byte unchanged from the pre-refinement snapshot. Page 150px/124px, Section 88px, Compact 20px; floating 5px/4.6s and entrance 250ms remain unchanged. Compact notices have no floating artwork. Reduced-motion and keyboard focus styles remain in place.

### Resource dependency and page audit

The table records the actual presentation boundary; a bundled DAL read is not silently split into invented partial success.

| Role/Page | Essential resources | Optional/independent resources | Failure scenario | Previous presentation | Updated presentation |
|---|---|---|---|---|---|
| CM Dashboard | Each KPI/module's own source | Users, classes, finance, approvals, notifications independent; center identity belongs to shell | Multiple 502s / single notification error | Raw aggregate above welcome plus repeated module artwork | Welcome first; compact notice below it for multiple functional impacts; affected modules compact; one isolated module keeps Section State; successful values retained, failed values `—` |
| Admin Staff Dashboard | Each KPI/module's own source | Student count, finance, request summary, schedule, inbox | Multiple 502s / partial recovery | Aggregate plus child errors | Same hierarchy; related request counts treated as one impact; independent successes survive |
| CM/Admin Classes | Valid class list | Subject and grade catalogues | List and references fail together | Three large cards plus red list error | One contextual Page State; no failed table or Add Class action; both legacy red branches removed |
| CM/Admin Classes | Valid class list | Grade/subject filters | References fail, classes succeed | Large reference cards | One compatible compact notice; loaded rows preserved; unavailable filter disabled and labeled; required create lookups unavailable |
| CM/Admin Tuition | Confirmed invoices | Payments verify balances/collection; class/parent references support filters and labels | Invoice, payment and class failures | Consecutive cards, then unusable financial UI | One tuition Page State for invoices; related failed finance GETs recover together; optional reference notice appears only once main functionality can be used |
| CM/Admin Tuition | Confirmed invoices | Payment list and optional references | Payment-only failure | Large finance failure above content | Compact explanation; invoice rows remain; unverified values `—`; existing payment/invoice validation and action guards preserved |
| CM/Admin Approval Requests | Primary request list | Modal reference reads | Primary list fails | Generic HTTP text and section/table branches | One contextual Page State with header and real read retry; no duplicate list message |
| CM User Accounts | Valid user list | Subjects/grades for account forms | Lookups fail but users succeed | References coupled to primary load, caught as empty arrays | User list retained; compact reference notice with targeted retries; modal distinguishes failed grade catalogue from confirmed empty |
| CM/Admin Student Management | Existing user/parent-link snapshot (relationship interpretation requires both) | Grade catalogue | Grade failure / primary failure | Lookup failure could be visually ambiguous | Primary snapshot remains blocking when invalid; compact grade error and separate retry, disabled unavailable filter |
| CM Subjects / Grades | Primary catalogue and validated summaries | Form-specific references | Initial read fails | Error could coexist with empty list | Contextual Page State; grade failure no longer renders a false empty list; successful-empty handling preserved |
| CM/Admin Class Details | Valid class overview | Students, teacher assignments, TA assignments, sessions | Overview or independent relation failures | Multiple generic sections without precise retry | Overview blocks once; individual relations keep scoped states and actual targeted GET retries |
| CM/Admin Class Details, Subjects tab | Valid overview/subject | Teacher and TA assignment lists | Both staff relations fail | Two illustrated relation failures | One compatible compact assigned-staff notice; both columns explain unavailability; subject remains visible |
| CM/Admin Reports | Confirmed invoices | Payments for verified financial metrics | Finance reads fail together / payment-only | Large aggregate plus content | Invoice Page State or payment compact notice; selective read retry; no unverified financial zero |
| Admin Teaching Monitoring | Existing validated monitoring read group | Shell/inbox independent | Primary read fails | Failure followed by empty monitoring UI | One contextual Page State, existing read refresh; no failed table |
| CM Settings | Center configuration | Existing form/action feedback | Config unavailable | Shared state | Contextual existing page boundary retained; no configuration mutations added |
| CM/Admin Schedule | Existing validated schedule snapshot | Session-detail lookup | Main read or detail failure | Shared states | Contextual page/section boundary retained; detail recovery stays within detail; schedule commands unchanged |
| Teacher/TA Dashboard | Existing teaching dashboard snapshot | Notification inbox independent | Combined main and shell failures | Existing page gate with generic copy | Main snapshot remains one contextual Page State; shell compact; independent notification failures scoped |
| Teacher/TA My Classes | Assigned-class list | Shell center/account/inbox | Multiple failures | Existing page gate | One contextual Page State with breadcrumb/title; compact shell messages remain distinct; no fake identity |
| Teacher/TA Class Details | Valid assigned-class overview | Roster, assignments and sessions | Roster plus assignments fail | Multiple illustrated sections, page-wide retry | Compact contextual messages for simultaneous secondary failures; independent sessions preserved; roster/assignment retries target only affected read |
| Teacher/TA Attendance | Existing attendance sheet/context | Operation feedback | Read failure | Existing page gate | Contextual Page State preserved; attendance writes unchanged |
| Teacher/TA Assignments / Learning Progress | Existing assignment/student-progress snapshot | Attached resources and independent details | Main read or small section failure | Generic states | Contextual existing page/section boundaries; no fake upload/submission success |
| Teacher/TA Requests / Profile | Primary request/profile snapshot | Existing form feedback | Primary failure | Existing page gate | Contextual Page State; existing command validation untouched |
| Student Dashboard / Classes | Existing learning dashboard or enrolled-class snapshot | Shell/inbox independent | Simultaneous main and shell failures | Existing page gate | One contextual main Page State; independent shell remains compact |
| Parent Dashboard / Classes | Existing linked-child/main snapshot | Child selector is independent shell read | Child selector plus main read fail | Page and sidebar states | One contextual main Page State plus compact "Child profiles unavailable"; no inference of unlinked children from failed reads |
| Student/Parent Class Details | Existing DAL class/child context | Existing evaluation/feedback boundaries | Main or independent detail failure | Shared states | Contextual boundaries retained; related DAL snapshot retries remain bundled where the contract requires it |
| Student Assignment Details | Valid assignment/context | Attached-file/instruction sections | Primary or independent section failure | Shared states | Existing page/section distinction retained with contextual copy; no fabricated files or submissions |
| Student/Parent Tuition | Confirmed tuition snapshot | Existing payment-operation feedback | Load failure | Shared state | Contextual read state, real retry; operation feedback and business rules unchanged |
| Student/Parent Profile / Feedback | Existing profile/feedback snapshot | Operation feedback | Main read failure | Shared states | Contextual existing boundary; no combined unrelated command errors |
| All roles Notifications | Inbox snapshot | Topbar/quick views are independent small surfaces | Inbox or topbar failure | Generic/raw error strings | Contextual page or compact message appropriate to surface; existing per-source read recovery |
| Shared modals / child selector / sidebars / account controls | Surface-specific lookup | Independent from main page | Lookup or identity failure | Compact presentation from preceding round | Compact retained; new contextual copy where needed; no session invalidation for Backend outage |
| Public and six authenticated wildcards | Route match | Authentication/shell independent | Unknown route | Approved NotFoundPage | Preserved: route-only 404, correct Home/Dashboard action and shell; endpoint 404 never promoted globally |

### Recovery and integrity

- Blocking class recovery retries only failed, semantically compatible class/reference reads. Once classes recover, remaining reference errors move to a compact notice; recovered classes are not refetched by reference retry.
- Tuition invoice recovery retries represented failed invoice/payment reads. Optional class/parent lookup notices have their own failed-resource retry. Payment-only retry does not reload confirmed invoices. Financial computations and command validation remain unchanged.
- Dashboard notices retry the failed sources represented by their group. Recovered users/KPIs are retained and excluded from subsequent retries. The Admin Staff DAL now accepts a previous confirmed snapshot and selected sections: the existing finance pair and schedule dependency group remain related read units; unrelated successful modules are preserved.
- Retry progress disables the action; deduplication prevents a double click from issuing concurrent duplicates. Error state is retained while pending and cleared only by a confirmed valid response. No full-browser reload or business mutation was introduced.
- Relation retries read only the affected roster, assignment or relation. Existing Student/Parent and teaching DAL snapshots remain bundled where there is no independent validated source; this is an intentional dependency boundary, not a claim of per-endpoint retry everywhere.
- KAN-94 integrity remains intact: no mock rows, successful fallback responses, fake identity/counts, fake upload/submission results, failed-to-empty conversion, Backend/schema changes, permission changes or business-rule changes. Independent users/reference failures no longer become a false empty lookup.

### Changed files

Core refinement files are `components/Common/DataState.tsx`, `dataStateModel.ts`, `ReadFailureNotice.tsx`, `data-state.css`; `hooks/useReadQuery.ts`, `useClassManagement.ts`, `useTuitionData.ts`, `useStudentGrades.ts`; and `DAL/adminStaffDashboardDAL.ts` (all frontend paths).

Page integration changes are the two management dashboards and approval pages; shared `ClassManagementPage`, `ClassDetailsPage`, `TuitionManagementPage`, `StudentManagementPage`; CM `CenterManagerUserAccountPage`, `CenterManagerGradePage`, `CenterManagerReportPage`; Admin `AdminStaffReportPage`, `AdminStaffTeachingMonitoring`; Teacher/TA class details and contextual DataState sites throughout the audited routes. Related components include `ClassStaffAssignments`, `PendingApprovalRequestsCard`, `TeachingDashboardNotifications`, inbox/quick/topbar notifications, schedule, feedback and tuition-history states. Shared modal/reference messages were retained or made contextual without changing fields or commands.

Tests: added `tests/dataStateAggregation.browser.mjs`; extended `tests/dataStates.test.mjs`, `dataStates.browser.mjs`, `dataStateLayout.browser.mjs`, `dashboardNotificationPresentation.test.mjs`, `topbarNotificationPresentation.test.mjs`. Browser harnesses accept an immutable build directory so a concurrent production build cannot clear a server's active files. Previous KAN-120 illustration/layout/routing changes remain in the working tree. A complete final working-tree file list is recorded under `tmp/kan120/aggregation/git-status.txt`.

### Visual acceptance evidence

All artifacts are ignored and local-only under `tmp/kan120/aggregation/`. Before captures use the preserved pre-refinement production implementation with equivalent fixtures/viewports. The synthetic internal URL in before fixtures tests that after UI never exposes raw Backend details.

| Scenario | Before, 1440px | After, 1440px | After, 390px |
|---|---|---|---|
| CM Dashboard, simultaneous failures | [Before](../tmp/kan120/aggregation/before/cm-dashboard-1440.png) | [After](../tmp/kan120/aggregation/after/cm-dashboard-1440.png) | [Mobile](../tmp/kan120/aggregation/after/cm-dashboard-390.png) |
| CM Tuition, simultaneous failures | [Before](../tmp/kan120/aggregation/before/cm-tuition-1440.png) | [After](../tmp/kan120/aggregation/after/cm-tuition-1440.png) | [Mobile](../tmp/kan120/aggregation/after/cm-tuition-390.png) |
| CM Approval Requests | [Before](../tmp/kan120/aggregation/before/cm-approvals-1440.png) | [After](../tmp/kan120/aggregation/after/cm-approvals-1440.png) | [Mobile](../tmp/kan120/aggregation/after/cm-approvals-390.png) |
| CM Classes, simultaneous failures | [Before](../tmp/kan120/aggregation/before/cm-classes-1440.png) | [After](../tmp/kan120/aggregation/after/cm-classes-1440.png) | [Mobile](../tmp/kan120/aggregation/after/cm-classes-390.png) |
| Admin Dashboard | [Before](../tmp/kan120/aggregation/before/staff-dashboard-1440.png) | [After](../tmp/kan120/aggregation/after/staff-dashboard-1440.png) | [Mobile](../tmp/kan120/aggregation/after/staff-dashboard-390.png) |
| Admin Classes | [Before](../tmp/kan120/aggregation/before/staff-classes-1440.png) | [After](../tmp/kan120/aggregation/after/staff-classes-1440.png) | [Mobile](../tmp/kan120/aggregation/after/staff-classes-390.png) |
| Admin Tuition | [Before](../tmp/kan120/aggregation/before/staff-tuition-1440.png) | [After](../tmp/kan120/aggregation/after/staff-tuition-1440.png) | [Mobile](../tmp/kan120/aggregation/after/staff-tuition-390.png) |
| Admin Approval Requests | [Before](../tmp/kan120/aggregation/before/staff-approvals-1440.png) | [After](../tmp/kan120/aggregation/after/staff-approvals-1440.png) | [Mobile](../tmp/kan120/aggregation/after/staff-approvals-390.png) |
| Teacher My Classes | [Before](../tmp/kan120/aggregation/before/teacher-classes-1440.png) | [After](../tmp/kan120/aggregation/after/teacher-classes-1440.png) | [Mobile](../tmp/kan120/aggregation/after/teacher-classes-390.png) |
| TA My Classes | [Before](../tmp/kan120/aggregation/before/ta-classes-1440.png) | [After](../tmp/kan120/aggregation/after/ta-classes-1440.png) | [Mobile](../tmp/kan120/aggregation/after/ta-classes-390.png) |
| Student Classes | [Before](../tmp/kan120/aggregation/before/student-classes-1440.png) | [After](../tmp/kan120/aggregation/after/student-classes-1440.png) | [Mobile](../tmp/kan120/aggregation/after/student-classes-390.png) |
| Parent Dashboard + sidebar | [Before](../tmp/kan120/aggregation/before/parent-dashboard-1440.png) | [After](../tmp/kan120/aggregation/after/parent-dashboard-1440.png) | [Mobile](../tmp/kan120/aggregation/after/parent-dashboard-390.png) |
| Partial-success dashboard | [Before](../tmp/kan120/aggregation/before/partial-dashboard-1440.png) | [After](../tmp/kan120/aggregation/after/partial-dashboard-1440.png) | [Mobile](../tmp/kan120/aggregation/after/partial-dashboard-390.png) |
| Optional grade reference | [Before](../tmp/kan120/aggregation/before/optional-reference-1440.png) | [After](../tmp/kan120/aggregation/after/optional-reference-1440.png) | [Mobile](../tmp/kan120/aggregation/after/optional-reference-390.png) |
| Authenticated 404 | [Before](../tmp/kan120/aggregation/before/authenticated-404-1440.png) | [After](../tmp/kan120/aggregation/after/authenticated-404-1440.png) | [Mobile](../tmp/kan120/aggregation/after/authenticated-404-390.png) |
| Public 404 | [Before](../tmp/kan120/aggregation/before/public-404-1440.png) | [After](../tmp/kan120/aggregation/after/public-404-1440.png) | [Mobile](../tmp/kan120/aggregation/after/public-404-390.png) |

Additional after-only fixtures cover [payment-only tuition](../tmp/kan120/aggregation/after/partial-tuition-1440.png) and [combined staff relations](../tmp/kan120/aggregation/after/staff-assignment-reference-1440.png), also captured at 390px. Before contains 32 PNGs; after contains 36 PNGs. Representative actual before/after images were opened and visually inspected: stacked class cards are gone, blocking pages retain headers and one centered illustration, dashboard notice follows the welcome banner, compact notices stay small, valid class/KPI data remains visible, mobile text/buttons wrap, and Parent sidebar failure is separate from its main state. Screenshots are not live Backend evidence.

### Automated results and baseline comparison

Final browser runs use the immutable `aggregation/production-final` copy of the final production build, avoiding build-directory deletion during concurrent tests.

| Check | Final result / artifact |
|---|---|
| Frontend lint | PASS, exit 0; existing warnings retained, `aggregation/lint.log` |
| TypeScript typecheck | PASS, exit 0, `aggregation/typecheck.log` |
| Production build | PASS, exit 0; large-chunk warning retained, `aggregation/build.log` |
| KAN-120 targeted + KAN-94 integrity units | PASS 22/22 (7 state tests + 15 integrity tests), `aggregation/targeted-unit.log` |
| Full unit suite | 224 tests: 183 pass, 41 fail, `aggregation/tests-final.log` |
| Fresh untouched HEAD baseline | 217 tests: 176 pass, 41 fail, `aggregation/baseline-unit.log` |
| Failure-name/path comparison | Same 41 failures; 0 new, 0 removed, `aggregation/test-comparison.json`; line numbers excluded from identity comparison |
| KAN-120 semantic browser regression | PASS 115 scenario groups, `aggregation/semantic-final/results.json` |
| KAN-120 layout browser regression | PASS 43 role/width scenarios, 69 geometry measurements, `aggregation/layout-final/results.json` |
| New aggregation browser regression | PASS 36 captured scenarios/recovery entries, 44 geometry/state inspections plus recovery/success/dedup assertions, `aggregation/after/results.json` |
| KAN-94 business-action browser regression | PASS 7 fixture scenario groups, `aggregation/business-actions/results.json`; 13 intercepted simulated command requests, no live writes |
| git diff --check | PASS, `aggregation/diff-check.log` |

Aggregation coverage explicitly reproduces simultaneous HTTP 502 on CM/Admin Dashboard, Classes, Tuition and Approval Requests plus representative Teacher, TA, Student and Parent combined failures. It checks exactly one blocking Page State/illustration, no failed table, compact notice height at most 130px, no raw exception/URL copy, welcome/notice/KPI ordering, unavailable KPI markers, optional-reference data visibility, and no horizontal overflow. It exercises complete success, isolated notification failure, payment-only partial success, partial and complete recovery, no refetch of recovered/unrelated reads, and double-click dedup with a delayed response while the error/action remains pending.

1920, 1440, 1280, 768, 390 and 360px are covered. The retained semantic/layout regressions verify 500/network, true empty data, 401/403, public/authenticated 404, missing/wrong-role guard behavior, session/account classification, keyboard focus, floating transforms and reduced-motion static artwork. Aggregation and layout each record zero console errors, runtime exceptions, interception errors and business writes. The broader semantic suite retains 39 diagnostic console-error calls from deliberately injected teaching/attendance/assignment failures (including invalid smoke-test assignment context); these are logged failures handled by the UI, with zero uncaught runtime exceptions/interception errors/business writes. Diagnostic logging was not removed to make the console appear clean.

The baseline comparison is actual test-name and file-path comparison, not an assumption based on the count. Existing failures include outdated localized-label assertions and API fixture/contract expectations; they were not repaired in KAN-120. The initial 221/180/41 and 19 targeted-test counts above remain historical results, superseded by this table.

### Remaining limitations and Git status

- Safe read-only checks against the configured local Backend at `127.0.0.1:5036` for `/api/centersettings` and `/api/auth/me` both returned `ECONNREFUSED` (`aggregation/live-read-check.json`). Live Backend integration and real production authentication expiry remain NOT VERIFIED. No Backend configuration or data was changed.
- Browser evidence uses controlled fixtures in local headless Chrome. Other browser engines and production CDN availability are not verified. Existing blocked external icon/font dependencies in the fixture harness can leave legacy navigation icon placeholders; the local state SVGs render normally.
- Existing identity/account-selection consistency risk documented above remains outside scope. Backend outages do not masquerade as session expiry, and shell notices remain independent.
- Retry granularity respects existing inseparable DAL read groups. No fake recovery control was added for unavailable functionality; existing modal close/reopen behavior remains where a standalone validated retry is absent.
- Final working tree: 103 unstaged/untracked entries including preserved earlier KAN-120 work and this single report; zero staged paths. Branch and HEAD unchanged. QA artifacts remain ignored under `tmp/kan120/aggregation/`; no stage, commit, push, fetch, merge or PR was performed. Implementation stops for the user's final UI/UX acceptance and explicit approval before committing.

## Global Error State Consistency & Legacy Error Cleanup

### Scope, preflight and source audit

Continued KAN-120 on 2026-11-28 (Asia/Bangkok), branch `Duy`, HEAD `2baac9971248042c10d305065762291841a2b6e2`. Read repository `AGENTS.md`, this consolidated report, the KAN-94 report and previous aggregation implementation. The starting tree contained 103 unstaged/untracked entries; all existing work was preserved. `tmp/kan120/consistency/pre-existing.patch` and `start-status.txt` record the starting tracked diff and file inventory. No fetch, merge, stage, commit, push or PR was performed.

The audit extended beyond DataState calls: route declarations and aliases, primary effects, catch branches, early returns, nested components, modals, shell components, custom alerts, mutation feedback and unavailable counts. The source inventory covers all 497 frontend TS/TSX modules and records 539 relevant rendering entries across 127 files (`consistency/source-audit.json`). That inventory includes intentional validation/semantic-color markup, not 539 defects. Load dependencies and catch-to-render paths were reviewed separately from the pattern scan. There is no application React error boundary with a competing load-state design; route fallbacks continue using NotFoundPage. Landing's independent marketing error UI is explicitly outside the requested functional scope and remains unchanged.

### Confirmed causes and corrected boundaries

| Issue | Actual source | Root cause | Final classification and behavior |
|---|---|---|---|
| CM/Admin Schedule | `pages/admin/shared/ManagementSchedulePage.tsx` | Essential capabilities/class catalogue failure always used Section State above an otherwise unusable workspace | One transparent Page State after the unchanged title/breadcrumb. No class selection controls on failure; real capabilities GET retry retains error/progress until success |
| Management/teaching notifications | `components/shared/notifications/NotificationInboxPage.tsx`, `hooks/useNotificationInbox.ts` | A global Inbox error card, a second list message and a selection placeholder all rendered for the same failure; Sent was gated by Inbox data; transient Inbox verification state also reset the entire child page | Active mailbox failure is shown once, with tabs preserved for independent/unattempted mailboxes. Controls/details are suppressed only when active data is unavailable. Known complete compatible failure uses one Page State. Identity/role changes still reset selection, compose and Sent state |
| Parent collapsed navigation | `components/parent/ChildSwitcher.tsx`, `layouts/parent/ParentNavMenu.tsx`, `ParentSidebar.tsx` | The child selector never received the actual collapse state; the compact grid squeezed text and Retry into character-wide columns | Explicit collapsed presentation: one centered static 20px icon, 36px state height, no visible copy or button. Hover/focus tooltip and accessible label explain the failure; expand restores the existing message/recovery. Mobile offcanvas receives expanded presentation independently |
| Student Tuition | `pages/student/StudentTuitionPage.tsx` | Page-owned raw red load alert bypassed the shared state system; changing TuitionHistorySection alone could not fix it | One contextual transparent tuition Page State with original header/breadcrumb; existing tuition GET wrapped in concurrent retry dedup; no failed bill/history/notice content rendered |
| Student/Parent/Teacher/TA Schedule | `components/shared/schedule/useScheduleReadModel.ts`, `ScheduleWorkspace.tsx`, shared `ScheduleListToolbar.tsx` | Week failure was always Section State; class-reference errors were swallowed into unavailable `[]`; filter count used derived options as though confirmed; error surface nested inside a bordered workspace | Independent week/reference read states determine Page/Section/Compact. No false zero count. Full workspace failure removes dependent controls/surfaces. A failed week retains usable navigation when class context is confirmed; reference-only failure preserves confirmed sessions |

An actual screenshot review found a second wrapper problem after the first focused browser run: Teacher/TA Schedule could center within a shallow child region. The shared host CSS now makes the containing page-content region and schedule host fill the remaining main-content height. The new geometry assertions check available-height usage in addition to centering inside the state itself. This prevents a shallow top-of-page card from passing merely because its illustration is internally centered.

Grade Management's approved Page State and Parent Dashboard's approved main-content design remain unchanged. ParentLayout only receives the pending flag for its existing recovery action. StateIllustration SVG artwork, mint tokens, typography, 150/124px Page artwork, 88px Section artwork, 20px Compact icons, 5px/4.6s float, 250ms entrance and reduced-motion rules are preserved.

### Schedule dependencies, counts and recovery

- Management first requires validated capabilities, allowed classes and configuration. A failed capabilities read blocks the class-selection workspace. A successful class list remains the navigation boundary when a selected class's weekly sessions fail.
- Shared schedule reads are independent: the class catalogue supplies filter options and semester week choices; the week endpoint supplies confirmed sessions. `useScheduleReadModel` now retains both errors and uses the existing local read-query helper for scope/generation guards, pending promises and targeted retries. Role, selected actor, locked class, filtering, sorting, session commands and server validation are unchanged.
- Week plus class-catalogue failure: one Page State; compatible failed GETs retry together. Distinct authorization/network semantics are not silently combined: an independently actionable reference problem remains compact where needed.
- Week-only failure: one Section State in the existing schedule-body surface, with its redundant inner border/shadow removed. Week navigation remains usable. Retry reads only the failed week. Existing mutation/focus refresh paths still refresh their established related schedule reads.
- Reference-only failure: one Compact State, confirmed sessions remain visible, and the unavailable class filter is disabled. No `All Classes (0)` is shown without a successful catalogue response. While initial catalogue loading is pending, the label says "Loading classes...". A successful empty catalogue explicitly shows `All Classes (0)`.
- Successful empty sessions use a contextual shared Empty State; filters and week navigation remain available. A filtered-out successful list has a distinct no-matching-sessions title. Failed sessions never become the empty branch.
- Missing optional management `totalSessions` is shown as `—`, while a confirmed zero remains zero. No financial computation was changed. The schedule management GET error string retains the actual HTTP status for semantic classification; its write error formatting and all schedule command payloads remain unchanged.

### Mailbox dependencies and recovery

Inbox snapshot supplies verified identity, unread count and Inbox rows. Manager Sent history is an independent, lazily requested read. Compose keeps the existing verified Inbox/manager prerequisite; no delivery, recipient, read, delete, timestamp or retention policy was changed.

An initial Inbox failure does not classify Sent as failed and does not fetch Sent just to choose artwork. Inbox/Sent navigation remains visible; unavailable Inbox search/filter/read-all controls and the notification-selection placeholder are absent. Clicking Sent uses its existing endpoint, independently validates the response and can show confirmed Sent content despite the Inbox outage. Switching mailboxes does not discard a confirmed successful Sent list merely to show a spinner.

Only after both essential manager mailbox reads have actually failed with compatible semantics is the full workspace represented by one Page State. Its retry invokes only those failed reads. Partial recovery restores the available mailbox and leaves the other mailbox's actual error intact. Non-manager teaching mailboxes have only Inbox, so its essential failure blocks once. Known 401/403 identity/role failures show their semantic Page State and hide previously loaded mailbox content; they do not expose stale Sent data or offer a generic Retry. Mixed independent failure semantics are not collapsed into a misleading generic outage.

The hook exposes its existing identity/role store key for presentation ownership, rather than keying the page to transient snapshot success. Identity changes still discard prior content. NotificationInboxStore retains its existing failure-clears-identity behavior; only known HTTP status evidence is preserved in its diagnostic string. The local query helper likewise preserves actual status evidence. Diagnostics remain in state/logging; UI descriptions never render raw exceptions or internal URLs.

### Navigation and accessibility

`DataState` supports an explicit `collapsed` presentation for Compact State. ParentSidebar passes its real toggle state through ParentNavMenu to ChildSwitcher; the mobile offcanvas uses the expanded default. CM/Admin/Teacher/TA center notices use the same contract. Student navigation has no equivalent error notice: unavailable unread badges already remain absent rather than zero.

The collapsed icon is a focusable informational image, not a clickable button. Its accessible label identifies the error, and its description explains that recovery is available after expanding. A portal tooltip appears on hover or keyboard focus, avoiding sidebar overflow clipping; Escape dismisses it. Expanded notices keep a native Retry button, disabled while pending. Repeated collapse/expand does not recreate requests. Parent's existing main-content recovery now also receives the pending flag, and its sidebar error is retained during retry rather than briefly becoming a narrow loading message.

### Legacy error inventory and disposition

Paths below are relative to `Capstone2/frontend/src/GUIs/` unless noted. Existing real list records retained after a detail failure are explicitly described as list information, not a newly retrieved detail response.

| File | Existing error presentation | Classification | Action taken | Reason |
|---|---|---|---|---|
| `pages/student/StudentTuitionPage.tsx` | Raw HTTP red alert and outlined Retry | Blocking page load | Shared tuition Page State; safe pending/deduplicated GET | Entire tuition workspace unavailable |
| `pages/admin/shared/ManagementSchedulePage.tsx` | Shallow white Section State | Blocking page load | Page State with header retained | Essential class/capability context missing |
| `components/shared/schedule/ScheduleWorkspace.tsx` | Nested Section error plus unusable controls/count | Blocking / independent section / optional lookup | Dependency-based Page/Section/Compact and confirmed empty branches | HTTP status alone does not determine scope |
| `components/shared/notifications/NotificationInboxPage.tsx` | Aggregate card, raw Sent red text, duplicate list failure and selection placeholder | Mailbox workspace load | Single scoped mailbox state or confirmed blocking Page State | Inbox and Sent are independent |
| `components/parent/ChildSwitcher.tsx` | Compact error wrapping vertically when collapsed | Shell/navigation load | Explicit static icon presentation | Width-dependent text wrapping was not a collapse contract |
| `pages/admin/CenterManager/CenterManagerSettingPage.tsx` | Section error above disabled configuration structure plus Backend/sample-data technical placeholder | Blocking page load | One settings Page State; redundant error/placeholder branch removed | No configuration workspace can be used without essential settings |
| `pages/admin/AdminStaff/AdminStaffFeedbackPage.tsx` | Raw red load alert above list controls | Blocking page load | One contextual feedback/request Page State; real read revision retry | Primary request list failed |
| `pages/teacher/Teacher/TeacherNewAssignmentPage.tsx` | Class-context load failure shared the mutation red alert and unavailable form | Blocking page load | Separate class-context Page State/read retry | Creation form requires validated class context; submit logic unchanged |
| `components/shared/schedule/ScheduleManagement.tsx` | Capabilities/templates GET failures mixed with command red alerts and persistent loading placeholders | Modal configuration/reference load | Separate compact read errors and targeted read revisions | No command is run by recovery; command feedback remains separate |
| `components/Common/TuitionOverview.tsx` | Raw warning for unverified collection amount | KPI/reference availability | Compact contextual notice; unavailable amount remains `—` | Cannot interpret malformed/unverified payment dates as zero collection |
| `pages/admin/shared/TuitionManagementPage.tsx` | Red receipt-detail failure plus another unavailable-history message | Independent modal read | One compact verification notice; existing close/reopen recovery | Confirmed invoice remains; paid/remaining values stay unverified |
| `components/management/StudentEnrollmentSection.tsx` | Red class lookup alert and outlined Reload button | Optional form lookup | Compact contextual state with existing read retry | Profile creation rules remain unchanged |
| `components/management/StudentCenterClassesSection.tsx` | Raw catalogue warning above valid enrollment history | Optional lookup | Compact notice explaining retained history and existing reopen recovery | Failed catalogue is distinct from a successful empty list |
| `components/management/classes/ClassStaffAssignments.tsx` | Raw red candidate lookup failure | Modal lookup | Compact contextual state and existing lookup retry | Existing assigned staff and command logic preserved |
| `components/management/GenerateTuitionModal.tsx` | Raw red candidate-preview lookup text | Modal lookup | Compact contextual state, same existing preview retry | Does not generate invoices or confirm a preview |
| `pages/admin/shared/StudentManagementPage.tsx` | Detail read silently reused a confirmed list row | Independent detail read | Compact latest-detail disclosure, real read retry, row retained | Real list data remains useful without claiming detail success |
| `pages/admin/CenterManager/CenterManagerUserAccountPage.tsx` | Same silent detail fallback | Independent detail read | Same compact disclosure/retry | No fake identity or missing-account substitution |
| `pages/admin/CenterManager/CenterManagerSubjectPage.tsx` | Same silent subject detail fallback | Independent detail read | Same compact disclosure/retry | Confirmed catalogue row remains available |
| `pages/admin/CenterManager/CenterManagerApprovalRequestPage.tsx` | Same silent request detail fallback | Independent detail read | Same compact disclosure/retry | Existing approval rules/commands untouched |
| `pages/admin/AdminStaff/AdminStaffApprovalRequestPage.tsx` | Same silent request detail fallback | Independent detail read | Same compact disclosure/retry | Existing workflow untouched |
| `pages/admin/AdminStaff/AdminStaffFeedbackPage.tsx` | Same silent review-detail fallback | Independent detail read | Same compact disclosure/retry | List success is not detail success |
| `pages/admin/CenterManager/CenterManagerReportPage.tsx` | Silent invoice detail fallback | Independent detail read | Compact latest-detail disclosure/retry | Previously verified list/payment information retained |
| `pages/admin/AdminStaff/AdminStaffReportPage.tsx` | Same silent invoice detail fallback | Independent detail read | Same compact disclosure/retry | Financial rules and calculations unchanged |
| `pages/teacher/Teacher/TeacherAttendancePage.tsx`, TA counterpart | Failed load also queued a red toast that could survive successful read recovery | Duplicate load-operation feedback | Remove load-generated toast; retain console diagnostics and actual save toast | Read failure already has its Page State |
| `pages/admin/CenterManager/CenterManagerGradePage.tsx` | Unreachable red failed-row branch under an existing blocking gate | Legacy dependent load branch | Remove dead branch | Approved main Page State preserved |
| Management pages' create/update/delete/status alerts; `AddStudentModal`, class/grade forms | Red action errors, field validation, enrollment conflict | Validation / mutation / business warning | Retained | Not primary or optional load failures; existing command outcomes must remain visible |
| `ParentTuitionPage`, `TuitionPaymentModal`, tuition edit/payment dialogs | VNPay verification/payment errors, edit/payment rules | Transaction / business warning | Retained | Payment behavior and financial workflows explicitly excluded |
| Teacher/TA profile/attendance pages, assignment overview/submission tables, profile-edit/ChangePassword/request/evaluation modals | Save/grade/delete/upload/validation feedback | Mutation / validation / business warning | Retained | Not a failed page read; KAN-94 command guards remain |
| Student assignment detail, feedback create/edit/view, Parent profile | Submission/download or save errors | User-triggered operation / validation | Retained | Contextual action feedback remains scoped to its action |
| `components/shared/schedule/ScheduleSessionDetail.tsx`, recurring editor warnings | Editability, recurrence and existing preview/confirm warnings | Business warning / mutation | Retained | No schedule rule changes |
| `components/shared/notifications/RecipientCombobox.tsx` | Contextual small recipient-search error and debounced Retry | Optional lookup, intentional inline presentation | Retained | Already compact, no raw exception, no competing illustration or false empty result |
| `components/shared/notifications/ComposeNotificationModal.tsx` | Field validation and send feedback, compact class lookup | Validation / mutation / optional lookup | Retained | Existing semantic scope is appropriate |
| `components/landing/LandingUI.tsx` | Public marketing-data panel | Intentional public presentation, excluded scope | Retained | User explicitly prohibits Landing functionality changes |

The complete source inventory also records existing correct DataState gates, safe real empty states, compact shell/topbar notices, semantic color-only badges and required-field markers. These were not mechanically replaced. No production fallback records, response shapes, counts, auth/selection rules, role permissions, database changes or business commands were introduced.

### Visual evidence and verification

All new artifacts are ignored under `tmp/kan120/consistency/`. `production-before` preserves the pre-round build. Final suites use the immutable `production-final-consistency` build so a parallel build cannot remove files from a running browser server. Equivalent before/after captures use the same controlled fixtures and viewports; no live Backend PASS is inferred from them.

Representative screenshots were opened and inspected, including the original Student Tuition red alert, corrected tuition/schedule Page States, parent character-by-character wrapping before versus static icon after, mobile offcanvas, partial/blocked mailboxes, usable schedule sessions with reference failure, Settings, feedback, and the new modal disclosures. Approved artwork remains local SVG. External CDN icon/font dependencies are blocked by the isolated browser harness, so legacy Bootstrap navigation icon glyphs may be absent; this is separate from the fully rendered state illustrations.

### Screenshot comparison index (consistency)

All links refer to local ignored QA artifacts. 1440px and 390px pairs use equivalent fixtures.

| Scenario | Before | After | Mobile after |
|---|---|---|---|
| Approved Grade Management | [Before](../tmp/kan120/consistency/before/grade-reference-1440.png) | [After](../tmp/kan120/consistency/after/grade-reference-1440.png) | [390px](../tmp/kan120/consistency/after/grade-reference-390.png) |
| CM Schedule | [Before](../tmp/kan120/consistency/before/cm-schedule-1440.png) | [After](../tmp/kan120/consistency/after/cm-schedule-1440.png) | [390px](../tmp/kan120/consistency/after/cm-schedule-390.png) |
| Admin Schedule | [Before](../tmp/kan120/consistency/before/staff-schedule-1440.png) | [After](../tmp/kan120/consistency/after/staff-schedule-1440.png) | [390px](../tmp/kan120/consistency/after/staff-schedule-390.png) |
| Teacher Schedule | [Before](../tmp/kan120/consistency/before/teacher-schedule-1440.png) | [After](../tmp/kan120/consistency/after/teacher-schedule-1440.png) | [390px](../tmp/kan120/consistency/after/teacher-schedule-390.png) |
| TA Schedule | [Before](../tmp/kan120/consistency/before/ta-schedule-1440.png) | [After](../tmp/kan120/consistency/after/ta-schedule-1440.png) | [390px](../tmp/kan120/consistency/after/ta-schedule-390.png) |
| Student Schedule, blocking | [Before](../tmp/kan120/consistency/before/student-schedule-1440.png) | [After](../tmp/kan120/consistency/after/student-schedule-1440.png) | [390px](../tmp/kan120/consistency/after/student-schedule-390.png) |
| Parent Schedule | [Before](../tmp/kan120/consistency/before/parent-schedule-1440.png) | [After](../tmp/kan120/consistency/after/parent-schedule-1440.png) | [390px](../tmp/kan120/consistency/after/parent-schedule-390.png) |
| Student Tuition | [Before](../tmp/kan120/consistency/before/student-tuition-1440.png) | [After](../tmp/kan120/consistency/after/student-tuition-1440.png) | [390px](../tmp/kan120/consistency/after/student-tuition-390.png) |
| CM Notifications, partial | [Before](../tmp/kan120/consistency/before/center-manager-notifications-partial-1440.png) | [After](../tmp/kan120/consistency/after/center-manager-notifications-partial-1440.png) | [390px](../tmp/kan120/consistency/after/center-manager-notifications-partial-390.png) |
| CM Notifications, confirmed full failure | [Before](../tmp/kan120/consistency/before/center-manager-notifications-blocked-1440.png) | [After](../tmp/kan120/consistency/after/center-manager-notifications-blocked-1440.png) | [390px](../tmp/kan120/consistency/after/center-manager-notifications-blocked-390.png) |
| Admin Notifications, partial | [Before](../tmp/kan120/consistency/before/admin-staff-notifications-partial-1440.png) | [After](../tmp/kan120/consistency/after/admin-staff-notifications-partial-1440.png) | [390px](../tmp/kan120/consistency/after/admin-staff-notifications-partial-390.png) |
| Admin Notifications, confirmed full failure | [Before](../tmp/kan120/consistency/before/admin-staff-notifications-blocked-1440.png) | [After](../tmp/kan120/consistency/after/admin-staff-notifications-blocked-1440.png) | [390px](../tmp/kan120/consistency/after/admin-staff-notifications-blocked-390.png) |
| Parent Sidebar, expanded | [Before](../tmp/kan120/consistency/before/parent-expanded-1440.png) | [After](../tmp/kan120/consistency/after/parent-expanded-1440.png) | [390px](../tmp/kan120/consistency/after/parent-expanded-390.png) |
| Student Schedule, failed week | [Before](../tmp/kan120/consistency/before/student-schedule-partial-1440.png) | [After](../tmp/kan120/consistency/after/student-schedule-partial-1440.png) | [390px](../tmp/kan120/consistency/after/student-schedule-partial-390.png) |
| Student Schedule, optional reference | [Before](../tmp/kan120/consistency/before/student-schedule-reference-1440.png) | [After](../tmp/kan120/consistency/after/student-schedule-reference-1440.png) | [390px](../tmp/kan120/consistency/after/student-schedule-reference-390.png) |
| CM Settings | [Before](../tmp/kan120/consistency/before/settings-1440.png) | [After](../tmp/kan120/consistency/after/settings-1440.png) | [390px](../tmp/kan120/consistency/after/settings-390.png) |
| Parent Sidebar, collapsed | [Before](../tmp/kan120/consistency/before/parent-collapsed-1440.png) | [After](../tmp/kan120/consistency/after/parent-collapsed-1440.png) | Desktop detail |
| Parent mobile offcanvas | [Before](../tmp/kan120/consistency/before/parent-offcanvas-390.png) | [After](../tmp/kan120/consistency/after/parent-offcanvas-390.png) | 390px pair |
| Admin received feedback | [Before](../tmp/kan120/consistency/before/staff-feedback-1440.png) | [After](../tmp/kan120/consistency/after/staff-feedback-1440.png) | Desktop detail |
| Teacher New Assignment | [Before](../tmp/kan120/consistency/before/new-assignment-1440.png) | [After](../tmp/kan120/consistency/after/new-assignment-1440.png) | Desktop detail |
| Recurring configuration lookup | [Before](../tmp/kan120/consistency/before/schedule-configuration-modal-1440.png) | [After](../tmp/kan120/consistency/after/schedule-configuration-modal-1440.png) | Desktop detail |
| Recurring template lookup | [Before](../tmp/kan120/consistency/before/schedule-template-modal-1440.png) | [After](../tmp/kan120/consistency/after/schedule-template-modal-1440.png) | Desktop detail |
| Staff candidate lookup | [Before](../tmp/kan120/consistency/before/staff-candidate-modal-1440.png) | [After](../tmp/kan120/consistency/after/staff-candidate-modal-1440.png) | Desktop detail |
| Subject latest-detail failure | [Before](../tmp/kan120/consistency/before/subject-detail-1440.png) | [After](../tmp/kan120/consistency/after/subject-detail-1440.png) | Desktop detail |

Additional acceptance captures: [360px short-height schedule](../tmp/kan120/consistency/after/student-schedule-360.png), [CM selected-class partial failure](../tmp/kan120/consistency/after/center-manager-selected-schedule-partial-1440.png), [Admin selected-class partial failure](../tmp/kan120/consistency/after/admin-staff-selected-schedule-partial-1440.png), [public 404](../tmp/kan120/consistency/after/public-404-1440.png), [authenticated 404](../tmp/kan120/consistency/after/authenticated-404-1440.png). The current round has 40 before and 48 after consistency PNGs.

Previously refined aggregation views were captured again against this round's before/after builds: [Dashboard before](../tmp/kan120/consistency/aggregation/before/cm-dashboard-1440.png) / [after](../tmp/kan120/consistency/aggregation/after/cm-dashboard-1440.png), [Classes before](../tmp/kan120/consistency/aggregation/before/cm-classes-1440.png) / [after](../tmp/kan120/consistency/aggregation/after/cm-classes-1440.png), [Tuition before](../tmp/kan120/consistency/aggregation/before/cm-tuition-1440.png) / [after](../tmp/kan120/consistency/aggregation/after/cm-tuition-1440.png). Their hierarchy remains intact.

### Complete registered route audit

The 76 data-driven feature declarations below have populated, empty and essential-failure fixture observations. Detail-record pages have no list-empty contract: their E scenario is explicitly N/A (missing required context is an error, never a successful empty detail). Parameter-name aliases share an effective URL and component; the browser exercises that URL, while source review records each alias declaration. No router or alias definition was rewritten. S = populated success; E = confirmed empty where applicable; F = essential failure; O = optional/independent failure. O cases are additional injections on 29 declarations; other shared shell/lookup boundaries are covered in the focused suites and source inventory.

| Role | Route | Primary resource | Failure scenario | Previous presentation | Final presentation | Verified |
|---|---|---|---|---|---|---|
| Center Manager | `/center-manager/schedule` | Capabilities and class catalogue; selected-week sessions | Essential HTTP 502 | Shallow Section State blocked class selection | Page on capabilities failure; Section for selected-class failure; Compact references | S / E / F: fixtures |
| Center Manager | `/center-manager/dashboard` | Independent KPI, finance, request and inbox modules | Essential HTTP 502; optional read failure | Refined independent modules/compact aggregate | Existing aggregation retained; independent success preserved | S / E / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager/user-accounts` | User list; subject/grade references optional | Essential HTTP 502; optional read failure | Existing shared Page/Compact boundaries; silent detail fallback | Existing primary boundaries retained; Compact latest-detail disclosure | S / E / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager/students` | User/parent-link snapshot; grade reference optional | Essential HTTP 502; optional read failure | Existing shared Page/Compact boundaries; silent detail fallback | Existing primary boundaries retained; Compact latest-detail disclosure | S / E / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager/subjects` | Subject catalogue; independent detail read | Essential HTTP 502 | Approved Page; silent detail fallback/missing count zero | Page retained; Compact detail disclosure; unavailable count shown as em dash | S / E / F: fixtures |
| Center Manager | `/center-manager/grades` | Validated grade catalogue and class counts | Essential HTTP 502 | Approved Page with dead legacy failed-row branch | Approved Page unchanged; dead legacy branch removed | S / E / F: fixtures |
| Center Manager | `/center-manager/classes` | Class list; grade/subject references optional | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager/classes/:id` | Class overview; roster/staff/session reads independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager/tuition` | Invoices; payment verification and references independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager/approval-requests` | Approval request list; independent detail/lookup reads | Essential HTTP 502 | Existing shared Page/Compact boundaries; silent detail fallback | Existing primary boundaries retained; Compact latest-detail disclosure | S / E / F: fixtures |
| Center Manager | `/center-manager/notifications` | Inbox snapshot; lazy Sent history independent | Essential HTTP 502 | Repeated/global Inbox error and dependent placeholders | Scoped active mailbox; Page only on confirmed compatible full failure | S / E / F: fixtures |
| Center Manager | `/center-manager/reports` | Invoices; payment verification independent | Essential HTTP 502; optional read failure | Existing shared Page/Compact boundaries; silent detail fallback | Existing primary boundaries retained; Compact latest-detail disclosure | S / E / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager/settings` | Center settings snapshot | Essential HTTP 502 | Section error plus tabs/technical placeholder | Single settings Page State | S / E / F: fixtures |
| Admin Staff | `/admin-staff/schedule` | Capabilities and class catalogue; selected-week sessions | Essential HTTP 502 | Shallow Section State blocked class selection | Page on capabilities failure; Section for selected-class failure; Compact references | S / E / F: fixtures |
| Admin Staff | `/admin-staff/dashboard` | Independent KPI, finance, request and inbox modules | Essential HTTP 502; optional read failure | Refined independent modules/compact aggregate | Existing aggregation retained; independent success preserved | S / E / F: fixtures; O: scoped fixtures |
| Admin Staff | `/admin-staff/students` | User/parent-link snapshot; grade reference optional | Essential HTTP 502; optional read failure | Existing shared Page/Compact boundaries; silent detail fallback | Existing primary boundaries retained; Compact latest-detail disclosure | S / E / F: fixtures; O: scoped fixtures |
| Admin Staff | `/admin-staff/classes` | Class list; grade/subject references optional | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures; O: scoped fixtures |
| Admin Staff | `/admin-staff/classes/:id` | Class overview; roster/staff/session reads independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Admin Staff | `/admin-staff/teaching-monitoring` | Existing scoped monitoring read group | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Admin Staff | `/admin-staff/tuition` | Invoices; payment verification and references independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures; O: scoped fixtures |
| Admin Staff | `/admin-staff/approval-requests` | Approval request list; independent detail/lookup reads | Essential HTTP 502 | Existing shared Page/Compact boundaries; silent detail fallback | Existing primary boundaries retained; Compact latest-detail disclosure | S / E / F: fixtures |
| Admin Staff | `/admin-staff/feedback` | Incoming feedback/request collection | Essential HTTP 502 | Blocking red alert plus list controls | Contextual Page State; Compact detail disclosure | S / E / F: fixtures |
| Admin Staff | `/admin-staff/notifications` | Inbox snapshot; lazy Sent history independent | Essential HTTP 502 | Repeated/global Inbox error and dependent placeholders | Scoped active mailbox; Page only on confirmed compatible full failure | S / E / F: fixtures |
| Admin Staff | `/admin-staff/reports` | Invoices; payment verification independent | Essential HTTP 502; optional read failure | Existing shared Page/Compact boundaries; silent detail fallback | Existing primary boundaries retained; Compact latest-detail disclosure | S / E / F: fixtures; O: scoped fixtures |
| Teacher | `/teacher/dashboard` | Teaching dashboard snapshot; notification inbox independent | Essential HTTP 502; optional read failure | Existing page/module boundaries | Contextual existing page/module boundaries retained | S / E / F: fixtures; O: scoped fixtures |
| Teacher | `/teacher/classes` | Assigned-class list | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Teacher | `/teacher/classes/:id` | Assigned class; roster/assignments/sessions independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Teacher | `/teacher/classes/:classId/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/classes/:id/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/classes/:id/attendance` | Validated class attendance sheet | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/classes/:classId/attendance` | Validated class attendance sheet | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/classes/:classId/assignment/:assignmentId` | Assignment, class context and submission snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/classes/:id/assignment/:id` | Assignment, class context and submission snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/classes/:id/assignment/new-assignment` | Validated assigned-class context | Essential HTTP 502 | Load error shared with mutation banner/form | Page for class context; form/mutation feedback retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/classes/:classId/assignment/new-assignment` | Validated assigned-class context | Essential HTTP 502 | Load error shared with mutation banner/form | Page for class context; form/mutation feedback retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/schedule` | Weekly sessions; class catalogue for navigation/filter | Essential HTTP 502; optional read failure | Nested Section error and unavailable filter count | Page for full failure; Section for week; Compact reference; real Empty | S / E / F: fixtures; O: scoped fixtures |
| Teacher | `/teacher/learning-progress/class/:classId/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/learning-progress/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teacher | `/teacher/notifications` | Verified Inbox snapshot | Essential HTTP 502 | Repeated/global Inbox error and dependent placeholders | Contextual Page State; unread count remains unavailable on failure | S / E / F: fixtures |
| Teacher | `/teacher/request` | Scoped teaching request collection | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Teacher | `/teacher/profile` | Authenticated profile; Parent child selector independent | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/dashboard` | Teaching dashboard snapshot; notification inbox independent | Essential HTTP 502; optional read failure | Existing page/module boundaries | Contextual existing page/module boundaries retained | S / E / F: fixtures; O: scoped fixtures |
| Teaching Assistant | `/teaching-assistant/classes` | Assigned-class list | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Teaching Assistant | `/teaching-assistant/classes/:id` | Assigned class; roster/assignments/sessions independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Teaching Assistant | `/teaching-assistant/classes/:classId/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/classes/:id/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/classes/:id/attendance` | Validated class attendance sheet | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/classes/:classId/attendance` | Validated class attendance sheet | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/classes/:classId/assignment/:assignmentId` | Assignment, class context and submission snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/classes/:id/assignment/:id` | Assignment, class context and submission snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/schedule` | Weekly sessions; class catalogue for navigation/filter | Essential HTTP 502; optional read failure | Nested Section error and unavailable filter count | Page for full failure; Section for week; Compact reference; real Empty | S / E / F: fixtures; O: scoped fixtures |
| Teaching Assistant | `/teaching-assistant/learning-progress/class/:classId/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/learning-progress/student/:studentId` | Scoped student progress detail snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Teaching Assistant | `/teaching-assistant/notifications` | Verified Inbox snapshot | Essential HTTP 502 | Repeated/global Inbox error and dependent placeholders | Contextual Page State; unread count remains unavailable on failure | S / E / F: fixtures |
| Teaching Assistant | `/teaching-assistant/request` | Scoped teaching request collection | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Teaching Assistant | `/teaching-assistant/profile` | Authenticated profile; Parent child selector independent | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Student | `/student/dashboard` | Learning dashboard; notification bell independent | Essential HTTP 502; optional read failure | Existing page/module boundaries | Contextual existing page/module boundaries retained | S / E / F: fixtures; O: main retained; closed notice source-reviewed |
| Student | `/student/classes` | Enrolled-class dashboard snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Student | `/student/schedule` | Weekly sessions; class catalogue for navigation/filter | Essential HTTP 502; optional read failure | Nested Section error and unavailable filter count | Page for full failure; Section for week; Compact reference; real Empty | S / E / F: fixtures; O: scoped fixtures |
| Student | `/student/tuition` | Authenticated learner tuition snapshot | Essential HTTP 502 | Legacy blocking red alert/raw HTTP | Shared transparent tuition Page State; pending GET retry | S / E / F: fixtures |
| Student | `/student/notifications` | Learner notification collection | Essential HTTP 502 | Existing shared Page State | Contextual Page State; unread count remains unavailable on failure | S / E / F: fixtures |
| Student | `/student/profile` | Authenticated profile; Parent child selector independent | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Student | `/student/feedback` | Feedback collection; Parent child selector independent | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Student | `/student/classes/:id` | Class snapshot; progress/feedback independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Student | `/student/class-detail` | Class snapshot; progress/feedback independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Student | `/student/assignments/:id` | Assignment/context snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Student | `/student/assignment-detail` | Assignment/context snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures |
| Parent | `/parent/dashboard` | Linked-child overview | Essential HTTP 502 | Approved main Page; collapsed child notice wrapped vertically | Approved main Page retained; explicit expanded/collapsed child notice | S / E / F: fixtures |
| Parent | `/parent/classes` | Linked-child class overview | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Parent | `/parent/schedule` | Weekly sessions; class catalogue for navigation/filter | Essential HTTP 502; optional read failure | Nested Section error and unavailable filter count | Page for full failure; Section for week; Compact reference; real Empty | S / E / F: fixtures; O: scoped fixtures |
| Parent | `/parent/tuition` | Linked child and tuition snapshot | Essential HTTP 502 | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures |
| Parent | `/parent/notifications` | Learner notification collection | Essential HTTP 502; optional read failure | Existing shared Page State | Contextual Page State; unread count remains unavailable on failure | S / E / F: fixtures; O: scoped fixtures |
| Parent | `/parent/profile` | Authenticated profile; Parent child selector independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Parent | `/parent/feedback` | Feedback collection; Parent child selector independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E / F: fixtures; O: scoped fixtures |
| Parent | `/parent/classes/:id` | Class snapshot; progress/feedback independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Parent | `/parent/class-detail` | Class snapshot; progress/feedback independent | Essential HTTP 502; optional read failure | Existing shared scoped states | Contextual Page/Section/Compact boundaries retained | S / E N/A (detail) / F: fixtures; O: scoped fixtures |
| Center Manager | `/center-manager (index)` | Existing authenticated route guard | Index navigation | Dashboard redirect | Dashboard redirect unchanged | Source + browser redirect |
| Center Manager | `/center-manager/*` | Route match and existing shell | Unknown authenticated URL | Approved NotFoundPage | Page 404 with shell/dashboard recovery unchanged | Source + browser wildcard |
| Admin Staff | `/admin-staff (index)` | Existing authenticated route guard | Index navigation | Dashboard redirect | Dashboard redirect unchanged | Source + browser redirect |
| Admin Staff | `/admin-staff/*` | Route match and existing shell | Unknown authenticated URL | Approved NotFoundPage | Page 404 with shell/dashboard recovery unchanged | Source + browser wildcard |
| Teacher | `/teacher (index)` | Existing authenticated route guard | Index navigation | Dashboard redirect | Dashboard redirect unchanged | Source + browser redirect |
| Teacher | `/teacher/learning-progress` | Redirect alias; no feature data | Redirect navigation | Classes redirect | Classes redirect unchanged | Source + browser redirect |
| Teacher | `/teacher/*` | Route match and existing shell | Unknown authenticated URL | Approved NotFoundPage | Page 404 with shell/dashboard recovery unchanged | Source + browser wildcard |
| Teaching Assistant | `/teaching-assistant (index)` | Existing authenticated route guard | Index navigation | Dashboard redirect | Dashboard redirect unchanged | Source + browser redirect |
| Teaching Assistant | `/teaching-assistant/learning-progress` | Redirect alias; no feature data | Redirect navigation | Classes redirect | Classes redirect unchanged | Source + browser redirect |
| Teaching Assistant | `/teaching-assistant/*` | Route match and existing shell | Unknown authenticated URL | Approved NotFoundPage | Page 404 with shell/dashboard recovery unchanged | Source + browser wildcard |
| Student | `/student (index)` | Existing authenticated route guard | Index navigation | Dashboard redirect | Dashboard redirect unchanged | Source + browser redirect |
| Student | `/student/progress` | Redirect alias; no feature data | Redirect navigation | Classes redirect | Classes redirect unchanged | Source + browser redirect |
| Student | `/student/*` | Route match and existing shell | Unknown authenticated URL | Approved NotFoundPage | Page 404 with shell/dashboard recovery unchanged | Source + browser wildcard |
| Parent | `/parent (index)` | Existing authenticated route guard | Index navigation | Dashboard redirect | Dashboard redirect unchanged | Source + browser redirect |
| Parent | `/parent/progress` | Redirect alias; no feature data | Redirect navigation | Classes redirect | Classes redirect unchanged | Source + browser redirect |
| Parent | `/parent/*` | Route match and existing shell | Unknown authenticated URL | Approved NotFoundPage | Page 404 with shell/dashboard recovery unchanged | Source + browser wildcard |
| Public | `/` | Public marketing data and public login entry | Marketing load / auth recovery | Intentional Landing presentation | Unchanged, explicitly excluded scope | Source; existing login/guard regression reaches home |
| Public | `/*` | Route match | Unknown public URL | Approved NotFoundPage | Page 404 with Go Home unchanged | Source + browser wildcard/recovery |

Total: **94 route audit rows** (76 feature declarations, 6 index redirects, 4 progress redirects, 7 wildcards and public Landing). Student Dashboard's optional notification failure preserves primary content and suppresses the unverified badge; its closed-popover error indication is source-reviewed, not claimed as an opened-popover visual assertion in this matrix. Existing semantic/topbar tests cover the shared notification presentation.

### Final automated validation and limits

| Check | Result | Evidence under `tmp/kan120/consistency/` |
|---|---|---|
| Frontend lint | PASS, exit 0; existing/touched-file warnings remain | `lint.log`, `checks.json` |
| TypeScript typecheck | PASS, exit 0 | `typecheck.log` |
| Production build | PASS, exit 0; existing bundle-size warning remains | `build.log` |
| KAN-120 targeted + KAN-94 integrity units | PASS 23/23 (8 state tests, 15 integrity tests) | `targeted-unit.log` |
| Full unit suite | 225 total: 184 passed, 41 failed | `tests-final.log` |
| Exact baseline comparison | Same 41 failing names/paths as previous refinement and untouched HEAD; 0 new, 0 removed | `baseline-comparison.json` |
| Semantic browser regression | PASS 115 scenario groups | `semantic/results.json`, `semantic.log` |
| Layout browser regression | PASS 43 role/width scenarios; 69 geometry measurements | `layout/results.json`, `layout.log` |
| Aggregation regression | PASS 36 captured/recovery entries, 44 state/geometry inspections plus recovery/success/dedup assertions | `aggregation/after/results.json`, `aggregation.log` |
| New consistency/legacy regression | PASS 131 focused checks/geometry entries; 119 geometry inspections; 76 declarations × S/E/F plus 29 optional injections | `after/results.json`, `consistency.log` |
| KAN-94 business-action regression | PASS 7 fixture scenario groups | `business-actions/results.json`, `actions.log` |
| git diff --check | PASS | `diff-check.log` |

The baseline is compared by actual test name and file path, excluding shifted line numbers. Previous refinement: 224/183/41; current: 225/184/41; untouched HEAD: 217/176/41. The one additional unit test passes. No unrelated baseline failure was repaired. An intermediate semantic browser run exposed a check-then-click CDP race: a sibling reference read could recover between two evaluations. Recovery now performs an atomic optional click and still requires all represented errors to disappear; the final semantic run passes. This was a harness race, not an application runtime exception.

Consistency checks verify one blocking Page State, transparent surface, retained header, 150/124px artwork, centering and remaining-content height, reachable retry, no raw HTTP/URL copy, no legacy blocking red alert, no false empty/count, optional success preservation, actual read retries and duplicate-click prevention. They cover known mailbox 401/403 without exposing previously loaded Sent content, lazy alternate mailbox loading, partial/complete recovery, repeated shell collapse, keyboard tooltip/focus, mobile offcanvas, six widths (1920/1440/1280/768/390/360), reduced motion and a 360×640 short-height view. Earlier layout regression also checks its short 360×440 recovery view. The existing semantic suite samples floating transforms; artwork is byte-for-byte unchanged from the saved pre-refinement SVG.

All presentation suites record zero uncaught runtime exceptions, interception errors and business writes. Layout and aggregation record zero console-error calls. Consistency records 17 handled diagnostic console-error calls from intentionally failed/missing-context teaching/detail fixtures; semantic records 39. They remain logged for diagnostics, not rendered as primary copy. KAN-94 action tests record 13 intercepted simulated command requests, not live writes. Browser/API fixtures are isolated from real Backend and database data.

Live read-only checks using the configured `127.0.0.1:5036` Backend returned `ECONNREFUSED` for `/api/centersettings` and `/api/auth/me` (`live-read-check.json`). Live Backend integration and production authentication expiry are **NOT VERIFIED**. No Backend configuration or business data was altered. Other browser engines are not verified; external CDN glyph availability remains outside the fixture harness. Existing auth/account-selection consistency risk documented earlier remains outside scope. Modal close/reopen recovery is retained where a standalone validated read callback was absent; no fake recovery action or business retry was introduced.

Selected-class management schedule failures deliberately use `ScheduleWorkspace`'s section-level failure contract because the parent capabilities/class navigation remain confirmed and usable. Missing subject class counts in both list/detail/delete-summary text now display `—`; confirmed zero remains zero. This is presentation-only and does not alter deletion or scheduling rules.

### Files changed in this consistency round

The following 47 source/test/report paths changed in this round. Other existing KAN-120 working-tree entries were preserved.

- `Capstone2/frontend/src/BLL/services/notificationInboxStore.ts`
- `Capstone2/frontend/src/GUIs/components/Common/DataState.tsx`
- `Capstone2/frontend/src/GUIs/components/Common/TuitionOverview.tsx`
- `Capstone2/frontend/src/GUIs/components/Common/data-state.css`
- `Capstone2/frontend/src/GUIs/components/Common/dataStateModel.ts`
- `Capstone2/frontend/src/GUIs/components/management/GenerateTuitionModal.tsx`
- `Capstone2/frontend/src/GUIs/components/management/StudentCenterClassesSection.tsx`
- `Capstone2/frontend/src/GUIs/components/management/StudentEnrollmentSection.tsx`
- `Capstone2/frontend/src/GUIs/components/management/classes/ClassStaffAssignments.tsx`
- `Capstone2/frontend/src/GUIs/components/parent/ChildSwitcher.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/NotificationInboxPage.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/schedule/ScheduleManagement.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/schedule/ScheduleWorkspace.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/schedule/useScheduleReadModel.ts`
- `Capstone2/frontend/src/GUIs/components/teacher/Teacher/schedule/ScheduleListToolbar.tsx`
- `Capstone2/frontend/src/GUIs/hooks/useNotificationInbox.ts`
- `Capstone2/frontend/src/GUIs/hooks/useReadQuery.ts`
- `Capstone2/frontend/src/GUIs/layouts/admin/AdminStaffSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/admin/CenterManagerSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/parent/ParentLayout.tsx`
- `Capstone2/frontend/src/GUIs/layouts/parent/ParentNavMenu.tsx`
- `Capstone2/frontend/src/GUIs/layouts/parent/ParentSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/teacher/TeacherSidebar.tsx`
- `Capstone2/frontend/src/GUIs/layouts/teacher/TeachingAssistantSidebar.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffApprovalRequestPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffFeedbackPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffReportPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerApprovalRequestPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerGradePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerReportPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerSettingPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerSubjectPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerUserAccountPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/ManagementSchedulePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/StudentManagementPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/shared/TuitionManagementPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/student/StudentTuitionPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherAttendancePage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/Teacher/TeacherNewAssignmentPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantAttendancePage.tsx`
- `Capstone2/frontend/src/api/scheduleManagementApi.ts`
- `Capstone2/frontend/tests/dataStateAggregation.browser.mjs`
- `Capstone2/frontend/tests/dataStateConsistency.browser.mjs`
- `Capstone2/frontend/tests/dataStateLayout.browser.mjs`
- `Capstone2/frontend/tests/dataStates.browser.mjs`
- `Capstone2/frontend/tests/dataStates.test.mjs`
- `docs/EDUTRACK_KAN120_RESULT.md`

### Delivery state

Branch `Duy`, HEAD `2baac9971248042c10d305065762291841a2b6e2`, unchanged. The final working tree contains 117 unstaged/untracked entries including the preserved earlier rounds; zero staged files. Full inventory: `tmp/kan120/consistency/git-status.txt`. All new screenshots, scripts, logs, browser profiles and QA metadata remain under ignored `tmp/kan120/consistency/`. Only this consolidated KAN-120 report was updated in `docs/`.

No stage, commit, push, fetch, merge or PR was performed. Implementation and QA stop here for the user's explicit final UI/UX acceptance. Fixture PASS does not imply live Backend PASS.


## Dashboard & Notifications Error State Standardization

Date: **2026-11-29 (Asia/Bangkok)**. This section supersedes the earlier KAN-120 instruction to retain management dashboard cards during complete essential-data failure. Earlier sections remain historical implementation/QA records. Read repository AGENTS.md, the consolidated report and the previous refinements before implementation. Starting branch was `Duy`, HEAD `2baac9971248042c10d305065762291841a2b6e2`, with 117 existing unstaged/untracked entries. Those changes were preserved. This remains the only KAN-120 report.

### Root causes and final behavior

Management Notifications previously selected a Section State whenever the alternate mailbox had not also been confirmed unavailable; an aggregate gate removed mailbox navigation once both failed. The Section State's 88px illustration and white surface left the remaining workspace unused. The active mailbox now determines its own blocking presentation: when it has an error and no usable content, it renders a **Page State below the preserved tabs**. Existing conditional flex rules in data-state.css already allocate the shell's remaining content region to this direct Page State. No new height, viewport nesting, illustration, animation or CSS system was needed.

Management dashboards previously followed the earlier requirement to retain welcome/KPI/module structure for widespread failures. They now select one blocking branch only when **every primary business capability has a confirmed error and none is usable**. This hides the welcome banner, unavailable KPI grid, module containers and unsafe dependent actions, retaining PageHeader, breadcrumb, Sidebar and Topbar. Availability, rather than role, determines the result. Notification-only success, optional account information and static welcome content do not establish primary dashboard availability. Successful zero/empty business responses do.

All six standard blocking dashboards use **Couldn't load your dashboard** / **Your dashboard data is temporarily unavailable. Please try again.** / **Try Again**. The shared dashboard context supplies this copy to Teacher, TA and Student's existing Page States; Parent's dashboard-only layout gate now uses that context too. Confirmed network, authentication and permission failures retain their semantic illustrations, titles and recovery. Management chooses semantic evidence from primary capabilities only; an unrelated optional error cannot relabel the entire dashboard.

Visual review additionally found Teacher/TA's independent notification module incorrectly using the dashboard context. It now uses notification context, keeping its existing Section size and targeted inbox retry. Other roles' already-approved standalone Notifications implementations remain unchanged; the shared inbox component also serves Teacher/TA and preserves their existing Page treatment without management-only tabs.

### Resource dependencies and classification by role

| Role | Essential business capabilities / actual reads | Independent modules and optional information | Loading, successful empty and failure boundary | Existing recovery |
|---|---|---|---|---|
| Center Manager | Users → active students/staff; classes → active classes; payments → monthly collection; invoices + payments → overdue balances; manager-scoped approval requests | Recent Notifications is independent; center settings and selected identity are shell/reference data. Identity is also a prerequisite for manager-scoped approvals. Welcome/date are static. | Initial unknown reads never imply failure. Users/classes/approvals empty lists and confirmed zero collection/balances are usable. All five capabilities must have errors with none usable to block. Invoice success alone cannot establish a verified balance when payments fail. | Existing useReadQuery reloads, tuition retryFailed/reloadPayments and inbox refresh; failed identity read retried only when required to restore approvals. |
| Admin Staff | User list → student count; invoices + payments → outstanding tuition; classsessions + teacherclasses → today's schedule; approvalrequests → outgoing requests and incoming pending count | Recent Notifications independent. Staff record is reference identity and a prerequisite for request loading, not a successful business capability. Center settings/account shell optional; welcome/date static. | Five primary sections must be confirmed failed with no usable section. Successful account lookup alone cannot prevent blocking. Successful empty schedule/request lists and zero student/tuition counts preserve normal layout. Related dependency failures retain their existing DAL grouping. | Existing getDashboard with previous snapshot and selected failed sections; pendingRetry guard; independent inbox refresh. |
| Teacher | Authenticated teaching dashboard snapshot → validated profile, KPIs and today's classes | Shared inbox notifications independent; center/account shell optional; greeting static. | Atomic snapshot success preserves dashboard, including zero KPIs/empty classes. Snapshot failure blocks; independent notification failure is scoped. No invented partial success inside a failed snapshot. | Existing effect version retries the validated teaching snapshot; notification module refreshes inbox independently. |
| Teaching Assistant | Same authenticated teaching dashboard contract with TA permissions | Same independent notification and shell boundaries as Teacher | Same snapshot/zero/empty/loading rules as Teacher | Existing snapshot effect retry plus independent inbox refresh. |
| Student | Authenticated student dashboard snapshot → class list and assignment/class counts | Learner notification bell independent; authenticated display name is shell data, welcome static. | Snapshot failure blocks; confirmed empty classes/zero counts preserve normal dashboard. Notification-only failure preserves the loaded class/KPI data. | Existing effect version retries the validated student dashboard read. Bell retains its own recovery. |
| Parent | ParentContext's validated children-overview response → linked children, selected child's classes, attendance, score and tuition summary | Notification bell is independent but revalidates selected-child membership before querying that child's notifications. Shell/child selector share context; welcome is static. | Failed overview blocks once in main content with compact sidebar disclosure. A successful empty overview retains approved unlinked-parent onboarding, never an outage. Selected-child overview success preserves dashboard if notifications fail. No new child selection or relationship rules. | Existing retryChildren read; child-scoped bell independently revalidates membership after recovery. |

`dashboardUnavailable` is a small stateless helper over caller-selected primary capabilities. It requires a nonempty capability list with an error on every unavailable capability. A pending initial read is not a confirmed failure; a partial recovery immediately returns to the normal layout. The helper does not inspect displayed numbers, account presence, static elements or roles. `dashboardFailureMessage` preserves actionable 401/403/network evidence without rendering raw diagnostics.

### Mailbox independence and recovery

Inbox uses **Couldn't load your inbox** / **Your notifications couldn't be loaded. Please try again.** Sent uses **Couldn't load sent notifications** / **Your sent notifications couldn't be loaded. Please try again.** Both use Try Again for retryable failures. Non-generic semantic copy remains intact.

Sent stays lazy. No request is issued merely to determine whether the alternate mailbox failed. Inbox and Sent tabs remain accessible even if both fail. A failed active mailbox occupies the available region regardless of whether the alternate mailbox succeeded, failed or has never loaded. Successfully loaded alternate data remains in its own store/query. Switching restores its filters, content and valid actions; switching back restores the failed mailbox's Page State. Unavailable unread counts remain `—`; confirmed zero remains zero. Failed active mailboxes have no search/filter toolbar, empty list or selection placeholder. Known Inbox identity/permission failure prevents disclosure of retained Sent content and keeps the semantic recovery behavior.

Management blocking dashboard retries reuse failed read functions and preserve successful independent sources. Admin Staff keeps its pending promise guard; query/tuition reads and DataState prevent duplicate concurrent retry clicks. A recovered meaningful capability restores the normal dashboard while genuine remaining errors stay visible with unavailable values marked `—`. A complete recovery restores welcome, KPIs and modules. Retry does not reload unrelated center settings, force browser reload or invoke business mutations. Teacher/TA/Student/Parent retain their existing validated snapshot retry boundary. In Parent, two children-overview reads after successful recovery are expected: one dashboard read followed by the notification bell's required relationship revalidation, not duplicate dashboard retries.

### Acceptance matrix

| Role | Dashboard complete failure | Dashboard partial failure | Retry recovery | Verified |
|---|---|---|---|---|
| Center Manager | One transparent Page State; header and shell retained | Primary business data retained; independent failure scoped | Failed reads only; partial and complete recovery | Fixture PASS; [1440×1000](../tmp/kan120/dashboard-notifications/after/center-manager-dashboard-complete-1440.png) |
| Admin Staff | One transparent Page State; header and shell retained | Primary business data retained; independent failure scoped | Failed reads only; partial and complete recovery | Fixture PASS; [1440×1000](../tmp/kan120/dashboard-notifications/after/admin-staff-dashboard-complete-1440.png) |
| Teacher | One transparent Page State; header and shell retained | Primary business data retained; independent failure scoped | Primary snapshot retry; independent notification recovery retained | Fixture PASS; [1440×1000](../tmp/kan120/dashboard-notifications/after/teacher-dashboard-complete-1440.png) |
| Teaching Assistant | One transparent Page State; header and shell retained | Primary business data retained; independent failure scoped | Primary snapshot retry; independent notification recovery retained | Fixture PASS; [1440×1000](../tmp/kan120/dashboard-notifications/after/teaching-assistant-dashboard-complete-1440.png) |
| Student | One transparent Page State; header and shell retained | Primary business data retained; independent failure scoped | Primary snapshot retry; independent notification recovery retained | Fixture PASS; [1440×1000](../tmp/kan120/dashboard-notifications/after/student-dashboard-complete-1440.png) |
| Parent | One transparent Page State; header and shell retained | Primary business data retained; independent failure scoped | Primary snapshot retry; independent notification recovery retained | Fixture PASS; [1440×1000](../tmp/kan120/dashboard-notifications/after/parent-dashboard-complete-1440.png) |

| Role | Mailbox | Failure presentation | Alternate mailbox behavior | Recovery | Verified |
|---|---|---|---|---|---|
| Center Manager | Inbox | Full remaining workspace; 150px Page artwork; tabs retained | Successful Sent remains usable; switch back restores the failure | Failed and successful retry; affected mailbox only | Fixture PASS; [Screenshot](../tmp/kan120/dashboard-notifications/after/center-manager-inbox-failure-1440.png) |
| Center Manager | Sent | Full remaining workspace; 150px Page artwork; tabs retained | Successful Inbox remains usable; switch back restores the failure | Failed and successful retry; affected mailbox only | Fixture PASS; [Screenshot](../tmp/kan120/dashboard-notifications/after/center-manager-sent-failure-1440.png) |
| Admin Staff | Inbox | Full remaining workspace; 150px Page artwork; tabs retained | Successful Sent remains usable; switch back restores the failure | Failed and successful retry; affected mailbox only | Fixture PASS; [Screenshot](../tmp/kan120/dashboard-notifications/after/admin-staff-inbox-failure-1440.png) |
| Admin Staff | Sent | Full remaining workspace; 150px Page artwork; tabs retained | Successful Inbox remains usable; switch back restores the failure | Failed and successful retry; affected mailbox only | Fixture PASS; [Screenshot](../tmp/kan120/dashboard-notifications/after/admin-staff-sent-failure-1440.png) |

### Visual evidence

All captures and QA artifacts are ignored under `tmp/kan120/dashboard-notifications/`. Before captures use the preserved pre-round production build with equivalent fixtures and 1440×1000 viewport. All six complete-dashboard screenshots use this same viewport. Actual images were opened and visually inspected: large shared artwork, transparent background, readable single desktop heading, centered content group, retained headers/shell, and mailbox tabs above a full remaining workspace. The surrounding whitespace is intentional available-region centering. Partial dashboards retain loaded information and distinguish confirmed zero from unavailable values. Recovered mailboxes restore the toolbar/list.

| Reported issue | Before | After |
|---|---|---|
| CM Dashboard | [Before](../tmp/kan120/dashboard-notifications/before/center-manager-dashboard-complete-1440.png) | [After](../tmp/kan120/dashboard-notifications/after/center-manager-dashboard-complete-1440.png) |
| Admin Dashboard | [Before](../tmp/kan120/dashboard-notifications/before/admin-staff-dashboard-complete-1440.png) | [After](../tmp/kan120/dashboard-notifications/after/admin-staff-dashboard-complete-1440.png) |
| CM Inbox | [Before](../tmp/kan120/dashboard-notifications/before/center-manager-inbox-failure-1440.png) | [After](../tmp/kan120/dashboard-notifications/after/center-manager-inbox-failure-1440.png) |
| CM Sent | [Before](../tmp/kan120/dashboard-notifications/before/center-manager-sent-failure-1440.png) | [After](../tmp/kan120/dashboard-notifications/after/center-manager-sent-failure-1440.png) |
| Admin Inbox | [Before](../tmp/kan120/dashboard-notifications/before/admin-staff-inbox-failure-1440.png) | [After](../tmp/kan120/dashboard-notifications/after/admin-staff-inbox-failure-1440.png) |
| Admin Sent | [Before](../tmp/kan120/dashboard-notifications/before/admin-staff-sent-failure-1440.png) | [After](../tmp/kan120/dashboard-notifications/after/admin-staff-sent-failure-1440.png) |

Partial-dashboard captures: [CM](../tmp/kan120/dashboard-notifications/after/center-manager-dashboard-partial-1440.png), [Admin Staff](../tmp/kan120/dashboard-notifications/after/admin-staff-dashboard-partial-1440.png), [Teacher](../tmp/kan120/dashboard-notifications/after/teacher-dashboard-partial-1440.png), [Student](../tmp/kan120/dashboard-notifications/after/student-dashboard-partial-1440.png), [Parent](../tmp/kan120/dashboard-notifications/after/parent-dashboard-partial-1440.png). Teacher/TA's corrected independent-module notification text is also checked in the new acceptance suite.

Mailbox success/recovery: [Available alternate Sent](../tmp/kan120/dashboard-notifications/after/center-manager-alternate-success-1440.png), [Available alternate Inbox](../tmp/kan120/dashboard-notifications/after/admin-staff-inbox-success-1440.png), [Inbox recovery](../tmp/kan120/dashboard-notifications/after/center-manager-inbox-recovered-1440.png), [Sent recovery](../tmp/kan120/dashboard-notifications/after/admin-staff-sent-recovered-1440.png). Responsive evidence: [390px mailbox](../tmp/kan120/dashboard-notifications/after/center-manager-notifications-390.png), [360px mailbox](../tmp/kan120/dashboard-notifications/after/admin-staff-notifications-360.png), [360×440 reachable recovery](../tmp/kan120/dashboard-notifications/after/notifications-short-360.png). At short heights, natural scrolling is retained; content is not clipped to fit artificially.

### Automated validation and exact baseline

Final presentation checks use the immutable `production-final/` build. All APIs are intercepted in browser suites. They record attempted writes, uncaught exceptions and interception failures. No fixture result implies live Backend verification.

| Check | Result | Evidence under tmp/kan120/dashboard-notifications/ |
|---|---|---|
| Frontend lint | PASS, exit 0; existing warnings retained | lint.log |
| TypeScript typecheck | PASS, exit 0 | typecheck.log |
| Production build | PASS, exit 0; existing large-chunk warning retained | build.log |
| KAN-120 + KAN-94 integrity units | PASS 24/24 (9 state tests, 15 integrity tests) | targeted-unit.log |
| Full unit suite | 226 total; 185 passed; same 41 baseline failures | tests-final.log |
| Exact failing name/path comparison | 41 prior = 41 HEAD baseline = 41 current; zero additions/removals | baseline-comparison.json |
| KAN-120 semantic browser | PASS 115 groups | semantic/results.json |
| KAN-120 layout browser | PASS 43 groups; 69 geometry measurements | layout/results.json |
| KAN-120 aggregation browser | PASS 36 snapshots; 44 state/geometry inspections | aggregation/after/results.json |
| KAN-120 consistency / legacy browser | PASS 135 focused entries; 123 geometry measurements; 76 route declarations | consistency/after/results.json |
| New Dashboard / Notifications acceptance | PASS 71 focused entries; 62 geometry inspections; all six requested widths | after/results.json |
| KAN-94 business-action browser | PASS 7 fixture groups; 13 intercepted simulated commands | consistency/business-actions/results.json |
| git diff --check | PASS, exit 0 | diff-check.log |

All final presentation suites record zero uncaught exceptions, interception errors and business writes. Acceptance, layout and aggregation record zero console-error calls. Semantic records 39 handled diagnostic console errors and consistency 17, matching the existing controlled-failure fixture classes from the preceding round; these remain logged, never shown as primary UI text. KAN-94's 13 simulated intercepted commands are fixture action assertions, not live writes.


The full suite baseline is compared by **exact failing name and test path**, excluding shifted line numbers: `baseline-comparison.json`. Previous consistency run: 225 total / 184 passed / 41 failed. Current: 226 / 185 / 41. Untouched HEAD's preserved baseline: 217 / 176 / 41. **Zero new, removed or changed failing names/paths.** The additional capability-classification unit passes. No unrelated baseline assertions were changed or failures suppressed.

Only two prior browser expectations were superseded: aggregation's complete management dashboard assertions now require one Page State with no welcome/KPIs (including its blocking retry selector); consistency's failed-active-mailbox assertion now requires Page instead of Section. Their success, optional-error, semantic, action-integrity and unrelated page assertions remain. New tests cover all six roles' complete, partial/independent, empty and recovery states; failed retries; repeated clicks; both management mailbox directions, switching, both failed, lazy loading, recovery, nonempty/empty successes; six widths; focus, reduced motion and short-height reachability. A Parent retry-count assertion explicitly includes the existing child-scope revalidation described above rather than removing that relationship safeguard.

An intermediate browser run was invalidated when a production rebuild removed files from its live dist directory; final runs use the immutable copy. An initial short-window assertion raced scrolling; the final test explicitly scrolls instantly and waits for the button rectangle to be inside the viewport. These harness corrections preserve the reachability and duplicate-read assertions. Earlier failed/intermediate artifacts are diagnostic only; final results/logs supersede them.

### Changed files in this round

- `Capstone2/frontend/src/GUIs/components/Common/dataStateModel.ts`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/NotificationInboxPage.tsx`
- `Capstone2/frontend/src/GUIs/components/shared/notifications/TeachingDashboardNotifications.tsx`
- `Capstone2/frontend/src/GUIs/layouts/parent/ParentLayout.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerDashboardPage.tsx`
- `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffDashboardPage.tsx`
- `Capstone2/frontend/tests/dataStates.test.mjs`
- `Capstone2/frontend/tests/dataStateAggregation.browser.mjs`
- `Capstone2/frontend/tests/dataStateConsistency.browser.mjs`
- `Capstone2/frontend/tests/dashboardNotificationsAcceptance.browser.mjs`
- `docs/EDUTRACK_KAN120_RESULT.md`

DataState.tsx, StateIllustration.tsx and data-state.css were reused unchanged in this round. Approved 150px desktop / 124px mobile Page, 88px Section, 20px Compact, 5px / 4.6-second float, 250ms entrance, reduced-motion and accessibility rules are retained. Backend, database, account-selection architecture, permissions, notification read/send/delete policies, payments and unrelated page implementations were not changed. No production mock data, fake counts or failed-to-empty fallbacks were introduced.

### Limitations and delivery state

Configured Backend `127.0.0.1:5036` refused safe GET checks for `/api/centersettings` and `/api/auth/me`: `live-read-check.json`. **Live Backend integration is not verified.** All browser acceptance is fixture-based Chromium testing; other engines and live authentication expiry are unverified. External CDN fonts/icons are blocked by the isolated harness, so some legacy navigation glyphs are absent in captures; the approved local state SVGs render fully. Existing lint warnings, bundle-size warning and the exact 41 unit failures remain documented baseline limits.

Teacher/TA/Student and Parent business snapshots are atomic existing contracts; partial failure testing preserves a successful snapshot alongside failed independent notifications/shell reads. It does not claim unsupported per-field partial recovery inside one failed API response. Parent successful-empty retains the established unlinked-account onboarding. Notification business actions remain covered by the existing KAN-94 fixture action suite, not live writes.

Final branch **Duy**, HEAD **2baac9971248042c10d305065762291841a2b6e2**, unchanged. Working tree: **118 unstaged/untracked entries**, including all preserved prior work and the new acceptance suite; **zero staged files**. Inventories: `git-status-before.txt`, `git-status-final.txt`, `git-final.json`. All temporary screenshots, logs, profiles and scripts remain under ignored `tmp/`. No fetch, merge, stage, commit, push or PR occurred. Stop here for the user's explicit final UI/UX acceptance.

## Final acceptance and commit delivery

On **2026-11-29 (Asia/Bangkok)** the user confirmed that KAN-120 passed final manual UI/UX acceptance and explicitly authorized the final local commit. This supersedes the earlier instructions to wait before staging or committing. Earlier branch/HEAD and delivery statements above describe their respective pre-commit snapshots.

The final commit includes **118 KAN-120 files**: the complete shared-state implementation, all accepted refinement rounds, permanent regression tests and this single consolidated report. The complete tracked diff and new source/test files were reviewed for task scope. The working-tree inventory matched the accepted snapshot; no unrelated changes were found. Screenshots, browser profiles, QA scripts, builds and logs remain ignored under `tmp/` and are excluded from the commit.

Commit message: **All Roles - Unify animated error, empty and not found states**. Branch: **Duy**. Parent commit: `2baac9971248042c10d305065762291841a2b6e2`. Before committing, local `HEAD` and `origin/Duy` were equal; this delivery adds one local commit. The resulting commit hash is reported separately rather than embedded in the commit's own contents.

### Final validation verification

- Fresh frontend lint, TypeScript typecheck and production build: **PASS**, exit 0. Existing lint and bundle-size warnings remain.
- Fresh KAN-120 and KAN-94 integrity unit selection: **24/24 PASS**.
- Fresh full unit suite: **226 total, 185 passed, 41 failed**. Exact failing test names and paths match both the documented untouched-HEAD baseline and the accepted implementation: **zero new failures and zero removed failures**.
- The fresh production build is **byte-for-byte identical** to the immutable production build used for the accepted browser regressions. The six final browser suite results were verified: semantic **115** groups; layout **43** groups / **69** geometry measurements; aggregation **36** snapshots / **44** inspections; consistency and legacy **135** focused entries / **76** route declarations; Dashboard and Notifications acceptance **71** entries / **62** geometry inspections; KAN-94 business actions **7** fixture groups.
- `git diff --check` and the staged-diff whitespace check are required to pass before creating the commit. The stage manifest includes only the 118 reviewed task paths; no `tmp/`, screenshots or QA logs are staged.

Fresh local verification evidence is under `tmp/kan120/final-commit/`: `checks.json`, lint/typecheck/build and unit logs, `build-comparison.json`, `baseline-comparison.json`, complete diff review and the explicit stage manifest. Earlier screenshot and regression evidence remains at the paths documented above.

Known limitations remain unchanged: the 41 exact baseline unit failures; existing lint/build warnings; fixture-based Chromium verification with live Backend integration unavailable; other browser engines and live authentication expiry unverified; legacy CDN font glyph availability outside the isolated harness. No Backend, schema, permissions, account-selection architecture or business policy changes are included.

This delivery is a **local commit only**. No push, fetch, merge or pull request is authorized or performed. Wait for the user's explicit next instruction before any such operation.
