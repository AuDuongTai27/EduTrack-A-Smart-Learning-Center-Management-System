# EduTrack — GitHub Actions CI

Ngày kiểm tra local: 07/11/2026, Asia/Bangkok.

> Đây là báo cáo thiết lập ban đầu, trước lần push xác minh. Trạng thái của commit được push sau đó phải đối chiếu trực tiếp trên GitHub Actions.

Đã thêm một workflow `.github/workflows/ci.yml` gồm hai job độc lập: **Frontend CI** và **Backend CI**. Chưa commit/push/merge và chưa có lần chạy workflow này trên GitHub. **Các bước local đạt không có nghĩa CI trên GitHub đã đạt.**

## Cấu trúc được kiểm tra

- `Capstone2/frontend`: React 19, TypeScript 6, Vite 8; `package-lock.json` v3 phù hợp và cài sạch được bằng `npm ci`. Script build hiện tại đã có `tsc -b && vite build`; lint dùng Oxlint.
- Có 10 file `tests/*.test.mjs`, tổng 82 test chạy bằng Node test runner. Một số test dùng Vite SSR để nạp module và mock `fetch`; không cần API/MySQL thật.
- Các file `*.browser.mjs` và `*.integration.mjs` là bộ kiểm tra riêng. Chúng không thuộc lệnh unit test CI vì có những script yêu cầu Chrome hoặc API/database test riêng.
- `Capstone2/backend/EduTrack.API.csproj`: ASP.NET Core, target `net8.0`; có EF/Pomelo nhưng build không khởi động ứng dụng.
- Solution hiện có là `Capstone2/backend/EduTrack.API.slnx`. SDK 8.0.427 không đọc được định dạng này trong kiểm tra local, nên workflow restore/build trực tiếp từng `.csproj`.
- `Capstone2/backend.Tests/TuitionPolicy.Tests.csproj`: chương trình console `net8.0`, liên kết trực tiếp `TuitionPolicy.cs`, có 18 assertion thật và ném exception khi sai. Không tham chiếu API host, DbContext hoặc database.
- **Chưa có test project dùng Microsoft.NET.Test.Sdk/xUnit/NUnit/MSTest.** Workflow chạy console harness bằng `dotnet run` với tên bước rõ ràng; không dùng `dotnet test` để báo thành công mà không phát hiện test.
- Trước task chưa có `.github/workflows`; không tạo workflow trùng chức năng.

## Khi workflow chạy

| Sự kiện | Phạm vi |
| --- | --- |
| `push` | Nhánh `Duy` hoặc `main` |
| `pull_request` | PR hướng vào `main`: mở, cập nhật commit, mở lại |
| `workflow_dispatch` | Chạy thủ công khi workflow đã hiện diện trên nhánh mặc định |

Không lọc theo đường dẫn để các required check luôn được tạo. `concurrency` hủy lần chạy cũ cùng event/ref khi có lần mới; push và PR được giữ riêng để không vô tình hủy check của PR. Do yêu cầu chạy cả push `Duy` lẫn PR vào `main`, push lên `Duy` có PR đang mở có thể tạo hai run theo hai event. Đây là cùng một workflow, không phải workflow bị tạo trùng.

Quy tắc trigger, concurrency, quyền và trạng thái bước dựa trên [GitHub workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax). Điều kiện workflow thủ công phải tồn tại trên nhánh mặc định được mô tả trong [workflow_dispatch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch).

## Hai job

### Frontend CI

Ubuntu hosted runner; Node.js 24 theo `Capstone2/frontend/.nvmrc`. Node 24 phù hợp yêu cầu engine của Vite/Oxlint và các test nhập TypeScript trực tiếp. Dùng npm cache theo hash lockfile, vẫn chạy `npm ci` để kiểm tra cài đặt sạch.

Chạy lần lượt:

```text
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

Hai script mới trong package.json là `typecheck: tsc -b` và `test: node --test tests/*.test.mjs`. Giữ nguyên script build để hành vi build local hiện tại không thay đổi; lần kiểm tra TypeScript trong build có thể dùng kết quả incremental trước đó.

### Backend CI

Ubuntu hosted runner; cài SDK `8.0.x`. Tạo `Capstone2/global.json` **chỉ trong checkout của runner** theo phiên bản SDK vừa cài để tránh vô tình chọn SDK mới hơn có sẵn trên runner. Không thêm global.json vào source hoặc ép đổi SDK của workspace local.

```text
dotnet restore backend/EduTrack.API.csproj
dotnet restore backend.Tests/TuitionPolicy.Tests.csproj
dotnet build backend/EduTrack.API.csproj --configuration Release --no-restore
dotnet build backend.Tests/TuitionPolicy.Tests.csproj --configuration Release --no-restore
dotnet run --project backend.Tests/TuitionPolicy.Tests.csproj --configuration Release --no-build --no-restore
```

Hiện chưa có NuGet lockfile nên chưa bật cache của setup-dotnet; tránh cấu hình cache đòi lockfile chưa tồn tại. Có thể bổ sung sau cùng chính sách khóa dependencies. Tham khảo cấu hình chính thức của [setup-node](https://github.com/actions/setup-node) và [setup-dotnet](https://github.com/actions/setup-dotnet).

Hai job không phụ thuộc nhau; một job lỗi không ngăn job còn lại cung cấp kết quả. Các bước dùng Bash fail-fast, không có `continue-on-error`, `|| true` hoặc bước ghi đè trạng thái lỗi. Mỗi job giới hạn 15 phút; log chia theo từng bước cài đặt/lint/typecheck/test/build để xác định lỗi.

## An toàn

- Chỉ dùng GitHub-hosted runner, không dùng máy local làm self-hosted runner.
- Token chỉ có `contents: read`, checkout `persist-credentials: false`.
- Actions chính thức được ghim bằng commit SHA, có comment phiên bản; không chạy script trên nhánh `main` biến động của action.
- Không dùng `pull_request_target`, secrets repository, connection string, dịch vụ MySQL hoặc database credentials.
- Không khởi động API, vì startup hiện tại có AutoDetect connection và DbSeeder. Lệnh `dotnet run` chỉ chạy **TuitionPolicy.Tests.csproj** độc lập.
- Không gọi EF migration/database update, SQL script, restore database hoặc deploy.
- Không chạy integration test cần API/MySQL trong CI này. Nếu thêm sau này phải dựng database độc lập với dữ liệu giả và guard đích, không dùng dump local có dữ liệu thật.
- Các bản sao dùng để kiểm tra local không chứa `.env` hay appsettings local, không thay node_modules của ứng dụng đang chạy. Task CI không kết nối MySQL và không dừng/khởi động lại ứng dụng.

## Kết quả local

Đã kiểm tra từ bản sao source sạch tại thư mục tạm, dùng Windows, Node **24.19.0**, npm **11.17.0**, và SDK **8.0.427** cài riêng trong thư mục tạm. SDK hệ thống không bị thay đổi. Cài đặt package thành công từ lockfile, không sửa lockfile.

| Kiểm tra | Kết quả local |
| --- | --- |
| `actionlint` 1.7.12 trên workflow | Đạt, exit 0; kiểm tra YAML, schema GitHub Actions, biểu thức và tham số action |
| `npm ci` | Đạt, exit 0 |
| `npm run lint` | Đạt, exit 0; **190 warning**, 0 error theo cấu hình hiện tại |
| `npm run typecheck` | Đạt |
| Unit tests qua script npm | **82 pass, 0 fail, 0 skip** |
| `npm run build` | Đạt; cảnh báo bundle trên 500 kB vẫn còn |
| Restore hai project .NET | Đạt |
| API build Release bằng SDK 8 | Đạt; 3 warning CS8601 sẵn có, 0 error |
| Policy harness build Release | Đạt, 0 warning/error |
| Chạy policy harness | **18 assertion đạt**, không truy cập database |
| `git diff --check` | Đạt |

`actionlint` được tải từ release chính thức và đối chiếu SHA-256 với checksum release trước khi sử dụng. Kiểm tra local không mô phỏng runner Ubuntu, token, event, cache hoặc giao diện status check của GitHub.

**Cảnh báo dependency:** `npm ci` báo hai package mức high. Kiểm tra chẩn đoán `npm audit --json` xác nhận `vite` và `source-map-js` có advisory; lệnh audit trả exit 1. Không chạy audit fix, không nâng dependencies trong task này. Đây không phải bước gate hiện tại của workflow; không coi CI xanh là chứng nhận không có lỗ hổng. Cần xử lý dependency ở thay đổi riêng và kiểm thử lại. Lint cũng giữ nguyên chế độ warning hiện tại, không hạ mức lỗi để tạo kết quả pass.

**Chưa kiểm chứng trên GitHub:** cả Frontend CI và Backend CI, bao gồm trigger, checkout/action SHA, cài SDK trên Ubuntu, cache, quyền token và kết quả check gắn với commit/PR. Chỉ có thể kết luận sau khi người dùng push và quan sát run thực tế.

## File thêm/sửa cho task CI

| File | Thay đổi |
| --- | --- |
| `.github/workflows/ci.yml` | Workflow duy nhất, hai job frontend/backend |
| `Capstone2/frontend/.nvmrc` | Chọn Node 24 |
| `Capstone2/frontend/package.json` | Thêm script typecheck/test thật |
| `.gitignore` | Cho phép đưa source harness backend.Tests vào Git; bin/obj vẫn bị bỏ qua |
| `Capstone2/backend.Tests/Program.cs` | Source có sẵn, giữ nguyên nội dung; cần được đưa vào commit để CI chạy 18 assertion |
| `Capstone2/backend.Tests/TuitionPolicy.Tests.csproj` | Project có sẵn, giữ nguyên nội dung; cần được đưa vào commit |
| `docs/EDUTRACK_CI_SETUP.md` | Báo cáo và hướng dẫn này |

`backend.Tests` trước đó bị `.git/info/exclude` trên máy này che khỏi Git. Ngoại lệ trong `.gitignore` khiến hai file source hiện ra cho review/staging mà không sửa `.git/info/exclude`. Đã xác nhận `bin/` và `obj/` vẫn bị ignore. Các thay đổi Task 02/02.1 có sẵn được giữ nguyên; không chỉnh module sản phẩm cho task CI.

## Chạy lại local trước khi push

Trong `Capstone2/frontend`, dùng Node 24 và chạy năm lệnh frontend ở trên. Trong `Capstone2`, dùng SDK 8 và chạy năm lệnh backend ở trên. Không chạy `dotnet run` với project API để thay thế bước kiểm tra. Nếu máy có nhiều SDK và đang chọn SDK 10, các lệnh vẫn có thể build target net8.0 nhưng cần phân biệt với việc đã kiểm tra bằng SDK 8; lần kiểm tra trong báo cáo này dùng đúng SDK 8 riêng.

Trước mỗi lần push:

1. Review `git status --short`, `git diff`, rồi các file staged bằng `git diff --cached`. Kiểm tra các script, đường dẫn project/test, phiên bản Node/.NET và workflow vẫn phù hợp thay đổi task mới.
2. Chạy local build/test; xử lý lỗi thật. Không đổi cấu hình để che lỗi hoặc biến test chưa chạy thành pass.
3. Workspace hiện còn nhiều thay đổi Task 02/02.1 chưa commit. Đảm bảo commit chứa đủ source cần thiết, kể cả các file Grade mới; không chỉ đưa workflow lên trong khi code đang tham chiếu file chưa có trên Git. Không stage backup, secrets, bin/obj/node_modules.
4. Sau khi tự review, stage các file dự định và commit. Task này chưa thực hiện stage/commit/push giúp người dùng.
5. Nếu `origin` là remote dự định và nhánh hiện tại là `Duy`, tự chạy `git push origin Duy`.

## Kiểm tra trên GitHub

1. Mở repository → **Actions** → **EduTrack CI**. Chọn run có đúng branch và commit SHA vừa push.
2. Mở riêng **Frontend CI** và **Backend CI**. Xem từng step, đặc biệt unit test phải thực sự ghi 82 test hoặc số test mới; policy harness phải in số assertion thực tế. Nếu lỗi, mở log step đỏ và dùng lệnh tương ứng để tái hiện; sửa, chạy local rồi push lại.
3. Với PR hướng vào `main`, kiểm tra thêm tab **Checks** của PR và commit mới nhất. Run cũ bị cancel không thay cho kết quả của commit mới.
4. Khi workflow đã có trên nhánh mặc định, có thể vào Actions → EduTrack CI → **Run workflow**, chọn nhánh cần kiểm tra. Trước thời điểm đó, dùng trigger push `Duy`/PR để kiểm chứng.
5. Chỉ đề xuất merge khi **cả Frontend CI và Backend CI của commit mới nhất đều đạt**, cùng các required check khác của repository. Có thể cấu hình ruleset/branch protection cho `main` yêu cầu hai check này sau khi chúng đã chạy và xuất hiện trên GitHub; task này không sửa thiết lập repository.

Không có CD tự động. Chờ người dùng review source và tự quyết định commit/push; chưa tuyên bố GitHub CI thành công.

## Chuẩn bị công bố source sau phê duyệt push

Người dùng đã phê duyệt bước xác minh cuối, commit và push lên `origin/Duy`; không merge/deploy/migration. Nhánh và remote đã được đối chiếu với repository `AuDuongTai27/EduTrack-A-Smart-Learning-Center-Management-System`.

Danh sách chuẩn bị gồm 66 file của Task 02, Task 02.1, các test và CI. Không có backup, dump dữ liệu, `.env` thật, appsettings thật, credentials, bin/obj hoặc node_modules trong danh sách. `.env.example` có sẵn chỉ là template và không thay đổi trong commit này. Đã rà mẫu credential và đối chiếu model trong migration Designer với snapshot.

Do repository public, các báo cáo vận hành dùng placeholder cho định danh máy và đường dẫn profile local. Bản nguyên gốc được giữ trong `Capstone2/db/backups/publication-review-*`, đã Git ignore. SQL postflight công bố là template chỉ đọc, có `REPLACE_WITH_APPROVED_SERVER_UUID`: phải điền UUID được phê duyệt từ preflight trước khi dùng; giữ guard sai đích ở trạng thái dừng. File migration đã kiểm thử `AddGradeClassification.review.sql` giữ nguyên byte/SHA-256. Không thực thi SQL nào khi chuẩn bị push.

Khi review cả file mới trong staged diff, `git diff --cached --check` nhận diện một dòng trống cuối file migration SQL đã phê duyệt. Giữ nguyên dòng này để bảo toàn hash đã kiểm thử; đây là cảnh báo định dạng, không phải lỗi build/test. Những file khác phải qua whitespace check. Không sửa quy tắc CI hoặc tắt kiểm thử để bỏ qua lỗi.

Kiểm tra byte staged còn phát hiện cơ chế đổi line ending của Git làm blob migration khác file đã duyệt dù working file không đổi. Đã thêm `.gitattributes` với `-text` **chỉ cho file migration đã duyệt**, rồi stage lại để blob Git giữ đúng byte gốc, gồm UTF-8 BOM và CRLF. Không sửa SQL; checkout trên hệ điều hành khác vẫn phải giữ SHA-256 `2f4f1371e913ed1e1224d3d4e7f2a163c0cd9885b4f25530482c5578fa117dd4`.

Lần chạy lại trước commit trên snapshot staged sạch: đủ năm bước frontend đạt (82 test, 0 fail/skip), restore/build Release bằng SDK 8.0.427 và 18 assertion backend đạt. Thay đổi bổ sung sau snapshot này chỉ gồm `.gitattributes`, bảo toàn byte SQL và ghi nhận báo cáo; không thay mã ứng dụng hoặc cấu hình gate CI. GitHub Actions của commit cuối vẫn phải được kiểm chứng sau push.


## PR #69 - CI compatibility corrections (2026-11-30)

Starting branch Duy, clean tree, HEAD 04807c92395f77f80c388ab4b7084564d0a49214 (the merge is already committed). This task does not repeat integration or change production behavior. PR #69 is open and mergeable against main 5249418. GitHub Actions run: [46361624790](https://github.com/AuDuongTai27/EduTrack-A-Smart-Learning-Center-Management-System/actions/runs/46361624790).

### Targeted changes

- ScheduleManagement/Program.cs and Notifications/PropagationChecks.cs now supply new ConfigurationBuilder().Build() to LearnerDashboardService. These tests exercise schedule/notification behavior, not configured VNPay behavior; empty explicit configuration avoids loading developer secrets. No service constructor or production code was changed.
- frontend/tests/notificationInbox.test.mjs registers the mismatched-role subscription cleanup with t.after before asserting. Its old-language assertion still fails, but now failure cannot bypass stop(), leak the polling interval and hang the entire unit-test worker. No assertion, gate or test was deleted, weakened, skipped or force-exited.

### GitHub evidence and local commands

Backend job 141657857771 failed at Build Schedule management policy checks: Program.cs(228,26), CS7036, missing IConfiguration. All earlier Backend steps passed; later Notification/compatibility steps were skipped by GitHub. The same constructor defect in Notifications would have prevented its subsequent build. The downloaded Backend log was inspected directly.

Frontend job 141657858027 was still in progress at the latest inspection, with npm ci, lint and typecheck completed successfully, unit tests running and production build pending. A request for its log returned GitHub 404 BlobNotFound while it was running. **No completed remote Frontend result is claimed.** Local reproduction of the original npm test hung at the notification tests; it was interrupted with Ctrl-C only after the leak was identified, then rerun without force-exit after the cleanup fix.

Local validation uses a fresh git archive plus the three targeted edits under ignored tmp/pr69-ci/checkout to avoid old nested obj files contaminating the root TuitionPolicy harness. All **21** workflow dotnet restore/build/run commands pass, including Release/no-restore/no-build options exactly as specified. Offline counts: TuitionPolicy 27, StudentEnrollment 26, TuitionIntegration 18, ScheduleRead 8, ScheduleManagement 27, Notifications 2, ScheduleCompatibility 13. No --mysql, host, migration or business database mode was run. The isolated/relational branches containing the updated constructors compile but were not executed in this CI-only task. Local .NET SDK is 10.0.301 targeting net8.0, whereas GitHub selects SDK 8; SDK-8 parity remains for the approved CI rerun. Restore emitted vulnerability-feed warnings in the restricted environment, without command failures.

Frontend locked install passes. Typecheck/production build pass in the clean copy. oxlint respects the enclosing repository ignore rules and reports no files under the ignored tmp copy, so the exact lint command is rerun in the real workspace instead; its result is recorded below. The exact npm test command now terminates with exit 1: **254 tests, 213 pass, 41 fail**, rather than hanging. It remains a failing CI gate. The last integration acceptance recorded 249/210/39; the current committed HEAD includes additional tests and has two further failures in unifiedTeachingDashboard.test.mjs (TeachingAssistant actions and teaching notifications). They are listed explicitly below; this task does not conceal them as constructor failures or weaken expectations. Existing local-cache/confirmed-state, translated-text, rendering and module-execution failures remain. Vite also prints a test-server WebSocket-port warning; it does not prevent the corrected run from terminating.

Full diagnostics are ignored under tmp/pr69-ci/: backend-commands.json, backend-results.json, backend-*.log, frontend-failures.json and checkout/frontend-*.log. No generated artifacts belong in commits.

### Exact remaining local Frontend failures

Paths are relative to Capstone2/frontend/.

| Path | Failing test | Diagnostic |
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
| tests/learnerNotificationPreview.test.mjs | server read flags and per-account local reads both remove unread badge contributions | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/learnerNotificationPreview.test.mjs | zero unread with read history never backfills the Bell; local reads remove rows immediately | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/notificationCompose.test.mjs | notification labels preserve eight API types, five primary roles and legacy Parent display | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: |
| tests/notificationInbox.test.mjs | role mismatch, revoked identity and stale response after logout cannot expose old Inbox | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /vai trò/. Input: |
| tests/scheduleManagement.test.mjs | capabilities use server roles and earliest future Monday; no client actor | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | template lists reject missing/overlapping timeline and wrong class instead of empty success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | cross-month proposed weekday finds an existing occurrence planned in preceding month | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | occurrence validation rejects malformed origin/week/source and duplicate keys | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /không hợp lệ/. Input: |
| tests/scheduleManagement.test.mjs | mismatched Confirm token, unapproved created rows and wrong template do not report success | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /khác Preview/. Input: |
| tests/scheduleManagement.test.mjs | 401/403/409 and ambiguous network failures never become saved occurrences | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Chưa xác định được kết quả lưu/. Input: |
| tests/scheduleView.test.mjs | tests\scheduleView.test.mjs | Module execution failure |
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
| tests/unifiedTeachingDashboard.test.mjs | TeachingAssistant keeps class actions, filtering, row limit and a single schedule arrow | AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value: |
| tests/unifiedTeachingDashboard.test.mjs | Teaching notifications preserve unread content, sender, date, count and destination | AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value: |

These failures require separate targeted review; no application behavior or approved business rule was changed to satisfy outdated expectations. CI is not reported green. This correction must be reviewed and explicitly approved before commit/push; no remote workflow was rerun or edited.

Final lint rerun in the actual workspace: npm run lint PASS (exit 0), existing warnings only; no ignore rule was changed. Focused notificationInbox run terminates normally: 8 tests, 7 pass / 1 unchanged language assertion fails. Final working tree contains only the two constructor-call fixes, the subscription-teardown test fix and this report; all four are left unstaged and uncommitted. git diff --check passes. GitHub Frontend completion is still pending at hand-off; CI is not green and no rerun was requested.


## PR #69 - Complete Frontend CI recovery (2026-11-30)

This section supersedes the prior 254/213/41 failure result. All 41 failures were reviewed within the bounded CI/test task. No production regression requiring an application change was confirmed. Existing constructor fixes and guaranteed notification-test cleanup are preserved. All changes remain limited to tests and this consolidated report.

### Resolution matrix for the original 41 failures

The exact original failing names are listed in the preceding section; this matrix accounts for every one of them.

| Frontend test file | Original failures resolved | Review and correction |
|---|---:|---|
| adminStaffDashboard.test.mjs | 5 | English session/request/reviewer labels; Vietnamese user-entered descriptions remain unchanged. |
| centerManagerDashboard.test.mjs | 1 | Removed request-code presentation stays absent; five-item limit, full eight-item source, title/type/requester/date/status/priority assertions retained. |
| classManagement.test.mjs | 1 | English Unclassified label; ID grouping, numeric sort and legacy membership unchanged. |
| classManagementApi.test.mjs | 4 | English validation/identity/response messages; every malformed payload, duplicate-ID and wrong-class rejection case retained. |
| classStaff.test.mjs | 4 | English eligibility/ID/assignment confirmation errors; no-send and request/response identity checks retained. |
| gradeManagement.test.mjs | 3 | English count/identity/deletion errors; immutability, confirmed-zero and business rejection assertions unchanged. |
| learnerNotificationPreview.test.mjs | 2 | Backend read flags alone determine unread counts; stale local IDs cannot hide unread rows. Exact visible IDs and flags asserted. Legacy missing ReadAt behavior and exact five-minute timestamp test remain. |
| notificationCompose.test.mjs | 1 | English type/role/audience/hint labels, retaining exact API key sets, linked-parent audience distinction and unknown-role semantics. |
| notificationInbox.test.mjs | 1 | English role rejection text; existing unconditional t.after subscription cleanup preserved; all grace/timer/identity assertions retained. |
| scheduleManagement.test.mjs | 6 | English malformed timeline/occurrence, confirmation mismatch and uncertain-write messages; added real 401 and 403 cases to the existing 400/409/500 matrix. |
| scheduleView.test.mjs | 1 | Node native TypeScript import could not resolve the application extensionless auth import. Load actual modules through the existing Vite SSR test approach with cleanup and no watcher/WebSocket. All eight declared tests now execute instead of one module failure. English invalid-response text aligned. |
| studentCenterEnrollment.test.mjs | 2 | English Active/Completed/Dropped and reconciliation errors; status action restrictions, history and unconfirmed mutation assertions retained. |
| studentEnrollment.test.mjs | 3 | English same-request retry and server-confirmed grade/result errors; request identity and atomic contract assertions unchanged. |
| studentManagement.test.mjs | 2 | English grade labels plus intentionally removed legacy note (teammate commit f7b282e). Assert note absence, unchanged specialty and no inferred grade rather than restoring removed functionality. |
| tuitionMetrics.test.mjs | 2 | English month and invalid payment-date messages; timezone boundary calculations and unavailable-versus-zero assertions unchanged. |
| unifiedTeachingDashboard.test.mjs | 3 | Teacher and TA preserve all six scrollable session cards including completed sessions, instead of obsolete three-row truncation. Attendance/class links, empty state and single schedule arrow retained. Semantic notification recovery is asserted by safe copy, action, polite announcement and hidden stale content instead of raw error echo. |

No test declarations were removed: the sixteen affected Frontend test files still contain 133 declarations before and after. The suite count increases from 254 (including one failed module entry) to **261 actual passing tests** because all eight scheduleView tests can now run. No skip, only, continue-on-error, force-exit or CI workflow/package-script change was introduced. Regex error assertions retain their rejection semantics in English; malformed/unauthorized inputs were not changed into valid inputs to make them pass.

The two additional unifiedTeachingDashboard failures were verified as stale TA row-limit and notification raw-error expectations, consistent with the already failing Teacher row-limit case. Current source deliberately uses a full scroll area to retain completed sessions; the new assertions require all six cards. KAN-120 intentionally sanitizes error details and provides contextual recovery; the test now checks that full contract. The removed request code and legacy specialty note match incoming teammate changes and were not reintroduced.

### Exact CI command results

| Check | Result |
|---|---|
| npm ci | PASS in isolated checkout |
| npm run lint | PASS |
| npm run typecheck | PASS |
| npm test | PASS: **261 tests, 261 pass, 0 fail, 0 skipped**; normal exit, no force-exit |
| npm run build | PASS |
| All 21 workflow Backend restore/build/run commands | PASS, existing Release/no-restore/no-build options retained |
| Backend offline assertions | TuitionPolicy 27; StudentEnrollment 26; TuitionIntegration 18; ScheduleRead 8; ScheduleManagement 27; Notifications 2; ScheduleCompatibility 13 |
| git diff --check | PASS |

Exact Frontend commands were executed sequentially in an isolated archived checkout overlaid with the targeted edits. An independent temporary Git root lets oxlint use that checkout's ignore boundary rather than the parent repository's tmp exclusion. No commit or remote was created there. Node is v24.19.0 (workflow requests Node 24). The workspace install first encountered a Windows EPERM lock on an existing Rolldown native module; no existing process was stopped. Dependency files affected by that interrupted install were restored from the successful locked install, preserving identical locked native files. The workspace npm test also passes 261/261. The clean-checkout full command sequence is the final evidence.

Backend CI commands ran against the clean source archive plus the two constructor fixes, never against the business database. Local SDK 10.0.301 targets net8.0; GitHub's SDK-8 selection/environment setup is not reproduced locally because SDK 8 is not installed here. This remains an environment-parity limitation, not a claimed completed remote check. No entity, migration, production service, frontend source, dependency manifest/lockfile or workflow file was modified.

### Completed remote run and remaining gates

PR #69's original Frontend job 141657858027 is now completed with conclusion **cancelled**. Its downloaded log shows the unit runner reaching the role-mismatch failure at 05:45:02 UTC and remaining alive until cancellation at 05:59:57 UTC, consistent with the subscription cleanup defect. Backend job 141657857771 remains failed on the original ScheduleManagement CS7036. Neither remote result incorporates these uncommitted corrections; GitHub is not claimed green.

No remaining local test failure or production-code blocker was identified in this bounded CI recovery. An approved commit/push and GitHub SDK-8/Linux rerun are still required to verify remote green checks. No commit, push, workflow rerun, PR mutation, merge, KAN-109 work, durable idempotency architecture, schema change or database mutation was performed. Previously documented academic idempotency limitations remain deferred and are not waived by passing CI.

Evidence (all ignored): tmp/pr69-ci/checkout/recovery-install.log, recovery-lint.log, recovery-typecheck.log, recovery-test.log, recovery-build.log; tmp/pr69-ci/backend-results.json and backend-0.log through backend-20.log; workspace recovery-workspace-final.log; prior failure inventory frontend-failures.json. All pre-existing CI fixes and documentation remain included, unstaged and uncommitted for owner review.
