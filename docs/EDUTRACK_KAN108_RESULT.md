# EduTrack — KAN-108: Class Detail Page Redesign

> Latest delivery: the owner has passed final manual UI/UX acceptance and authorized the local KAN-108 commit. See **Final Manual Acceptance & Commit Validation** for delivery checks. Earlier implementation, audit and refinement sections remain historical evidence. The final scope includes the approved Backend implementation and all Frontend refinements; KAN-109 audit logging remains deferred.

> Implementation history: the owner approved A01–A10 after the audit. See **Approved Business Rules & Functional Implementation** below for those changes and their limitations. Earlier audit-only restrictions and pending-decision language describe that historical stage. No production database change is included.

## Scope and repository snapshot

- Date: 2026-11-29 (Asia/Bangkok).
- Read repository `AGENTS.md`; starting branch `Duy`, HEAD `d743a7b1d94285d7abb947173f6ea42baca58b82`, clean working tree. No KAN-108 document or reference was found in `docs/`; this is the task's single consolidated report. The user supplied KAN-108 before this document was created.
- Applies to the shared Center Manager and Admin Staff Class Detail page: `/center-manager/classes/:id` and `/admin-staff/classes/:id`. Teacher, TA, Student and Parent class pages retain their existing designs.
- Presentation and integration of existing supported management flows only. No Backend, schema, API contract, permissions, class/enrollment/tuition/staffing/scheduling policies or production data changed.
- No stage, commit, push, fetch, merge or pull request was performed.

## New information structure

The mint summary header provides class name, existing `#CLS{id}` identifier, one grade, one subject, status, room, start date, expected end date and monthly tuition. Back to List remains in the page header. Edit Class opens the same validated form used by Class Management; its subject/grade catalogues load only when opened.

The shared summary stays visible above all tabs. The Overview therefore concentrates on counts and previews instead of repeating the same raw fields in another form.

| Tab | Final content and behavior |
|---|---|
| Overview | Four linked statistics: current enrollments, active teachers, active TAs and weekly slots, with confirmed created-session count. Compact teaching-team, student and upcoming-session previews navigate to their full tabs. Historical sessions remain available when no upcoming sessions exist. |
| People | Replaces Subjects. Balanced Teacher and Teaching Assistant cards show real names/codes/statuses, existing Assign actions, active-assignment Unassign actions and ended-assignment history. No invented contact details. |
| Students | Active count and total enrollment-history records, name/code search, student code/name/status/join-date table and an Enroll Students link to the existing role-specific Student Management page. Search results distinguish no match from confirmed empty enrollment. |
| Schedule | Weekly day/time/room cards, created-session records, upcoming count and existing recurring-schedule/monthly-generation dialog. Management CTAs are gated by the server's existing capability flags and class eligibility. |

All multi-subject explanations, the standalone Subjects tab, Enrolled Subjects column and subject-specific placeholder data were removed. Each class's single subject and grade are communicated directly by the summary chips.

## Supported actions and boundaries

| Action | Existing integration and guard |
|---|---|
| Edit Class | Reuses `ClassFormModal`, existing catalogue APIs, validation, save guards and confirmed `managementDAL.updateClass` response. The class is refreshed after confirmed save. |
| Assign / Unassign | Reuses `ClassStaffAssignments`' original candidate filtering, command functions, pending guards and confirmation dialogs. Successful changes refresh staff relations while keeping People selected. Other class information is retained. |
| Enroll Students | Navigates to `/{role}/students`, where the existing Edit Profile → Center Classes flow manages enrollment. No unsupported bulk/class-side enrollment API or automatic enrollment is introduced. The tab explains this destination in one short, practical sentence. |
| Set Weekly Schedule / Create Sessions | The page reads existing schedule capabilities independently. CTAs appear only if the class is eligible and the corresponding `canManageTemplates` / `canCreateSessions` flag is true. The existing `ScheduleManagement` dialog remains responsible for preview, confirmation, concurrency and permission enforcement. Viewing the page/opening dialogs performs reads only. |
| Recovery | Existing class query/relation retries and KAN-120 DataState semantics remain. Primary class failure shows one Page State; independent relation and optional capability failures remain scoped, with successful business information visible. |

The class-student association API does not supply a student's individual grade, email or profile route. The roster therefore uses supported columns rather than copying the class grade into a student's record or inventing profile behavior. Existing dropped/completed/inactive history is retained. Current counts use active enrollment/staff statuses; successful empty lists show zero, failed reads show `—`, and loading remains distinct.

## Visual and accessibility work

- Scoped `management-class-detail.css`: mint hero, soft borders, rounded cards, existing local SVG icon family, consistent typography and spacing. No remote artwork, animation library or global shell redesign.
- Compact, purposeful empty states with one primary action per tab rather than oversized illustrated containers or duplicate CTAs. KAN-120's primary error, semantic recovery and shared illustrations remain intact.
- Four accessible tabs with selected state, tab/panel relationships, roving focus and Arrow Left/Right/Home/End support. Native links/buttons, labeled search, visible focus and reduced-motion support.
- Desktop statistics use four columns; tablet uses two; previews/staff cards stack on phones. All four tab labels fit on phones. Student and session tables become labeled rows below 600px while retaining table headers for assistive technology.
- Verified responsive widths: 1920, 1440, 1280, 768, 390 and 360px. No horizontal page overflow; actions remain within their content region.

## Screenshot evidence

Artifacts remain ignored under `tmp/class-detail-redesign/`. Before/after fixtures use equivalent class data and a 1440×1000 desktop viewport. Future session dates in fixtures exercise upcoming-session behavior; they are test data only. Screenshots were opened and visually inspected for actual hierarchy, empty-state size, table readability, action placement and mobile layout.

| View | Center Manager | Admin Staff |
|---|---|---|
| Overview | [Screenshot](../tmp/class-detail-redesign/after/center-manager-overview-1440.png) | [Screenshot](../tmp/class-detail-redesign/after/admin-staff-overview-1440.png) |
| People | [Screenshot](../tmp/class-detail-redesign/after/center-manager-people-1440.png) | [Screenshot](../tmp/class-detail-redesign/after/admin-staff-people-1440.png) |
| Students | [Screenshot](../tmp/class-detail-redesign/after/center-manager-students-1440.png) | [Screenshot](../tmp/class-detail-redesign/after/admin-staff-students-1440.png) |
| Schedule | [Screenshot](../tmp/class-detail-redesign/after/center-manager-schedule-1440.png) | [Screenshot](../tmp/class-detail-redesign/after/admin-staff-schedule-1440.png) |
| Empty staffing | [Screenshot](../tmp/class-detail-redesign/after/center-manager-empty-people-1440.png) | [Screenshot](../tmp/class-detail-redesign/after/admin-staff-empty-people-1440.png) |
| Empty students | [Screenshot](../tmp/class-detail-redesign/after/center-manager-empty-students-1440.png) | [Screenshot](../tmp/class-detail-redesign/after/admin-staff-empty-students-1440.png) |
| Empty schedule | [Screenshot](../tmp/class-detail-redesign/after/center-manager-empty-schedule-1440.png) | [Screenshot](../tmp/class-detail-redesign/after/admin-staff-empty-schedule-1440.png) |

Before: [Overview](../tmp/class-detail-redesign/before/center-manager-overview-1440.png), [old Subjects tab](../tmp/class-detail-redesign/before/center-manager-subjects-1440.png), [old Students](../tmp/class-detail-redesign/before/center-manager-students-1440.png), [old Schedule](../tmp/class-detail-redesign/before/center-manager-schedule-1440.png).

Responsive: [Overview 390px](../tmp/class-detail-redesign/after/overview-390.png), [People 390px](../tmp/class-detail-redesign/after/people-390.png), [Students 390px](../tmp/class-detail-redesign/after/students-390.png), [Schedule 390px](../tmp/class-detail-redesign/after/schedule-390.png), [Overview 768px](../tmp/class-detail-redesign/after/overview-768.png). Additional empty Overview, tablet-tab, scoped error and existing schedule-dialog captures are in the same `after/` folder.

## Validation

| Check | Result |
|---|---|
| Lint | PASS, exit 0; existing warnings remain |
| TypeScript typecheck | PASS, exit 0 |
| Production build | PASS, exit 0; existing bundle-size warning |
| KAN-94/KAN-120 integrity units | PASS 24/24 |
| Full unit suite | 226 total; 185 passed; exact same 41 baseline failures |
| New Class Detail acceptance | PASS 9 scenario groups, both roles, all tabs, capability gates and existing commands |
| KAN-120 semantic browser | PASS 115 groups |
| KAN-120 aggregation browser | PASS 36 snapshots / 44 state and geometry inspections |
| KAN-120 consistency and legacy browser | PASS 135 focused entries / 76 route declarations |
| KAN-94 business-action browser | PASS 7 fixture groups |
| git diff --check | PASS, exit 0 |

All final browser suites record zero uncaught exceptions and interception errors. The Class Detail acceptance suite records zero console-error calls and three explicitly simulated existing commands (assign, unassign, edit). The KAN-94 action suite records 13 intercepted command assertions. Presentation regressions record no writes. All browser requests are intercepted; no live Backend/database command is issued. Existing semantic/consistency handled diagnostic logs are retained. Detailed results, checks and the exact baseline comparison are under `tmp/class-detail-redesign/`. Final browser tests use the immutable `production-final-v2/` build.


The exact baseline comparison uses failing test name plus file path, not failure count alone. Baseline is the accepted KAN-120 commit's recorded unit run: 226 tests, 185 passes, 41 failures. No unrelated failures were repaired or suppressed.

Console review found 40 handled semantic-suite diagnostics versus 39 in the preceding baseline: the difference is one additional occurrence of the existing controlled HTTP 500 Teacher attendance diagnostic. There are no new diagnostic categories (`console-review.json`). Consistency retains 17 handled diagnostics; the new Class Detail acceptance and aggregation suites record zero console-error calls.

The new fixture browser suite checks both roles, class membership isolation, real count semantics, all four tabs, search/clear, populated/empty responses, independent staff/student failures and recovery, primary failure/retry, optional capability failure/retry, read-only/ineligible schedule gates, existing schedule-dialog opening, existing confirmed teacher assign/unassign and class edit, selected-tab retention, six widths and keyboard focus. Only explicitly invoked class/staff commands are simulated; no live commands are sent.

Existing regression selectors were updated from Subjects to People, and from Assign teacher to the approved Assign Teacher label. The old multi-subject placeholder assertion now checks that Enrolled Subjects is absent. No unrelated assertions were weakened. The older `classManagement.browser.mjs` and `classStaff.browser.mjs` still contain pre-existing Vietnamese copy/alert expectations; they are not claimed as passing comprehensive suites. Their affected tab selectors were kept current; the new browser suite provides current class-detail flow coverage.

## Changed files

- `Capstone2/frontend/src/GUIs/pages/admin/shared/ClassDetailsPage.tsx`
- `Capstone2/frontend/src/GUIs/components/management/classes/ClassStaffAssignments.tsx`
- `Capstone2/frontend/src/GUIs/components/management/classes/ClassDetailEditor.tsx`
- `Capstone2/frontend/src/assets/css/management-class-detail.css`
- `Capstone2/frontend/tests/classDetailsRedesign.browser.mjs`
- `Capstone2/frontend/tests/classManagement.browser.mjs`
- `Capstone2/frontend/tests/classStaff.browser.mjs`
- `Capstone2/frontend/tests/dataStateAggregation.browser.mjs`
- `Capstone2/frontend/tests/dataStateConsistency.browser.mjs`
- `docs/EDUTRACK_KAN108_RESULT.md`

## Limitations and delivery

Browser results use intercepted fixtures and Chromium; live Backend integration and other browsers are not verified. External CDN fonts/icons are blocked in the isolated harness, so some existing navigation glyphs are absent in screenshots; class-detail SVG icons render locally. Existing unit failures and lint/build warnings remain baseline limitations.

Enrollment intentionally uses the supported Student Management flow. Student-specific grade/contact/profile information is not fabricated. The existing schedule dialog owns weekly-template/monthly-generation behavior, and its command policies remain unchanged.

## Business Logic & Functional Audit — 2026-11-29

### Executive summary and audit boundary

This is the requested audit of the uncommitted redesign, not authorization to change business rules. **The Subject options are real API records, not frontend fallback data.** Their four observed names/codes match the repository's database seed catalogue. The principal risks are unrestricted class reclassification after dependent history exists, a class-update API without a lifecycle transition policy, and inconsistent downstream treatment of class status. Direct multi-student enrollment is feasible but the existing request is atomic only for **one student and several classes**, not several students. Schedule ownership Option C is feasible after contextual navigation is added; its existing delete and reschedule semantics need explicit review before describing them as safe cancellation/lifecycle operations.

No Frontend, Backend, schema, migration, configuration or business records were modified in this audit. No writes were sent to an API. The only documentation change is this existing consolidated report. No stage, commit, push, fetch, merge or PR was performed.

Audit snapshot: branch **Duy**, HEAD **d743a7b1d94285d7abb947173f6ea42baca58b82**, zero staged files; six modified tracked frontend files and four untracked KAN-108 files including this report. The complete ten-path inventory is the preceding Changed files section. Existing work was preserved. Investigation artifacts are under `tmp/kan108/audit/`, including the extracted Capstone I text and inspected Figure 5. Application hashes are checked at audit delivery.

Evidence is source-verified unless explicitly labeled live. A safe unauthenticated `GET http://localhost:5036/api/classes` returned **HTTP 401**: a local Backend is reachable, but this does not verify its deployed source version, authenticated business responses, schema or records. No valid authenticated session/database connection was established for this audit. No login, token fabrication, seeding, migration, database reset or test record creation was attempted. Teaching attendance GETs were deliberately not used for live inspection because source inspection revealed a possible write-on-read path (F12).

### Evidence index and architecture

Paths below are relative to the repository. `FE` means `Capstone2/frontend/src/`; `BE` means `Capstone2/backend/`. Line anchors identify this working-tree snapshot. Finding references such as E3 refer to these concrete files, not external assumptions.

| Evidence | Files and relevant anchors | What was verified |
|---|---|---|
| E1 | `FE/GUIs/pages/admin/shared/ClassDetailsPage.tsx:20,37,41,65,79,96,102,125`; `FE/GUIs/hooks/useClassManagement.ts:16`; `FE/api/classManagementApi.ts` | Shared role component, class-first load followed by independent relation reads, active metrics/previews, edit dialog, roster navigation and shared schedule dialog |
| E2 | `FE/GUIs/components/management/classes/ClassDetailEditor.tsx:8`; `ClassFormModal.tsx:28,45,76,106,128,146` in the same directory; `FE/BLL/services/classManagementService.ts:6,28,54,66`; `FE/GUIs/hooks/useReadQuery.ts:4` | Real reference fetches, native select mapping, existing membership validation, status choices, local read state and refresh behavior |
| E3 | `FE/GUIs/pages/admin/CenterManager/CenterManagerSubjectPage.tsx:10`; `CenterManagerGradePage.tsx:13,33`; `FE/DAL/subjectDAL.ts:18`; `FE/DAL/managementDAL.ts:108`; `FE/api/managementApi.ts:254`; `FE/api/gradeApi.ts:23`; `FE/api/gradeManagementApi.ts`; `BE/Controllers/Queries/SubjectsController.cs:38,67,91,120,149`; `GradesController.cs:24,37,45,53,61` | Subject and Grade management read/create/update/status/delete routes and frontend sources |
| E4 | `BE/Services/Management/Implementation/ManagementClassService.cs:24,48,94`; `BE/Services/Management/ClassValidation.cs:11`; `BE/Models/DTOs/Management/UpdateClassDto.cs:12`; `BE/Repositories/Implementation/ClassRepository.cs:20,30,39,53`; `BE/Repositories/ClassDeletionPolicy.cs:7` | Class existence checks, unrestricted field assignment, status validation asymmetry, relation-inclusive reads, guarded class deletion |
| E5 | `BE/Services/Management/Implementation/ManagementSubjectService.cs:21,34,54`; `BE/Repositories/Implementation/SubjectRepository.cs:46`; `GradeRepository.cs:33,47,64,80` in the same repository directory; `BE/Models/EF/DbSeeder.cs:280` | Catalogue seeds, rename/deactivate behavior and delete guards |
| E6 | `FE/GUIs/components/management/AddStudentModal.tsx:156`; `StudentCenterClassesSection.tsx:30,59,77,90,94,107`; `StudentEnrollmentSection.tsx`; `StudentGradeSelect.tsx:16` in that directory; `FE/GUIs/pages/admin/shared/StudentManagementPage.tsx:988`; `FE/api/studentEnrollmentApi.ts:50`; `FE/BLL/services/studentEnrollmentService.ts:3`; `studentCenterEnrollmentService.ts` in the same services directory | Existing student creation/profile enrollment, eligibility, history, independent mutations, confirmation and response verification |
| E7 | `BE/Controllers/Queries/UsersController.cs:124,240,245`; `BE/Models/DTOs/Management/ManageStudentEnrollmentDto.cs:5`; `BE/Services/Implementation/StudentClassService.cs:27`; `BE/Repositories/Implementation/StudentClassRepository.cs:40,45,77`; `BE/Services/Management/StudentEnrollmentPolicy.cs:23` | Actual enrollment contract, serializable transaction, role/grade/status eligibility, idempotency, drop history |
| E8 | `FE/GUIs/pages/admin/shared/ManagementSchedulePage.tsx:14,39,54`; `FE/GUIs/components/shared/schedule/ScheduleWorkspace.tsx:52,185,307`; `ScheduleManagement.tsx:91,337,606`; `ScheduleSessionDetail.tsx:21,79,98` in the same component directory; `FE/routes/centerManager.routes.tsx:27,58`; `adminStaff.routes.tsx:25,44` in the same routes directory | Role routes, local class selection without query parsing, shared recurring/month dialog, direct create/edit/delete controls |
| E9 | `BE/Controllers/Schedule/ScheduleController.cs:22,88,93,99,105,111,117,123,129,135,145,164`; `BE/Services/Schedule/ScheduleManagementService.cs:16,37,51,128,208,215,286,329,365,418,458`; `ScheduleManagementPolicy.cs:32`; `ScheduleTimeline.cs:20` in the same services directory | Schedule authorization, class eligibility, recurring/versioned writes, conflicts, preview/confirm, direct mutation exceptions |
| E10 | `BE/Models/Entities/Class.cs:20,24,45`; `StudentClass.cs:16`; `TeacherClass.cs`; `TaClass.cs`; `Subject.cs`; `Grade.cs`; `User.cs`; `ClassSchedule.cs`; `ClassScheduleVersion.cs`; `ClassSession.cs`; `TuitionInvoice.cs`; `Payment.cs` in the same entity directory; `BE/Models/EF/EduTrackDbContext.cs:70,84,186,193,198,206,210,225,240,256,317`; `EduTrackRuntimeDbContext.cs:14`; `BE/Migrations/EduTrackDbContextModelSnapshot.cs:322,1620` | Current model nullability, keys, delete behaviors, runtime/Contract schedule distinction |
| E11 | `BE/Services/Management/TuitionGenerationPolicy.cs:14`; `TuitionPolicy.cs:15` in the same directory; `BE/Services/Management/Implementation/TuitionGenerationService.cs:92,98,101,112`; `ManagementClassStaffService.cs:26,40,59,75` in the same implementation directory | Monthly tuition eligibility, saved invoice preservation, active staff/role validation and assignment reactivation |
| E12 | `BE/Helpers/Auth/JwtAuthHelper.cs:24`; `BE/Controllers/Queries/ClassesController.cs:21,53,64,80,104,151,156,161,166,186`; `UsersController.cs:24,240,245` in the same controllers directory; `BE/Program.cs:108` | JWT role sets and actual controller enforcement |
| E13 | `BE/Services/Teaching/Implementation/TeachingAttendanceService.cs:23,33,195,316`; `TeachingAssignmentService.cs:258,414` in the same directory; `BE/Controllers/Teaching/TeachingAttendanceController.cs:100`; `BE/Services/Implementation/ClassScheduleService.cs:24`; `BE/Repositories/Implementation/ClassScheduleRepository.cs:18` | Downstream access is not a class-lifecycle engine; attendance GET generation path; compatibility weekly reads use Versions |

The shared details component is mounted for both management routes. It fetches the primary Class DTO, then independently fetches students, teachers, assistants, weekly schedules and sessions. Relation endpoints return lists which are filtered by class ID on the client; these are not a transactional class snapshot. Class overview failure blocks the page; independent relation failures remain scoped. An optional capabilities read gates scheduling actions; it does not turn a failed request into zero counts. Edit mounts the existing ClassFormModal with freshly fetched references and latest class data. Staff assignment uses the existing component and services. Overview previews and full tabs intentionally share the same loaded records.

Reviewed previous reports: `EDUTRACK_CLASS_MANAGEMENT_TASK01.md`, `EDUTRACK_GRADE_CLASSIFICATION_TASK02.md`, `EDUTRACK_GRADE_MANAGEMENT_TASK02_1.md`, `EDUTRACK_TASK03_STUDENT_ENROLLMENT.md`, `EDUTRACK_TASK03_STUDENT_GRADE_DECISION.md`, schedule Phase 1/2/3 and legacy compatibility reports, `EDUTRACK_KAN94_MOCK_DATA_AUDIT.md`, `EDUTRACK_KAN103_RESULT.md`, and `EDUTRACK_KAN120_RESULT.md`. Earlier claims such as “no Grade CRUD” are historical and superseded by later implementation. The established Student Grade decision explicitly makes profile Grade independent of existing enrollment history; the proposed Class Grade policy below must not silently reverse that decision.

Capstone I comparison: the report DOCX `CSW480_EDUTRACK A SMART LEARNING CENTER MANAGEMENT SYSTEM_Huynh Khanh Duy_ Au Duong Tai_ Hoang Quoc Viet_ Ung Van Giau.docx`, **Figure 5 and Tables 11–15**, was extracted and Figure 5 visually inspected. It shows one Subject per Class, Teacher/TA/Student junctions, and no Class Grade or Student Grade relationship. Its Classes table describes active/inactive, nullable start date and monthly VND tuition. Current Capstone II adds nullable legacy Class Grade, profile Grade, upcoming/completed UI values, required StartDate and versioned schedules. `docs/EduTrack_Database_ERD_Visual.md` and `Capstone2/db/first_script.sql:145` are older references, not proof of current live DDL. In particular the original SQL class status is an active/inactive ENUM, while the EF snapshot is varchar(20). Do not assume all four statuses are supported by a deployed old schema without a read-only schema check.

### Audit 01 — Subject and Grade references

| Item | Current data source | Backend validation | Issue found | Recommended action |
|---|---|---|---|---|
| Add Class Subject | `useClassManagement` → subjectDAL → subjectApi → GET `/api/subjects` → SubjectRepository → `subjects` | Positive ID and existence; FK | All returned statuses offered; no dependency issue for a new class | Keep real source; approve active-only selection policy (F02) |
| Edit Class Subject | ClassDetailEditor uses the same DAL/API; shared ClassFormModal maps name + code | Same existence check on PUT `/api/classes/{id}` | No check for inactive reference or dependent class history | Preserve current inactive reference for display; prohibit new inactive selection after policy approval; guard reclassification (F03) |
| Class Details Subject | GET `/api/classes/{id}` → ClassRepository includes Subject → DTO subjectName/subjectCode | Required `subject_id` relationship | Open page holds a read snapshot; not live-synchronized to catalogue renames | Refetch on explicit refresh/re-entry; no hardcoded names |
| Add Class Grade | `gradeApi.getAll()` → GET `/api/grades` → GradeRepository → `grades` | Required existing positive grade for new Class | All returned statuses offered | Same active-only new-selection decision |
| Edit Class Grade | Fresh gradeApi fetch → same shared form | Existing classified class cannot clear Grade; legacy unclassified may remain null | Reclassification allowed even with history; no active catalogue check | Preserve null legacy history; approve correction policy rather than auto-migrating |

Subject Management writes through managementDAL/managementApi to POST/PUT `/api/subjects`, with PATCH `/{id}/status` and DELETE `/{id}`. Grade Management uses gradeManagementApi and analogous `/api/grades` routes. Those management services/repositories operate on the same tables that feed both Class forms. There is no separate class subject catalogue. The observed Mathematics/MATH, Physics/PHYS, Chemistry/CHEM and English Language/ENG are in **DbSeeder.cs:280–283** and the original SQL seed; the form does not recreate them on request failure (E2–E5). This establishes a source explanation, not proof of the current database's rows.

New or renamed entries appear after the reference fetch runs again. Edit Class Details remounts its editor when reopened, fetching references again. Add Class uses page-owned queries, so merely reopening its form on the same mounted page does not guarantee catalogue refresh. `useReadQuery` retains local component state; no frontend shared persistent catalogue cache was found, and there is no automatic cross-tab invalidation/polling. An already open details DTO may retain an old name until refetched. Server-side Class reads join current names, so a rename affects subsequent reads of historical records too; names are not immutable history snapshots (F01).

Both Subjects and Grades support active/inactive. No separate archived catalogue status was found. Deactivation does not detach existing Classes. Subject deletion checks linked Classes, but EF's Subject→Class FK is configured Cascade, making the service check an important protection with a potential concurrent insert/delete gap (F10). Grade deletion checks every linked Class and profile User and has a Restrict FK; eligibility/specialty junctions may cascade when otherwise unreferenced Grade/Subject records are deleted. Neither Class form filters inactive choices and Class save validates existence, not active status (F02).

#### Reclassification consequences — actual behavior versus proposed policy

PUT Class assigns new SubjectId/GradeId without loading the following dependent records (E4). Valid FK targets therefore do **not** guarantee a safe academic change. No automatic dependent migration, reassignment, tuition adjustment or notification is made.

| Existing dependency | Actual consequence of changing Subject/Grade | Proposed treatment for review |
|---|---|---|
| StudentClass | Same student/class IDs and status remain; saved Grade may differ from Class Grade; later new enrollment uses the new Grade | Preserve historic enrollment; disallow ordinary reclassification once any enrollment history exists |
| TeacherClass / TaClass | Assignments remain active; no specialization/Grade reconciliation | Treat assignment history as a lock condition; exceptional correction must review staff eligibility |
| ClassSchedule / versions | Same class/template IDs and times remain | Preserve schedule history; do not relabel an operating class silently |
| ClassSession | Same planned/actual occurrence and status remain | Require explicit correction workflow once sessions exist |
| Attendance | Still linked via session; later joined class metadata can show the changed academic context | Retain immutable academic meaning; no attendance rewrite |
| Assignment / content unit | Same class and submissions remain; class metadata now points to another Subject | Block ordinary Subject changes with learning content present |
| AiEvaluation / submissions / progress notes | Evaluation content is not regenerated; associated class may be presented under new metadata | Protect historical interpretation; do not regenerate grades/evaluations |
| TuitionInvoice | Saved amount/status unchanged; joined Class Grade/name/Subject presentation can change; future grouping/eligibility uses changed metadata | Preserve invoices and current tuition policy; review future billing effect separately |
| Payment | Remains linked to original invoice; no refund/reversal | No payment mutation from class editing |

**Proposed rule, not implemented:** allow ordinary Subject/Grade correction only before retained business relationships exist, recheck atomically on the server, and allow current legacy unclassified Classes to remain unclassified. A one-time Grade classification of a legacy class with history needs a separately approved audited correction path; do not guess from its name or enrollments. For an operating class whose curriculum truly changes, create a new Class and use explicitly approved enrollment/transfer handling rather than rewriting history. Decide the dependency lock set and exception authority before adding UI restrictions (D02).

### Audit 02 — current Class Status lifecycle

Current UI constants are **active, upcoming, completed, inactive**. Create allows only Active/Upcoming, defaults to Active, and uses date suggestion/validation rather than automatic activation. Class.Status is a required string with entity default active. Update validates nonempty length ≤20, **not a whitelist or transition graph**, and normalizes to lowercase. Existing unknown status is preserved as a select option. There is no separate class lifecycle endpoint in the inspected controllers. No hosted job, timer or scheduled service implementing Class status advancement was found. Reaching Expected End Date alone does not update status or enrollments. Live distinct status values and database events/triggers remain unverified.

Upcoming currently means an explicit operational value eligible for enrollment and new scheduling, not necessarily “start date is in the future.” Active has the same eligibility. Inactive disallows those new operations and monthly invoice generation under the inspected policy, but is not defined consistently as suspend/cancel/archive. Completed disallows new enrollment and scheduling creation but can still qualify for historical monthly billing with full-period evidence/end date. Neither value automatically changes existing resources. Completed can currently be reopened through Edit, and even arbitrary nonempty ≤20-character values can be submitted directly to the update API if the deployed schema accepts them (E2/E4/E9/E11).

#### Current implementation transition matrix

“Yes” below means permitted by the inspected update service, subject to ordinary field validation, authorization and deployed DB constraints; not a live write test. FE offers all four targets for every existing status. Side effect **S** means only the Class fields are saved; no dependent lifecycle cascade.

| Current status | Target status | Currently allowed | Frontend restriction | Backend restriction | Side effects |
|---|---|---|---|---|---|
| Upcoming | Upcoming | Yes | None | No transition guard | S |
| Upcoming | Active | Yes | None | No transition guard | S |
| Upcoming | Inactive | Yes | None | No transition guard | S |
| Upcoming | Completed | Yes | None | No transition guard | S |
| Active | Upcoming | Yes | None | No transition guard | S |
| Active | Active | Yes | None | No transition guard | S |
| Active | Inactive | Yes | None | No transition guard | S |
| Active | Completed | Yes | None | No transition guard | S |
| Inactive | Upcoming | Yes | None | No transition guard | S |
| Inactive | Active | Yes | None | No transition guard | S |
| Inactive | Inactive | Yes | None | No transition guard | S |
| Inactive | Completed | Yes | None | No transition guard | S |
| Completed | Upcoming | Yes | None | No transition guard | S |
| Completed | Active | Yes | None | No transition guard | S |
| Completed | Inactive | Yes | None | No transition guard | S |
| Completed | Completed | Yes | None | No transition guard | S |

Create has a distinct restriction: only Active/Upcoming. An invalid update value is not rendered as a sanctioned fifth status by this report; it is a validation gap (F04).

| Downstream resource | Actual effect of status-only Class update |
|---|---|
| Existing enrollment | No change to active/completed/dropped, dates or history |
| New enrollment | New rows allowed only when Class active/upcoming; an existing active duplicate is an idempotent success, not re-enrollment |
| Teacher/TA assignments | Existing assignment stays; assign service checks active account and role but **not Class status**; reactivates an inactive assignment row and resets AssignedAt |
| Recurring weekly templates | Stored versions persist; new configuration requires active/upcoming and valid date range; previously generated sessions are not rewritten |
| New/monthly sessions | Creation/generation uses active/upcoming; dates/occurrences/conflicts are checked |
| Existing future sessions | Persist unchanged; direct update/delete does not call RequireClass/ValidClass, so an API caller can still act on inactive/completed Classes if session-level guards pass |
| Completed sessions / attendance | No Class-update cascade; direct reschedule/delete refuses completed sessions or any attendance; teaching access is based on assignment/session rules, not a universal Class-status lock |
| Assignments / evaluations | Records remain; inspected assignment service authorizes active staff assignment, without a Class lifecycle guard; existing access does not become universally read-only |
| Tuition generation | Active/upcoming/completed may qualify; inactive does not. Completed needs EndDate. Full-month enrollment/Class coverage rules still apply |
| Outstanding tuition / payments | Saved amounts, invoice status and payment records are not changed or cancelled; ordinary tuition/payment policy remains authoritative |
| Historical records | Remain stored, with current Class metadata on joined reads; no archive/reopen audit event is generated by Class update |

#### Recommended transition matrix — proposal requiring D03–D05 approval

Use contextual actions instead of an unrestricted status dropdown; Backend must enforce the same graph against current data. No new statuses are proposed for immediate implementation. All “No” transitions remain available only through a separately approved exceptional correction process, not ordinary Edit.

| Current status | Target status | Recommended allowed | Preconditions | Required confirmation | Reason |
|---|---|---|---|---|---|
| Upcoming | Upcoming | No transition needed | Ordinary metadata validation | Normal save | Idempotent state |
| Upcoming | Active | Yes | Valid references/dates; review staffing/schedule readiness; decide early activation policy | Activate Class | Start operation explicitly |
| Upcoming | Inactive | Decision needed | Cancellation must have defined enrollment/session/fee consequences | Reason and impact review | Do not call pre-start cancellation “temporary suspension” silently |
| Upcoming | Completed | No | Exceptional correction only | Separate approval | Avoid inventing a completed teaching history |
| Active | Upcoming | No | Exceptional correction only | Separate approval | No ordinary rewind |
| Active | Active | No transition needed | Ordinary metadata validation | Normal save | Idempotent state |
| Active | Inactive | Yes, if suspension is approved meaning | Review future sessions and invoice eligibility; no silent deletion or fee waiver | Suspend + reason + impact summary | Temporary pause must be explicit |
| Active | Completed | Yes | Explicit effective end date; reconcile future sessions, outstanding teaching tasks and billing | Complete + impact summary | Preserve historical academic/financial records |
| Inactive | Upcoming | No | Exceptional correction only | Separate approval | Avoid ambiguous state reset |
| Inactive | Active | Yes, if temporary suspension | Recheck schedule conflicts/dates, staffing, eligibility and billing impact | Reactivate + impact review | Current class context may have changed |
| Inactive | Inactive | No transition needed | Ordinary metadata validation | Normal save | Idempotent state |
| Inactive | Completed | Decision needed | Approve direct completion from suspension or require reactivation first | Complete + reason | Candidate model does not define this edge |
| Completed | Upcoming | No | Approved exceptional correction only | Separate approval | Historical state normally terminal |
| Completed | Active | No ordinary reopen | Separate permission, reason, conflict/history review if reopening is later approved | Exceptional reopening approval | Prevent uncontrolled reopening |
| Completed | Inactive | No | Archive should be a separate visibility decision | Separate approval | Do not conflate completed with suspended |
| Completed | Completed | No transition needed | Preserve history | Normal permitted metadata save | Idempotent state |

Dates should inform warnings and transition preconditions, not silently drive a new job. Decide cancellation versus suspension semantics and archival visibility before adding statuses/schema. Existing unpaid invoices must remain payable after completion/suspension; this must not imply fee forgiveness. Recommended lifecycle work needs Frontend actions plus Backend whitelist/graph, atomic dependency checks and conflict responses. Persisted reason/effective-date/actor history would require an approved audit persistence design, potentially a database migration; a dropdown-only change is insufficient.

### Audit 03 — direct student enrollment feasibility

Current workflows: AddStudentModal reuses StudentEnrollmentSection for an atomic new User + role + optional classes creation; existing StudentManagement profile edit embeds StudentCenterClassesSection for independently saved enrollment/drop operations. The current Class Details link simply goes to `/{role}/students`, without class preselection. No reusable existing “many students into this class” modal was found. Reuse the API/policy/response verification and shared modal styling, not the new-student creation command.

Actual contract: **POST `/api/users/{studentId}/enrollments`**, body `{ gradeId, classIds: [classId, ...] }`; response is the student's confirmed enrollment history list. It accepts one Student ID and multiple Class IDs. StudentClassRepository uses one serializable transaction, distinct IDs and a unique Student/Class index. It validates student role, saved profile Grade matching the request, same-Grade eligible Classes for **new** rows, and active/upcoming Class status. It does **not** check the student's account Status. No capacity/quota rule is enforced in this path. Existing active duplicates are idempotent; any requested historical dropped/completed/nonactive row causes rejection, not reactivation. An uncertain network response must be reconciled before retrying, using confirmed reads/response validation (E6/E7).

Drop is **PATCH `/api/users/{studentId}/enrollments/{enrollmentId}/drop`**, optional reason ≤500 characters. It checks student ownership and active enrollment, sets dropped/timestamp/reason, and retains the first timestamp/reason on repeated drop. It does not hard-delete, require an absence of attendance/assignments/invoices/payments, cancel sessions, refund payments or cancel existing debt. Completed enrollment cannot be dropped through that endpoint. Current Class Details has no drop control; the profile flow does.

| Capability | Existing support | Relevant API/component | Limitation | Recommendation |
|---|---|---|---|---|
| Student search | User list exposes name/code, roles, Grade, status; existing roster search is local | GET `/api/users`; userApi; current Students tab | No class-eligible paginated student search endpoint; all-users read is broader than a picker | Reuse authorized read for bounded initial UI or approve a scoped paginated candidates endpoint for scale |
| Eligibility filtering | Profile Grade, role, Class Grade/status, relationship history | StudentEnrollmentPolicy; existing StudentClass records | Inactive Student not rejected server-side; stale client eligibility possible | Exclude any existing class history; show reasons; approve active-account guard and revalidate in Backend |
| Single enrollment | Yes, one Student plus class list | studentEnrollmentApi.add | Request Grade must be the saved profile Grade | Reuse existing function with `[currentClassId]`; no profile mutation |
| Bulk enrollment | No cross-student bulk contract | Same per-student endpoint | Separate requests can partially succeed; no all-student rollback | Decide D07 semantics before implementation |
| Duplicate prevention | Unique pair + transactional/idempotent active duplicate handling | StudentClassRepository; EF unique index | Historical row blocks rejoin; no second attendance period schema | Preserve; separate rejoin/transfer policy if needed |
| Enrollment removal | Soft drop with timestamp/reason | studentEnrollmentApi.drop | No Class Details UI; no tuition reversal | Keep history and debt; optional shared drop action after scope approval |
| Tuition integration | Enrollment only, no invoice/payment creation | TuitionGenerationPolicy | Midmonth requires separate agreement, not automatic proration | Display policy accurately; no inferred fee/waiver or automatic invoice |
| Class Details refresh | Existing independent relation retry and derived previews/count | retryRelation('students') | Successful enrollment may precede a failed roster refresh | Report command success separately from stale display; show scoped refresh error and Retry |

Midmonth policy is **monthly-fixed-v1**: monthly auto-generation requires enrollment by the period start, Class full-period coverage and valid status/amount. Joining midmonth is excluded from that month's automatic charge, calls for a separately documented fee agreement, and is not automatically prorated, declared free, or carried into the next invoice. Next full eligible month is evaluated normally. Existing invoices/payment history are preserved. Grade equality is a new-enrollment rule, not permission to rewrite historic enrollment when a student's profile Grade advances.

Recommended modal: KAN-103 large modal, class name, display identifier (`#CLS{id}` is generated display text, not a stored class-code field), stored Grade name and Subject, search by name/code, eligible checkboxes, selected count, explicit Cancel and Enroll Students. Use real users/history and explicit loading, no-candidate empty, search-no-match and error states. Preserve selections on error, disable concurrent submissions synchronously, retain focus/keyboard interaction and pending-close protection. Use KAN-120 scoped states and genuine 401/403 recovery; successful empty is not a failed read. Only show success after validated Backend confirmation; refresh roster/metrics/previews on the same page. Failed refresh must not be presented as enrollment failure or silently invite duplicate writes.

| Approach | Atomicity / failure behavior | Benefits | Risks / scope |
|---|---|---|---|
| Reuse existing endpoint per selected student | One atomic transaction each; multiple students can partially succeed | Smallest integration; existing duplicate/grade/drop protections | Needs bounded concurrency, per-student confirmed/failed/unknown results and retry only unresolved students; never use all-or-nothing success copy |
| Proper class bulk endpoint (proposed, no current route) | Can validate all IDs and enroll in one transaction; must define all-or-none versus explicit per-item outcomes | Central eligibility, bounded payload, fewer round trips, clear concurrency semantics | Backend API extension and tests; approve payload limits, idempotency, lock ordering, stale Grade checks and atomicity; no business records written by this audit |

Recommendation: approve a proper atomic class-oriented bulk command if “enroll selected students” is expected to succeed as one operation; otherwise explicitly approve partial results for reuse. Do not implement request fan-out while promising atomicity. Account-status restrictions require a separate approval (D06); frontend filtering alone cannot close the current Backend gap.

### Audit 04 — scheduling responsibility

Class Details opens the **same** ScheduleManagement component used by ScheduleWorkspace; this is duplicated entry-point responsibility, not a second recurring/monthly algorithm. Both “Set Weekly Schedule” and “Create Sessions” open that dialog with initialClassId; activeTab defaults to **templates**, so Create Sessions is imprecisely labeled (F07). Weekly reads are compatibility DTOs, but ClassScheduleService explicitly maps **Versions at ListingDate** (today, or future Class start), not the stale legacy root slot; do not report a fabricated version-read defect. Class Details does not expose version history/effective-date selection in its weekly cards.

| Schedule operation | Class Details support | Schedule Management support | Shared implementation | Recommended owner |
|---|---|---|---|---|
| View weekly schedule | Read-only compatibility/version-at-listing-date cards | Recurring timeline/version controls in management dialog | Backend ScheduleTimeline/Versions | Details summary; central workspace full timeline |
| View created sessions | Class-filtered table/previews | Selected-Class calendar/list and session details | Same class_sessions data; different read DTOs | Both, scoped to context |
| Configure recurring schedule | Shared modal | Shared modal | ScheduleManagement; templates preview/confirm | Central workspace |
| Generate monthly sessions | Shared modal, initially templates tab | Same dialog, monthly tab | sessions preview/confirm | Central workspace |
| Create individual session | No direct form on Details | Yes, selected-Class ScheduleWorkspace form | createSessionDirect | Central workspace |
| Edit/reschedule session | No direct form on Details | Session detail form | updateSessionDirect | Central workspace |
| Cancel session | No direct control | UI offers **Delete**, not durable soft cancellation | deleteSessionDirect physically removes eligible session | Central workspace, with accurately approved semantics |
| Validate conflicts | Shared modal requests | Existing create/edit/template/generation requests | Backend ResourceConflict and operation-specific checks | Backend authority; central UI communicates results |

Actual endpoints under `/api/schedule/management`: GET capabilities/templates; POST templates/preview and templates/confirm; POST sessions/preview and sessions/confirm; POST sessions/direct; PUT sessions/{id}; DELETE sessions/{id}. Weekly configuration/generation previews include date/overlap checks, Class/room/active Teacher/TA conflicts and stale fingerprint verification at confirmation; writes use ScheduleWriteTransaction. The unique occurrence-per-template/week constraint prevents duplicate generated occurrences. A room is free text with case-insensitive comparison, not a normalized room capacity model. No student timetable-conflict/capacity validation was found in these paths. Conflict checks are not identical across all operations.

**Important exceptions (F08/F09):** direct session Update checks other noncancelled sessions on the target date, but does not run RequireClass/ValidClass or the full recurring-template conflict path. It extends Class StartDate/EndDate when moved outside the existing range, sets the session to scheduled, and sends change notifications. Direct Delete checks attendance/completed locks, then removes the session and associated ScheduleChangeRequestDetails and their ApprovalRequest headers; it is not setting status cancelled. Both require an active management actor but do not enforce active/upcoming Class status. The existence of a cancelled session status elsewhere does not make this delete action soft cancellation. These are existing behaviors, not changes introduced by the Class Details redesign.

ManagementSchedulePage is a class selection workspace with a quick class switch and a selected-class calendar. It is not currently a unified simultaneous cross-class calendar, though it lists eligible classes for navigation and Backend conflicts check across classes. Capabilities excludes ineligible inactive/completed Classes, so this page does not offer a full historical-class browser. Read-only Class Details still provides stored sessions for those Classes. Option C should not hide that history or silently expand mutation permissions.

| Option | UX / business ownership | Reuse / API / conflicts / permissions | Maintenance / functionality risk / complexity |
|---|---|---|---|
| A: write from both | Convenient local actions but split ownership and misleading duplicate CTA labels | Already shared dialog/API; no new rights needed; existing validation gaps remain | Lowest initial change, ongoing two-entry QA/navigation work; retain full central operations |
| B: Details primary | Class context convenient; weak central planning responsibility | Would need to move/expose direct create/edit/delete controls now only in ScheduleWorkspace | Highest restructuring risk; easy to lose conflict/recovery UX or duplicate forms; not recommended |
| C: central management, Details read-only | Clear owner; short class-context navigation; matches requested direction | Dedicated workspace already exposes every Details write operation and more; reuse existing API/capabilities, preserve role checks | Small Frontend navigation change plus acceptance tests; add context before removing dialog entry points; preferred |

Recommended URLs are supported role routes plus a **new** query contract: `/center-manager/schedule?classId=3` and `/admin-staff/schedule?classId=3`. Currently selectedClassId is local state initialized null; no useSearchParams/query preselection exists. Proposed handling: parse a positive safe integer within backend ID range; wait for authenticated capabilities; select only an ID present in the authorized eligible list; distinguish malformed/missing/ineligible IDs without exposing unavailable class data. Failed capabilities is an error, not confirmation of an invalid Class. Do not silently choose a different Class or submit any writes from a URL. Preserve the selected ID in query state on quick switch and browser back/forward; clear/revalidate on actor change. Revalidate on server for every write. An inactive/completed or otherwise excluded ID should explain read-only/unavailable context and offer the authorized Class Details/list route.

Add a fixed role-safe `Back to Class Details` link for the selected Class, not an arbitrary external return URL. Existing management dialog remains reachable inside ScheduleWorkspace. Optional intent to open a particular tab can be added only after class/capability validation and must never auto-confirm. Verify both roles' routes, invalid/not-found/unauthorized IDs, stale capability recovery, selected-class preservation, and full operation parity before removing Details' local modal controls (D08).

### Role permission matrix — source enforcement, not live authorization acceptance

Both roles use the shared ClassDetailsPage. Equality below is established from backend attributes/services, **not inferred from shared UI**. No reviewed operation has a Center-Manager-only Backend rule. Read routes use authenticated authorization rather than management-only attributes; this audit does not broaden those existing permissions or claim a center/tenant isolation rule that is absent from the inspected Class CRUD service.

| Operation | Center Manager | Admin Staff | Backend enforcement |
|---|---|---|---|
| View Class Details | Yes | Yes | ClassesController [Authorize], GET by ID; both frontend role routes |
| Edit Class | Yes | Yes | PUT Class: RolesManagement; field/reference validation |
| Change Class Status | Yes, current unrestricted edit | Yes, current unrestricted edit | Same PUT; no transition policy |
| Change Subject | Yes | Yes | Same PUT; existing Subject required; no history guard |
| Change Grade | Yes | Yes | Same PUT; existing Grade/legacy-null policy; no history guard |
| Assign Teacher | Yes | Yes | POST classes/{id}/teachers: RolesManagement; active account + teacher role; no Class-status gate |
| Assign TA | Yes | Yes | POST classes/{id}/assistants: RolesManagement; active account + teaching_assistant role |
| Enroll Students | Yes, profile workflow | Yes, profile workflow | UsersController enrollment POST: RolesManagement; policy/transaction |
| Remove Students | Yes, profile soft drop | Yes, profile soft drop | Enrollment PATCH drop: RolesManagement; row/student match and active/drop guards |
| View Schedule | Yes | Yes | Authenticated schedule read; service-selected actor and class scope; compatibility reads authenticated |
| Manage Schedule | Yes, active management actor | Yes, active management actor | Controller RolesManagement on writes; service DB actor/role/status checks and operation-specific class/session guards |

JwtAuthHelper.RolesManagement is explicitly `center_manager,admin_staff`. Schedule additionally uses the existing selected-user/actor contract; this audit does not change or endorse expanding account selection. A proposed stricter lifecycle/correction/reopening permission must be approved rather than automatically giving both roles new authority (D05).

### Database and API integrity

These are model/migration-source facts, **not a SHOW CREATE TABLE result**. Runtime supports legacy Expand schedule rows; design-time Contract mapping is stricter. Never apply a migration merely to make the live schema match this audit.

| Actual entity / table | Keys, required/optional links and delete behavior in current model | Integrity implications |
|---|---|---|
| Subject / `subjects` | SubjectId PK; required code/name, active default status; code uniqueness described by original SQL; check live uniqueness separately | Catalogue identity is ID, not label; Subject→Class model Cascade makes service delete guard important |
| Grade / `grades` | Assigned integer GradeId PK, name/status; new IDs allocated under catalogue lock; no assumed fixed 1–12 restriction | Linked Class/User Grade deletion restricted; name duplicate protection is repository/collation-aware, not a claimed DB unique-name index |
| Class / `classes` | ClassId PK; required SubjectId FK (Cascade); **nullable GradeId FK (Restrict)**; required status string; optional EndDate/Room | Exactly one Subject; exactly one Grade for new API-created Classes, legacy unclassified remains valid. Expected “every Class has Grade” is not a universal DB constraint |
| User / `users` | UserId PK; unique user code/email in EF; optional profile GradeId Restrict; roles via user_roles | Student membership requires role, not a separate student table; role/status eligibility needs service validation |
| StudentClass / `student_classes` | ScId PK; required StudentId/ClassId FKs Cascade; unique (StudentId,ClassId); nullable EnrolledDate, drop timestamp/reason | One row per student/class across all history; prevents a second re-enrollment period; soft drop preserves history |
| TeacherClass / `teacher_classes` | PK TeacherClassId; unique (TeacherId,ClassId); user/class FKs Cascade; status/AssignedAt | Reactivation reuses row and overwrites AssignedAt; not an append-only assignment-period audit |
| TaClass / `ta_classes` | PK TaClassId; unique (TaId,ClassId); user/class FKs Cascade | Same historical-period limitation as TeacherClass |
| ClassSchedule / `class_schedules` | ScheduleId PK, ClassId FK; alternate (ScheduleId,ClassId); root legacy snapshot plus Versions | Read timeline through versions; physical Class deletion must remain guarded |
| ClassScheduleVersion / `class_schedule_versions` | PK version ID; required schedule FK Restrict; unique schedule/effective-from; range/slot checks | Effective-date history must not be overwritten by a simplified Details editor |
| ClassSession / `class_sessions` | SessionId PK, required ClassId; composite schedule/class and version/schedule FKs Restrict; unique schedule/occurrence-week; occurrence/check constraints | Contract requires mapped schedule/version/planned date; runtime makes those three nullable to read Expand legacy rows; live stage unknown |
| Attendance / `attendance` | Session/student unique; required FKs; Session/Student Cascade, recorder Restrict | Attendance guards protect session edits/deletes, not arbitrary Class metadata updates |
| Assignment / `assignments`, Submission / `submissions`, AiEvaluation / `ai_evaluations`, ProgressNote / `progress_notes` | Class/session/student/content/submission relationships; submission unique assignment/student; dependent history linked transitively | Academic context can be relabeled without changing these records; no historic Subject/Grade snapshot on Class |
| TuitionInvoice / `tuition_invoices` | InvoiceId PK, required StudentId/ClassId, month/year, stored amount/due/status; Class relationship cascades in model | Generation reconciles existing invoice keys and flags legacy duplicate keys; do not infer an EF period-key unique constraint which is not configured |
| Payment / `payment` | PaymentId PK; required InvoiceId FK Cascade; optional paid-by/recorded-by SetNull | Keep invoice/payment history; class status/reference changes do not authorize financial reversal |

ClassRepository.Delete is stronger than ordinary FK cascades: it locks the parent row in a serializable transaction and checks **all** retained enrollments, sessions, assignments/content/progress, invoices, approval requests, notifications, staff and weekly schedules, regardless of status. Sessions protect attendance, assignments protect submissions/evaluations and invoices protect payments transitively. This protection is correct and should be preserved. It is not reused by Class Update. Subject deletion has a check but lacks that same parent lock; propose a separately scoped atomic guard/Restrict migration review rather than assuming delete safety under concurrency (F10).

### Audit 05 — UI/UX recommendations only

Remove decorative eyebrows “Class workspace”, “The people behind the class”, “Learning together”, “On the calendar”, and analogous decorative phrases in People/Schedule panels. Keep actual headings, tab labels and meaningful counts. Current enrolled student KPI counts active/studying relationships; the Students tab includes all history. Teacher/TA KPI counts active assignments; People lists ended rows too. Therefore replace vague “Current enrollments”/“Active assignments” captions with concise **active** metric labels, while retaining explicit active versus total/history distinctions. Do not remove that distinction as redundant. The frontend's legacy “studying” alias is not a new Backend enrollment status.

Use stored `gradeName` (including user-defined “Khối 8”) consistently; `classGradeLabel` already preserves it and uses Unclassified or Grade #ID when necessary. English field labels do not justify renaming the database catalogue or synthesizing Grade 8 from an ID. Any optional localization map is a separate decision. Class display identifier #CLS{id} must remain understood as display formatting.

ClassFormModal uses native Bootstrap `form-select` inputs, shared modal styling, labels, invalid feedback and required checks. The relevant existing reusable Grade selector is **StudentGradeSelect**, which is domain-specific and also a native select; no generic custom styled Select component was found in the component inventory. Prefer current native controls/styles and, only if useful, a small shared wrapper preserving id/label/aria/error/unknown-option behavior. Do not pull student-profile legacy rules into Class editing or add a select library.

| Action | Recommended ownership / behavior |
|---|---|
| Edit Class | Direct existing modal for ordinary metadata; lifecycle/reference safeguards after approval |
| Assign Teacher / Assign TA | Direct action in People, using existing assignment flow; Overview may navigate to People instead of duplicating buttons |
| Enroll Students | Direct class-context modal after enrollment contract decision |
| Manage People | Tab navigation, not another modal/workspace |
| View Students | Tab navigation; keep a useful roster preview link |
| View Schedule | Tab navigation to read-only class schedule |
| Create Sessions | Replace Details write CTA with contextual Manage Schedule after Option C parity/navigation verification |
| Manage Schedule | Navigate to role-safe central workspace with validated Class preselection |

Tabs remain clear: Overview summarizes identity/active metrics/short previews; People owns staff history/assignment actions; Students owns class roster/history/search and approved direct enrollment; Schedule owns class-specific weekly/session reads plus central management navigation. Repeated short previews are useful orientation, but full tables/forms should remain in one owning tab/workspace. No complete redesign is needed.

### Findings, risks and implementation classification

All expected/proposed behavior below is a recommendation pending approval. Severity reflects potential impact, not measured live incidence. Evidence keys resolve to full paths/anchors above.

| ID / severity | Actual behavior | Expected/proposed behavior and recommendation | Evidence | Work classification |
|---|---|---|---|---|
| F01 / Low | Real reference lists; open forms/pages may retain old catalogue snapshot | Keep real sources; explicit/re-entry refetch, no invented fallback; decide refresh affordance | E1–E5 | Existing behavior correct; optional Frontend functional change |
| F02 / Medium | Inactive Subject/Grade remains selectable; Backend accepts existing inactive ID | Preserve existing inactive links for history; allow only active new selections, enforced server-side after approval | E2/E4/E5 | Business decision required + Frontend functional + Backend validation |
| F03 / High | Subject/Grade changed with dependent academic/financial history unchecked | Lock ordinary reclassification once history exists; approve audited exceptional correction and legacy classification | E4/E10/E11/E13 | Business decision required + Backend validation + Frontend functional; audit persistence may require Database change |
| F04 / High | Any UI status can transition to any other; update API also lacks whitelist | Approved graph + contextual actions, server enforcement and stale/concurrent checks | E2/E4 | Business decision required + Backend validation + Frontend functional; optional Backend API extension/Database audit history |
| F05 / High | Status is not a cascade; staff assign and direct session update/delete lack Class status guards | Define suspension/completion impact first; preserve history/debt and align only approved operations | E9/E11/E13 | Business decision required + Backend validation; do not silently invent cascades |
| F06 / Medium | Enroll Students navigates away; no many-student atomic contract | Shared policy/API integration with honest partial outcomes, or approved atomic bulk endpoint | E1/E6/E7 | Frontend functional + Existing API integration OR Backend API extension; business decision required |
| F07 / Medium | Create Sessions opens recurring template tab; central route ignores classId query | Option C contextual navigation/preselection + return link; verify parity before removing entry points | E1/E8 | Frontend functional + Existing API integration; no schema required |
| F08 / High | Direct session reschedule bypasses ValidClass, only checks actual-session overlaps and extends Class date bounds | Decide lifecycle/date-bound/recurring-conflict rules; enforce on Backend, show impacts before confirmation | E9 | Business decision required + Backend validation; preserve approved scope boundaries |
| F09 / High | “Delete” physically removes eligible session and linked change-request history | Do not describe it as retained cancellation; decide soft cancellation/history retention before altering semantics | E8/E9/E10 | Business decision required + Backend validation/API contract review; Database change only if approved design needs it |
| F10 / High | Subject delete prechecks linked Classes but FK is Cascade and lacks class-delete style lock | Approve atomic parent/dependency protection or Restrict schema after live DDL verification; separate bounded integrity task | E5/E10 | Backend validation; possible Database change; no silent global refactor |
| F11 / Medium | Enrollment validates Student role/Grade but not active account | Approve account eligibility and enforce it server-side; do not rely only on picker filtering | E7 | Business decision required + Backend validation + Frontend functional |
| F12 / High, pre-existing adjacent risk | TeachingAttendanceService GET sessions can generate five default sessions with fabricated completed statuses when no sessions exist and a mapped template/version exists | Track separately under KAN-94 integrity; avoid calling live read endpoints with write side effects; no fix in this audit | E13 | Backend validation/functional correction; separate scope approval required |
| F13 / Low | Decorative labels; active counts and all-history lists have distinct meaning | Remove decoration, preserve active/history meaning, stored Grade names and accessible native selects | E1/E2/E6 | Frontend presentation only |
| F14 / Informational | New Classes require Grade; legacy schema/entity permits null, original ERD has no Grade | Preserve approved compatibility; do not fill nulls or tighten schema without migration decision | E4/E10; Capstone I Figure 5; Student Grade decision report | Existing behavior correct; Business decision required for any migration |
| F15 / Medium | Staff reactivation overwrites assignment timestamp; enrollment unique pair forbids historical rejoin | Preserve current rules; explicit separate history-period/rejoin design if requested | E7/E10/E11 | Existing behavior correct for current contract; Business decision/API/Database extension for new history model |

F12 is source-confirmed reachable from TeachingAttendanceController GET sessions, but **not called by the management Class Details reads**. Its fallback requires a schedule/version; it does not prove records were created in the user's database. It is pre-existing, outside a UI cleanup, and must not be silently fixed or exercised here. Similarly F08–F10 are existing Backend integrity issues exposed by tracing current workflows, not regressions attributed to the redesign.

### Recommended implementation order after approval

1. Approve D01–D10 below, particularly lifecycle meaning/side effects, class reference immutability, inactive-account enrollment and bulk atomicity. Agree what remains in KAN-108 versus separate integrity/business tasks.
2. Add narrowly scoped Backend validation tests for approved rules, concurrency/idempotency and persisted history. Confirm live DDL read-only with authorized access before proposing migrations. Do not change tuition/profile-Grade policy.
3. Implement server guards/approved contracts before exposing new commands. Keep generic Class Update from bypassing any lifecycle/reference rules. Add history persistence only with explicit schema approval.
4. Implement Option C class preselection/role-safe return navigation and verify every current scheduling operation remains accessible; then replace Details' recurring/monthly write entry points. Preserve read-only historical details even when capability list excludes a class.
5. Implement direct enrollment with the chosen transaction semantics, real candidate search/eligibility, confirmed result reconciliation and independent roster refresh. Reuse existing policy/API validation and KAN-103/KAN-120 components.
6. Apply small copy/eyebrow/native-control cleanup and approved contextual lifecycle actions; preserve KAN-94, KAN-103, KAN-120 design and integrity.
7. Run targeted component/API/policy tests and fixture browsers for both roles, active/inactive/completed/legacy classes, stale references, partial/unknown command outcomes, duplicate clicks, query/back navigation and responsive keyboard access. Compare exact unit failure paths/names with the accepted 41-failure baseline. Do read-only live verification first; business mutation acceptance requires a separate authorized isolated test database.

UI cleanup and contextual schedule navigation reasonably fit KAN-108. New lifecycle events, exceptional reopening/correction authority, atomic bulk contracts, soft session cancellation, delete-FK hardening, assignment-period history and the legacy attendance GET repair are substantive business/Backend scope additions. Split those into explicitly approved tasks or expand KAN-108 deliberately; do not bury them in presentation refinements.

### Business decisions requiring approval

| Decision ID | Topic | Current behavior | Recommended decision | Alternatives | Implementation impact | Requires approval |
|---|---|---|---|---|---|---|
| D01 | Inactive catalogue references | Existing inactive Subject/Grade selectable | Active-only new selection; retain current historical inactive reference | Continue all-existing-record eligibility | FE + Backend validation; no automatic detach | Yes |
| D02 | Class Subject/Grade edits | Any existing target allowed after history | Lock ordinary reclassification after retained dependencies; separate audited legacy/correction workflow | Permit only before first teaching, or explicit reviewed transfers | Dependency checks + FE; audit persistence may need schema | Yes |
| D03 | Lifecycle graph and Inactive meaning | Unrestricted edit, no universal semantic | Explicit activate/suspend/reactivate/complete; Completed ordinarily terminal; resolve Upcoming→Inactive and Inactive→Completed | Keep generic edit with only whitelist; separate Cancelled/Archived later | Backend graph/concurrency + contextual UI; possible audit storage | Yes |
| D04 | Lifecycle side effects and dates | No cascade; end date does not auto-complete | Explicit impact preview; no silent session deletion, fee waiver or enrollment rewrite; manual date-aware lifecycle | Approved scheduled auto-transition and separate reconciliation job | Backend rules/tests; broader workflow scope if automation chosen | Yes |
| D05 | Exceptional corrections / reopening authority | Both management roles can update fields/status | Separate explicit approval/reason/history; decide authorized role(s) | No reopening; exceptional admin-only maintenance procedure | Permissions/business policy and possible audit schema; no automatic role expansion | Yes |
| D06 | Student account eligibility | Inactive Student can pass enrollment service | Active-account eligibility for new enrollment, Backend enforced; history remains readable | Permit inactive with explicit exception | Backend guard + picker reasons; no profile mutation | Yes |
| D07 | Multi-student enrollment transaction | One Student/many Classes per transaction | Proper bounded atomic class bulk command if one-operation guarantee desired | Existing API fan-out with explicit per-student/unknown outcomes | API extension/tests versus FE orchestration; same tuition policy | Yes |
| D08 | Schedule ownership | Shared modal reachable from Details and central workspace | Option C after safe class query preselection, return link and operation parity | A shared writes in both; B Details primary | Primarily FE integration; preserve all central operations | Yes |
| D09 | Session mutation semantics | Hard Delete; reschedule can extend Class dates and lacks Class-status gate | Review retained cancellation and explicit date/lifecycle/conflict policy in bounded schedule task | Keep accurately labeled physical deletion/current range expansion | Backend/API tests, possible persistence/schema review; not UI-only | Yes |
| D10 | Integrity scope and migration | Source/live schema may differ; Subject cascade risk; attendance GET side effects | Separate approved integrity work and read-only live schema check; no migration now | Explicitly expand KAN-108 with individually approved rules | Backend integrity tasks, conditional schema changes and authorized isolated QA | Yes |

Decorative-label cleanup and retaining real Grade names/native selects are presentation recommendations; they require no new business model. They remain unimplemented because this entire round is audit-only. Existing monthly tuition rules, independent Student profile Grade semantics, valid history preservation and both roles' current authorization are constraints, not new decisions to silently revise.

### Verification, remaining limitations and delivery state

This audit performed source/contract/diff review, Capstone I Figure 5 visual inspection, documentation review and one unauthenticated read-only Backend probe (401). No business commands, application/browser acceptance tests or database queries were executed. The earlier implementation's lint/typecheck/build, 24/24 integrity units, fixture browser results and **226 total / 185 passed / exact 41 baseline unit failures** remain the recorded historical results above; they were not rerun or represented as fresh live audit results. No new test-pass claim is made for proposed rules.

Remaining limitations: actual database contents/status values, deployed ENUM versus varchar schema, FKs/unique constraints/triggers/events and migration stage remain unverified; authenticated role behavior and real command persistence/concurrency were not live-tested. Source findings identify reachable behavior, not incident frequency. New business decisions and fixes remain pending approval. Existing frontend test selectors include legacy Vietnamese assignment text in classStaff.browser.mjs; that suite is not among the fresh Class Detail fixture runs documented above, so broader selector compatibility should be checked in the next implementation QA round rather than claiming universal browser coverage.

Final audit checks: **all nine pre-existing uncommitted application/test files match their audit-start SHA-256 hashes**; `git diff --check` passes; the index is empty. Only this consolidated report and ignored investigation artifacts changed during the audit. Evidence: `tmp/kan108/audit/source-hashes-before.json` and `delivery-checks.json`. Final branch and HEAD remain `Duy` / `d743a7b1d94285d7abb947173f6ea42baca58b82`; working-tree inventory remains **six modified and four untracked task files**, zero staged files. All prior application edits remain uncommitted and unstaged. Wait for the owner's business-rule approval before implementation; this audit does not create a commit or authorize changes to Frontend, Backend, database or business records.

Historical redesign delivery snapshot (before this audit): branch `Duy`, HEAD `d743a7b1d94285d7abb947173f6ea42baca58b82`; **6 modified and 4 new files; zero staged files**. Inventory and verification: `tmp/class-detail-redesign/git-status.txt` and `delivery.json`. Screenshots, logs, preview builds, browser profiles and temporary scripts remain outside `docs/` under ignored `tmp/`. No stage, commit, push, fetch, merge or PR was performed. The later audit above now governs delivery: **wait for business-rule approval before further implementation**.

## Approved Business Rules & Functional Implementation

### Authorization, scope and result

Date: 2026-11-29 (Asia/Bangkok). The owner's subsequent implementation brief approves A01–A10 and supersedes the audit-only delivery above. Read `AGENTS.md`, the approved attachment, this consolidated audit and the prior Class/Grade/Student/Schedule/KAN-94/KAN-103/KAN-120 evidence. Starting branch was `Duy`, HEAD `d743a7b1d94285d7abb947173f6ea42baca58b82`, with the six modified and four untracked redesign files documented above. Those changes were extended, not reverted. No staging, commit, push, fetch, merge or PR was performed.

Implemented real catalogue refresh and active-only new selections, atomic reference-history protection, a separate guarded lifecycle command, direct atomic enrollment of existing students, contextual Schedule Management navigation, staffing eligibility and small visual cleanup. The four approved tabs and mint summary header remain. **Operating classes with unresolved suspension/resumption billing or schedule rules are deliberately rejected by lifecycle commands; these unsupported cases are not represented as completed functionality.** No new historical correction, reopening, transfer, fee or cancellation workflow was invented.

### Decision implementation matrix

| Decision | Approved rule | Implemented behavior | Backend enforcement | Tests | Remaining limitation |
|---|---|---|---|---|---|
| A01 | Active new Subject/Grade selection | Same real APIs; refresh each form mount; current inactive reference retained | Create requires active existing IDs; Update requires active changed IDs, accepts unchanged inactive references | Relational active/inactive/missing reference cases; browser option filtering/current inactive references | Already open forms are snapshots; save revalidates, no polling |
| A02 | Protect Subject/Grade after history | Server-confirmed edit eligibility disables reference controls with explanation, other fields remain usable | Parent row lock + serializable retained-dependency query + update in one transaction | History rejection, successful clean correction, legacy null, parent-lock/FK race | No exceptional legacy classification/correction workflow |
| A03 | Controlled status | Edit is read-only status; Class Actions opens confirmations | Dedicated command enforces graph, expected status and preconditions; generic Update rejects status changes | All graph edges at policy level, every prohibited service edge, valid transitions, stale/concurrent requests; browser actions/confirmation/rejection | No transition reason/actor history persistence or migration |
| A04 | Inactive = temporary suspension | Suspend action and clear consequences | No dependent cascade; reject unfinished sessions and enrollment-history billing uncertainty; new staffing/enrollment/schedule creation blocked | Guarded service tests and action states | Suspension with enrollment history remains unsupported pending billing policy |
| A05 | Completed terminal | No ordinary actions on completed Class | No reopening edge; completion requires reached stored EndDate and resolved teaching work; debt is not a blocker | Terminal rejection, early completion rejection, academic blocker, outstanding invoice/payment preservation | No early completion, missing effective-date correction or academic cascade |
| A06 | Direct enrollment | One modal from Overview and Students; search, eligibility, selection and current class summary | Only existing Student records; no account creation/drop | Both roles; confirmed roster/metrics refresh, errors, duplicate clicks and uncertain outcome reconciliation | No direct class-context soft-drop feature added |
| A07 | Atomic bulk request | One class-oriented request for selected students, maximum 100 IDs | Complete batch validation before insertion, serializable transaction, deterministic locks, unique pair preservation | Real MySQL rollback after INSERT, mixed rejection, duplicate/concurrent/repeated batches; real isolated HTTP routing | No durable request-key/audit table; active duplicates are explicit no-ops |
| A08 | Active eligible students | Candidate list excludes selection of inactive, wrong-Grade or historical members | Shared active Student policy used by new bulk and existing student-oriented API for new rows | Role/status/Grade/missing record/history rejection; existing API regression | Previously active duplicates preserve their existing history without rewriting Grade |
| A09 | Central scheduling | Details only reads and links; role-safe query preselection, back link and browser history | Existing capabilities and scheduling authorization remain authoritative | Both role routes, query validation, selected workspace and shared forms; KAN-120 schedule regressions | Central calendar remains selected-Class, not simultaneous cross-class; legacy mutation defects unchanged |
| A10 | Remove clutter | Decorative eyebrows and repetitive captions removed; active metric labels retained; one Manage Schedule action in Schedule tab | Presentation only | Both role screenshots, six widths, existing redesign acceptance | No unrelated role-page redesign |

### Final catalogue and reference-history rules

`ClassFormModal` now owns its catalogue reads, so every Add/Edit mount fetches current Subjects and Grades. Both Class Management and Class Details use that same form and real APIs. ClassDetailEditor is a thin wrapper rather than a second catalogue implementation. Failures stay errors with safe read retries; no default options or fake success were added. Stored Grade names are displayed verbatim. Native styled selects and KAN-103 form behavior remain; no new library/cache/polling was introduced.

Creation still supports Active and Upcoming and the existing date validation/defaults. The explicit Activate command rejects a future StartDate. The existing initial creation choice of Active with a future date was not silently reinterpreted or converted; a uniform future-date creation restriction would need a separate decision. There is no automatic lifecycle job.

New references must exist and be active. An inactive current reference remains visible and can be saved unchanged with permitted unrelated edits. Null Grade remains permitted only for an existing unclassified Class; new Classes require a Grade. History locks legacy unclassified Classes too, so this feature cannot retrospectively assign their Grade without an approved correction workflow.

The edit-eligibility read is advisory and management-authorized. Server enforcement independently locks `classes` with `SELECT ... FOR UPDATE` inside a **Serializable** transaction, checks retained history and saves the update before releasing the lock. Eligibility is not inferred from loaded frontend counts. InnoDB parent locking blocks concurrent child FK insertion; existing dependency/range reads are also protected. A clean class may be reclassified before history is created, with all reference checks repeated transactionally.

The exact retained set reuses the existing dependency expression: any `StudentClasses` (including dropped/completed), `TeacherClasses`, `TaClasses`, `ClassSchedules`, `ClassSessions`, `Assignments`, `ContentUnits`, `ProgressNotes`, `TuitionInvoices`, `ApprovalRequests` or `Notifications`. Sessions transitively retain attendance; assignments retain submissions/evaluations; invoices retain payments; roots retain schedule versions. This is an independent reclassification decision using the same retained-history set, not permission to delete the Class. Deletion behavior is unchanged. Changing only a reference cannot bypass this rule through generic Update.

### Lifecycle contract and conservative restrictions

New endpoint: **POST `/api/classes/{classId}/status-transitions`**, management roles only. Body: `{ "expectedStatus": "upcoming", "targetStatus": "active" }`. Returns the confirmed Class DTO. Invalid/stale/precondition failures return structured `{ code, message }` with 400/404/409 as appropriate; authorization remains 401/403. The current row is locked before comparing `expectedStatus`. Concurrent/repeated transitions do not repeat side effects: a stale expected status is rejected and the UI offers a read-only Reload Class. There is no automatic command retry or browser reload. Unknown stored legacy values may be saved unchanged in metadata, but cannot be created or transitioned to; they are never silently normalized to a known status.

| Current | Upcoming | Active | Inactive | Completed |
|---|---|---|---|---|
| Upcoming | No transition | Activate, with guards | Rejected | Rejected |
| Active | Rejected | No transition | Suspend, with guards | Complete, with guards |
| Inactive | Rejected | Reactivate, with guards | No transition | Rejected |
| Completed | Rejected | Rejected | Rejected | No transition |

Generic PUT Class is metadata only: status must equal the stored value. Edit Class no longer offers a status select at either entry point. Supported contextual actions use the shared modal surface, show Class/current/target/consequences, prevent concurrent submits and pending-close, validate the returned Class identity/status, then refetch the Class. A rejected or uncertain command never closes as success; further mutation requires review/reload rather than blind repeated confirmation. No reason field claims to persist an audit trail.

Execution preconditions:

- All transitions validate stored dates; activation/reactivation must be on/after StartDate, not after a stored EndDate, and have active Subject/Grade references. There is no mandatory minimum enrollment/staffing rule.
- Suspension rejects every unresolved session (anything other than completed/cancelled), including overdue scheduled sessions. It also rejects **any enrollment history**, because changing to inactive changes existing monthly-generation eligibility without an approved suspension-period billing model. Nothing is dropped, cancelled, refunded or rewritten.
- Reactivation rejects an existing recurring schedule pending an approved cross-class conflict-resumption review, and rejects enrollment history pending billing-period reconciliation. Dropped students and ended staff assignments are never restored automatically; dates are not extended.
- Completion requires a non-null stored EndDate already reached. It rejects unresolved sessions, future assignments, assignments with no submissions, non-graded submissions or active enrollees missing a graded submission. No academic record is automatically completed/graded. These conservative conditions avoid claiming a finished academic state without evidence.
- Outstanding invoices and payments do **not** block completion. A real relational test completes a Class with outstanding debt and a partial payment and verifies both saved amounts/statuses remain unchanged. No enrollment, invoice/payment, attendance or schedule cascade exists.

Both management roles retain their existing permissions. New Teacher/TA assignment is restricted server-side to active/upcoming Classes within a parent-lock transaction; the People buttons reflect that eligibility. Existing unassignment/history reads remain. New schedule creation/generation already uses the active/upcoming policy and remains in Schedule Management. Existing direct reschedule/delete exceptions remain outside scope; consequently this change does not promise a universal write lock across every legacy teaching/session endpoint.

### Atomic bulk enrollment contract and modal

New endpoints, all restricted to the existing management role set:

| Method / endpoint | Contract |
|---|---|
| GET `/api/classes/{classId}/editing-eligibility` | `{ canReclassify, reason }`; no mutation |
| GET `/api/classes/{classId}/enrollment-candidates` | Minimal Student ID/code/name/Grade plus eligible/reason; no contact/password/account details |
| POST `/api/classes/{classId}/enrollments/bulk` | `{ "studentIds": [101,102] }`; 1–100 positive IDs; duplicate IDs deduplicated |

Bulk success returns `{ classId, newlyEnrolledStudentIds, alreadyEnrolledStudentIds, totalConfirmed }`. The frontend checks Class ID, disjoint unique result IDs, count and coverage of the selected IDs before displaying success. An incomplete or mismatched HTTP-200 response is an uncertain failure, not confirmation.

The transaction locks the Class first, then distinct Student rows in ascending ID order. It rechecks Class eligibility, saved Student role/status/Grade, Class Grade equality, Grade existence and existing enrollment history. It validates the entire batch **before** inserting any new row. New rows are active with UTC enrollment timestamps. Existing active rows are explicit idempotent no-ops, preserving their timestamps/history/profile Grade; dropped/completed/nonactive history rejects the batch. One SaveChanges/commit covers all new records; unique Student/Class constraints remain. Lock/deadlock/duplicate conflicts are reported for reconciliation, not silently retried as success. No application schema, migration, invoice generation or payment command was added.

The existing `/api/users/{studentId}/enrollments` continues supporting one Student/multiple Classes. It now locks selected Classes in ascending order and applies the same shared active-Student guard to genuinely new rows. Existing active duplicate behavior, Grade semantics and soft-drop workflow remain intact. Profile Grade changes do not rewrite old enrollment. Monthly-fixed tuition policy is untouched: no proration, automatic midmonth charge, waiver, debt transfer or payment mutation.

Both Overview and Students open the same EnrollStudentsModal on the current page. It shows stored class context, name/code search, eligibility reasons, checkboxes, selected count and a maximum-100 limit. Loading, real empty, no search matches, candidate failure/Retry, batch rejection, pending submission and confirmed results are distinct. Ineligible/current-history records cannot be selected. Selection survives a rejected batch until authoritative reconciliation; saved or newly ineligible choices are then removed while still-eligible selections remain.

After a response failure the modal requires **Check Saved Enrollments**, using authoritative roster reads before another command can be sent. If all selected IDs are confirmed active it reports confirmation from saved records. Otherwise it reloads candidate eligibility and requires review of the unresolved selection. Failed reconciliation never unlocks resubmission. A confirmed command closes the modal and refreshes only Students; metrics/previews derive from that same relation. A failed roster refresh keeps the genuine success notice and presents a scoped read error/Retry without repeating the write.

### Scheduling ownership, navigation and visual cleanup

Class Details no longer imports or opens ScheduleManagement and contains no recurring/session write dialog. Its Schedule tab keeps the existing real weekly/version-at-listing-date information and saved actual sessions/history. Overview keeps short previews. One capability-gated **Manage Schedule** link goes to `/{role}/schedule?classId=<id>`; it is omitted for unavailable/ineligible Classes. Completed/inactive history remains readable even when the central management list excludes it.

ManagementSchedulePage derives selection from a positive safe Int32 query ID, waits for the current actor's capabilities and selects only an ID in that response. Missing query retains normal selection; malformed/unavailable/ineligible requests show an explicit state and Choose Class action, never silently another class. Capability failure remains a request error, not a confirmed inaccessible ID. Quick switching updates the URL, browser back/forward restores it, and Back to Class Details uses the fixed current role/Class route. No URL triggers a write or broadens permissions.

Central ScheduleWorkspace retains recurring/version preview/confirm, monthly preview/generation, individual Add Session/Makeup form and existing session detail reschedule/delete controls. The shared component/API implementations were not removed or rewritten. Browser verification checks the central recurring/monthly and direct-create forms for both management roles; edit/delete parity is additionally source-verified in the unchanged ScheduleSessionDetail/Workspace implementations. **Physical deletion remains labeled Delete, not soft cancellation.** F08 date expansion, F09 physical deletion/history behavior, F10 Subject deletion/FK risk and F12 attendance GET write-on-read are not repaired in this scope. F12 remains a **high-priority KAN-94 follow-up**, not a newly invented Jira code or live endpoint probe.

Decorative eyebrows are removed throughout Class Details/People, including the requested four phrases and similar headings. Active student/teacher/TA metric labels retain their real meaning; full Students/People tabs retain history and active/total distinctions. Created-session count appears only with confirmed read data. The mint header, native selects, shared icons, KAN-103 surfaces, responsive cards and KAN-120 semantic/reduced-motion behavior remain. No Teacher/TA/Student/Parent Class Details or other management domain was redesigned.

### Unresolved rules and exact safe restrictions

| Unresolved rule | Why it matters | Current safe restriction | Owner decision required |
|---|---|---|---|
| Suspension-period billing and resumption | Inactive changes monthly-generation eligibility; no persisted suspension periods exist | Reject suspend/reactivate when enrollment history exists | Define effective periods, historic invoice eligibility and explicit exceptions; no automatic refunds/waivers |
| Recurring schedules on resume | Existing active staff/rooms/other Classes may now conflict | Reject reactivation with recurring schedules | Approve a bounded conflict-review/resumption workflow |
| Early/missing-date completion | No approved effective completion-date contract | Require existing reached EndDate | Explicit early completion/correction authority and date semantics |
| Unfinished teaching work | No academic completion cascade approved | Reject unresolved sessions and incomplete assignment evidence | Approve reconciliation process separately; no automatic grades/attendance |
| Pre-start cancellation, suspended completion, historical reopening | Not part of approved graph | Reject Upcoming→Inactive/Completed, Inactive→Completed and every Completed outgoing edge | Separate business workflow/permissions/history design |
| Legacy unknown status or unclassified history | Silent conversion would alter history | Preserve unchanged metadata; no lifecycle on unknown status, no historic reclassification | Audited exceptional correction, if later approved |
| Active initial creation with future StartDate | Existing creation supports this; explicit activation is now date-gated | Preserve existing initial choices; no conversion or new job | Decide separately if creation should require Upcoming for future dates |
| Legacy session/attendance mutations | Some existing commands bypass Class-status checks; an attendance GET may write | Leave out of scope; do not call affected live GET; guards only claim the named command guarantees | Bounded F08/F09/F12 follow-up; no global mutation rewrite |
| Durable lifecycle audit/reason/request-key storage | No persistence contract/migration approval | No invented saved audit trail; concurrency uses current status and DB locks | Approve schema/API design separately if required |

### Changed files and database impact

The current change set includes the initial redesign files plus these approved extensions. Backend: `Controllers/Queries/ClassesController.cs`; new `Controllers/Management/ClassOperationsController.cs`; new `Models/DTOs/Management/ClassOperationsDto.cs`; new `Services/Management/ClassManagementPolicy.cs` and `Implementation/ClassOperationsService.cs`; updated `Implementation/ManagementClassService.cs`, `ManagementClassStaffService.cs`; updated `Repositories/Implementation/StudentClassRepository.cs`. Backend tests: new `backend.Tests/ClassOperations/{ClassOperations.Tests.csproj,Program.cs}`; root TuitionPolicy test project excludes that new child directory from its compile glob.

Frontend: updated shared ClassDetailsPage, ClassManagementPage and ManagementSchedulePage; ClassFormModal, ClassStaffAssignments and the new ClassDetailEditor/ClassLifecycle/EnrollStudentsModal; new `api/classOperationsApi.ts` and an opt-in fresh-read option in `api/classManagementApi.ts` for authoritative enrollment reconciliation; new `assets/css/management-class-detail.css`; initial classManagement/classStaff/dataStateAggregation/dataStateConsistency browser selector updates; ClassDetailsRedesign acceptance updated for the approved button/navigation/status/catalogue contract; new ClassDetailsFunctional browser acceptance and `classOperations.test.mjs`. The selected-class switcher wraps and has no fixed minimum width after the 360px acceptance test exposed overflow.

There are **no entity/schema/migration, authentication architecture, permissions, tuition-policy or production data changes**. Integration writes were restricted to a verified loopback-only MySQL instance on port 33309 with a unique data directory under `tmp/kan108/implementation/edutrack-enrollment-mysql-*` and random `edutrack_kan108_test_*` schemas. The harness verifies port/data-directory identity before any write; EnsureCreated/EnsureDeleted applies only to that synthetic schema, not application migrations. The isolated server was gracefully shut down after verifying its exact port and data directory again (`mysql-shutdown.txt`). No app configuration or live Backend restart was performed; startup seeding must not be mistaken for an authorized read-only verification step.

### Validation and screenshot evidence

| Check | Result / evidence |
|---|---|
| Backend restore / build | PASS; two existing CS8601 warnings; logs: backend-restore.log, backend-build.log |
| New Backend policy / MySQL / HTTP tests | **84 assertions PASS**; isolated real relational transactions and test-auth HTTP 401/403/both manager roles; backend-tests.log |
| Existing offline Backend policy suites | PASS: Student Enrollment 26, Schedule Read 8, Schedule Compatibility 13, Tuition Generation 18 |
| Existing Backend harness build limitations | TuitionPolicy, ScheduleManagement and Notifications retain exact HEAD compiler failures; see baseline comparison below |
| Frontend lint / typecheck / production build | PASS; existing lint and bundle warnings remain; checks.json and individual logs |
| New Class Operations unit tests | **6/6 PASS**; malformed success, request shape, business rejection, candidate error/empty, lifecycle confirmation and network uncertainty |
| KAN-94 / KAN-120 targeted integrity units | **24/24 PASS** |
| Full frontend unit suite | **232 total, 191 passed, 41 failed**; exact same failing names and paths as documented baseline; six new passing tests |
| Class Detail redesign browser | PASS 9 groups; existing confirmed edit/assign/unassign flows, independent errors, all tabs, responsive and keyboard behavior |
| New functional browser | PASS 8 grouped scenarios; both management roles; loading/empty/errors, stale rejection, uncertain enrollment reconciliation, confirmed success + failed roster refresh; six widths |
| KAN-120 semantic browser | PASS 115 groups |
| KAN-120 layout browser | PASS 43 scenarios / 69 measurements |
| KAN-120 aggregation browser | PASS 36 snapshots / 44 inspections |
| KAN-120 consistency / legacy browser | PASS 135 focused checks / 76 route declarations |
| KAN-94 business-action browser | PASS 7 fixture groups; existing command integrity preserved |
| Legacy Class Management / Student Enrollment / KAN-103 browser harnesses | Existing failures reproduced against the accepted pre-functional redesign build; not suppressed or claimed as passing |
| Visual inspection | 60 functional screenshots; both roles at 1440×1000 and representative 1920/1440/1280/768/390/360 layouts; contact sheets plus full-size modal/mobile/query inspection |
| Whitespace / Git index | git diff --check PASS; no staged files; all new task files also checked for trailing whitespace |

Final focused acceptance uses the immutable `production-final-v4/` build. The shared KAN-120/KAN-94 regressions passed during this implementation; subsequent narrow query-copy/cache and switcher-wrap corrections were additionally checked by the final focused suite and fresh lint/typecheck/build/full units. The functional suite performs 12 explicitly intercepted commands, with zero uncaught exceptions, interception errors or console-error calls. These are **fixture browser tests**, not live authenticated Backend tests. The Backend suite separately exercises production services against isolated MySQL and real HTTP routing with test-only authentication. The earlier audit's unauthenticated Class probe returned HTTP 401. This round's final safe GET /swagger/v1/swagger.json could not connect to the live Backend (live-readonly-probe.json). User-database DDL/records were not inspected or changed.

Exact comparison evidence: [frontend baseline](../tmp/kan108/implementation/baseline-comparison.json) and [legacy baseline](../tmp/kan108/implementation/legacy-baseline-comparison.json). Zero new and zero removed frontend failures, compared by **file path + exact test name**, not count alone. Current 41 names match the accepted KAN-120/pre-functional KAN-108 baseline. Backend failures were reproduced from a local `git archive HEAD` source checkout (no fetch/checkout/index change): `ScheduleManagement/Program.cs:228` and `Notifications/PropagationChecks.cs:85` have CS7036 for the existing LearnerDashboardService configuration constructor argument; root TuitionPolicy includes existing ignored Landing/obj generated files, causing the same CS0234/CS0579 errors. To compare that local compile-glob condition faithfully, the existing Landing/obj fixture was copied into the archived baseline, without changing the repository test project to hide it. Exact normalized compiler paths/messages match.

Legacy browser predicates also match the accepted pre-functional production build exactly: `classManagement.browser.mjs` → `Timed out: /center-manager/classes header`; `studentEnrollment.browser.mjs` → `Timed out: student page`; `modalSystem.browser.mjs` → `Timed out: grade loading failure`. The latter still expects raw error text replaced by KAN-120 semantics. Old Chrome startup flags initially prevented Page.enable in these harnesses; isolated reruns with the standard QA headless flags reached the same baseline predicates. No unrelated assertions were weakened. Existing ClassStaff's legacy Vietnamese selectors remain a documented older coverage limitation; the retained redesign acceptance exercises the actual current English staff actions instead.

Changed acceptance assertions are specific to the approved design: Students' Enroll Students is a modal button rather than a link; Details' Set Weekly Schedule/Create Sessions mutation controls are replaced by a validated Manage Schedule link; capability assertions now inspect that link. Grade fixtures include the real active status field, and the new scheduling fixture honors version-token and Monday effective-date validation. No API validation was relaxed to accept an invalid fixture. The original People-tab selector updates remain. New cases assert active-only options, read-only status, protected references, confirmations, atomic rejection/reconciliation, selected-class history, modal focus containment and no horizontal overflow in both Class Details and the central selected schedule. These changes preserve the meaning of unrelated regression assertions.

Before/after comparison (the “before” files are the already captured initial redesign, preserved under their original location):

| Role | Before approved functional round | Current Overview | Direct enrollment | Selected Schedule workspace |
|---|---|---|---|---|
| Center Manager | [Before](../tmp/class-detail-redesign/after/center-manager-overview-1440.png) | [After](../tmp/kan108/implementation/functional/center-manager-overview.png) | [Modal](../tmp/kan108/implementation/functional/center-manager-enroll-modal.png) | [Preselected](../tmp/kan108/implementation/functional/center-manager-schedule-preselected.png) |
| Admin Staff | [Before](../tmp/class-detail-redesign/after/admin-staff-overview-1440.png) | [After](../tmp/kan108/implementation/functional/admin-staff-overview.png) | [Modal](../tmp/kan108/implementation/functional/admin-staff-enroll-modal.png) | [Preselected](../tmp/kan108/implementation/functional/admin-staff-schedule-preselected.png) |

Full screenshot inventory: `screenshot-manifest.json`; contact sheets: `contact-sheet-0.png` onward under the QA directory. For **each role**, `functional/<role>-*.png` includes People, populated/empty Students, Schedule, editable/protected/inactive references, all four lifecycle states, confirmation/rejection, candidate loading/error/empty, selected batch, enrollment rejection, confirmed roster and confirmed success with failed refresh. `enrollment-<width>.png` and `schedule-<width>.png` cover all six requested widths. The actual images were inspected for information hierarchy, accurate error meaning, illustration size, absence of decorative eyebrows, current inactive labels, selected/disabled candidates, footer reachability and overflow. Inspection caught and corrected the misleading feature-unavailable copy and the 360px switcher width. No production artwork, animation or shared page-state component was changed.

Final Git snapshot: **Duy**, HEAD **d743a7b1d94285d7abb947173f6ea42baca58b82**, **15 modified + 15 untracked files (30 actual task paths), zero staged**. Full path/status inventory is in `git-status.txt` and `delivery.json`. Temporary SQL data, screenshots, logs, test hosts, build archives and profiles are excluded from Git under QA locations; no artifact is a commit input.

### Remaining limitations and acceptance handoff

Advanced suspension/resumption cases and exceptional lifecycle/correction/reopening workflows remain deliberately blocked as listed above. This is a working guarded lifecycle, not completion of those unapproved workflows. Candidate reads are management-scoped minimal projections of existing Students; server-side pagination/search for very large catalogues is not added. Durable operation history and multi-period re-enrollment are not introduced. ExpectedStatus checks the current locked state; intermediate transitions returning to exactly that same state are not distinguishable without a persisted revision/audit design.

New functionality is verified through source review, frontend units, fixture Chromium browsers, real isolated MySQL transactions and a test-only authenticated HTTP host. Live authenticated application data/DDL remain unverified: the earlier audit's Class probe returned 401, while this round's final read-only Swagger probe could not connect to the live Backend. No real business mutations or seeding were authorized or performed. The built Backend must be loaded by the owner's normal local run/deployment process before live manual acceptance of new routes. Other browser engines remain unverified; legacy CDN navigation glyphs are absent in the isolated screenshot harness, while local SVG icons render.

No stage, commit, push, fetch, merge or PR was performed. Await the project owner's manual acceptance before further changes or Git delivery.


## Final UI/UX Refinement & Shared User Selection

### Scope and preflight

- Date: 2026-11-29, Asia/Bangkok. Read AGENTS.md, this consolidated report, the KAN-103/KAN-120 reports and their shared ModalSurface/DataState/design tokens before implementation.
- Starting branch: Duy; HEAD: d743a7b1d94285d7abb947173f6ea42baca58b82. Existing 15 modified and 14 untracked KAN-108 paths were preserved, including the previously authorized Backend implementation. This refinement edits Frontend presentation, tests and this existing report only. No Backend/API/business-rule/schema/migration change was introduced in this round.
- No fetch, merge, staging, commit, push or PR. No live business API writes, database test users, seeding or migrations. All browser commands below are explicitly intercepted fixtures.

### Shared component and migrated interfaces

UserSelectionPicker lives in GUIs/components/Common, alongside the existing shared components. It accepts normalized identity rows, controlled selected IDs, single/multiple mode, read state and an optional read-only Retry callback. Feature components retain their original candidate reads, eligibility decisions, assignment/enrollment commands, synchronous pending guards and confirmed-result/error/reconciliation handlers. userSelectionModel provides Vietnamese accent/case normalization, including D-stroke; names and user codes remain displayed exactly as supplied.

- Assign Teacher and Assign Teaching Assistant use one native radio group per picker; their existing APIs still receive exactly one userId. Candidates remain filtered by the unchanged eligibleClassStaff service.
- Enroll Students uses checkboxes, server-supplied eligibility/reasons and the existing 100-student batch limit. It still sends one atomic bulk command and retains authoritative saved-enrollment reconciliation before resubmitting uncertain results.
- The same ClassStaffAssignments component is used by Class Management and Class Details, so both entry points share the picker automatically. Both Center Manager and Admin Staff use the same implementation.
- All three modals now share the 740px KAN-103 large-dialog width, compact class summary, matching search fields, row geometry and footer. Search and footer stay outside the bounded results scroller. Selection is controlled independently of filtering and survives searches, including searches with no matches.
- Avatars use existing URLs when supplied, with initials after missing/broken image URLs. Student candidate projections currently have no avatar URL, so their initials remain accurate fallbacks. Identity code, secondary information, disabled reason, selected count, loading, error, confirmed-empty and no-match states are supported.
- Retry invokes only the feature's existing candidate read. KAN-120 semantic unauthorized/forbidden recovery remains intact; no write is attached to Retry.

Equivalent-workflow review: notification RecipientCombobox has debounced server search, a two-character minimum, maximum 20 results, active-descendant navigation and an explicit selected-recipient/change flow. It remains a follow-up adapter rather than changing that interaction contract. Parent Link Student is a code/request linking workflow; StudentEnrollmentSection selects classes for one student; schedule controls select classes/time slots. These are different workflows and were left intact. Ordinary catalogue, role and status dropdowns remain native.

### Before/after and interaction refinements

| Area | Before | Current |
|---|---|---|
| Teacher / TA assignment | Native dropdown; inconsistent with enrollment | Searchable shared rows, radio indicators, avatar, name, code and specialty |
| Student enrollment | Separate checkbox-list implementation; square green row outline | Same shared rows; mint selected state, disabled reasons, rounded focus ring |
| Focus | Native/browser square indicator and harsh row edge | Scoped rounded mint ring on keyboard-focused row; native radio/checkbox semantics; Enter/Space selection and native radio navigation retained |
| Status actions | Class Actions details element; plain items; could stay open | Manage Status with chevron; icon, title, description; controlled dropdown |
| Confirmation | Raw lowercase transition and lengthy internal restrictions | Action icon/title, class name, concise accurate question, Cancel and contextual confirm |
| Edit Class | Redundant read-only status cell; disabled reference selects; long explanation | No rendered status field; full-width name, paired Grade/Subject, Tuition/Room and dates; read-only protected values with locks and a short nearby explanation |
| Roster help | Internal soft-drop terminology | Plain Student Management navigation text |

Eligible rows use a single label/input interaction, without nested clickable buttons or double toggles. Native disabled controls block mouse and keyboard changes. Search changes do not submit a form. Staff forms no longer invoke the browser's localized required-select popup; empty selection keeps Save Assignment disabled, and the existing candidate-membership guard remains. Enrollment retains disabled confirmation for empty/invalid/pending selections. Existing Backend command rejection messages still use the original feature error handling.

Manage Status closes on outside pointer/click, focus leaving, Escape, selection, tabs, Edit Class, staff assignment, enrollment and modal insertion. Arrow Up/Down/Home/End navigate menu actions; Escape restores the trigger. Selecting an action focuses the surviving trigger before opening the KAN-103 modal so closing restores useful focus. Completed/unknown states have no empty action menu. Existing action targets and transition requests are unchanged. The header overflow clipping was corrected, including left alignment of the menu on small screens.

All four lifecycle dialogs now use the requested concise descriptions. Actual Backend restrictions are still enforced and displayed after rejection; no reason input or audit-history claim was added. Edit Class keeps its original status in form state/payload, while Add Class retains its existing initial-status select. Locked references retain existing IDs and inactive-current labels; eligibility failures/loading remain conservatively read-only. Editable references retain the existing active-catalogue selectors.

### Validation and visual evidence

Current checks and exact baseline comparisons are recorded under tmp/kan108/final-ui/. Temporary artifacts are ignored and are not commit inputs.

| Check | Result |
|---|---|
| Frontend lint, TypeScript typecheck, production build | PASS; existing warnings remain |
| Shared picker unit tests | 5/5 PASS |
| Class Operations unit tests | 6/6 PASS in full suite |
| KAN-94/KAN-120 integrity unit tests | 24/24 PASS |
| Full Frontend unit suite | 237 total; 196 passed; 41 failed; exact same failing paths/names as the documented baseline |
| Exact legacy browser comparison | Same Class Management / Student Enrollment / KAN-103 timeout predicates as baseline; no unrelated repairs or weakened assertions |
| Class Details redesign browser | PASS 9 groups; both roles, assign/unassign, confirmed metadata save, relation recovery, tabs, schedule navigation and responsive behavior |
| Class Details functional / shared selection browser | PASS 9 groups; zero uncaught exceptions, interception errors or console-error calls; functional/results.json and functional.log |
| KAN-120 semantic browser | PASS 115 scenario groups |
| KAN-120 layout browser | PASS 43 role/width scenarios and 69 geometry measurements |
| KAN-120 aggregation browser | PASS 36 snapshots and 44 assertions |
| KAN-120 consistency / route inventory | PASS 135 focused checks and 76 route declarations; consistency.log |
| KAN-94 business-action browser | PASS 7 fixture groups |
| git diff --check / Git index | PASS; zero staged paths |

The exact unit comparison is baseline-comparison.json, using file path + full failing test name, not failure count alone. legacy-baseline-comparison.json records unchanged predicates: classManagement.browser.mjs -> Timed out: /center-manager/classes header; studentEnrollment.browser.mjs -> Timed out: student page; modalSystem.browser.mjs -> Timed out: grade loading failure. These are existing harness limitations and are not described as passing suites.

The extended functional browser exercises Teacher/TA single selection, confirmed TA save with double-click protection, Students multiple selection, name/code/Vietnamese/accentless search, no matches, selection persistence, disabled rows, native Space/Enter selection, visible rounded keyboard focus, a 250-user list with independent scrolling, all lifecycle presentations, menu keyboard/dismissal behavior, stale rejection, atomic enrollment rejection, uncertain-result reconciliation and confirmed success with a failed roster refresh. It retains both-role scheduling responsibility/navigation checks. All three selection modals are captured at 1920/1440/1280/768/390/360px; menu geometry checks include hit-testing to detect ancestor clipping. The final focused browser suites use the immutable production-final/ artifact.

Before evidence remains in ../tmp/kan108/implementation/functional/ and ../tmp/class-detail-redesign/after/. Current evidence is in ../tmp/kan108/final-ui/functional/:

| Requested visual | Screenshot reference relative to tmp/kan108/final-ui/functional/ |
|---|---|
| Assign Teacher / Assign Teaching Assistant | assign-teacher.png; assign-teaching-assistant.png |
| Enroll Students | center-manager-enroll-modal.png; admin-staff-enroll-modal.png |
| Single-selected user | teacher-single-selected.png; assistant-single-selected.png |
| Multiple / disabled / keyboard-focused students | students-multiple-selected.png; disabled-student.png; keyboard-focused-student.png |
| Large scrollable list | large-scrollable-list.png; large-list-scrolled.png |
| Manage Status | active-manage-status.png; manage-status-360.png |
| Suspend / Complete / Activate / Reactivate | suspend-class-confirmation.png; complete-class-confirmation.png; activate-class-confirmation.png; reactivate-class-confirmation.png |
| Locked / editable Edit Class | center-manager-protected-references.png; center-manager-edit-active-references.png; matching admin-staff files |
| Both management roles | center-manager-overview.png; admin-staff-overview.png; respective people/students/schedule captures |
| Mobile modals | assign-teacher-360.png; assign-teaching-assistant-360.png; enrollment-360.png; matching 390px captures |

Images were visually inspected for matching widths, row/selection/focus appearance, clear disabled reasons, readable concise confirmations, menu clipping, form grouping and mobile footer/search accessibility. Full screenshot manifest and contact sheets remain under the same final-ui QA root.

### Files changed in this refinement

Paths relative to Capstone2/frontend/ unless stated otherwise:

- src/GUIs/components/Common/UserSelectionPicker.tsx (new).
- src/GUIs/components/Common/userSelectionModel.ts (new).
- src/assets/css/user-selection-picker.css (new).
- src/GUIs/components/management/classes/ClassStaffAssignments.tsx.
- src/GUIs/components/management/classes/EnrollStudentsModal.tsx.
- src/GUIs/components/management/classes/ClassLifecycle.tsx.
- src/GUIs/components/management/classes/ClassFormModal.tsx.
- src/GUIs/pages/admin/shared/ClassDetailsPage.tsx.
- src/assets/css/management-class-detail.css.
- tests/userSelectionPicker.test.mjs (new).
- tests/classDetailsFunctional.browser.mjs.
- tests/classDetailsRedesign.browser.mjs.
- docs/EDUTRACK_KAN108_RESULT.md (repository root; this consolidated report).

### Limitations and Git delivery

Candidate APIs retain their existing contracts: staff reads the existing users catalogue and filters eligible staff; enrollment reads the existing class candidate projection. Filtering is client-side, without new pagination/search endpoints or virtualization. Bounded scrolling and the 250-row fixture improve and verify usability but do not establish a performance guarantee for very large catalogues. Server-side search/pagination would require separate authorization. Staff exclusions remain filtered out by the existing feature service; this round does not invent new ineligible staff rows or eligibility explanations.

Chromium fixtures verify Frontend behavior; live authenticated Backend integration and other browser engines are not verified in this round. Existing CDN navigation glyph limitations remain. No mock data or fake success response was introduced into application code; fixtures are isolated acceptance tests only. Full units and the three older browser harnesses retain their documented baseline failures.

Branch and HEAD remain Duy / d743a7b1d94285d7abb947173f6ea42baca58b82, with 15 modified + 18 untracked paths and no staged files. Existing uncommitted KAN-108 Backend and Frontend changes remain. The final path/status inventory is tmp/kan108/final-ui/git-status.txt. No fetch, merge, stage, commit, push or PR was performed. Stop here for the owner's final manual UI/UX acceptance.

## Deferred to KAN-109 — Status Change Audit Log

The following are intentionally excluded and are not implemented by this refinement:

- Mandatory reasons for status changes.
- Actor identity persistence.
- Status-change history.
- Status-change timestamps.
- Audit Log table and migration.
- Transactional status update and log persistence.
- Status History UI.

Production use of status transitions requiring audit logging depends on KAN-109. KAN-108 only refines existing transition presentation and retains its current enforcement. No nonpersisted reason field, status-change timestamp, actor tracking or misleading saved-history claim was added.


## Final Minor Layout Polish

- Read AGENTS.md and preserved the existing KAN-108 working tree. Branch remains Duy; HEAD remains d743a7b1d94285d7abb947173f6ea42baca58b82. Starting status: 15 modified + 18 untracked paths; final status: 16 modified + 18 untracked, zero staged. No fetch, merge, stage, commit, push or PR.
- Overview now contains the student preview and one View all action, including its concise empty state. View all changes the current page to Students; Enroll Students remains inside Students. The duplicate lower View all action was removed. No Student Management redirect was introduced.
- Manage Status uses a 16px SVG chevron from the existing ModalIcon family, centered with inline-flex and no shrinking. Measured center difference is at most 1px in both opened/closed states. Existing dismissal, keyboard navigation, focus restoration and transition behavior remain.
- Students search now uses the shared SVG search icon and one soft rounded mint focus ring around the entire control, with no inner input outline/shadow or focus-related size change. Shared picker searches also have one focus ring. Narrow local overrides handle the existing brand stylesheet's important focus outline; no global focus reset was added. Picker row focus continues to be indicated by its rounded row ring.
- Removed the Student Management helper and the visible locked-reference paragraph. Protected Grade/Subject retain their values, lock icons and read-only state; focusable read-only values expose a concise title and an aria-describedby explanation hidden visually. Reclassification eligibility is unchanged. The unfiltered duplicate record label is removed; matching-result counts appear only during search, while active/total history counts remain in the roster heading.
- Changed files this round: src/GUIs/components/Common/ModalIcon.tsx; src/GUIs/components/management/classes/{ClassLifecycle,ClassFormModal}.tsx; src/GUIs/pages/admin/shared/ClassDetailsPage.tsx; src/assets/css/{management-class-detail,user-selection-picker}.css; tests/classDetailsFunctional.browser.mjs (all relative to Capstone2/frontend); this consolidated report. No new task document was created.

| Validation | Result |
|---|---|
| Frontend lint / typecheck / production build | PASS; existing warnings remain |
| Targeted KAN-94/KAN-120 units | 24/24 PASS |
| Shared picker / Class Operations units | 5/5 and 6/6 PASS within full suite |
| Full frontend units | 237 total; 196 passed; same 41 baseline failures, matched by exact file path and test name; no new/removed failures |
| Class Details redesign browser | PASS 9 groups |
| Class Details functional / polish browser | PASS 9 groups, both management roles; empty/populated Overview navigation, mouse/keyboard search, unchanged geometry, single modal-search focus ring, 16px centered chevron, protected references and retained assignment/enrollment/status/schedule regression coverage |
| Additional responsive polish fixtures | PASS 6 groups: both roles at 768/390/360px; Overview, focused search, menu and protected Edit Class; zero API commands |
| git diff --check | PASS |
| Backend preservation | All 367 inspected Backend/test source files retain their pre-refinement SHA-256 hashes |

QA artifacts stay ignored under tmp/kan108/final-polish/. Browser suites use the immutable production-final-v2/ build; all API requests are intercepted and no real business/database writes occur. The functional browser records zero uncaught exceptions, interception errors or console-error calls. Exact baseline comparison: baseline-comparison.json; checks: checks.json; Git inventory: git-status.txt; screenshot inventory: screenshot-manifest.json.

Visually inspected evidence, with each role substituted for ROLE (center-manager or admin-staff):

- functional/ROLE-polish-overview-data.png and ROLE-polish-overview-empty.png.
- functional/ROLE-polish-search-mouse.png and ROLE-polish-search-keyboard.png.
- functional/ROLE-polish-status-closed.png and ROLE-polish-status-open.png.
- functional/ROLE-protected-references.png.
- polish/ROLE-{overview,search-focus,status-open,protected}-{768,390,360}.png.

Current scope is presentation only: existing Backend, API contracts, database/migrations, lifecycle/reclassification/student/staff rules, atomic enrollment, permissions and Schedule Management separation remain unchanged. KAN-109 reasons/audit logging/actor tracking/history remain deferred. Existing unit failures, previously documented legacy browser limitations, Chromium-only fixture coverage and unavailable live authenticated integration remain limitations; unrelated failures were not repaired. Ready for final manual UI/UX acceptance; stop here without Git delivery.


## Initials Avatar Consistency

- Read AGENTS.md and preserved the existing uncommitted KAN-108 work. Branch/HEAD remain Duy / d743a7b1d94285d7abb947173f6ea42baca58b82. Frontend presentation only; Backend, APIs, stored profile images, eligibility/business rules, transactions and permissions are unchanged. No stage, commit, push, fetch, merge or PR.
- Added the shared Common/InitialsAvatar component, initialsAvatarModel helper and initials-avatar.css. The helper takes the first letters of the last two actual name words, removes recognized academic titles/honorifics at the edges (English and Vietnamese, including compound PGS.TS./Ph.D. forms), preserves Vietnamese letters and composed accents, uses one initial for one-word names and # for missing/title-only names.
- Migrated UserSelectionPicker (Teacher, TA, enrollment and every existing picker entry point), Overview teaching/student previews, People and Students to this single implementation. Candidate profile-image URLs may still be present in read data but are ignored: the picker renders no image element or image-load fallback. Class Management automatically shares the updated staff picker. Unrelated UserAvatar/profile/account components and Landing Page teacher imagery remain unchanged.
- All standard avatar rows/previews use the same 38px circle, mint #eaf8f1 background and dark green #05643c initials. The compact student table uses the same palette and 30px circles; existing responsive table visibility is retained. Removed duplicated local initials generation and alternate avatar colors/image styling. Full visible names, selection, search, focus, disabled reasons and all prior KAN-108 improvements remain.

| Validation | Result |
|---|---|
| Lint / TypeScript typecheck / production build | PASS; existing warnings remain |
| Picker / initials / Class Operations targeted units | 13/13 PASS (7 picker/initials and 6 operations) |
| KAN-94/KAN-120 integrity units | 24/24 PASS |
| Full frontend units | 239 total; 198 passed; same 41 baseline failures by exact file path and test name; two additional initials tests pass |
| Class Details redesign browser | PASS 9 groups |
| Class Details functional browser | PASS 9 groups, including both-role avatar assertions; zero uncaught exceptions, interception errors or console errors; functional/results.json |
| git diff --check | PASS |

The browser fixtures explicitly supply profile-image URLs to eligible Teacher and TA candidates and assert no images render. Both roles verify shared avatars in Overview/People/Students, correct initials in both staff pickers, standard/compact dimensions and identical computed circular mint/dark-green styling. Existing enrollment snapshots exercise the same shared initials component. The functional suite retains assignment, atomic enrollment/reconciliation, lifecycle, focus and responsive checks. No test users or live business writes were created; every browser API request is intercepted.

Visually inspected screenshots are under tmp/kan108/initials/functional/: ROLE-initials-overview.png, ROLE-initials-people.png, ROLE-initials-students.png, ROLE-initials-assign-teacher.png, ROLE-initials-assign-teaching-assistant.png and ROLE-enroll-modal.png, where ROLE is center-manager or admin-staff. Checks/logs, immutable production-final/ build, exact baseline comparison and Git snapshot remain under tmp/kan108/initials/ and outside commits.

Changed files this round (relative to Capstone2/frontend/): src/GUIs/components/Common/{InitialsAvatar.tsx,initialsAvatarModel.ts,UserSelectionPicker.tsx}; src/GUIs/components/management/classes/ClassStaffAssignments.tsx; src/GUIs/pages/admin/shared/ClassDetailsPage.tsx; src/assets/css/{initials-avatar.css,management-class-detail.css,user-selection-picker.css}; tests/{userSelectionPicker.test.mjs,classDetailsFunctional.browser.mjs}; plus this existing consolidated report. InitialsAvatar.tsx, initialsAvatarModel.ts and initials-avatar.css are new; no additional task document was created.

Limitations: recognized title vocabulary is explicit; unusual unlisted titles are treated as name words. Browser verification uses Chromium fixtures, not live authenticated data or other engines. Existing baseline failures remain untouched. Final Git status: 16 modified + 21 untracked paths, zero staged, with all prior work preserved. KAN-109 remains deferred. Ready for final manual acceptance; no Git delivery actions performed.

## Final Manual Acceptance & Commit Validation

The owner confirmed that KAN-108 passed final manual UI/UX acceptance and explicitly authorized the local commit **CM & AD - Enhance class details and management workflows**. Read AGENTS.md again; verified branch Duy and pre-commit HEAD d743a7b1d94285d7abb947173f6ea42baca58b82. The stored origin/Duy reference matched that HEAD before delivery; no fetch was performed. Earlier no-commit/manual-acceptance-pending statements describe prior delivery rounds.

The reviewed delivery contains 38 task files: the approved Backend class lifecycle/reclassification/enrollment/staff guards and isolated tests; the shared CM/AD Class Details redesign and Schedule Management navigation; all shared-picker/modal/focus/menu/form/minor-layout refinements; the final InitialsAvatar consistency component/helper/styles/tests; updated affected regression selectors; and this single consolidated report. Temporary screenshots, logs, build snapshots, SQL data and QA scripts remain ignored under tmp/ and are excluded from the commit. No unrelated source/configuration files, entities, schema snapshots or migrations are included. The final validation pass changes documentation only; it does not alter the manually accepted implementation.

| Final check | Result |
|---|---|
| Backend build (`dotnet build --no-restore`) | PASS, 0 errors |
| Class Operations policy, relational transactions and HTTP authorization | PASS 84 assertions on a newly initialized isolated loopback MySQL instance; unique synthetic schema; server identity verified before tests/shutdown; server stopped cleanly |
| Offline Backend regressions | PASS: Student Enrollment 26; Schedule Read 8; Schedule Compatibility 13; Tuition Generation 18 |
| Existing Backend harness limitations | TuitionPolicy.Tests, ScheduleManagement and Notifications retain the exact documented compiler-error sets, matched by source path, location and message |
| Frontend lint / typecheck / production build | PASS; existing lint/bundle warnings remain |
| Full Frontend units | 239 total, 198 passed, 41 failed; exact same baseline failing file paths and test names, zero new/removed failures |
| Shared picker/initials and Class Operations units | PASS 7 + 6; included in full suite |
| KAN-94/KAN-120 integrity units | PASS 24/24 |
| Class Details redesign / functional browsers | PASS 9 + 9 groups; both management roles, initials-only avatars even with candidate image URLs, approved layout, lifecycle, assignment, atomic enrollment/reconciliation and schedule navigation |
| KAN-120 semantic browser | PASS 115 scenario groups |
| KAN-120 layout browser | PASS 43 role/width scenarios and 69 geometry measurements on unchanged rerun |
| KAN-120 aggregation browser | PASS 36 snapshots and 44 assertions |
| KAN-120 consistency browser | PASS 135 focused checks and 76 route declarations |
| KAN-94 business-action browser | PASS 7 fixture groups |
| Legacy Class Management / Student Enrollment / KAN-103 modal browsers | Exact documented baseline timeout predicates reproduced; not claimed as passing suites |
| Diff and scope | `git diff --check` PASS; explicit task-only path inventory; no QA artifacts or KAN-109 implementation |

The first layout run encountered a Chromium DevTools fixture error because the existing interceptor supplied a nonnumeric response status. Its original log/failure record was retained; the same suite and identical immutable build passed on rerun without code or assertion changes. This is a test-harness timing limitation, not a repaired or suppressed application regression. No unexpected application regression or unrelated working-tree change was found.

Final validation evidence is ignored under tmp/kan108/final-validation/: complete-diff.patch, task-files.json, checks.json, backend-checks.json, backend-baseline-comparison.json, frontend-baseline-comparison.json, legacy-browser-comparison.json, classoperations-mysql.log, mysql-shutdown.txt and the individual browser logs/results. Browser suites use the immutable production-final build with every API request intercepted; no live application/database business mutation was issued. Relational tests use only their verified synthetic MySQL schema. Live authenticated deployment and non-Chromium engines remain unverified, and documented legacy failures/guarded advanced lifecycle limitations remain.

**KAN-109 remains explicitly deferred:** status-change reasons, Audit Log database table and migration, actor identity tracking, status-change timestamps, Status History UI, and transactional status-change logging are not implemented in this commit. Production transitions requiring durable audit logging depend on KAN-109. Existing enrollment/assignment timestamps are unrelated to status-change audit persistence and are preserved.

Delivery is one task-only local commit with the exact authorized message above. No push, fetch, merge or pull request. The resulting commit hash, changed-file count, post-commit Git status and ahead-of-origin/Duy count are reported in the final handoff; the report does not embed its own commit hash.
