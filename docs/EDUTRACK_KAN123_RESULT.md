# KAN-123 — Reports & Analytics implementation and acceptance

Date: 02/12/2026 (Vietnam, UTC+7). Branch: `Duy`.

## Requirement coverage

CM-05 is implemented through Financial, Students and Classes, preserving the underlying Tuition and Revenue report APIs and Excel exports. AD-08 is implemented through Financial (authorized tuition information only) and Students. Existing management routes and layouts remain in use. Financial is the default for both roles. Center Manager tabs are exactly Financial, Students, Classes; Admin Staff tabs are exactly Financial, Students. There are no nested Tuition/Revenue tabs. The Financial workspace uses one Vietnam month/year selection with separate invoice-billing and payment-receipt scopes, independently loaded data, and one detailed table at a time.

Owner manual acceptance is complete. The owner officially approved KAN-123 and authorized the final commit, push to origin/Duy and pull request to main. No further feature, UI or business-logic changes are authorized. Commit, push and actual GitHub Actions status are reported in the release handoff; no merge is performed.

## Final acceptance and commit preparation

The approved implementation is frozen. The final pre-commit fetch confirmed Duy matches origin/Duy; origin/main is an ancestor, with two existing Duy-only CI/Center Settings commits before KAN-123. No main-side commits or integration conflicts require incorporation. The KAN-123 commit contains only reviewed Reports production source, automated tests, the required test-project exclusion/ignore rules and this consolidated report. A Duy-to-main PR also includes those two pre-existing branch commits; they are not new KAN-123 changes.

All accepted evidence was reconfirmed: 296 frontend tests, 216 isolated report assertions, 27 tuition policy checks, 18 tuition generation policy checks, frontend lint/typecheck/build, backend build, four Chromium role/viewport scenarios and actual XLSX inspection. The report project was additionally built in Release and the root policy runner rerun successfully with the nested Reports sources present. The existing GitHub Actions workflow uses explicit projects; TuitionPolicy.Tests.csproj excludes Reports/**/*.cs so the new console entry point does not enter the policy build. The workflow is unchanged. It runs the existing offline CI checks, not the isolated 216-assertion MySQL harness; those assertions remain independently verified local acceptance evidence. Local Release confirmation uses the installed SDK 10 targeting net8.0; actual hosted CI selects SDK 8 and is checked after the push/PR. Evidence remains local under tmp/reports/release/.

No schema, entity, mapping, migration, normal startup/seeder, database configuration or credential changes are included. No database operation was required for commit preparation. SafeDevHost, tmp/, screenshots, workbooks, logs, synthetic data outside tracked test source, backups and build artifacts are excluded. Existing local evidence links in this report are intentionally not published artifacts. The final PR and hosted CI results are provided separately to avoid embedding a self-referential commit hash or premature CI result in this commit.

## Permissions and endpoints

All report actions require an authenticated management identity. The same category check runs before either reading data or generating a workbook. Authorization uses the existing role claims and management policy; a query-string `role` is ignored.

| Category | Read | Excel | Authorized roles |
| --- | --- | --- | --- |
| Students | `GET /api/reports/students` | `GET /api/reports/students/export` | Center Manager, Admin Staff |
| Classes | `GET /api/reports/classes` | `GET /api/reports/classes/export` | Center Manager |
| Tuition | `GET /api/reports/tuition` | `GET /api/reports/tuition/export` | Center Manager, Admin Staff |
| Revenue | `GET /api/reports/revenue` | `GET /api/reports/revenue/export` | Center Manager |
| All-period overdue balance | `GET /api/reports/tuition/overdue?classId=…` | No new workbook | Center Manager, Admin Staff |

Anonymous requests receive 401. Authenticated users without the required category permission receive 403. The former anonymous tuition export is protected. Manager/Admin multi-role accounts retain manager access; Admin/Teacher accounts gain no Class or Revenue permission. Workbook role attribution comes from the authenticated authorized management role.

## Data sources and calculation rules

All production report queries use `AsNoTracking`; reports never call `SaveChanges`, invoice generation, enrollment mutations, status transitions or payment commands. The existing four category reads and exports both call `ReportReadService.Read`. The new independent debt aggregate calls `ReportReadService.ReadOverdue`. Each response calculates its totals and charts from its complete filtered row set and captures one server report timestamp. Exports perform a fresh read with the same filters; concurrent business changes between preview and export can therefore change results. No stored snapshots are created.

### Students

- Source: `Users` with an existing `UserRoles → Role` relationship identifying `student`. Each user is selected once even with multiple roles/enrollments. Parent-only users are excluded.
- All account statuses are included by default. Cards count Total, Active, Inactive and Locked; the existing account badge handles presentation.
- Grade uses `User.GradeId → Grade`, including inactive historical grades. Missing grade relationships are displayed as Unassigned; unassigned filtering is explicit.
- Effective enrollments count distinct class IDs using the existing effective-relationship predicate from `AccountStatusService.DeactivationBlockers`: active enrollment, no drop timestamp, class neither completed nor cancelled, and no stored end date before the report's Vietnam date. A suspended/inactive class can retain an effective relationship. Account status does not enter the predicate, so locking a student does not remove valid enrollments. No enrollment record or class status is changed.
- Chart: actual grade distribution. Table: Student, Grade, Active Enrollments, Status. Filters: search, grade, account status.

### Classes

- Source: persisted `Classes`, `Subjects`, `Grades`, `StudentClasses`, `TeacherClasses`, `TaClasses` and staff names. Subject joins preserve classes with missing historical references; no reference status filter hides inactive subjects/grades.
- Class status is read verbatim. Total includes unexpected legacy statuses; the status selector and detailed rows retain them. The four named status cards count Upcoming, Active, Inactive and Completed without deriving status from dates.
- Students count distinct effective enrollment IDs as described above. Teacher and assistant assignments use their persisted active relationship status and distinct staff IDs, independently of the student collection. Locked accounts do not remove retained relationships.
- Staff names wrap within constrained cells and expose full text through titles. The table includes subject, grade, student count, teachers, assistants, stored start/end dates and status.
- Filters: search, subject, grade, persisted class status. There is no Classes chart. The five status KPI cards, filtered Class Details table, ten-row pagination and complete Excel export retain their existing data and enrollment counts.

### Tuition

- Source: stored `TuitionInvoices` billing month/year, amount due, due date and status; associated persisted `Payments` amounts. Search includes student name/code, class and invoice reference.
- Defaults to the server Vietnam month/year. The UI also defaults from the Vietnam calendar, provides all 12 months and persisted billing years plus the current year.
- Total Tuition Due sums stored invoice amounts in scope. Collected sums all persisted payments allocated to those invoices, regardless of payment month.
- Outstanding sums `max(0, stored amount due − summed payments)` per invoice. Existing additional charges are already in stored invoice amounts and are not added again. Historical overpayments remain collected and never produce negative outstanding debt.
- Status delegates to the existing `TuitionPolicy.ResolveStatus`, including exceptional `pending_adjustment`. Partial-payment filtering uses the existing positive-paid/positive-balance rule; partial payment can also be overdue. Canonical status presentation remains Paid/Unpaid/Overdue/Pending Adjustment rather than inventing a persisted partial status.
- Overdue is the positive balance whose due date is before the report's Vietnam date, excluding pending adjustments, consistent with the existing tuition metrics policy. It is a subset of outstanding.
- Financial's Tuition Collection uses comparison columns for Collected and Outstanding, directly from the tuition response. Overdue remains in canonical invoice status, filters and Excel summaries; it is no longer a visible Financial KPI card. These values are not treated as pie segments, so historical overpayments cannot create a misleading part-of-whole pie. Collected remains in the original tuition workbook Summary.
- Details show student, class, billing period, total due, paid, outstanding, due date, canonical status and invoice reference. Details opens a read-only modal from the same report response and timestamp.
- Filters: search, billing month/year, class, status. Missing invoice student/class relationships retain the invoice with explicit unknown labels.

### Revenue

- Source: persisted `Payments`, starting from each transaction and left-joining invoice, student and class. There is no student/account/enrollment status restriction, and invoice amounts are never counted as receipts.
- The existing payment model has no pending/failed transaction status field. Existing tuition/payment calculations treat persisted payment rows as confirmed receipts; reports follow that policy. Non-cash management entry already requires external verification. Reports do not infer an additional success flag or fabricate pending/failed records.
- Stored `PaidAt` is UTC under existing payment writes. Date ranges convert Vietnam midnight to UTC using inclusive start and exclusive next-day end. Display and monthly grouping convert back to UTC+7.
- Total Revenue sums each matching persisted payment once; Total Transactions counts those payment IDs. Cash uses the actual `cash` method. Electronic Payments sums the supported `bank_transfer`, `vnpay`, `momo` methods. Legacy methods stay separately visible in details and the payment-method chart and are not silently classified as electronic.
- Orphaned historical payments remain in unfiltered revenue with Unknown student/class, their persisted invoice ID reference and original payment method. A class filter necessarily selects payments whose invoice identifies that class.
- The Financial month/year selection supplies the monthly payment-date range and the common class filter. Payment method and payment search (including transaction code) affect monthly receipts and the annual receipt trend; invoice status and invoice search affect tuition only. The yearly chart separately queries 01 January through 31 December of the selected year. Its title and note distinguish that yearly trend from the monthly Revenue KPI and monthly payment-method distribution. Revenue is cash collection, not profit.

## Final Financial and Classes corrections — 02/12/2026

This section supersedes the prior Total Outstanding / Monthly Balance and Classes-chart refinements. Students is out of scope and unchanged.

| Order | Center Manager | Admin Staff | Scope |
| --- | --- | --- | --- |
| 1 | Tuition Due | Tuition Due | Stored invoice amounts in selected billing month/year and applicable invoice/class filters |
| 2 | Revenue | Collected | Manager: actual payments received in selected Vietnam month; Staff: payments allocated to selected billing-period invoices |
| 3 | Outstanding | Outstanding | Existing remaining balances of selected billing-period invoices; never Tuition Due minus Revenue |
| 4 | Total Overdue | Total Overdue | Remaining overdue balances across all billing periods/years, class filter only |

The approved card dimensions, typography, VND format and responsive four-card layout are preserved. Total Overdue uses the existing red circle-alert icon. Definitions are available through accessible information buttons; no persistent helper captions were added. Invoice overdue status/filter and monthly Excel Overdue remain unchanged.

### Corrected all-period overdue calculation

GET /api/reports/tuition/overdue accepts only optional positive classId. It returns totalOverdue, classId, generatedAt (Vietnam offset) and explicit scope "Overdue invoices across all billing periods and years". Both existing management roles are authorized. The obsolete tuition/outstanding endpoint and its DTO/API/hook/service consumers were removed; no fallback substitutes monthly debt for overdue debt.

ReportReadService.ReadOverdue projects existing TuitionInvoices and their Payments using AsNoTracking. It captures the current server timestamp once, converts it to UTC+7, and selects persisted due dates strictly before that Vietnam calendar date. It calls the existing TuitionPolicy.ResolveStatus and excludes pending_adjustment. The result sums max(0, stored AmountDue − summed invoice payments) per eligible invoice. Additional charges already included in stored amounts are not added again. Partial payments reduce only their own invoice balance; fully paid/overpaid invoices contribute zero and cannot offset unrelated debt. Due-today and future invoices are excluded. No account/class lifecycle join discards historical overdue debt.

Month/year, record search, invoice status, payment method and table pagination do not enter the aggregate request or cache key. Class filtering does apply. Requests remain abortable; failures show an unavailable card and meaningful retry state while other valid financial data stays visible. No failure becomes a fabricated zero. Admin Staff never requests, receives, displays or exports Revenue data.

### Runtime diagnosis and safe activation

The normal development DLL last written at 03:16:47 UTC on 02/12/2026 has module ID 6390f421-850d-4b4a-b92a-3714430dae71. Reflection shows only the existing {category} and {category}/export report GET routes: neither aggregate was compiled into that DLL. This confirms the stale-build mismatch behind the previous unavailable aggregate; it was not a frontend totalOverdue mapping issue. The frontend uses /api/reports/tuition/overdue through the existing auth headers and Vite /api proxy to localhost:5036.

At initial inspection the prior API process/listener existed. By the authenticated probe it was no longer running; both management requests to port 5036 received connection refused, with no HTTP status or response body. No claim is made that a 404 was observed from that stopped process. This task did not stop it. Read-only probes obtained actual active management identities and their persisted roles, generated short-lived diagnostic bearer tokens without logging them, and performed GET requests only.

Normal Program.cs unconditionally calls DbSeeder.SeedAsync. The seeder includes CREATE TABLE and business-record writes, and there is no supported skip-seed switch. Running normal dotnet run would therefore violate the freeze. Production Program.cs, seeder, database configuration and credentials were left unchanged.

A temporary ignored SafeDevHost launcher was generated from the original startup code, omitting the entire seeder scope. It references the updated production backend assembly and retains its controller/auth/service registrations and existing development configuration. Its additional middleware permits only GET, HEAD and OPTIONS; mutation requests are rejected with 405. It was built into tmp/, started on the unused normal port 5036, and successfully queried against existing development data. No migration, schema operation, normal startup or business write was run.

Authenticated runtime results for both persisted Center Manager and Admin Staff identities: monthly Tuition 200; new tuition/overdue 200 with a numeric totalOverdue of 2,900,000 VND at the observed report timestamp; obsolete tuition/outstanding 404. Live Swagger advertises tuition/overdue. This is a real development-data read, separate from the isolated synthetic test amounts below. [Before/old-binary evidence](../tmp/reports/final-corrections/runtime-before.json), [updated running API evidence](../tmp/reports/final-corrections/runtime-after.json), [safe startup log](../tmp/reports/final-corrections/safe-host.log).

The read-only no-seed launcher was used locally for owner Reports acceptance on localhost:5036. It intentionally rejects login and other POST/PUT/PATCH/DELETE requests; use an existing authenticated session. It is a temporary local acceptance process, not a production startup change. If stopped, the exact safe relaunch command from the repository root is:

~~~powershell
dotnet tmp/reports/final-corrections/safe-host-bin/Debug/net8.0/SafeDevHost.dll --urls http://localhost:5036
~~~

If regeneration is needed, run node tmp/reports/final-corrections/prepare-safe-host.mjs, then build its SafeDevHost.csproj with UseAppHost=false and BaseOutputPath pointing to tmp/reports/final-corrections/safe-host-bin/. These ignored artifacts remain outside commits. The unchanged normal launcher must not be used during the freeze because it still invokes seeding. No additional startup refactor or seed-disable production option was introduced.

### Classes and chart presentation

Classes now contains only its existing tabs, search/grade/subject/status filters, five KPI cards, Class Details table, pagination and Export Excel. Students by Class and its surrounding chart container are not rendered; no replacement or blank chart space remains. Existing class API payloads, enrollment counts and status statistics are unchanged. Distinct collection, calendar, book, pause and check-circle icons/colors are preserved. The shared chart component remains available to Financial and Students.

The financial chart title is exactly Revenue Trend for every selected year. Its query still covers that selected full year, with January–December labels and unchanged amounts/tooltips. Tuition Collection and Payment Methods retain their scopes and presentation. Invoices/Payments, ten-row pages, search, invoice details, independent source failures, mint keyboard focus and mouse-outline fixes are retained. No Students KPI, chart, filter, table, API, calculation, export or specific style was changed.

### Isolated financial and regression evidence

Synthetic fixtures exist only in the guarded disposable server, never in development.

| Class 100 invoice | Unpaid balance (VND) | Included in Total Overdue on 02/12/2026 |
| --- | ---: | --- |
| September 2024 | 1,500,000 | Yes |
| October 2025 | 1,000,000 | Yes |
| November 2025 | 1,500,000 | Yes |
| December 2026, due 31/12/2026 | 1,800,000 | No |

December selected: Outstanding is 1,800,000; Total Overdue is 4,000,000. Paid/overpaid historical invoices add no debt. With all classes, December Tuition Due and Outstanding are 1,800,100, Revenue is 235 and Total Overdue is 4,000,260. November Tuition Due is 520, Collected 385, Outstanding 160, monthly Overdue 60 and Revenue 40; all-period Total Overdue remains 4,000,260. Class 2 Total Overdue is 160, excluding its pending-adjustment balance; the overpaid-only class is zero. Month/year/detail filter changes leave the all-period aggregate unchanged; class changes narrow it.

Additional isolated transaction fixtures were rolled back before browser acceptance. They verify a due-today invoice remains excluded through its Vietnam due date; a partly paid overdue 100 invoice with 30 paid contributes 70; a pending adjustment contributes nothing; an overpayment contributes nothing; and debt becomes overdue precisely at Vietnam midnight. Existing monthly overdue and the aggregate agree for identical eligible invoices. The November invoice / December receipt scenario remains covered without combining Collected and Revenue.

| Check | Final result |
| --- | --- |
| Complete frontend suite | 296 passed; zero failures/skips |
| Lint / typecheck / production build | All exit 0; existing lint/bundle warnings retained |
| Backend report build | Passed; two NU1900 feed-availability warnings, zero errors |
| Report/financial/HTTP authorization/Excel assertions | 216 passed |
| Existing tuition / generation policy runners | 27 / 18 passed, no database access |
| Chromium | Four passed scenarios: both management roles at 1440px and 390px |
| Actual XLSX inspection | All four category workbooks reopened and verified |
| Git diff check | Passed |

The original 185 report assertions remain intact. Prior aggregate/chart expectations were updated only where superseded by the owner's new requirements; six overdue policy/boundary/removal assertions were added. No tests were skipped or weakened. Chromium verifies exact KPI order, danger icon, real aggregate mapping, invariance and class filtering, errors/retry, stale scopes, staff Revenue isolation, annual chart scope/title, invoice/payment switching, search/details, fixed pagination, empty/loading states, authorized real downloads and chart pointer/keyboard interaction. Classes has no chart or chart container; its filters, twelve-class active subset, search/reset and 10+8 full-result pages still work. Students retains its existing regression coverage unchanged.

Actual downloaded XLSX files were reopened with ClosedXML: Summary/Details, complete Student 16 and Class 18 rows, native numeric currency/counts/dates, safe literal formula-like text, role attribution, filenames and filters. November Tuition retains 5 rows and 520 due / 385 collected / 160 monthly Outstanding / 60 monthly Overdue. December Revenue retains 3 transactions totaling 235. Total Overdue is not inserted into or substituted for the monthly workbook metrics. Class enrollment counts remain in table and Excel. Existing read/export/aggregate authorization covers anonymous 401, unauthorized roles 403, Staff Class/Revenue 403, multi-role policy and role spoofing.

Evidence: [frontend tests](../tmp/reports/final-corrections/frontend-tests.log), [exit codes](../tmp/reports/final-corrections/frontend-exit-codes.log), [lint](../tmp/reports/final-corrections/lint.log), [typecheck](../tmp/reports/final-corrections/typecheck.log), [build](../tmp/reports/final-corrections/build.log), [backend build](../tmp/reports/final-corrections/backend-build.log), [216 assertions](../tmp/reports/final-corrections/backend-tests.log), [Chromium](../tmp/reports/final-corrections/browser.log), [XLSX inspection](../tmp/reports/final-corrections/download-inspection.log), [tuition policy](../tmp/reports/final-corrections/tuition-policy.log), [generation policy](../tmp/reports/final-corrections/tuition-generation.log).

### Files changed in this correction

Backend: ReportsController.cs, ReportData.cs and ReportReadService.cs only. Frontend: reportsApi.ts, useReportRead.ts, financialReportPresentation.ts, FinancialReportWorkspace.tsx, ReportKpis.tsx (overdue icon mapping), ReportsWorkspace.tsx (Classes-only chart omission), reportPresentation.ts (no Classes chart model) and ReportCharts.tsx (preserve concise annual labels without year in title). Tests: backend.Tests/Reports/Program.cs, financialReportPresentation.test.mjs and reportPresentation.test.mjs. This existing handoff is updated; no separate task document was created.

Production source/config manifests: [backend before](../tmp/reports/final-corrections/backend-before.txt), [backend after](../tmp/reports/final-corrections/backend-after.txt), [frontend before](../tmp/reports/final-corrections/frontend-before.txt), [frontend after](../tmp/reports/final-corrections/frontend-after.txt). Only the three permitted backend files changed in this correction. Entities, mappings, migrations, schema scripts, configuration, credentials, normal startup/seeder, payment processing, tuition generation, existing exports and Student-specific files remain unchanged. Development migration history was read in explicit read-only transactions before and after safe activation: both contain 15 rows and SHA-256 50A1522FEC085FFE29E2E7C04E541B769B1FD1E6C75088C0942A4C0A67B5121F. [Before](../tmp/reports/final-corrections/history-before.json), [after](../tmp/reports/final-corrections/history-after.json). No development record writes or database operations beyond SELECT/read-only transaction controls were performed by this task. History equality is not a full business-record checksum and does not establish absence of unrelated concurrent writes.

## Shared workspace and export behavior

- Each main report retains its own filters without carrying incompatible filters into another report. Financial retains its selected period, common class and separate invoice/payment filters across main navigation. Manager's compact Invoices / Payments selector changes the one detailed table, relevant filters and pagination without changing the financial period. Staff sees Invoices directly. Scope distinctions remain available through accessible information popovers and export metadata. Chart titles are Tuition Collection, Revenue Trend, Payment Methods and Students by Grade. The Revenue Trend title identifies its annual scope; other Financial charts use the selected month. All report tables now use the existing management ten-row page size without a page-size selector. Page state resets/clamps on scope changes; totals, charts and Excel exports remain independent of table pagination.
- Each report has explicit loading, confirmed-empty, failure and retry states. Required read failures hide metrics rather than presenting misleading zero totals. Aborted/stale reads cannot overwrite a newly selected scope.
- Existing PageHeader, breadcrumbs, ManagementDashboardKpi, InitialsAvatar, domain badges, Class Details tab styling, TableToolbar, Pagination, DataState, ModalSurface, ModalIcon, Bootstrap Icons and VND formatter are reused. There is no installed or used chart runtime in this frontend; ApexCharts references are unused legacy stylesheet rules. Responsive SVG column/donut charts provide axes, focused/hovered exact-value tooltips and legends without installing a package. All new styling is scoped to Reports.
- Export Excel remains a header action. In Financial, the existing Export Report modal offers Tuition Report or Revenue Report to Manager, and Tuition Report only to Staff. It shows the selected monthly billing/receipt period, Excel (.xlsx), Current filters, Cancel and Confirm Download. Revenue export uses the selected financial month, not the annual chart range. Student/Class exports remain unchanged. A synchronous request lock prevents duplicate submissions; controls are disabled while exporting. Failures retain the modal with an inline error. Success is shown only after a successful XLSX response is received and the browser download is initiated.
- ClosedXML writes exactly Summary and Details sheets. Summary contains the report title, configured `center_name`, Vietnam generation timestamp, authorized role, applied filters, numeric KPI values and matching record count. Details includes all matching records, independent of UI pagination, numeric counts/currency and native Excel dates with `dd/MM/yyyy` or `dd/MM/yyyy HH:mm` formats. Widths are bounded for readability. User-controlled text is written as literal string values with quote-prefix style, never formulas.
- Filenames follow `EduTrack_Student_Report_YYYYMMDD.xlsx`, `EduTrack_Class_Report_YYYYMMDD.xlsx`, `EduTrack_Tuition_Report_YYYYMMDD.xlsx`, and `EduTrack_Revenue_Report_YYYYMMDD.xlsx`.

## Changed files

| File | Purpose |
| --- | --- |
| `Capstone2/backend/Controllers/Management/ReportsController.cs` | Authorized report reads and category-specific exports; remove anonymous access and role-query attribution |
| `Capstone2/backend/Services/Reports/ReportData.cs` | Read-only filter and response contracts |
| `Capstone2/backend/Services/Reports/ReportReadService.cs` | Shared calculations and persisted-data queries for four reports |
| `Capstone2/backend/Services/Reports/IReportExportService.cs` | Category/filter export contract |
| `Capstone2/backend/Services/Reports/Implementation/ReportExportService.cs` | Shared ClosedXML Summary/Details generation |
| `Capstone2/backend/Helpers/DependencyInjection/ManagementServiceExtensions.cs` | Report read service and clock registration |
| `Capstone2/frontend/src/api/reportsApi.ts` | Authenticated reads, errors and actual Excel download initiation |
| `Capstone2/frontend/src/GUIs/pages/admin/shared/ReportsWorkspace.tsx` | Shared report tabs, scope, charts, metrics, details, pagination and export modal |
| `Capstone2/frontend/src/GUIs/pages/admin/shared/reports-workspace.css` | Compact mint workspace and responsive charts/tables |
| `Capstone2/frontend/src/GUIs/pages/admin/shared/ReportCharts.tsx` | Responsive SVG column/donut charts, axes, tooltips, legends and empty state |
| `Capstone2/frontend/src/BLL/services/reportPresentation.ts` | UI-only labels and chart presentation; confirmed zero-month display |
| `Capstone2/frontend/tests/reportPresentation.test.mjs` | Presentation and scope-preservation checks |
| `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerReportPage.tsx` | Existing route delegates to manager workspace |
| `Capstone2/frontend/src/GUIs/pages/admin/AdminStaff/AdminStaffReportPage.tsx` | Existing route delegates to staff workspace |
| `Capstone2/backend.Tests/Reports/Program.cs`, `Reports.Tests.csproj` | Guarded isolated MySQL report, XLSX and HTTP authorization acceptance |
| `Capstone2/backend.Tests/TuitionPolicy.Tests.csproj` | Exclude nested report runner from the existing policy executable |
| `.gitignore` | Keep report test source eligible for future commits despite local backend-test ignores |
| `docs/EDUTRACK_KAN123_RESULT.md` | This consolidated report |

## Verification results

| Check | Result |
| --- | --- |
| Complete frontend unit suite | 296 passed, 0 failed, 0 skipped |
| Frontend lint | Passed with existing warnings; no new report-file warnings in final run |
| Frontend typecheck | Passed; also executed by final production build |
| Frontend production build | Passed; existing large-bundle warning remains |
| Backend build | Passed using isolated BaseOutputPath to preserve the normal development binaries; two NU1900 vulnerability-feed availability warnings |
| Existing tuition policy runner | 27 passed, no database access |
| Existing tuition generation policy runner | 18 passed, no database access |
| Isolated report/MySQL/XLSX/HTTP runner | 216 assertions passed (original report regressions retained; overdue aggregate coverage expanded) |
| Focused Chromium | Both roles at 1440px and 390px; authorized tabs, distinct columns/metrics/charts, filters, second-page rows, filter page reset, loading, confirmed empty, read failure/retry, invoice detail, real authorized XLSX downloads and modal failure/retry |
| Git diff whitespace check | Passed |

The report runner uses a separate MySQL server on loopback port 33309 with a generated data directory under `tmp/reports/edutrack-report-mysql-*` and a unique `kan123_reports_*` fixture database. It refuses fixture writes unless port and data-directory identity match. Only that disposable test schema is created/populated/deleted. No migrations are executed. Its custom API host excludes the normal application startup seeder. Synthetic data is exclusively for isolated tests; none is part of production reporting.

After automated acceptance, the disposable fixture schema was removed and both the fixture API host and isolated MySQL server were stopped; [cleanup evidence](../tmp/reports/final-corrections/cleanup.log). The separate no-seed launcher is temporary local acceptance infrastructure only and is excluded from the commit. QA scripts, browser profiles, screenshots and workbooks remain ignored under `tmp/reports/` for local review.

Backend coverage includes unique student accounts and multi-role counting; active/inactive/locked totals; multiple effective enrollments and dropped enrollment exclusion; retained locked relationships; historical/inactive grades and subjects; all class statuses including unknown legacy values; multiple teachers/assistants without student multiplication; combined grade/subject filters; missing references; billing versus payment period; full/partial/overpaid invoices; additional charges already included in stored amounts; outstanding/overdue scope; pending-adjustment handling; Vietnam midnight/month/year boundaries; separate supported and legacy payment methods; orphan payments; and the full read/export role matrix including anonymous and spoofed role parameters.

Actual workbooks are generated and reopened with ClosedXML for all categories. Assertions verify two worksheets, category title, configured center name, full filtered record counts despite pagination parameters, numeric currency cells, actual Excel timestamps, every KPI matching the JSON report, literal formula-like names and no formulas. The Chromium downloads use the actual isolated backend, not mocked XLSX responses. Student browser export contains all 16 matching fixture rows while the table shows only 10 per page.

Local evidence is intentionally outside `docs/` and ignored by Git:

- [Backend assertions](../tmp/reports/backend-tests.log), [browser acceptance](../tmp/reports/browser.log), [browser request/results log](../tmp/reports/browser-results.json), [download inspection](../tmp/reports/download-inspection.log).
- [Frontend suite](../tmp/reports/frontend-tests.log), [lint](../tmp/reports/frontend-lint.log), [production build](../tmp/reports/frontend-build.log), [tuition policy](../tmp/reports/tuition-policy.log), [generation policy](../tmp/reports/tuition-integration.log).
- Generated backend workbooks: [Students](../tmp/reports/students.xlsx), [Classes](../tmp/reports/classes.xlsx), [Tuition](../tmp/reports/tuition.xlsx), [Revenue](../tmp/reports/revenue.xlsx). Actual browser downloads are in `tmp/reports/downloads/`.

## Desktop and mobile screenshots

Screenshots use the isolated synthetic fixtures, with real report API responses. Other layout reads are stubbed by the browser harness; they are not acceptance evidence for unrelated modules. Images remain local under `tmp/` and are excluded from commits.

| Report / state | Desktop | Mobile |
| --- | --- | --- |
| Center Manager Financial — Invoices | [1440px](../tmp/reports/final-corrections/center-manager-1440-financial.png) | [390px](../tmp/reports/final-corrections/center-manager-390-financial.png) |
| Center Manager Financial — Payments | [1440px](../tmp/reports/final-corrections/center-manager-1440-payments.png) | [390px](../tmp/reports/final-corrections/center-manager-390-payments.png) |
| Admin Staff Financial | [1440px](../tmp/reports/final-corrections/admin-staff-1440-financial.png) | [390px](../tmp/reports/final-corrections/admin-staff-390-financial.png) |
| Center Manager Students | [1440px](../tmp/reports/final-kpi/center-manager-1440-students.png) | [390px](../tmp/reports/final-kpi/center-manager-390-students.png) |
| Center Manager Classes | [1440px](../tmp/reports/final-corrections/center-manager-1440-classes.png) | [390px](../tmp/reports/final-corrections/center-manager-390-classes.png) |
| Admin Staff Students | [1440px](../tmp/reports/final-kpi/admin-staff-1440-students.png) | [390px](../tmp/reports/final-kpi/admin-staff-390-students.png) |
| Tuition failure with valid Revenue retained | [1440px](../tmp/reports/final-corrections/center-manager-1440-tuition-error.png) | [390px](../tmp/reports/final-corrections/center-manager-390-tuition-error.png) |
| Revenue failure with valid Tuition retained | [1440px](../tmp/reports/final-corrections/center-manager-1440-revenue-error.png) | [390px](../tmp/reports/final-corrections/center-manager-390-revenue-error.png) |
| Export error retained in modal | [Manager desktop](../tmp/reports/final-corrections/center-manager-1440-export-error.png) | [Staff mobile](../tmp/reports/final-corrections/admin-staff-390-export-error.png) |
| Mouse interaction without black outline | [Manager desktop](../tmp/reports/final-corrections/center-manager-1440-chart-mouse.png) | [Staff mobile](../tmp/reports/final-corrections/admin-staff-390-chart-mouse.png) |
| Mint keyboard focus | [Manager desktop](../tmp/reports/final-corrections/center-manager-1440-chart-keyboard.png) | [Staff mobile](../tmp/reports/final-corrections/admin-staff-390-chart-keyboard.png) |
| All-period overdue example | [Manager desktop](../tmp/reports/final-corrections/center-manager-1440-debt-example.png) | [Staff mobile](../tmp/reports/final-corrections/admin-staff-390-debt-example.png) |
| Aggregate unavailable with valid monthly values | [Manager desktop](../tmp/reports/final-corrections/center-manager-1440-outstanding-error.png) | [Staff mobile](../tmp/reports/final-corrections/admin-staff-390-outstanding-error.png) |

## Database freeze evidence

- The original implementation began on `Duy` with a clean tree. This final refinement began on `Duy` with the accepted implementation already uncommitted; that work was preserved.
- SHA-256 manifests for all 80 tracked files under existing migrations, entity definitions, EF context/mapping sources and database scripts match before and after implementation. No new file exists in those paths. This includes unchanged migration snapshots and runtime mappings.
- During the original implementation, development migration history was inspected using only a read-only transaction and a SELECT. Both successful observations contain 15 rows and the identical SHA-256 `50A1522FEC085FFE29E2E7C04E541B769B1FD1E6C75088C0942A4C0A67B5121F`. Evidence: [before](../tmp/reports/history-before.txt), [after](../tmp/reports/history-after.txt), [source files before](../tmp/reports/database-files-before.txt), [source files after](../tmp/reports/database-files-after.txt).
- The first migration-history probe failed during sandbox Windows TLS authentication. The identical read-only probe succeeded with normal Windows credentials; no connection configuration or credential was changed.
- The normal development entrypoint was never started by this task because it invokes `DbSeeder.SeedAsync`. Original fixture verification used the isolated host; final runtime verification additionally used the temporary no-seed launcher described above. No development business write, migration command, schema alteration, reset, reseed or restore was performed by this task.
- Limits: the first successful development-history observation was after code implementation, before the final verification comparison; the source-file baseline was before implementation. Migration-history equality is not a full database-content comparison and cannot prove the absence of unrelated concurrent writes. No development business-record dump or full checksum was taken.

## Remaining limits and manual acceptance

- Owner manual acceptance is complete and KAN-123 is approved. The corrected aggregate has been verified against existing development data through the running temporary no-seed, read-only launcher; its normal startup remains unchanged and still invokes a seeder. See the exact safe relaunch procedure above.
- Persisted payments have no pending/failed-state column. The report cannot independently reconstruct a gateway's unsettled attempt history or verification history; it follows the existing confirmed-receipt persistence contract.
- Unknown historical payment methods remain in total revenue, details and charts but outside the named supported electronic-method KPI. Revenue is not profit. Historical student populations/growth and expense accounting are intentionally absent.
- Report reads currently return all matching rows and page them in the UI. This keeps one calculation scope and complete Excel exports for the capstone dataset; no claim is made about performance for very large datasets.
- Existing historical references and financial irregularities are reported, not repaired. No account, class, schedule, tuition-generation, payment-processing, notification or dashboard business logic was changed.
- Financial now uses month/year controls. Report/table timestamps and Excel dates retain the specified day/month/year formats and 24-hour time.
