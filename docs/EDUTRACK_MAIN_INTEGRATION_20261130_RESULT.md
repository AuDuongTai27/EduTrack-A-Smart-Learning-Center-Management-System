# EduTrack - Approved Main Integration - 2026-11-30

## Final readiness

The later acceptance-check section L records additional execution and supersedes the earlier unexecuted-check list where explicitly stated. Overall readiness remains blocked.

**Not ready for final acceptance or merge-commit approval.** All 11 textual conflicts have combined resolutions, and safe independent integration work is complete. Feedback creation has no existing operation identifier: a retry after a lost successful response can create a second progress note and notification. Content deduplication would incorrectly suppress legitimate later feedback. Grading suppresses identical retries while the stored grade is unchanged, but cannot distinguish a stale retry from an intentional later change after another grading operation. This requires an owner-approved idempotency/concurrency contract; no schema redesign, outbox, or silent suppression was introduced.

Actual grade/evaluation persistence and notification/recipient writes now share explicit transactions. Isolated MySQL tests establish rollback and normal retry behavior; they do not establish exactly-once behavior after every uncertain outcome. Additional unexecuted acceptance scenarios are listed below. The repository is left in a resolved, staged, **uncommitted merge**. No push is authorized or performed.

## A. Git state and safety

| Reference | Verified value |
|---|---|
| Branch | Duy |
| Original HEAD | 00b167bd41f7bff8145e243c998dd643e3ffa056 |
| Approved incoming origin/main / MERGE_HEAD | 5249418da198d6bbe3046a512a08e6a0617f23a6 |
| Common merge base | 4132b43a29d03508e5f352f7e787e9ae5d99635e |
| Backup | backup/Duy-before-main-20261130, exactly original HEAD |
| Stored origin/Duy | d743a7b1d94285d7abb947173f6ea42baca58b82 |
| Pre-merge tree / index | Clean; no operation in progress |
| Live main check | Read-only ls-remote matched approved commit before merge |
| Original divergence | Five Duy-only commits; fifteen main-only commits |
| Current HEAD divergence from origin/Duy | One ahead, zero behind; merge still uncommitted |

Read AGENTS.md, the supplied approved integration decisions, the existing merge-analysis inventory and completed KAN reports. Executed git merge --no-commit --no-ff origin/main only after baseline establishment. The actual 11 conflicts matched the simulation. Neither branch was selected wholesale. Original audit evidence remains in tmp/merge-analysis-20261130/. Additional source comparisons and all QA evidence are in ignored tmp/main-integration-20261130/.

No fetch, rebase, reset, backup overwrite, branch deletion, migration application, business-database mutation, commit, push, or PR creation was performed. Staging is explicitly authorized by this integration request.

## B. Conflict-resolution matrix

Paths below are relative to Capstone2/.

| Conflicting file | Duy functionality | Main functionality | Combined resolution / approved decision | Validation |
|---|---|---|---|---|
| backend/Services/Learning/Implementation/LearnerDashboardService.cs | Real data, nullable metadata, parent linkage and scope | Avatar projections, propagated notifications and independent reads | Retain real projections and avatars. Authorize child scope before seeding. Read only actor recipient; create missing parent recipient without changing child. Serialize actor reads and scope Mark All to visible eligible IDs. Decisions 1, 2, 6. | Backend build; isolated recipient/transaction checks |
| frontend/src/DAL/learningDAL.ts | Strict identity, confirmed mutations, real empty/error states | Avatar mappings, upload, profile cache refresh | Preserve mappings and uploads; verify returned ID and active account/role before cache updates or returning upload/save result. Confirm read results before local read cache. Decisions 2, 5, 6. | 19 production-data tests; learner bell browser |
| frontend/src/DAL/teachingDAL.ts | Returned/requested identity and genuine errors | Profile/avatar updates and cache synchronization | Preserve upload and verified identity; reject stale account saves/uploads before cache update. Decision 6. | Profile/upload fixture tests for Teacher and TA |
| frontend/src/GUIs/components/shared/notifications/NotificationInboxPage.tsx | identityKey resets, independent Inbox/Sent loading, scoped recovery | showPaginationSummary option | Retain identityKey on content and main's pagination option, with independent loading/retry. Decision 6. | KAN-120 consistency/aggregation browser suites |
| frontend/src/GUIs/components/shared/notifications/NotificationQuickViews.tsx | Current account, loading/error/retry, confirmed notifications | Shared TopbarAccountMenu and click-to-read | Shared menu with compact recovery; awaited read callback, rejection handling and authoritative refresh after uncertain read. Decisions 2, 6. | Account layout/recovery and four-role bell browser |
| frontend/src/GUIs/components/teacher/Teacher/classes/ClassListTable.tsx | Truthful missing counterparts | Role-aware Teacher/TA counterpart selection | Preserve main's role-aware counterpart and neutral missing value; remove obsolete parallel counterpart variables. Decision 6. | Typecheck, production build, role route smoke |
| frontend/src/GUIs/components/teacher/Teacher/profile/TeacherProfilePrimaryInfo.tsx | Genuine specialty and unavailable values | Simplified profile, avatar styling, removed duplicate KPIs | Actual specialty and UserAvatar/photo fallback; remove duplicate KPI cards because real equivalents remain on Dashboard; responsive wrapping. Decisions 3, 5. | Dashboard KPI source tracing; profile screenshots at 1440/768/390 |
| frontend/src/GUIs/components/teacher/TeachingAssistant/classes/ClassListTable.tsx | Correct TA semantics and missing values | Role-aware teacher counterpart | Keep actual role-aware counterpart, role labels and neutral unavailable value. Decision 6. | Typecheck, production build, TA route smoke |
| frontend/src/GUIs/components/teacher/TeachingAssistant/profile/TeachingProfilePrimaryInfo.tsx | Genuine professional data | Simplified profile and uploaded avatar | Same profile decision as Teacher; normalize TA badge and allow long names to wrap. Decisions 3, 5. | TA profile screenshots and mobile no-overflow assertion |
| frontend/src/GUIs/layouts/teacher/TeacherTopBar.tsx | Confirmed account and compact recovery | Shared account menu, workspace and photo presentation | Keep shared menu, profile destination, auth fallback label and loading/error/retry. Decision 6. | Browser account presentation and KAN-120 recovery |
| frontend/src/GUIs/layouts/teacher/TeachingAssistantTopBar.tsx | TA identity and recovery | Shared menu/workspace architecture | Same combined solution with TA profile destination and workspace. Decision 6. | TA browser presentation and route smoke |

Only redundant profile KPI cards, stock-portrait fallbacks in the four affected teaching profile components, and obsolete duplicate presentation variables were removed intentionally. Real active-class/student totals remain in TeachingDashboardKpis and are computed by TeachingDashboardService. No useful unique metric or upload feature was removed. Profile photos still render when a URL exists; missing/failed photos use UserAvatar initials. InitialsAvatar was not replaced globally.

## C. Approved decision results

| Decision | Status | Result and limit |
|---|---|---|
| 1. Independent recipient read state | Implemented and verified in isolated fixtures | Student, Parent A, Parent B retain independent rows. Reading a propagated child notification creates/updates only the actor's row. Unauthorized child checks precede seeding/writes. |
| 2. Mark All and confirmed click behavior | Implemented but not fully verified | Isolated child/global/shared-record checks and four-role failed/confirmed click browser checks pass. Existing parent recipient shared by multiple children has one state across those contexts. Complete child-switch/account-switch browser matrix remains unexecuted. |
| 3. Simplified teaching profiles | Implemented but not fully verified | Real specialties, dashboard equivalents, missing values, photos/initials fallback and responsive profiles preserved. DAL failure/identity/cache tests pass. End-to-end real upload/save/topbar refresh is not established. |
| 4. Academic notifications and safe retries | Blocked for full acceptance | Same-context relational transaction and rollback verified; repeat/concurrent identical grade updates do not duplicate events while grade remains unchanged. Lost-response evaluation retry and stale grade retry after intervening changes need an operation/concurrency contract. |
| 5. Two avatar scopes | Implemented and verified at component/source level | KAN-108 InitialsAvatar and picker files unchanged from accepted Duy; picker tests reject photo rendering even with URLs. Main's UserAvatar, upload endpoints/DTOs and other portal photo mappings retained. Real uploaded-image round trip remains unexecuted. |
| 6. Combined conflict resolutions | Implemented and verified for build and targeted regressions | All 11 textual resolutions combine required behavior; all 19 automatic overlaps reviewed below. This does not override decision 4's blocker. |

## D. Incoming teammate functionality preserved

| Commit | Preserved implementation evidence | Validation scope |
|---|---|---|
| 0282bcf | StudentTuitionPage removes redundant tuition banner, keeps bill/history | Source review, full build, student route smoke |
| ebc5b65 | Teacher and TA RequestTable omit request-code column | Source retained from main; build/route coverage |
| 85c9a1b | Teaching pagination summaries removed; Inbox option retained | Both role notification page options and pagination components retained |
| 2b202d8 | Student/Parent sidebar transitions and ChildSwitcher classes | CSS/source review; desktop/tablet/mobile screenshots |
| 5e240ec | Portal content alignment and dashboard backgrounds | Screenshots and responsive geometry checks |
| a3b4245 | Teaching badge/card styling; unread zero badge hidden | Presentation unit coverage, teaching dashboard screenshots |
| 86e2290 | Change Password backdrop styling | CSS retained, common modal behavior coverage; specific password flow not repeated |
| 9b173a2 | TopbarAccountMenu shared across portals | Account menu screenshots, compact account recovery browser |
| 1738441 | DashboardClassesCarousel/Header/CSS; Parent key resets on selected child | Student six-class carousel next control verified; responsive screenshots. Full parent carousel/child-switch sequence not repeated. |
| 6a6a96c | myRoleInClass and actual teacher/TA counterpart projections | Backend DTO/service mapping and both class tables reviewed |
| 11d2945 | Grade/evaluation helper notifies student and linked parents; independent read projection | Isolated relational recipient, concurrency, success and rollback assertions; browser confirmed clicks |
| f09ccb1 | Avatar endpoints/API wrappers/editors; simplified profiles | Multipart DAL fixture success/failure/stale-account tests; profile source/screenshots |
| f18d3fc | UserAvatar URLs in portals, participants, account and parent views | DTO/DAL mappings preserved; scoped initials-only exception retained |

Preserved endpoints: POST /api/learning/student/{studentId}/profile/avatar and POST /api/teaching/upload/avatar. Existing multipart field file, success and avatarUrl response contracts remain. Client upload readers additionally reject unconfirmed/malformed success responses. Student endpoint still resolves authenticated identity through JwtAuthHelper. Both the committed Duy submission JPEG and main's avatar/empty.txt marker remain; no repository asset was removed.

## E. Duy functionality preserved

| Task | Preservation and evidence |
|---|---|
| KAN-94 | Strict real-data getters, identity checks, confirmed writes, nullable material metadata and supported downloads retained. Expanded productionData tests: 19 pass. No production fixture/fake success introduced. |
| KAN-103 | ModalSurface unchanged; KAN-108 functional/acceptance and KAN-120 action tests exercise modal interaction. Legacy modalSystem timeout remains documented separately. |
| KAN-104 | Landing login source unchanged. Browser checks pass at 1440, 768, 390, 360: scroll lock, focus, backdrop, pending/failure and successful redirect. |
| KAN-108 | Accepted Class Details, shared picker, protected catalogue references, lifecycle, eligibility, atomic enrollment and Schedule Management separation unchanged. Both management roles covered by functional/visual suites and isolated ClassOperations checks. Initials-only scope retained. |
| KAN-115 | Report pages unchanged. Both-role browser fixtures pass responsive filters/pagination/details, Excel-only modal, confirmed downloads and export failure handling. Fixture downloads do not establish real workbook contents. |
| KAN-120 | Semantic states, account boundaries, partial recovery, aggregation, compact account errors and reduced-motion behavior retained. Layout test selectors updated for main's learner-account-panel structure without removing assertions. |

## F. Test results and baselines

All browser suites intercept API requests; they do not contact a business database. The incoming-main baseline is a git archive under ignored tmp/main-integration-20261130/baseline-main, with a node_modules junction. Duy baseline evidence is retained under tmp/kan108/initials and tmp/kan108/final-validation.

| Check | Duy baseline | Main baseline | Integrated result |
|---|---|---|---|
| Backend build | Pass | Re-executed: pass | Pass; existing nullable warnings remain |
| Backend dependency restore | Existing restored dependencies | Archive build/tests restored as needed | Pass with --ignore-failed-sources -p:NuGetAudit=false; no dependency edits |
| Frontend lint / typecheck / production build | All pass | Typecheck re-executed: pass; lint/build not separately repeated | All pass; repository lint warnings remain |
| Full Frontend unit suite | 239: 198 pass / 41 fail | 202: 161 pass / same 41 fail | 243: 202 pass / same 41 fail; four integration tests added |
| Focused Class Details/picker/topbar/preview tests | Existing accepted evidence | Not separately repeated | 21 pass |
| Production-data / semantic-state subset | Existing accepted evidence | Not separately repeated | Pass; production-data alone 19 pass |
| ClassOperations isolated relational/HTTP | 84 assertions | Harness absent (not a main failure) | 113 assertions, including 29 new integration assertions |
| StudentEnrollment | 26 pass | 26 pass | 26 pass |
| ScheduleRead | 8 pass | 8 pass | 8 pass |
| ScheduleCompatibility | 13 pass | 13 pass | 13 pass |
| TuitionIntegration offline checks | 18 pass | 18 pass | 18 pass; live DB mode not run |
| TuitionPolicy root harness | Compile failures caused by nested generated Landing/obj sources | Clean archive: 27 pass | Same local generated-source compile failure class as Duy; not hidden as a main failure |
| ScheduleManagement | Program.cs:228 CS7036, missing IConfiguration | Same exact path/line/cause | Same exact path/line/cause |
| Notifications | PropagationChecks.cs:85 CS7036, missing IConfiguration | Same exact path/line/cause | Same exact path/line/cause |

Main's absent ClassOperations project is recorded as not applicable, even though the generic runner attempted its path. The local TuitionPolicy generated-source failure depends on workspace artifacts and is not reproduced in the clean main archive. No historical harness was repaired during integration.

Browser results:

| Suite | Result |
|---|---|
| classDetailsFunctional.browser | Pass, 9 groups; both management roles |
| classDetailsRedesign.browser | Pass, 9 groups |
| dataStates.browser | Pass, 115 groups |
| dataStateAggregation.browser | Pass, 36 snapshots / 44 assertions |
| dataStateConsistency.browser | Pass, 135 focused checks / 76 route declarations |
| dataStateLayout.browser | Pass, 43 role/width page scenarios / 69 geometry measurements; widths 1920/1440/1280/768/390/360 |
| KAN-120 action fixture runner | Pass |
| Landing login interactions | Pass, four widths and successful redirect |
| KAN-115 report/export fixture runner | Pass, both roles, 1440/768/390 |
| Incoming integration browser | Pass, 16 groups: four-role read rejection/confirmation/duplicate guard; dashboards/accounts and teaching profiles at 1440/768/390; student six-class next control; teaching profile no-overflow |
| classManagement.browser | Same Duy baseline timeout: /center-manager/classes header |
| studentEnrollment.browser | Same Duy baseline timeout: student page |
| modalSystem.browser | Same Duy baseline timeout: grade loading failure |

The three legacy browser predicates were re-executed and compared to Duy's exact documented failures. They were not separately re-executed against main; no claim that these are main's browser baseline is made. Newer fixture suites provide the integrated workflow evidence above.

A transient new productionData module-import failure exposed its auth fixture's missing updateAuthUser export after integration. The fixture was extended, preserving all existing assertions and adding identity/upload/read-cache checks. A layout failure similarly referenced the replaced ntf-account-menu container; its selectors now target learner-account-panel with the same recovery/geometry assertions. Neither remains in final results.

### Exact unchanged Frontend failure inventory

All following names and paths occur in Duy, main and integrated runs. Error/expectation signatures were checked alongside the names, rather than relying on aggregate counts. Full diagnostics remain in the three source logs and unit-comparison.json.

| Test path (frontend/) | Exact failing test name | Failure signature |
|---|---|---|
| tests/adminStaffDashboard.test.mjs | session badges follow actual times and completion status, not row position | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/adminStaffDashboard.test.mjs | approval waiting and in review remain distinct while pending in the database | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/adminStaffDashboard.test.mjs | request type labels map known types to Vietnamese and provide graceful fallback | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/adminStaffDashboard.test.mjs | request content correctly extracts description and reason without losing details | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/adminStaffDashboard.test.mjs | reviewer info distinguishes pending review from completed approval with notes | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/centerManagerDashboard.test.mjs | the list shows at most five while the shared pending collection retains the full total | AssertionError [ERR_ASSERTION]: REQ-1 |
| tests/classManagement.test.mjs | grade filtering and grouping use explicit IDs, include legacy rows, sort 2 before 10 and never infer names | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/classManagementApi.test.mjs | class GET rejects network errors, malformed lists and wrong detail identity | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/classManagementApi.test.mjs | a successful HTTP response with no saved class cannot become fake success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Phản hồi lớp học/. Input: |
| tests/classManagementApi.test.mjs | grade catalogue uses the backend, sorts numerically and rejects malformed or duplicate IDs | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/classManagementApi.test.mjs | relationship lists are scoped by actual class ID and malformed data is never an empty success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/classStaff.test.mjs | candidate load failure or malformed users never becomes an empty success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/classStaff.test.mjs | invalid class or user IDs are rejected before sending a command | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /hợp lệ/. Input: |
| tests/classStaff.test.mjs | HTTP success with an invented or mismatched assignment is never reported as saved | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /chưa xác nhận/. Input: |
| tests/classStaff.test.mjs | deactivation rejects bad IDs without sending and rejects failed or mismatched confirmations | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/gradeManagement.test.mjs | management reads real counts, including zero, and refuses missing or fabricated summaries | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /số lớp/. Input: |
| tests/gradeManagement.test.mjs | grade commands send only the name and verify server-assigned immutable IDs | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /sai khối/. Input: |
| tests/gradeManagement.test.mjs | duplicate/in-use errors remain errors and malformed success cannot delete a row in the UI | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /chưa xác nhận/. Input: |
| tests/notificationCompose.test.mjs | notification labels preserve eight API types, five primary roles and legacy Parent display | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/notificationInbox.test.mjs | unread never expires; read hides at exactly ReadAt + five minutes and remains in Inbox | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| tests/notificationInbox.test.mjs | filter full eligible set before top five, tie-break ID, and refill with older unread | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| tests/notificationInbox.test.mjs | reload/reopen/restore use original server timestamp; read legacy NULL is never invented | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| tests/notificationInbox.test.mjs | shared timer expires without network, unread refills, cleanup stops timer | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/notificationInbox.test.mjs | role mismatch, revoked identity and stale response after logout cannot expose old Inbox | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /vai trò/. Input: |
| tests/scheduleManagement.test.mjs | capabilities use server roles and earliest future Monday; no client actor | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | template lists reject missing/overlapping timeline and wrong class instead of empty success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | cross-month proposed weekday finds an existing occurrence planned in preceding month | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | occurrence validation rejects malformed origin/week/source and duplicate keys | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | mismatched Confirm token, unapproved created rows and wrong template do not report success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /khác Preview/. Input: |
| tests/scheduleManagement.test.mjs | 401/403/409 and ambiguous network failures never become saved occurrences | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Chưa xác định được kết quả lưu/. Input: |
| tests/scheduleView.test.mjs | tests\scheduleView.test.mjs | Module execution failure; see full baseline log. |
| tests/studentCenterEnrollment.test.mjs | history distinguishes active/completed/dropped and unknown status is not actionable | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/studentCenterEnrollment.test.mjs | server and ambiguous network errors never become enrollment success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Tải lại lớp/. Input: |
| tests/studentEnrollment.test.mjs | enrollment, validation, transaction and network failures never become student success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /cùng yêu cầu/. Input: |
| tests/studentEnrollment.test.mjs | invalid success response cannot close the form or create a fabricated student | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /chưa xác nhận/. Input: |
| tests/studentEnrollment.test.mjs | Edit Grade requires backend confirmation of the requested ID instead of UI-only success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /chưa xác nhận khối lớp/. Input: |
| tests/studentManagement.test.mjs | legacy specialty is retained as a note without silently linking to a real grade | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/studentManagement.test.mjs | deleted or unknown grade IDs never become another grade with the same position/name | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không còn hợp lệ.*999/. Input: |
| tests/tuitionMetrics.test.mjs | Vietnam month boundaries are independent of UTC and browser timezone | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/tuitionMetrics.test.mjs | an invalid paidAt cannot be silently omitted from monthly cash | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /ngày thu/. Input: |
| tests/unifiedTeachingDashboard.test.mjs | Teacher keeps class actions, filtering, row limit and a single schedule arrow | AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value: |

## G. Automatic overlap review

All 19 automatically merged overlapping files were inspected, in addition to the 11 textual conflicts. Comparison evidence: tmp/main-integration-20261130/auto-review.diff, integrated-vs-duy.diff and integrated-vs-main.diff.

| Automatically merged file | Semantic review / necessary correction |
|---|---|
| Capstone2/backend/Controllers/Learning/StudentLearningController.cs | Retains KAN-94 unavailable-download rejections and main multipart avatar endpoint. Read/read-all take actor identity only from authenticated claims for every role, ignoring supplied actor IDs, and retain 403 child rejection. |
| Capstone2/backend/Models/DTOs/Learning/StudentClassDetailDto.cs | Combines nullable SizeMb with TeacherAvatarUrl/TaAvatarUrl. |
| Capstone2/frontend/src/BLL/models/learning/StudentClassDetailDto.ts | Corresponding nullable metadata and optional staff avatar URLs remain aligned with Backend. |
| Capstone2/frontend/src/GUIs/components/parent/ChildSwitcher.tsx | Preserves parent-context errors/retry and collapsed semantics alongside main transitions and UserAvatar URLs. |
| Capstone2/frontend/src/GUIs/components/shared/notifications/TeachingDashboardNotifications.tsx | Retains KAN-120 independent semantic failure while hiding confirmed zero unread badge. |
| Capstone2/frontend/src/GUIs/components/shared/notifications/TopbarNotificationContent.tsx | Awaitable callback; duplicate guard; caught rejection; navigation only on confirmation and current account/mounted scope. Shared content remounts on identityKey; ScopedBell remounts on child change. Stale account errors are suppressed. |
| Capstone2/frontend/src/GUIs/components/student/classDetail/classDetailData.ts | Nullable material size and optional teacher/TA avatar fields coexist. |
| Capstone2/frontend/src/GUIs/components/student/dashboard/DashboardClassesSection.tsx | Empty default remains real-data-only; incoming carousel replaces static grid without restoring mock imports. |
| Capstone2/frontend/src/GUIs/components/teacher/Teacher/profile/TeacherProfileEditCard.tsx | Retains upload/size checks, pending-submit guard and real fields. Removes stock-image fallback in favor of UserAvatar. DAL rejects stale save/upload results. |
| Capstone2/frontend/src/GUIs/components/teacher/TeachingAssistant/profile/TeachingAssistantProfileEditCard.tsx | Same TA upload/validation/confirmed-save combination; uneditable address remains the existing API limitation. |
| Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerUserAccountPage.tsx | Independent catalogue queries/recovery retained together with actual avatar URLs in existing details/actions. |
| Capstone2/frontend/src/GUIs/pages/admin/shared/StudentManagementPage.tsx | Grade identity and genuine load/detail failures retained together with main authorized photo presentation. |
| Capstone2/frontend/src/GUIs/pages/parent/ParentDashboardPage.tsx | Child identity key resets incoming carousel; real parent summary and semantic recovery preserved. |
| Capstone2/frontend/src/GUIs/pages/parent/ParentProfilePage.tsx | Real profile/children, error recovery and incoming avatarUrl presentation retained. |
| Capstone2/frontend/src/GUIs/pages/student/StudentDashboardPage.tsx | Real API projection/error retry and confirmed zero KPIs retained with main avatarUrl and carousel. |
| Capstone2/frontend/src/GUIs/pages/student/StudentTuitionPage.tsx | Scoped read recovery and pending refresh protection coexist with banner removal and bill/history. |
| Capstone2/frontend/src/GUIs/pages/teacher/TeachingAssistant/TeachingAssistantClassesPage.tsx | KAN-120 genuine load recovery preserved with main My Classes title and counterpart table. |
| Capstone2/frontend/src/api/learningApi.ts | Strict realList/realRecord/download/read confirmations preserved; multipart avatar added without JSON content-type; semantic upload success validated. |
| Capstone2/frontend/src/api/teachingApi.ts | Same strict record/list/identity-oriented contracts plus main avatar multipart wrapper; no successful fake fallback. |

## H. Database, API and transaction compatibility

- No integration changes to entity classes, EduTrackDbContext/model configuration, schema snapshots or migrations. No migration was applied. Existing KAN-108 lifecycle, enrollment, staffing and catalogue rules remain as accepted.
- Academic services and TeachingLearnerNotificationHelper use the same injected EduTrackDbContext. Explicit serializable transactions encompass the academic SaveChanges, notification and recipient SaveChanges, and Commit. Sequential EF SaveChanges alone was not treated as atomicity.
- Grading takes a parameterized submission FOR UPDATE lock before reading/updating the grade. Identical stored grade/status/feedback/grader values suppress a duplicate event; later changes, including a change back to an earlier grade, still notify. No content-only feedback suppression was added.
- Actor recipient mutations serialize on that actor's existing user row. Parent linkage/scope authorization precedes recipient seeding and mutation; single-read authorization is checked within the transaction. Mark All obtains only eligible notification IDs and updates/creates only the actor's recipient rows. Existing legacy-recipient seeding remains behind authorized read scope.
- No EnableRetryOnFailure override was found in the existing DbContext setup. Transactions use the established MySQL relational architecture rather than introducing a second context, nested unit of work or outbox. Callers must not silently retry uncertain evaluation creation.
- Isolated MySQL runs initialize a fresh data directory under tmp/kan108/implementation/edutrack-enrollment-mysql-<guid>, bind 127.0.0.1:33309, verify server port/data directory before writes, create a GUID test database, and drop only that fixture database in finally. Server identity is verified before shutdown. No configured business connection string is used. This is a real relational test, not EF InMemory proof.
- The 29 new integration assertions establish actor isolation; one propagated recipient under concurrent reads; selected-child/global/shared semantics; unauthorized-child no-write behavior; grade/evaluation notification-write rollback; academic FK failure; valid recipient creation; retries after rollback; repeat/concurrent same-grade deduplication; and legitimate later grade/evaluation changes. They explicitly expose feedback's missing idempotency contract.
- Existing shared parent recipient semantics are preserved: marking it read in one authorized child context also reads that same row in another context. A global inbox uses the parent's existing own recipients; it does not invent a union or separate per-child recipient states.
- Final identity review also corrected read endpoints that previously allowed management roles to supply a different actor ID. Controller fixture assertions now prove claims-only binding and missing-identity rejection. Main's startup account refresh is retained, with token/returned-ID guards against stale success and late 401 responses (including the fetch interceptor), and a caught network rejection at startup. The actual auth client has a deferred-response regression test.
- Main avatar upload routes, DTO additions, API URLs, multipart transport and stored-photo references remain. A successful file upload is not treated as a confirmed profile save; profile caches update only from an identity-verified profile-save response while the active account/role still matches.

## I. Evidence and visual inspection

Evidence is intentionally ignored and unstaged under tmp/main-integration-20261130/. Important files:

- checks.json, lint.log, typecheck.log, build.log, tests-final.log, production-data.log, focused.log, unit-comparison.json and failure-causes.json.
- main-units.log, main-typecheck.log, main-backend.log, main-harness-backend-checks.json, and individual main-harness-*.log for independent main evidence. Duy's prior logs remain in tmp/kan108/initials/ and tmp/kan108/final-validation/.
- backend-checks.json, restore.log, classoperations-build.log, classoperations-mysql.log, mysql-datadir.txt and mysql-shutdown.txt.
- incoming-browser/results.json: four-role bell interactions, dashboard/account screenshots, teaching profiles and student carousel. Representative inspected screenshots: student-dashboard-1440.png, teacher-profile-1440.png, teaching-assistant-profile-390.png, parent-dashboard-390.png.
- acceptance/: both management roles' Overview/People/Students/Schedule, error and empty states; admin-staff-overview-1440.png was visually inspected.
- layout/, consistency/, semantic/, aggregation/, landing/ and reports/ retain their suites' screenshots/results. Temporary runner scripts and production-final are also ignored.

Visual inspection found long teaching-profile header text overflowing at 390px. The two affected profile headers now wrap names, role/code badges and specialty copy; fresh 1440/768/390 screenshots and no-overflow browser assertions pass. Shared menu recovery tests now address the incoming menu's actual container. External icon-font requests are blocked in fixture runs, so some legacy glyphs appear as empty placeholders in screenshots; shared inline SVGs remain visible.

## J. Remaining blockers, limitations and unexecuted checks

1. **Blocking:** lost-success-response evaluation retries have no idempotency key or unique operation identity. Identical feedback is a legitimate separate operation. Approve a concrete operation-identity/concurrency design before claiming duplicate-safe feedback acceptance. No additional schema or endpoint contract was invented during this merge.
2. **Blocking for complete grading retry assurance:** an old grade request retried after an intervening legitimate update is indistinguishable from an intentional new update with the old values. Current locking and unchanged-state detection protect concurrent identical and immediate retries, not that sequence.
3. The expanded relational harness covers database failures and normal concurrency, but does not inject a transport loss exactly after COMMIT or run the complete cross-service concurrency matrix. New duplicate behavior after uncertain feedback is documented, not described as solved.
4. Real HTTP multipart upload validation, actual filesystem upload failure, real profile-save failure followed by topbar refresh, and a live uploaded-image round trip were not executed. Client fixtures cover multipart results, errors, identity mismatch and account switching. Production cache behavior after logout-and-login to the very same account/role is not proven by an account-ID comparison alone.
5. Complete account/child-switch browser scenarios while a notification mutation is pending, parent carousel navigation/reset across children, and specific Change Password modal interaction were source-reviewed but not fully exercised in this run. Unmount/account guards and existing parent-context keys remain; these are not claimed as passing end-to-end tests.
6. The three historical Backend harness compile-failure sets and three legacy browser timeout predicates remain. The exact 41 unit failures are unchanged from both source baselines. They remain real test debt; no failing assertion was deleted.
7. KAN-115 downloads were synthetic intercepted responses; real generated Excel contents were not validated. Student enrollment/tuition live business-database modes were intentionally not run. User-selection scalability retains the existing client-side/API contract, as documented in the KAN-108 report.
8. Both branches contain legitimate further features whose live production behavior was not exhaustively tested by fixture/source checks. Manual acceptance must cover uploads, photos, workspaces, notifications and responsive class workflows after the retry blockers are addressed.

### Deferred to KAN-109 - Status Change Audit Log

Status-change reasons (including mandatory reasons), Audit Log database table/migration and persistence, actor identity tracking, status-change audit timestamps, status-change history, transactional status-change logging, and Status History UI are explicitly excluded. None was implemented as part of integration. Existing class lifecycle operations still require KAN-109 before production use that requires auditable status transitions.

## K. Final merge integrity and review hand-off

All 11 expected conflicts have explicit combined resolutions and all 19 automatic overlaps have semantic review entries. The stage allowlist contains only incoming main files, necessary integration corrections, targeted tests and this report: 98 paths relative to Duy. Temporary files, screenshots, logs, build outputs and the baseline archive are excluded. No unrelated tracked changes were present at merge start.

Final verification records are in tmp/main-integration-20261130/final-integrity.json and staged-vs-duy.diff / staged-vs-main.diff. Checks include branch/HEAD/MERGE_HEAD/backup, no unresolved index entries, no source conflict markers, staged and unstaged whitespace checks, no staged tmp/build artifacts, no entity/migration changes, no asset deletion and no unstaged tracked edits. The pending merge has no final commit; HEAD and backup remain 00b167b. Current HEAD is one commit ahead of origin/Duy; incoming main is still represented by MERGE_HEAD until a merge commit is explicitly approved.

**Hand-off: resolved, staged, uncommitted integration; not ready for final acceptance because of the concrete retry and unverified critical workflow limitations above.** Do not create the merge commit or push without explicit owner approval. CI/CD is not verified in this local uncommitted state; after a later approved commit/push, verify GitHub Actions and deployment before merging a PR.


## L. Final integration acceptance checks (owner review, 2026-11-30)

### Preservation and new correction

HEAD remains 00b167bd41f7bff8145e243c998dd643e3ffa056, MERGE_HEAD remains 5249418da198d6bbe3046a512a08e6a0617f23a6 and backup/Duy-before-main-20261130 remains exactly HEAD. The existing staged merge was preserved; no merge was repeated or aborted. All prior staged files remain included.

A targeted identity correction now captures the authentication token for Student/Teacher/TA profile saves and avatar uploads, in addition to account ID and role. A pending result from before logout/relogin to the same account is rejected when the new session has a different token. The added productionData test exercises all six save/upload combinations. This does not claim to distinguish reuse of exactly the same token across sessions.

### Passed checks in this acceptance round

| Check | Executed result / practical limit |
|---|---|
| Real multipart HTTP upload | Student, Teacher and TA fixture claims: valid PNG, invalid extension, empty file and >5 MB rejection pass. Actual ASP.NET controller/model binding and localhost HTTP, not mocked upload responses. |
| Uploaded image retrieval | Uploaded PNG bytes retrieved through static-file HTTP exactly match input for each role. Storage is a fresh ignored avatar-http-GUID directory. |
| Actual upload failure | Make the fixture web root a file: each actual endpoint returns HTTP 500. No production upload directory used. |
| Profile save after upload | Empty-name profile save rejected over HTTP, then valid profile save confirmed and avatarUrl verified in isolated MySQL. The same synthetic user record is exercised under each authorized fixture role; business accounts are untouched. This covers validation rejection, not a database-save outage after upload. |
| Same-account relogin and identity mismatch | DAL deferred-response fixtures reject old-session saves/uploads; previous wrong-response-identity and switched-account assertions remain. |
| Notification recipient persistence | Existing independent student/two-parent, selected-child/global/shared-row, authorization, counts and concurrent-read relational assertions rerun successfully. |
| Pending read and child switch | Browser holds a read for one second, switches to the other child and verifies no stale navigation. Previous four-role confirmed/rejected reads and duplicate-click checks retained. |
| Parent carousel | Browser at 1440, 768, 390: six-class child advances, switching to zero-class child removes controls, returning resets index to zero. Different counts and empty state exercised. |
| Change Password | Browser verifies opening, focus inside modal, Escape and explicit close, pending disabled close, pending Escape/backdrop protection, and visible HTTP rejection. All password requests intercepted; no actual passwords changed. |
| Backend | ClassOperations project builds actual Backend; isolated relational/HTTP suite passes 140 assertions (113 previous plus 27 avatar HTTP assertions). |
| Frontend | Lint/typecheck/production build pass; full units 244 total, 203 pass, 41 fail. One new passing test added this round. No assertions removed or weakened. |

Real HTTP harness: backend.Tests/ClassOperations/AvatarHttpChecks.cs, called only after the existing isolated-server/database guard. It starts its own loopback HTTP server, uses fixture authentication and normal MVC activation for tested controllers, and stops it before fixture teardown. Services use the isolated test DbContext. All generated uploads remain ignored under tmp. The initial harness run failed because WebRootPath was set after builder creation; test setup now sets WebApplicationOptions.WebRootPath at creation. That harness setup error is corrected; it was not an application regression.

Evidence: tmp/main-integration-20261130/classoperations-build.log, classoperations-mysql.log, mysql-shutdown.txt, checks.json, tests-final.log, outstanding-browser/results.json and outstanding.log. Existing screenshots/evidence remain unchanged unless rerun by the harness. Earlier section F's 243/202 unit and 113 relational counts are historical; current counts above supersede them.

### Failed checks / existing technical debt

The exact 41 failing unit paths/names remain the established baseline. Notification failures require special treatment: four assertions in tests/notificationInbox.test.mjs test real five-minute grace behavior (read visibility before expiry, top-five eligibility, reload timestamps, timer expiry). Current quickNotifications filters out every read row immediately, ignoring its optional time argument, although nextExpiry still calculates ReadAt + five minutes. Therefore five-minute preview visibility **is not verified and currently fails**, rather than merely a translated-text expectation. The fifth notificationInbox failure concerns an old Vietnamese role-error expectation. Main and Duy already exhibit these failures. No assertion was changed to conceal this policy mismatch.

Owner clarification is required on preserving unread-only previews versus read rows retained for five minutes; this acceptance phase does not silently choose a different business rule. No notification policy change was made. Read records remain preserved in the Inbox; that does not make five-minute preview behavior pass.

Academic source review confirms single awaited mutation calls and no automatic retry loop or configured EF retry strategy. Relational tests demonstrate transactional grading/evaluation/notifications, rollback on academic and notification failure, and repeats after confirmed rollback. They do not prove accurate UI treatment of a response lost after COMMIT. Current grading UI reports a generic failure and re-enables submission; its state-based disabled button is not proof against every same-tick duplicate submit. This remains acceptance debt. Existing password code also calls its guarded close handler while loading is still true on success; successful-close behavior was not exercised by the rejection-only browser fixture and requires a targeted follow-up rather than a passing claim.

### Still unexecuted / blocked

- Combined real-browser-to-real-HTTP upload, profile save and rendered topbar image refresh in one end-to-end run; the HTTP persistence/retrieval and DAL cache/browser presentation layers were tested separately.
- Database outage during profile save after successful upload, and orphan-upload cleanup behavior (no new cleanup policy introduced).
- Account switch during pending notification mutation in a real browser; existing deferred DAL account checks and identity-key/unmount guards provide partial evidence only.
- Password success/focus restoration after success and an explicit focus-trap cycle; no real password mutations required or performed.
- Lost academic response after COMMIT, complete duplicate-submit UI matrix, and accurate uncertain-outcome UI reconciliation. No exactly-once claim is made.

### Separate Jira recommendation (no issue created or code invented)

Recommended title: **Academic mutation operation identity, uncertain outcomes and concurrency**. Owner must assign its Jira code and approve scope separately. Proposed scope: distinguish retries from new feedback; durable operation identity and payload binding; grade expected-version/conflict semantics; atomic academic/event/recipient persistence; authorized reconciliation of uncertain outcomes; duplicate-submit UI guards; safe retry rules and retention; relational concurrency and transport-loss-after-COMMIT tests. Evaluate schema/API changes only within that separately approved task. No new table, migration, API contract, outbox or idempotency architecture was added here. Duplicate feedback after lost success and stale grade retry after intervening changes remain unresolved blockers, not waived requirements. KAN-109 remains separately deferred as listed above.

### Three separate approval gates

| Gate | Recommendation |
|---|---|
| Create a local merge commit | **Hold** pending owner review of the notification grace mismatch, academic uncertainty/duplicate behavior and remaining critical checks. A deliberate checkpoint commit, if desired, requires explicit separate approval and must retain these unresolved findings. |
| Push Duy | **Hold**. Local commit approval does not authorize push. Require reviewed commit content and CI plan, then explicit push approval. |
| Merge a future PR into main | **Hold** until blockers are resolved or explicitly decided in an authorized follow-up, acceptance is complete, and GitHub Actions/deployment checks pass. Neither a local commit nor push authorizes PR merge. |

Final state: 99 staged integration/test/report files; no unresolved index entries, no unstaged tracked source edits, both whitespace checks pass. No commit, push, rebase, reset, merge abort, PR, main modification, migration application, business-data mutation or KAN-109 work performed. This is an expanded acceptance result with explicit remaining blockers, not a claim of completed final acceptance.


## Final Targeted Integration Corrections

This bounded refinement supersedes Section L for the checks below. The resolved staged merge, original HEAD 00b167bd41f7bff8145e243c998dd643e3ffa056, MERGE_HEAD 5249418da198d6bbe3046a512a08e6a0617f23a6 and backup reference remain preserved. No merge was repeated.

### Corrections and acceptance evidence

- **Notification grace:** shared quickNotifications now keeps unread rows regardless of age and confirmed-read rows strictly before persisted ReadAt + 300000 ms, then sorts the complete eligible set before limiting to five. NULL timestamps remain ineligible for read-preview grace; they are not invented. Shared stores retain their server-clock/monotonic timer and cleanup; learner bells now schedule expiration updates with cleanup on scope/unmount. Read rows use read styling and do not contribute to unread badges. Full Inbox rows are retained.
- Learner read projections now expose the existing recipient ReadAt as an additive response field, normalized to UTC. No endpoint, entity or migration was added. Parent projection uses only that parent's recipient timestamp. Repeated learner reads preserve the original timestamp, including legacy read/NULL rows. Legacy-recipient seeding no longer substitutes CreatedAt for an unknown read timestamp. Independent recipients, child scopes, click-to-read and confirmed mutation handling remain.
- Learner previews use actual backend read flags, not local read-ID overrides. A new positive regression verifies timestamp grace, exact expiry, correct unread count and full history together. Four existing notificationInbox grace/timer assertions pass unchanged. Two older learner tests still demand local read-ID overrides; see failed checks below rather than treating them as passing.
- **Change Password:** the suspected success-close bug was **not reproduced**. An actual Chrome confirmed-success fixture closes the modal; the asynchronous handler retains the pre-submit loading closure. A focus-aware trigger test confirms focus restoration, and earlier pending Escape/backdrop/error checks remain. No speculative password/authentication/business-rule change was made. The initial focus assertion used a programmatic click without focusing its trigger; the fixture now models a focused trigger before clicking.
- **Avatar combined E2E:** Student, Teacher and TA each select a real PNG through Chrome's file input, send actual multipart HTTP to the normal ASP.NET controllers, save the profile through actual HTTP, retrieve the image, and render loaded images in both the profile and topbar. Browser API fixtures are used for unrelated page dependencies/authentication; upload/profile/static image requests are proxied byte-for-byte to the isolated server and test MySQL database. Initial setup issues were an overly narrow header selector and missing required fixture contact fields; these were corrected in test setup, not by relaxing production validation. KAN-108 initials-only components remain unchanged.
- **Notification account switch:** actual-browser delayed-success and delayed-error tests switch the session/account with a document navigation while the old mutation is pending. New account unread count stays at one, location stays on its dashboard, and no stale error appears. This establishes the navigation/remount account boundary; it does not claim an in-place same-document account-switch UI that does not exist in this fixture. Previously tested child-switch protection remains.
- **Academic UI:** Teacher/TA grading handlers now use a synchronous ref guard before starting a request. Existing synchronous evaluation guards remain. Both grading and evaluation preserve structured HTTP status for confirmed 4xx rejection; transport/5xx/malformed-success failures conservatively display an unconfirmed-outcome message with refresh/reconciliation guidance before another submission. No automatic retry was added. Four executable handler tests verify duplicate in-flight suppression and uncertainty copy across both roles. These tests exercise the transpiled actual handler bodies; they are not transport-loss-after-COMMIT browser proof.

### Validation results

| Check | Result |
|---|---|
| Backend build | PASS using isolated output with UseAppHost=false. The default output build encountered an already-running application locking its executable; that process was not stopped. A temporary new-test variable-name compile error was corrected before the final isolated build. |
| Relational/HTTP plus combined avatar browser | PASS, 143 assertions: previous 140, two timestamp-preservation checks, one optional combined three-role browser assertion. Runner uses EDUTRACK_AVATAR_BROWSER_SCRIPT explicitly; without that optional browser script the harness has 142 assertions. |
| Frontend lint / typecheck / production build | PASS; existing warnings remain. |
| Full Frontend units | 249 total: 210 pass, 39 fail. Five new tests pass (four academic handlers and one learner timestamp test). |
| notificationInbox + grading-handler focused run | Nine pass / one fail at that run: remaining notificationInbox role-message assertion expects Vietnamese text while implementation returns English. All grace/timer assertions pass. Later evaluation-handler tests also pass in the full suite. |
| Password success + existing password/child browser checks | PASS, six browser groups, including success closure and focus restoration. |
| Notification account-boundary browser | PASS, two groups: delayed success and delayed rejection. |
| Avatar E2E | PASS, all three roles through real HTTP/database/storage. |

Exact comparison against both established source baselines: four previously failing notificationInbox tests are resolved: read visibility/exact expiry; filter-before-limit/refill; original timestamp/legacy NULL; timer expiry/cleanup. The other 37 historical failures remain. Two additional retained failures are tests/learnerNotificationPreview.test.mjs: **server read flags and per-account local reads both remove unread badge contributions** and **zero unread with read history never backfills the Bell; local reads remove rows immediately**. Their local-cache override expectations conflict with the explicit confirmed-backend-state requirement. Assertions were not deleted or weakened; these failures are explicit acceptance/test-contract debt, not hidden baseline failures. The separate existing notificationInbox role-error text assertion remains historical translation debt.

Evidence under ignored tmp/main-integration-20261130/: targeted-build.log, classoperations-mysql.log, mysql-shutdown.txt, avatar-e2e.log, avatar-e2e/results.json, password-success.log, account-boundary.log, account-boundary/results.json, targeted-unit.log, targeted-unit-comparison.json, checks.json and tests-final.log. The final combined avatar run compiled and executed the current sources in targeted-bin; earlier failed setup attempts are not counted as passing evidence. Isolated database teardown and MySQL shutdown remain guarded by server identity. Generated images/scripts/logs/build output are excluded from staging.

### Remaining limitations and deferred scope

No complete exactly-once guarantee is claimed. Duplicate feedback after a successful commit followed by lost response, stale grading retries after an intervening legitimate update, and absence of durable operation identity remain unresolved. UI guards/reconciliation guidance do not solve these Backend limitations. The proposed separate Jira task remains **Academic mutation operation identity, uncertain outcomes and concurrency**, with owner-assigned code and separately approved durable identity/version/retry/transaction scope. No new idempotency table, API contract, version schema, outbox, background delivery system or global mutation redesign was introduced. KAN-109 remains wholly deferred.

Unexecuted: an actual network response lost exactly after academic COMMIT in a browser; full academic modal/browser duplicate-submit matrix; same-document account switching independent of navigation; database-outage profile save after successful upload. No orphan cleanup policy or production-account/password/database changes were introduced. Existing error/empty/role test debt is not waived. Existing verified transactional academic persistence remains intact.

### Separate readiness recommendations and Git hand-off

1. **Local merge checkpoint:** suitable for an explicit owner checkpoint decision with the above limitations visible; still **hold execution** until the owner approves the remaining test-contract/idempotency limitations for that checkpoint. This report does not grant approval or classify them as solved.
2. **Push origin/Duy:** hold for separate approval after checkpoint review; local commit approval does not imply push approval. Verify CI after an approved push.
3. **Future PR merge into main:** hold pending resolution/explicit owner decisions for remaining blockers, required acceptance evidence and successful CI/deployment verification. Push approval does not authorize merging main.

All previously staged integration paths remain included. Only authorized corrections/tests/documentation are staged; no temporary evidence, schema/migration or unrelated source changes. Final references, staged comparisons against both parent trees, path inventories and whitespace/index checks are recorded in targeted-final-integrity.json and targeted-staged-vs-{duy,main}.diff. The repository remains an uncommitted merge on Duy, one commit ahead of stored origin/Duy. No commit, push, reset, rebase, abort or PR action was performed.

Final targeted staging inventory: **108 paths**. HEAD and backup remain 00b167b, MERGE_HEAD remains 5249418, no unresolved index entries or unstaged tracked source edits; both whitespace checks pass. The four academic handler tests also verify explicit HTTP 422 rejection preserves the actual server message rather than classifying it as an uncertain transport result.

Affected Class Details functional and visual acceptance browser suites pass (9 groups each); the final functional rerun uses the refreshed production artifact. Shared notification/picker/production-data unit coverage remains included in the full suite.
