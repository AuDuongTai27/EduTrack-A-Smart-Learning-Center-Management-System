# KAN-125 — Simplify Center Settings and Align Configuration with Business Rules

> Latest owner acceptance: final refinements and verification are recorded in the last section. The owner confirmed the Sidebar works and authorized the reviewed KAN-125 commit/push after passing verification. Earlier uncommitted/review-pending statements describe prior stages and are superseded by this final authorization.

Implemented December 2, 2026 (Asia/Bangkok) on `Duy`, starting at `30c0d1b048d3e621edca23e06585115cfebe4575` with a clean working tree. The owner approved Option B: two vertically stacked sections without tabs. Changes remain uncommitted for owner review. No push, merge or pull request was created.

## Original problems and focused preflight

- The four-tab editor offered unsupported academic, notification, Quarterly and default-class-status settings. Its due-day limit was 28, despite invoice generation already supporting days 1–31 with calendar clamping.
- One shared draft/saving/feedback state did not provide independent section behavior. Save stayed enabled for unchanged forms, and returned saved values were not reconciled into the form.
- Backend writes allowed retired configuration keys and Admin Staff access. The service threw validation `InvalidOperationException`s while the controller caught `ArgumentException`, allowing invalid requests to become HTTP 500 errors.
- Saves cleared `updated_by` rather than using authenticated identity. Anonymous list/ID reads exposed unrelated settings and updater information.
- Inspected the entity, existing schema/model, repository, service/interface, controller, DTOs, API, DAL, shared context, Settings page, actual key consumers and current tuition generation policy. No broad system audit was performed.

## Implemented behavior

The page title is **Settings**, with the existing **Center Manager / Settings** breadcrumb. Two readable Clean Mint cards replace all tabs:

1. **Center Information:** required full-width Center Name, Phone Number/Email on one desktop row, full-width Address; narrow screens stack the fields. Fixed EduTrack branding is untouched.
2. **Tuition Settings:** read-only Monthly policy, a due-day dropdown with all days 1–31, and exactly “Changes apply to newly generated invoices only.”

Each card owns its draft, confirmed baseline, validation, dirty state, synchronous duplicate-submission guard, saving state and feedback. Its Save Changes button is disabled while unchanged, invalid or saving; forms are unavailable during the initial read. Saving one card never submits or overwrites the other card's draft. Failed and unconfirmed responses retain input. Confirmed server values replace only the saved card's draft/baseline. The existing shared center-settings event refreshes layout names after Center Information persistence. Read errors use the shared page DataState and retry; save errors use compact DataState feedback. Accessible labels, keyboard order and visible focus were checked.

Editable keys are exactly `center_name`, `center_hotline`, `center_email`, `center_address`, `tuition_due_day`. Text is trimmed, Center Name cannot be blank, optional Email is validated, existing API values remain capped at 1000 characters, and due day must be an integer 1–31. The existing table has `setting_key varchar(100)` and `setting_value longtext`; no schema change is needed.

All `tuition_cycle` writes are rejected: Monthly is a fixed business policy. Writes to `academic_year`, `default_class_status`, `operating_grades`, `tuition_reminder_enabled`, `absence_alert_enabled` and `grade_notification_enabled` are rejected with HTTP 400. Unrelated keys such as `currency` and AI configuration are also outside this editor's write contract. No historical settings rows are deleted. If a legacy non-Monthly cycle is returned, the Tuition card explains the actual value and blocks saving rather than silently reconciling it.

## Authorization and reads

- `PUT /api/centersettings/bulk` requires `center_manager`. The controller derives the updater from the authenticated principal; the service also verifies an active Center Manager record. Existing `updated_by` stores that real ID. Client updater IDs are ignored.
- The existing transaction still encloses the complete bulk save. All validation precedes writes; both validation rejection and a synthetic storage failure were verified to leave no partial persistence.
- New `GET /api/centersettings/management` is Center Manager-only and returns supported editor settings, plus a stored cycle if present so legacy conflicts remain visible.
- Existing anonymous `GET /api/centersettings` returns only center name. Anonymous numeric ID lookup returns only the center-name record; private keys return 404. The public DTO contains ID/key/value and no updater properties.
- The shared context continues using the existing public list endpoint. Its unused Academic Year member was removed. CM, Admin Staff, Teacher and TA layouts consume only center name; no authentication flow or role layout was redesigned.

## Actual development database values

SELECT-only inspection of configured `edutrack_dev_fresh`, local MySQL 8.0.44, found:

| Key | Actual stored value |
|---|---|
| `center_name` | `EduTrack Smart` |
| `center_hotline` | `1900 6868` |
| `center_email` | Empty string |
| `center_address` | `123 Nguyen Van Cu, District 5, Ho Chi Minh City` |
| `tuition_due_day` | `10` |
| `academic_year` | `2026 - 2027` — retained historical record |
| `tuition_cycle` | No row |
| Other retired keys | No rows |

`currency` and `ai_evaluation_enabled` keys also exist and were preserved; their private values were not needed for this task. There is **no Quarterly or other unsupported cycle to reconcile**. Monthly is displayed as the approved fixed policy, not written as an invented database default. A second identical SELECT probe after implementation/testing produced an unchanged settings snapshot. No development data was written or reconciled.

## Consumer and tuition preservation

Runtime searches found center-name consumers in the shared management/teaching layouts and the CM dashboard. Other contact information was used only by Settings. No existing invoice, receipt or report renderer consumes these settings; those integrations and historical documents were left unchanged rather than expanded. Static Landing Page data has its own contact/academic values and no dependency on the Settings API; it remains untouched under KAN-50.

The affected-key inventory also found `academic_year` in the unused shared-context member, now removed. Default class status, operating grades and all three retired notification toggles had no operational consumer beyond the old editor; class creation and Grade Management already own their respective rules. `tuition_cycle` and `tuition_due_day` are consumed by `TuitionGenerationService`; its existing Monthly guard and due-date/stale-preview logic remain unchanged.

Tuition generation is unchanged. It already resolves configured due day in the selected billing period, clamps to that month's last day, hashes due-date policy into Preview/Confirm, and retains issued invoices and receipts. Tests verify day 31 yields February 28, 2027; April 30, 2027; and February 29, 2028. Changing due day invalidates a stale preview without writes; a new preview confirms normally. Existing invoice amount, deadline/status and payment/receipt records remain unchanged. No automatic generation, quarterly billing, proration, refund, new job or retroactive adjustment was added. Existing missing-due-day fallback behavior is preserved; the UI shows an unconfigured due day as blank instead of fabricating one.

Viet's approved Upcoming class policy, Grade Management catalogue, Class Details and Manage Sessions implementation are unchanged. No migrations, account-status changes or enrollment changes are included.

## Changed files

- Backend: `Controllers/Queries/CenterSettingsController.cs`, `Models/DTOs/CenterSettingDto.cs`, `Services/Implementation/CenterSettingService.cs`, `Services/Interfaces/ICenterSettingService.cs`, new `Services/Management/CenterSettingPolicy.cs`.
- Frontend: `api/centerSettingApi.ts`, `DAL/centerSettingDAL.ts`, `contexts/CenterSettingsContext.tsx`, new `BLL/services/centerSettingsService.ts`, `GUIs/pages/admin/CenterManager/CenterManagerSettingPage.tsx` and its scoped `center-manager-settings.css`.
- Tests: new `backend.Tests/CenterSettings/{CenterSettings.Tests.csproj,Program.cs}`, `frontend/tests/centerSettings.test.mjs`, `frontend/tests/centerSettings.browser.mjs`; root `backend.Tests/TuitionPolicy.Tests.csproj` excludes the new console test program from its compilation. `.gitignore` includes only the new test source/project while continuing to ignore generated output.
- This single consolidated KAN-125 report. QA probes, isolated databases, logs, browser profiles and screenshots remain ignored under `tmp/kan125/`.

## Verification

| Check | Result |
|---|---|
| Complete frontend unit suite | **275/275 PASS**, zero failures/skips |
| Frontend lint / typecheck / production build | **PASS**, existing lint/compiler bundle advisories remain |
| New Settings offline policy checks | **56 PASS** |
| New Settings policy + isolated MySQL + real JWT HTTP checks | **92 PASS total**, includes offline checks |
| Existing TuitionPolicy / TuitionIntegration offline checks | **27 / 18 PASS** |
| Existing AccountStatus / StudentEnrollment offline checks | **36 / 26 PASS** |
| Existing TuitionIntegration supported database-only mode | **43 PASS**, isolated synthetic MySQL |
| Focused Chromium Settings acceptance | **4 groups PASS**: structure/read recovery, independent validation/save behavior, desktop/mobile keyboard/layout, shared-name/missing/legacy-value behavior |
| Existing static Landing Page tests | **2/2 PASS**; included in full frontend suite |
| Development settings before/after SELECT snapshots | **Identical** |
| Git whitespace check | **PASS** |

Settings integration exercises real production JWT middleware and controllers. It checks unauthenticated 401, 403 for Admin Staff/Teacher/TA/Student/Parent writes and private reads, 400 for retired/fixed/invalid mutations, persisted principal attribution despite a supplied false updater ID, public response projection, historical key retention, atomic rollback, invoice preservation, stale preview rejection and all requested calendar clamps. It uses a new synthetic schema on a verified loopback-only temporary MySQL server under `tmp/kan125/`; it never connects to development data. Browser tests use intercepted fixtures, not live Settings writes. No existing tests were skipped, removed or weakened.

The temporary MySQL server was shut down after verifying both its loopback port and exact task-owned data directory. Development MySQL was left running and untouched.

### Screenshots and local evidence

- [Desktop Settings](../tmp/kan125/browser/settings-1440.png)
- [Mobile Settings](../tmp/kan125/browser/settings-390.png)
- [Keyboard focus, desktop](../tmp/kan125/browser/settings-keyboard-1440.png)
- [Keyboard focus, mobile](../tmp/kan125/browser/settings-keyboard-390.png)

Screenshots were visually inspected for readable labels, two-card structure, desktop columns, mobile stacking, fixed Monthly presentation, footer placement and focus indicators. Evidence: `browser/results.json`, `settings-browser.log`, `frontend-tests.log`, `lint.log`, `typecheck.log`, `build.log`, `settings-offline.log`, `settings-integration.log`, `tuition-database-only.log`, the existing harness logs and `db-{preflight,after}.log` under ignored `tmp/kan125/`.

### Limitations and review status

The pre-existing optional TuitionIntegration full `--mysql` HTTP mode did **not** pass: it failed its API-startup assertion. Its launcher uses `Environment.ProcessPath` while the runner is an apphost, and its HTTP calls also predate authenticated tuition writes. This task does not change that unrelated harness or weaken those assertions. The provided `--database-only` mode passes all 43 database/policy checks; Settings HTTP authorization and attribution are covered separately by the new real JWT server tests. This optional existing harness failure remains documented rather than represented as passing.

Chromium is the only browser engine exercised. Local tools are Node 24.19.0 and .NET SDK 10.0.301 targeting .NET 8 on Windows; local NuGet vulnerability auditing was disabled to avoid network restore lookups. Hosted CI has not been run for this uncommitted work. There is no Settings schema or data reconciliation blocker. Owner review is required before any commit, push, merge or PR.

## Approved UI polish and Sidebar integration — December 2, 2026

This round preserves the existing uncommitted KAN-125 implementation and applies the owner's accepted refinement. The two stacked cards now fill the management content area's inner boundaries instead of stopping at 960px. Compact padding/gaps preserve readability. Center Information uses Center Name/Phone Number in the first desktop row and Email/Address in the second, with all four stacked on mobile. Address is a wrapping, vertically resizable textarea; the name input retains its complete editable value and exposes the full value on hover. Validation, required name indicator and the existing 1000-character limit remain intact.

Section headings are slightly larger, with their existing icons in subtle rounded mint containers. Tuition Settings now has two horizontal configuration rows separated by a fine divider: fixed Monthly is a compact mint badge, and the due-day label/helper sit opposite a compact selector. All 31 option labels are **Day 1** through **Day 31**, retaining numeric values `1`–`31`. Both Save Changes buttons remain bottom-right and independently disabled while unchanged/invalid/saving. Scoped styles provide green enabled, darker green hover and muted mint disabled states. Saving displays a spinner and retains the synchronous duplicate-submit guard; the other section remains independently editable.

### Confirmed Sidebar bug and runtime investigation

Initial probes of the live backend at `http://localhost:5036/api/centersettings` and the Vite proxy at `http://localhost:5173/api/centersettings` both returned HTTP **200** with `[{"settingId":1,"settingKey":"center_name","settingValue":"EduTrack Smart"}]`. The final browser verification read the then-current configured value **`EduTrack Smart Y`**, and both sidebars rendered that actual response; no name is hardcoded in the test or application. The same public read succeeds with an invalid/stale bearer header. Anonymous `/api/centersettings/management` returns **401**, as required. The public JSON matches the frontend mapping. Academic Year is no longer read by the shared context and is not needed for the sidebar. No endpoint, authorization or mapper changes were required in this refinement.

The **reproduced application defect** was in `CenterSettingsContext`: its mounted flag prevented writes after unmount but did not distinguish overlapping initial, retry and post-save reads. An earlier failed public request could complete *after* a newer successful refresh and overwrite the confirmed center name with an error. The independent Settings management read could remain populated, producing “Center information unavailable” in the sidebar while the editor worked. An older successful response could likewise overwrite a newly refreshed name.

Before modifying the context, the production-build browser held an earlier public read, completed a newer refresh successfully, then released the earlier HTTP 503. The retained-state assertion failed and the sidebar error appeared. Evidence is in `tmp/kan125/sidebar-race-before.log` and `browser/sidebar-race-before.png`. The regression also tests a late successful response containing an older name.

The fix assigns every refresh a monotonically increasing version. Only the newest request may update settings, error or loading state; cleanup invalidates outstanding versions. Legitimate failures of the current request still display the existing error and Retry controls. Retrying still requests actual backend values. No hardcoded fallback, hidden current error, automatic data reconciliation or additional polling was introduced.

The owner's original failed HTTP response was not available for forensic capture, and the current live endpoints are healthy. The request-ordering defect above is confirmed by a failing-before/passing-after browser reproduction; this report does not invent a historical HTTP status or claim that Academic Year or authorization caused the owner's original request failure.

### Focused verification and updated screenshots

| Check | Result |
|---|---|
| Complete frontend unit suite | **275/275 PASS**, zero failures/skips |
| Frontend lint / typecheck / production build | **PASS**, existing warnings/advisories remain |
| Settings offline validation/policy checks | **56 PASS** |
| Existing Settings policy, isolated MySQL and real JWT HTTP harness | **92 PASS total**, includes validation, CM-only writes, updater attribution, privacy, rollback, invoice preservation and date clamping |
| Focused Chromium Settings acceptance | **6 groups PASS** |
| Read-only live public endpoint integration | **CM and Admin Staff sidebars visibly render the actual configured name**; final captured value `EduTrack Smart Y` |
| Git whitespace check | **PASS** |

The expanded browser checks preserve unrelated assertions and verify full-width content alignment; the exact desktop field grid/mobile stacking; long text editing/wrapping; badge rather than cycle input; all numeric day values and Day labels; independent dirty/save states; enabled, disabled, darker hover and loading/spinner states; duplicate prevention; confirmed-name refresh; late-error/late-name rejection; current-request error/retry; missing values and unsupported-cycle blocking. Backend saves in browser tests remain intercepted fixtures. The optional live integration only reads the running public endpoint; it does not save development settings.

- [Updated desktop Settings](../tmp/kan125/browser/settings-1440.png)
- [Updated mobile Settings](../tmp/kan125/browser/settings-390.png)
- [Center Manager Sidebar using live configured name](../tmp/kan125/browser/sidebar-center_manager-live.png)
- [Admin Staff Sidebar using live configured name](../tmp/kan125/browser/sidebar-admin_staff-live.png)
- [Desktop keyboard focus](../tmp/kan125/browser/settings-keyboard-1440.png)
- [Mobile keyboard focus](../tmp/kan125/browser/settings-keyboard-390.png)

Screenshots were visually inspected. Live-sidebar screenshots use actual public center-name responses with synthetic authentication/editor fixtures; primary Settings screenshots use isolated fixtures. Evidence remains ignored under `tmp/kan125/polish-{browser,tests,lint,typecheck,build,settings-build,settings-offline,settings-integration}.log` and `browser/results.json`, which records live public responses and button-state colors. The synthetic MySQL server was verified by exact datadir/port and shut down after testing.

### Files changed in this refinement and scope preservation

This round modifies `CenterManagerSettingPage.tsx`, its scoped `center-manager-settings.css`, `contexts/CenterSettingsContext.tsx`, `tests/centerSettings.browser.mjs` and this same consolidated report. The earlier KAN-125 file inventory above still describes the cumulative uncommitted change set.

No backend endpoint/policy, Monthly-only billing, due-date clamping, invoice/history/payment data, mutation permissions, updater attribution, logo, static Landing Page, Class/Grade/Schedule/Notification/account-status rule, or migration changed in this refinement. The previously documented optional Tuition HTTP harness limitation remains outside this UI/context round. No development database writes, commit, push, merge or PR were performed.

## Final refinement, owner acceptance and delivery verification — December 2, 2026

The owner approved the Settings layout and confirmed the configured center name is now displayed correctly. This final round changes only the requested Address input, Email placeholder and Save Changes presentation, plus the corresponding browser expectations and this report. The previously accepted Sidebar implementation is unchanged.

- Address is a single-line input, with the same height as Center Name, Phone Number and Email. Long values remain fully editable and available through the input's title; the existing length limit and validation remain.
- Email placeholder is exactly **Enter email address**.
- Save Changes uses shared EduTrack `btn btn-primary` enabled/disabled/hover styles and standard semibold typography. Removed redundant Settings-specific color overrides. Its spinner, loading/disabled behavior, duplicate guard and each section's independent dirty/save state are preserved.
- Full-width stacked cards, the desktop 2 × 2 field order, mobile stacking, headings/icons/spacing, Monthly badge and numeric Day 1–Day 31 selector remain unchanged.

### Final verification results

| Check | Result |
|---|---|
| Branch / starting commit | `Duy` / `30c0d1b048d3e621edca23e06585115cfebe4575` |
| Complete frontend unit suite | **275/275 PASS**, zero failures/skips |
| Frontend lint / typecheck / production build | **PASS**, existing warnings/advisories remain |
| Focused Settings Chromium acceptance | **6 groups PASS**, including matching field heights, placeholder, semibold buttons and all retained workflow/Sidebar assertions |
| Settings offline policy / complete isolated persistence + real JWT HTTP checks | **56 / 92 PASS**; complete count includes offline checks |
| Existing TuitionPolicy / TuitionIntegration offline checks | **27 / 18 PASS** |
| Existing AccountStatus / StudentEnrollment offline checks | **36 / 26 PASS** |
| Existing supported TuitionIntegration database-only mode | **43 PASS**, including monthly generation, stale preview protection, existing invoice/payment preservation and rollback |
| Static Landing Page tests | **2/2 PASS**, also included in the complete unit suite |
| Read-only development migration probe | **15 applied migrations**, latest `20261201024648_AddUserStatusLogs`; audit table exists |
| Git diff whitespace check | **PASS** |

The Settings integration rerun confirms real Center Manager authorization, rejection of other roles, actual principal `updated_by` attribution despite a supplied false updater ID, HTTP 400 for retired/fixed/invalid mutations, complete bulk rollback, existing invoice/payment preservation, due-day changes invalidating stale previews, and day-31 clamping for February 2027, April 2027 and February 2028. Browser saves use intercepted synthetic responses; SQL persistence tests use a verified temporary MySQL server. That server was shut down after testing. No development data was written, migrated, reset or recreated.

The optional live-public browser variant could not complete in this final round: the owner's development API process was no longer running and the port-5036 read timed out. No application error was reproduced from that unavailable dependency. The development app was not restarted because its startup invokes seeding. The normal self-contained browser suite passes all six groups, including shared-layout refresh/error/retry and stale-response rejection; real production-controller HTTP reads/writes/authorization pass in the isolated Settings harness. Prior live-read proof and the owner's explicit Sidebar confirmation remain recorded above. This is an environment limitation, not a suppressed test or a newly introduced regression. Its attempted output is retained separately as `tmp/kan125/final-browser.log`; the passing complete fixture acceptance is `final-browser-fixtures.log`.

The earlier optional legacy Tuition HTTP launcher limitation remains outside this task. No existing test assertions were removed or weakened to hide it. Supported database-only coverage and the separate real JWT Settings HTTP harness were rerun. No new KAN-125 regression or business-rule conflict was found. Local validation uses Node 24.19.0 and .NET SDK 10.0.301 targeting .NET 8; hosted CI will be checked for the pushed commit and reported separately.

### Reviewed delivery inventory

Exactly **18 relevant files** are included:

1. `.gitignore` — source-only exceptions for the new test harness.
2. `Capstone2/backend.Tests/TuitionPolicy.Tests.csproj` — prevent the nested test program from being compiled into the existing root console harness.
3. `Capstone2/backend.Tests/CenterSettings/CenterSettings.Tests.csproj`.
4. `Capstone2/backend.Tests/CenterSettings/Program.cs`.
5. `Capstone2/backend/Controllers/Queries/CenterSettingsController.cs`.
6. `Capstone2/backend/Models/DTOs/CenterSettingDto.cs`.
7. `Capstone2/backend/Services/Implementation/CenterSettingService.cs`.
8. `Capstone2/backend/Services/Interfaces/ICenterSettingService.cs`.
9. `Capstone2/backend/Services/Management/CenterSettingPolicy.cs`.
10. `Capstone2/frontend/src/api/centerSettingApi.ts`.
11. `Capstone2/frontend/src/DAL/centerSettingDAL.ts`.
12. `Capstone2/frontend/src/BLL/services/centerSettingsService.ts`.
13. `Capstone2/frontend/src/contexts/CenterSettingsContext.tsx`.
14. `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/CenterManagerSettingPage.tsx`.
15. `Capstone2/frontend/src/GUIs/pages/admin/CenterManager/center-manager-settings.css`.
16. `Capstone2/frontend/tests/centerSettings.test.mjs`.
17. `Capstone2/frontend/tests/centerSettings.browser.mjs`.
18. This consolidated `docs/EDUTRACK_KAN125_RESULT.md`.

Reviewed the complete implementation/test diff and untracked source inventory. Credentials, appsettings/environment files, screenshots, logs, database dumps and temporary QA scripts/data are excluded. No migrations, Landing Page source, Class/Grade/Schedule/Notification/account-status implementation or unrelated documents are included. Evidence stays ignored under `tmp/kan125/final-*` and `browser/`. Updated desktop/mobile screenshots at the links above now show the final single-line Address input and shared primary buttons.

The owner explicitly authorizes the final commit **`CM - Simplify center settings and enforce configuration policies`** and a push to **`origin/Duy`** once validation and staged whitespace checks pass. No automatic merge into `main` or PR creation is authorized. Hosted Actions results and the resulting revision will be reported in the final handoff rather than asserted from local checks.
