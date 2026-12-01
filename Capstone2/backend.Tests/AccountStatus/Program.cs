using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using EduTrack.API.Controllers.Queries;
using EduTrack.API.Helpers.Auth;
using EduTrack.API.Helpers.DependencyInjection;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.DTOs.Teaching;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Repositories.Implementation;
using EduTrack.API.Services.Management;
using EduTrack.API.Services.Management.Implementation;
using EduTrack.API.Services.Teaching.Implementation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MySqlConnector;

var checks = 0;
void Check(bool ok, string name) { if (!ok) throw new Exception("FAIL " + name); Console.WriteLine("PASS " + name); checks++; }
void Reject(Action action, string code) {
    try { action(); throw new Exception("Expected " + code); }
    catch (AccountStatusException ex) { Check(ex.Code == code, code); }
}
foreach (var current in new[] { "active", "inactive", "locked" })
foreach (var next in new[] { "active", "inactive", "locked" })
{
    if (AccountStatusPolicy.TransitionAllowed(current, next))
        Check(AccountStatusPolicy.Validate(current, next, "  Reviewed reason  ") == "Reviewed reason", current + " -> " + next);
    else Reject(() => AccountStatusPolicy.Validate(current, next, "Reason"), "transition_not_allowed");
}
foreach (var invalid in new[] { "blocked", "on_hold", "Active", "", "unknown" })
    Reject(() => AccountStatusPolicy.Validate(invalid, "active", "Reason"), "unknown_status");
foreach (var reason in new[] { "", " ", "\t\r\n", new string('a', 501) })
    Reject(() => AccountStatusPolicy.Validate("active", "locked", reason), "invalid_reason");
Check(AccountStatusPolicy.Validate("active", "locked", new string('a', 500)).Length == 500, "500 character reason accepted");
foreach (var target in new[] { "inactive", "locked" }) {
    Reject(() => AccountStatusPolicy.EnsureSelfProtection(1, 1, target), "self_status");
    Reject(() => AccountStatusPolicy.EnsureManagerAvailability(true, target, 0), "last_manager");
}
Check(AccountStatusPolicy.CanManage(["center_manager"], ["admin_staff", "teacher"]), "Center Manager staff scope");
Check(AccountStatusPolicy.CanManage(["admin_staff"], ["student", "parent"]), "Admin Staff student/parent scope");
foreach (var roles in new[] { new[] { "student", "teacher" }, new[] { "center_manager" }, new[] { "admin_staff" }, Array.Empty<string>() })
    Check(!AccountStatusPolicy.CanManage(["admin_staff"], roles), "Admin Staff cannot manage privileged/missing roles");
foreach (var actor in new[] { "teacher", "teaching_assistant", "student", "parent" })
    Check(!AccountStatusPolicy.CanManage([actor], ["student"]), actor + " cannot manage account status");

var settings = new MySqlConnectionStringBuilder { Server = "127.0.0.1", Port = 33308, UserID = "root", Password = "", SslMode = MySqlSslMode.Disabled, Pooling = false, ConnectionTimeout = 5 };
DbContextOptions<EduTrackDbContext> Options(string cs) => new DbContextOptionsBuilder<EduTrackDbContext>().UseMySql(cs, new MySqlServerVersion(new Version(8, 0, 44))).Options;
await using (var db = new EduTrackDbContext(Options("Server=127.0.0.1;Port=1;Database=metadata_only;User=none"))) {
    Check(!db.Database.HasPendingModelChanges(), "Snapshot matches migration model");
    var log = db.Model.FindEntityType(typeof(UserStatusLog))!;
    Check(log.GetForeignKeys().Count() == 2 && log.GetForeignKeys().All(f => f.DeleteBehavior == DeleteBehavior.Restrict), "Both audit foreign keys restrict deletion");
    var sql = db.GetService<IMigrator>().GenerateScript("20261130143750_AddAssignmentIsClosed");
    Check(sql.Contains("CREATE TABLE `user_status_logs`") && !sql.Contains("ALTER TABLE `users`"), "Additive migration preserves users schema");
}
if (!args.Contains("--mysql")) { Console.WriteLine($"{checks} offline status checks passed; no database accessed."); return; }

await using (var probe = new MySqlConnection(settings.ConnectionString)) {
    await probe.OpenAsync();
    await using var command = new MySqlCommand("SELECT @@port, @@datadir", probe);
    await using var reader = await command.ExecuteReaderAsync(); await reader.ReadAsync();
    if (reader.GetInt32(0) != 33308 || !reader.GetString(1).Replace('\\', '/').Contains("/edutrack-enrollment-mysql-"))
        throw new Exception("Isolated test server identity rejected before writes.");
}
settings.Database = "edutrack_status_test_" + Guid.NewGuid().ToString("N");
EduTrackDbContext Db() => new(Options(settings.ConnectionString));
ClaimsPrincipal Principal(int id, string role = "center_manager") => new(new ClaimsIdentity([new Claim("userId", id.ToString()), new Claim(ClaimTypes.Role, role)], "test"));
User Account(int id, string role, string status = "active") => new() { UserId = id, UserCode = "STATUS_" + id, FullName = "Synthetic " + role + " " + id,
    PasswordHash = "test-only", Status = status, UserRoles = [new UserRole { RoleId = role switch { "center_manager" => 1, "admin_staff" => 2, "teacher" => 3, "teaching_assistant" => 4, "student" => 5, _ => 6 } }] };
async Task<UserStatusLog> Change(int id, string expected, string target, int actor = 1, string reason = "  Synthetic review  ") {
    await using var db = Db();
    return await new AccountStatusService(db).Transition(id, new() { ExpectedStatus = expected, TargetStatus = target, Reason = reason }, Principal(actor));
}
async Task ExpectRule(Func<Task> action, string code) {
    try { await action(); throw new Exception("Expected " + code); }
    catch (AccountStatusException ex) { Check(ex.Code == code, "Database " + code); }
}
async Task Sql(string sql) { await using var connection = new MySqlConnection(settings.ConnectionString); await connection.OpenAsync(); await new MySqlCommand(sql, connection).ExecuteNonQueryAsync(); }
await using (var db = Db()) {
    await db.GetService<IMigrator>().MigrateAsync("20261130143750_AddAssignmentIsClosed");
    db.Roles.AddRange(new[] { "center_manager", "admin_staff", "teacher", "teaching_assistant", "student", "parent" }.Select((r, i) => new Role { RoleId = i + 1, RoleName = r }));
    db.Users.AddRange(Account(1, "center_manager"), Account(2, "admin_staff"), Account(3, "teacher"), Account(4, "teaching_assistant"),
        Account(5, "student"), Account(6, "parent"), Account(7, "student"), Account(8, "student"), Account(9, "center_manager"), Account(10, "student"),
        Account(11, "student"), Account(12, "teacher"), Account(13, "teaching_assistant"));
    db.UserRoles.Add(new UserRole { UserId = 8, RoleId = 3 });
    await db.SaveChangesAsync();
    await db.Database.MigrateAsync();
    Check(await db.UserStatusLogs.CountAsync() == 0 && await db.Users.AllAsync(u => u.Status == "active"), "Migration preserves statuses without fabricating history");
    db.Subjects.Add(new Subject { SubjectId = 1, SubjectCode = "STATUS", SubjectName = "Synthetic subject" });
    var today = DateTime.UtcNow.AddHours(7).Date;
    db.Classes.AddRange(new Class { ClassId = 1, SubjectId = 1, GradeId = 7, ClassName = "Ongoing class", StartDate = today.AddMonths(-1), EndDate = today.AddMonths(1), Status = "active", TuitionFee = 1000000 },
        new Class { ClassId = 2, SubjectId = 1, GradeId = 7, ClassName = "Completed class", StartDate = today.AddMonths(-3), EndDate = today.AddMonths(-2), Status = "completed" },
        new Class { ClassId = 3, SubjectId = 1, GradeId = 7, ClassName = "Future class", StartDate = today.AddMonths(1), EndDate = today.AddMonths(3), Status = "upcoming" });
    db.StudentClasses.AddRange(new StudentClass { StudentId = 5, ClassId = 1, Status = "active", EnrolledDate = today.AddMonths(-2) },
        new StudentClass { StudentId = 7, ClassId = 2, Status = "active", EnrolledDate = today.AddMonths(-4) },
        new StudentClass { StudentId = 8, ClassId = 3, Status = "active", EnrolledDate = today.AddMonths(1) });
    db.TeacherClasses.Add(new TeacherClass { TeacherId = 3, ClassId = 1 });
    db.TaClasses.Add(new TaClass { TaId = 4, ClassId = 3 });
    db.TeacherClasses.Add(new TeacherClass { TeacherId = 12, ClassId = 2, Status = "inactive" });
    db.TaClasses.Add(new TaClass { TaId = 13, ClassId = 2, Status = "inactive" });
    db.ParentStudents.Add(new ParentStudent { ParentId = 6, StudentId = 5, Relationship = "Mother" });
    db.ClassSchedules.Add(new ClassSchedule { ScheduleId = 1, ClassId = 1, DayOfWeek = "Monday", StartTime = TimeSpan.FromHours(10), EndTime = TimeSpan.FromHours(12),
        Versions = [new ClassScheduleVersion { ScheduleVersionId = 1, EffectiveFrom = new DateOnly(2026, 1, 5), DayOfWeek = "Monday", StartTime = TimeSpan.FromHours(10), EndTime = TimeSpan.FromHours(12) }] });
    db.ClassSessions.Add(new ClassSession { SessionId = 1, ClassId = 1, ScheduleId = 1, ScheduleVersionId = 1, PlannedOccurrenceDate = new DateOnly(2026, 11, 30), SessionDate = today, StartTime = TimeSpan.Zero, EndTime = TimeSpan.FromHours(23), Status = "in_progress" });
    db.Assignments.Add(new Assignment { AssignmentId = 1, ClassId = 1, CreatedBy = 1, Title = "Synthetic retained assignment", DueDate = today.AddDays(-1), IsClosed = true });
    db.Submissions.Add(new Submission { SubmissionId = 1, AssignmentId = 1, StudentId = 5, Status = "submitted", SubmittedAt = DateTime.UtcNow });
    db.TuitionInvoices.Add(new TuitionInvoice { StudentId = 7, ClassId = 2, PeriodMonth = 9, PeriodYear = 2026, AmountDue = 200000, Status = "unpaid" });
    await db.SaveChangesAsync();
}
await ExpectRule(() => Change(5, "active", "inactive"), "operational_relationships");
await ExpectRule(() => Change(8, "active", "inactive"), "operational_relationships");
await ExpectRule(() => Change(3, "active", "inactive"), "operational_relationships");
await ExpectRule(() => Change(4, "active", "inactive"), "operational_relationships");
await ExpectRule(() => Change(1, "active", "locked"), "self_status");
await ExpectRule(() => Change(1, "active", "inactive"), "self_status");
await ExpectRule(() => Change(3, "active", "locked", 2), "status_forbidden");
await ExpectRule(() => Change(8, "active", "locked", 2), "status_forbidden");
await ExpectRule(() => Change(6, "active", "locked", 3), "status_forbidden");
await ExpectRule(() => Change(6, "active", "locked", reason: " \t "), "invalid_reason");
var first = await Change(7, "active", "inactive");
Check(first.Reason == "Synthetic review" && first.ChangedBy == 1 && first.ChangedAt.Kind == DateTimeKind.Utc, "Historical-only deactivation records trimmed reason, authenticated actor, UTC timestamp despite debt");
await Change(7, "inactive", "active");
await Change(7, "active", "locked");
await Change(7, "locked", "active");
await ExpectRule(() => Change(7, "inactive", "active"), "stale_status");
await ExpectRule(() => Change(7, "active", "active"), "transition_not_allowed");
await Change(5, "active", "locked", 2);
await Change(3, "active", "locked");
await Change(4, "active", "locked");
await using (var db = Db()) {
    Check(await db.StudentClasses.CountAsync(e => e.StudentId == 5 && e.Status == "active") == 1
        && await db.TeacherClasses.AnyAsync(e => e.TeacherId == 3 && e.Status == "active")
        && await db.TaClasses.AnyAsync(e => e.TaId == 4 && e.Status == "active")
        && await db.ParentStudents.AnyAsync(e => e.StudentId == 5), "Lock preserves enrollments, staff assignments and parent links");
    var row = await db.StudentClasses.Include(e => e.Class).Include(e => e.Student).ThenInclude(u => u.UserRoles).ThenInclude(r => r.Role).SingleAsync(e => e.StudentId == 5);
    var start = DateTime.UtcNow.AddHours(7).Date.AddDays(1 - DateTime.UtcNow.AddHours(7).Day);
    Check(TuitionGenerationPolicy.Ineligible(row, start, start.AddMonths(1).AddDays(-1)) == null, "Locked student remains eligible for full-month billing");
    var preview = await new TuitionGenerationService(db).Preview(new() {
        Mode = "class", GradeId = 7, ClassId = 1, PeriodMonth = (byte)start.Month, PeriodYear = (short)start.Year });
    Check(preview.Rows.Any(r => r.StudentId == 5 && r.Outcome == "eligible" && r.AmountDue == 1000000), "Real tuition preview includes locked student at unchanged monthly fee");
    var attendance = await new TeachingAttendanceService(db).SaveBulkAttendanceAsync(new() { ClassId = 1, SessionId = 1, RecordedBy = 1,
        Items = [new() { StudentId = 5, Status = "present", Note = "Synthetic locked student check" }] });
    Check(attendance.Students.Any(s => s.StudentId == 5 && s.Status == "present"), "Locked student attendance remains functional for authorized staff");
    var grade = await new TeachingAssignmentService(db).GradeSubmissionAsync(1, 1, new() { Score = 8, Feedback = "Synthetic reviewed grade", GradedBy = 1 });
    Check(grade.StudentId == 5 && grade.Score == 8 && grade.Status == "graded", "Locked student grading remains functional");
    row.Status = "dropped"; row.DroppedAt = start.AddDays(-1);
    Check(TuitionGenerationPolicy.Ineligible(row, start, start.AddMonths(1).AddDays(-1)) != null, "Withdrawal still uses tuition-period rules");
    await db.SaveChangesAsync();
}
await Change(5, "locked", "active");
await Change(5, "active", "inactive");
await Change(5, "inactive", "active");
await using (var db = Db()) Check(await db.StudentClasses.AnyAsync(e => e.StudentId == 5 && e.Status == "dropped") && await db.TuitionInvoices.CountAsync() == 1, "Reactivation does not restore dropped enrollment or create invoices");

// Fail audit insertion after the user UPDATE. InnoDB must roll back both writes.
await Sql("CREATE TRIGGER status_test_failure BEFORE INSERT ON user_status_logs FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Synthetic audit failure'");
try { await Change(10, "active", "locked"); throw new Exception("Expected audit failure"); } catch (DbUpdateException) { }
await Sql("DROP TRIGGER status_test_failure");
await using (var db = Db()) Check((await db.Users.FindAsync(10))!.Status == "active" && !await db.UserStatusLogs.AnyAsync(l => l.UserId == 10), "Audit insertion failure atomically rolls back status and log");
async Task<string> Concurrent(string target) { try { await Change(10, "active", target); return "success"; } catch (AccountStatusException ex) { return ex.Code; } }
var concurrent = await Task.WhenAll(Concurrent("locked"), Concurrent("inactive"));
Check(concurrent.Count(r => r == "success") == 1 && concurrent.Count(r => r == "stale_status") == 1, "Concurrent expected-status requests commit exactly once");
await Change(11, "active", "inactive");
await using (var db = Db()) {
    try { await new ClassOperationsService(db).Enroll(3, new() { StudentIds = [11] }); throw new Exception("Expected inactive enrollment rejection"); }
    catch (ClassRuleException ex) { Check(ex.Code == "student_inactive", "Inactive student cannot receive new enrollment"); }
}
await Change(12, "active", "inactive"); await Change(13, "active", "inactive");
foreach (var id in new[] { 12, 13 }) {
    await using var db = Db();
    var staff = new ManagementClassStaffService(new ClassRepository(db), new UserRepository(db), new TeacherClassRepository(db), new TaClassRepository(db), db);
    try { if (id == 12) await staff.AssignTeacherAsync(3, id); else await staff.AssignAssistantAsync(3, id); throw new Exception("Expected inactive staff assignment rejection"); }
    catch (ArgumentException) { Check(true, "Inactive teaching staff cannot receive new assignment: " + id); }
}
await Change(12, "inactive", "active"); await Change(13, "inactive", "active");
await using (var db = Db()) Check(await db.TeacherClasses.AnyAsync(e => e.TeacherId == 12 && e.Status == "inactive")
    && await db.TaClasses.AnyAsync(e => e.TaId == 13 && e.Status == "inactive"), "Staff reactivation preserves ended assignment history");
await using (var db = Db()) {
    Check(await db.UserStatusLogs.CountAsync(l => l.UserId == 10) == 1, "Concurrent requests create exactly one log");
    await db.Database.ExecuteSqlRawAsync("UPDATE user_status_logs SET changed_at = '2026-12-01 00:00:00' WHERE user_id = 7");
    var history = await new AccountStatusService(db).History(7, 1, 2, Principal(1));
    var second = await new AccountStatusService(db).History(7, 2, 2, Principal(1));
    Check(history.Total == 4 && history.Items.Count == 2 && second.Items.Count == 2
        && history.Items.Select(x => x.LogId).Intersect(second.Items.Select(x => x.LogId)).Count() == 0
        && history.Items[0].LogId > history.Items[1].LogId, "History pagination is newest-first and deterministic");
    Check(history.Items.All(x => x.ActorName.Length > 0 && x.ActorCode.Length > 0 && x.ChangedAt.Kind == DateTimeKind.Utc), "History includes real actor display and UTC timestamps");
    await ExpectRule(() => new AccountStatusService(db).History(1, 1, 20, Principal(2)), "status_forbidden");
    await ExpectRule(() => new AccountStatusService(db).History(7, 0, 20, Principal(1)), "pagination");
}
await using (var db = Db()) {
    var user = await db.Users.FindAsync(7);
    await ExpectRule(async () => await new AccountStatusService(db).History(7, 1, 20, new ClaimsPrincipal()), "authentication");
    try { await new ManagementUserService(new UserRepository(db), new ParentStudentRepository(db)).UpdateUserAsync(7, new() { FullName = user!.FullName, Status = "locked" }); throw new Exception("Expected profile rejection"); }
    catch (InvalidOperationException ex) { Check(ex.Message.Contains("Manage Status"), "Generic profile update cannot bypass transitions"); }
}
await using (var db = Db()) {
    try { await new UserRepository(db).DeleteUserAsync(7); throw new Exception("Expected delete rejection"); }
    catch (InvalidOperationException ex) { Check(ex.Message.Contains("audit history"), "Hard delete protects audit subject"); }
    try { await new UserRepository(db).DeleteUserAsync(1); throw new Exception("Expected actor delete rejection"); }
    catch (InvalidOperationException ex) { Check(ex.Message.Contains("audit history"), "Hard delete protects audit actor"); }
}
await using (var db = Db()) {
    var log = await db.UserStatusLogs.FirstAsync(); log.Reason = "tamper";
    try { await db.SaveChangesAsync(); throw new Exception("Expected append-only rejection"); }
    catch (InvalidOperationException ex) { Check(ex.Message.Contains("append-only"), "Audit history cannot be edited through EF workflows"); }
}

// Real Kestrel + production JWT handler + production controllers, no test-auth bypass.
var builder = WebApplication.CreateBuilder();
builder.Logging.ClearProviders();
builder.WebHost.UseUrls("http://127.0.0.1:0");
builder.Configuration["Jwt:SecretKey"] = "synthetic-status-test-secret-key-for-isolated-server";
builder.Services.AddDbContext<EduTrackDbContext>(o => o.UseMySql(settings.ConnectionString, new MySqlServerVersion(new Version(8, 0, 44))));
builder.Services.AddCoreInfrastructure().AddManagementServices().AddTeachingServices().AddLearningServices();
builder.Services.AddAuthentication("Bearer").AddScheme<AuthenticationSchemeOptions, JwtAuthenticationHandler>("Bearer", null);
builder.Services.AddAuthorization();
builder.Services.AddControllers().AddApplicationPart(typeof(UsersController).Assembly);
await using var app = builder.Build(); app.UseAuthentication(); app.UseAuthorization(); app.MapControllers(); await app.StartAsync();
var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
using var http = new HttpClient { BaseAddress = new Uri(address) };
string Token(int id, string role) => JwtAuthHelper.GenerateToken(new EduTrack.API.Models.DTOs.Auth.AuthUserDto {
    UserId = id, UserCode = "STATUS_" + id, FullName = "Synthetic", Roles = [role], PrimaryRole = role, Status = "active"
}, builder.Configuration["Jwt:SecretKey"]!);
async Task<HttpResponseMessage> Send(string token, HttpMethod method, string path, object? body = null) {
    var request = new HttpRequestMessage(method, path);
    if (token.Length > 0) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
    if (body != null) request.Content = JsonContent.Create(body);
    return await http.SendAsync(request);
}
var managerToken = Token(1, "center_manager"); var studentToken = Token(7, "student"); var adminToken = Token(2, "admin_staff");
using (var result = await Send("", HttpMethod.Get, "/api/users/7/status-history")) Check(result.StatusCode == HttpStatusCode.Unauthorized, "Anonymous history denied");
using (var result = await Send(studentToken, HttpMethod.Get, "/api/users/7/status-history")) Check(result.StatusCode == HttpStatusCode.Forbidden, "Student history denied");
using (var result = await Send(studentToken, HttpMethod.Patch, "/api/users/6/status", new { expectedStatus = "active", targetStatus = "locked", reason = "test" })) Check(result.StatusCode == HttpStatusCode.Forbidden, "Student transition denied");
using (var result = await Send(adminToken, HttpMethod.Get, "/api/users/1/status-history")) Check(result.StatusCode == HttpStatusCode.Forbidden, "Admin Staff privileged history denied");
using (var result = await Send(managerToken, HttpMethod.Patch, "/api/users/7/status", new { expectedStatus = "active", targetStatus = "locked", reason = "HTTP actor check", changedBy = 999 })) Check(result.StatusCode == HttpStatusCode.OK, "Authenticated HTTP transition succeeds");
await using (var db = Db()) Check((await db.UserStatusLogs.OrderByDescending(l => l.LogId).FirstAsync()).ChangedBy == 1, "Client actor ID is ignored in favor of authenticated principal");
using (var result = await Send(studentToken, HttpMethod.Get, "/api/users")) Check(result.StatusCode == HttpStatusCode.Unauthorized, "Previously issued JWT denied immediately while locked");
await Change(7, "locked", "active");
using (var result = await Send(studentToken, HttpMethod.Get, "/api/users")) Check(result.StatusCode == HttpStatusCode.OK, "Existing token behavior after unlock is verified and documented");
await Change(7, "active", "inactive");
using (var result = await Send(studentToken, HttpMethod.Get, "/api/users")) Check(result.StatusCode == HttpStatusCode.Unauthorized, "Previously issued JWT denied while inactive");
using (var result = await Send(adminToken, HttpMethod.Get, "/api/users/6/status-history")) Check(result.StatusCode == HttpStatusCode.OK, "Admin Staff permitted parent history");
using (var result = await Send(adminToken, HttpMethod.Get, "/api/users/8/status-history")) Check(result.StatusCode == HttpStatusCode.Forbidden, "Admin Staff cannot inspect mixed staff/student history");
using (var result = await Send(adminToken, HttpMethod.Delete, "/api/users/9")) Check(result.StatusCode == HttpStatusCode.Forbidden, "Admin Staff cannot bypass privileged status protection through hard delete");
using (var result = await Send(managerToken, HttpMethod.Delete, "/api/users/1")) Check(result.StatusCode == HttpStatusCode.Conflict, "Self-deletion cannot bypass self-disable protection");
using (var result = await Send("", HttpMethod.Patch, "/api/users/6/status", new { expectedStatus = "active", targetStatus = "locked", reason = "test" })) Check(result.StatusCode == HttpStatusCode.Unauthorized, "Anonymous transition denied");
await Change(3, "locked", "active"); await Change(4, "locked", "active");
foreach (var (id, role) in new[] { (3, "teacher"), (4, "teaching_assistant"), (6, "parent") }) {
    using var result = await Send(Token(id, role), HttpMethod.Patch, "/api/users/8/status", new { expectedStatus = "active", targetStatus = "locked", reason = "test" });
    Check(result.StatusCode == HttpStatusCode.Forbidden, role + " HTTP transition denied");
    using var read = await Send(Token(id, role), HttpMethod.Get, "/api/users/8/status-history");
    Check(read.StatusCode == HttpStatusCode.Forbidden, role + " HTTP history denied");
}
await app.StopAsync();
async Task<string> ManagerRace(int target, int actor) { try { await Change(target, "active", "locked", actor); return "success"; } catch (AccountStatusException ex) { return ex.Code; } }
var managerRace = await Task.WhenAll(ManagerRace(9, 1), ManagerRace(1, 9));
await using (var db = Db()) Check(managerRace.Count(r => r == "success") == 1
    && await db.Users.CountAsync(u => u.Status == "active" && u.UserRoles.Any(r => r.Role.RoleName == "center_manager")) == 1,
    "Concurrent managers cannot disable the last operational Center Manager");
await using (var db = Db()) {
    var manager = await db.Users.SingleAsync(u => u.Status == "active" && u.UserRoles.Any(r => r.Role.RoleName == "center_manager"));
    try {
        await new ManagementUserService(new UserRepository(db), new ParentStudentRepository(db)).UpdateUserAsync(manager.UserId,
            new() { FullName = manager.FullName, Roles = ["teacher"] });
        throw new Exception("Expected last manager role protection");
    } catch (InvalidOperationException ex) { Check(ex.Message.Contains("last active Center Manager"), "Generic role editing cannot remove last operational manager"); }
}
Console.WriteLine($"{checks} status policy, MySQL, transaction, concurrency and HTTP assertions passed. Isolated database retained: {settings.Database}");
