using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Models.DTOs.Teaching;
using EduTrack.API.Services.Learning.Implementation;
using EduTrack.API.Services.Teaching.Implementation;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;

// Called only after Program's isolated MySQL identity guard and EnsureCreated.
internal static class MainIntegrationChecks
{
    public static async Task<int> Run(DbContextOptions<EduTrackDbContext> options)
    {
        var checks = 0;
        void Check(bool value, string name) { if (!value) throw new Exception(name); checks++; Console.WriteLine("PASS integration: " + name); }
        EduTrackDbContext Db() => new(options);
        LearnerDashboardService Inbox(EduTrackDbContext db) => new(db, new ConfigurationBuilder().Build());
        async Task<User> Person(int role) {
            await using var db = Db();
            var u = new User { UserCode = Guid.NewGuid().ToString("N")[..16], FullName = "Isolated Integration", PasswordHash = "fixture", Status = "active" };
            u.UserRoles.Add(new UserRole { RoleId = role }); db.Users.Add(u); await db.SaveChangesAsync(); return u;
        }
        await using (var db = Db()) { db.Roles.Add(new Role { RoleId = 3, RoleName = "parent" }); await db.SaveChangesAsync(); }
        var child = await Person(1); var sibling = await Person(1); var stranger = await Person(1);
        var parentA = await Person(3); var parentB = await Person(3); var teacher = await Person(2);
        Class cls;
        await using (var db = Db()) {
            db.ParentStudents.AddRange(new ParentStudent { ParentId = parentA.UserId, StudentId = child.UserId }, new ParentStudent { ParentId = parentB.UserId, StudentId = child.UserId }, new ParentStudent { ParentId = parentA.UserId, StudentId = sibling.UserId });
            cls = new Class { ClassName = "Integration", SubjectId = 1, Status = "active", StartDate = DateTime.UtcNow.AddDays(-10), EndDate = DateTime.UtcNow.AddDays(10) };
            db.Classes.Add(cls); await db.SaveChangesAsync();
            db.StudentClasses.AddRange(new StudentClass { ClassId = cls.ClassId, StudentId = child.UserId }, new StudentClass { ClassId = cls.ClassId, StudentId = sibling.UserId }); await db.SaveChangesAsync();
        }
        async Task<int> Notice(int? owner, params int[] recipients) {
            await using var db = Db(); var n = new Notification { Title = "Integration", Content = "Fixture", UserId = owner, ClassId = cls.ClassId, TargetScope = "user", Recipients = recipients.Select(id => new NotificationRecipient { UserId = id }).ToList() };
            db.Notifications.Add(n); await db.SaveChangesAsync(); return n.NotificationId;
        }
        async Task<bool> Read(int notice, int actor) { await using var db = Db(); return await Inbox(db).MarkNotificationAsReadAsync(notice, actor); }
        async Task<bool> IsRead(int notice, int actor) { await using var db = Db(); return await db.NotificationRecipients.AnyAsync(r => r.NotificationId == notice && r.UserId == actor && r.IsRead); }
        var n = await Notice(child.UserId, child.UserId, parentA.UserId, parentB.UserId);
        Check(await Read(n, child.UserId) && !await IsRead(n, parentA.UserId) && !await IsRead(n, parentB.UserId), "student read leaves both parents unread");
        Check(await Read(n, parentA.UserId) && !await IsRead(n, parentB.UserId), "parent read leaves other parent unread");
        Check(!await Read(n, stranger.UserId), "unrelated actor rejected");
        var childOnly = await Notice(child.UserId, child.UserId);
        Check((await Task.WhenAll(Read(childOnly, parentA.UserId), Read(childOnly, parentA.UserId))).All(x => x), "concurrent propagated reads succeed");
        await using (var db = Db()) Check(await db.NotificationRecipients.CountAsync(r => r.NotificationId == childOnly && r.UserId == parentA.UserId) == 1 && !await IsRead(childOnly, child.UserId), "one parent recipient created without changing child");
        var siblingNotice = await Notice(sibling.UserId, sibling.UserId, parentA.UserId);
        var shared = await Notice(null, child.UserId, sibling.UserId, parentA.UserId);
        await using (var db = Db()) Check(await Inbox(db).MarkAllNotificationsAsReadAsync(parentA.UserId, child.UserId) == 1, "child-scoped mark all counts only unread eligible parent row");
        Check(!await IsRead(siblingNotice, parentA.UserId) && !await IsRead(shared, child.UserId) && await IsRead(shared, parentA.UserId), "sibling-exclusive and child rows unchanged; shared parent row read");
        await using (var db = Db()) {
            var siblingView = await Inbox(db).GetParentNotificationsAsync(parentA.UserId, sibling.UserId);
            Check(siblingView.Single(x => x.NotificationId == shared).IsRead, "shared recipient has one real read state across children");
            var bView = await Inbox(db).GetParentNotificationsAsync(parentB.UserId, child.UserId);
            Check(!bView.Single(x => x.NotificationId == n).IsRead, "parent inbox projects own unread state");
        }
        // A legacy unseeded row detects writes performed before failed child authorization.
        await using (var db = Db()) { db.Notifications.Add(new Notification { Title = "Legacy", Content = "Unseeded", UserId = stranger.UserId, TargetScope = "user" }); await db.SaveChangesAsync(); }
        int before;
        await using (var db = Db()) before = await db.NotificationRecipients.CountAsync();
        foreach (var markAll in new[] { false, true }) {
            await using var db = Db();
            try { if (markAll) await Inbox(db).MarkAllNotificationsAsReadAsync(parentA.UserId, stranger.UserId); else await Inbox(db).GetParentNotificationsAsync(parentA.UserId, stranger.UserId); throw new Exception("Unauthorized child accepted"); }
            catch (UnauthorizedAccessException) { Check(await db.NotificationRecipients.CountAsync() == before, "unauthorized child rejected before seeding or mutation " + markAll); }
        }
        await using (var db = Db()) Check(await Inbox(db).MarkAllNotificationsAsReadAsync(parentA.UserId) == 1, "existing global inbox marks actor's remaining own record");
        Check(!await IsRead(siblingNotice, sibling.UserId), "global read leaves child state unchanged");

        var controllerNotice = await Notice(child.UserId, child.UserId, parentA.UserId, parentB.UserId);
        await using (var db = Db()) {
            var controller = new EduTrack.API.Controllers.Learning.StudentLearningController(Inbox(db), null!, null!, null!, null!, null!, db, null!);
            controller.ControllerContext = new Microsoft.AspNetCore.Mvc.ControllerContext { HttpContext = new Microsoft.AspNetCore.Http.DefaultHttpContext() };
            controller.HttpContext.User = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity([
                new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, parentA.UserId.ToString()),
                new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Role, "center_manager")
            ], "fixture"));
            Check(await controller.MarkNotificationAsRead(controllerNotice, parentB.UserId) is Microsoft.AspNetCore.Mvc.OkObjectResult && await IsRead(controllerNotice, parentA.UserId) && !await IsRead(controllerNotice, parentB.UserId), "read controller binds authenticated actor despite supplied recipient and management role");
            Check(await controller.MarkAllNotificationsAsRead(parentB.UserId, child.UserId) is Microsoft.AspNetCore.Mvc.OkObjectResult && !await IsRead(n, parentB.UserId), "mark-all controller ignores supplied actor ID");
            controller.HttpContext.User = new System.Security.Claims.ClaimsPrincipal();
            Check(await controller.MarkNotificationAsRead(controllerNotice, parentB.UserId) is Microsoft.AspNetCore.Mvc.UnauthorizedResult && await controller.MarkAllNotificationsAsRead(parentB.UserId) is Microsoft.AspNetCore.Mvc.UnauthorizedResult, "read controllers reject missing authenticated identity");
        }

        await using(var db=Db()) {var timestampBefore=await db.NotificationRecipients.AsNoTracking().SingleAsync(r=>r.NotificationId==n && r.UserId==parentA.UserId);await Read(n,parentA.UserId);var dto=(await Inbox(db).GetParentNotificationsAsync(parentA.UserId,child.UserId)).Single(x=>x.NotificationId==n);Check(dto.ReadAt==timestampBefore.ReadAt,"repeated read and learner projection preserve persisted timestamp");}
        var legacyRead=await Notice(child.UserId,child.UserId);await using(var db=Db()){var r=await db.NotificationRecipients.SingleAsync(x=>x.NotificationId==legacyRead);r.IsRead=true;r.ReadAt=null;await db.SaveChangesAsync();}await Read(legacyRead,child.UserId);await using(var db=Db())Check((await db.NotificationRecipients.SingleAsync(x=>x.NotificationId==legacyRead)).ReadAt==null,"legacy confirmed-read NULL timestamp is not invented on repeat");
        Assignment assignment; Submission submission;
        await using (var db = Db()) {
            assignment = new Assignment { ClassId = cls.ClassId, Title = "Transactional grading", CreatedBy = teacher.UserId, DueDate = DateTime.UtcNow, MaxScore = 10 };
            db.Assignments.Add(assignment); await db.SaveChangesAsync();
            submission = new Submission { AssignmentId = assignment.AssignmentId, StudentId = child.UserId, Status = "submitted" };
            db.Submissions.Add(submission); await db.SaveChangesAsync();
        }
        var request = new GradeTeachingSubmissionRequestDto { Score = 8, Feedback = "Good", GradedBy = teacher.UserId };
        var failOptions = new DbContextOptionsBuilder<EduTrackDbContext>(options).AddInterceptors(new RejectNotificationSave()).Options;
        async Task ExpectFailure(Func<EduTrackDbContext, Task> action, string name) {
            await using var db = new EduTrackDbContext(failOptions);
            try { await action(db); throw new Exception("Expected injected failure"); }
            catch (InvalidOperationException ex) when (ex.Message == "Injected notification failure") { Check(true, name); }
        }
        async Task<int> AcademicNotices() { await using var db = Db(); return await db.Notifications.CountAsync(x => x.SenderId == teacher.UserId); }
        await ExpectFailure(async db => { await new TeachingAssignmentService(db).GradeSubmissionAsync(assignment.AssignmentId, submission.SubmissionId, request); }, "grade notification failure returned");
        await using (var db = Db()) Check((await db.Submissions.FindAsync(submission.SubmissionId))!.Score == null && await AcademicNotices() == 0, "notification failure rolls back saved grade and recipients");
        await using (var db = Db()) {
            try {
                await new TeachingAssignmentService(db).GradeSubmissionAsync(assignment.AssignmentId, submission.SubmissionId, new() { Score = 8, GradedBy = int.MaxValue });
                throw new Exception("Missing grader accepted");
            } catch (DbUpdateException) { Check(true, "academic grade FK failure returned before notification"); }
        }
        await using (var db = Db()) Check((await db.Submissions.FindAsync(submission.SubmissionId))!.Score == null && await AcademicNotices() == 0, "academic failure leaves no grade or notification");
        async Task Grade(GradeTeachingSubmissionRequestDto r) { await using var db = Db(); await new TeachingAssignmentService(db).GradeSubmissionAsync(assignment.AssignmentId, submission.SubmissionId, r); }
        await Grade(request);
        await using (var db = Db()) {
            var notification = await db.Notifications.Include(x => x.Recipients).SingleAsync(x => x.SenderId == teacher.UserId);
            Check(notification.Recipients.Select(x => x.UserId).Order().SequenceEqual(new[] { child.UserId, parentA.UserId, parentB.UserId }.Order()) && (await db.Submissions.FindAsync(submission.SubmissionId))!.Score == 8, "grade retry after rollback commits academic change and all correct recipients");
        }
        await Task.WhenAll(Grade(request), Grade(request));
        Check(await AcademicNotices() == 1, "concurrent and repeated identical grading avoids duplicate event");
        request.Score = 9; await Grade(request); request.Score = 8; await Grade(request);
        Check(await AcademicNotices() == 3, "legitimate later grading and return to earlier score each notify");
        var evaluation = new CreateTeachingEvaluationRequest { Content = "Isolated feedback", Rating = "good", EvaluationType = "academic" };
        await using (var db = Db()) {
            try {
                await new TeachingLearningProgressService(db).CreateStudentEvaluationAsync(cls.ClassId, child.UserId, evaluation, int.MaxValue);
                throw new Exception("Missing evaluation author accepted");
            } catch (DbUpdateException) { Check(true, "academic evaluation FK failure returned before notification"); }
        }
        Check(await AcademicNotices() == 3, "failed academic evaluation creates no notification");
        await ExpectFailure(async db => { await new TeachingLearningProgressService(db).CreateStudentEvaluationAsync(cls.ClassId, child.UserId, evaluation, teacher.UserId); }, "evaluation notification failure returned");
        await using (var db = Db()) Check(!await db.ProgressNotes.AnyAsync(x => x.WrittenBy == teacher.UserId) && await AcademicNotices() == 3, "notification failure rolls back evaluation and recipients");
        await using (var db = Db()) await new TeachingLearningProgressService(db).CreateStudentEvaluationAsync(cls.ClassId, child.UserId, evaluation, teacher.UserId);
        await using (var db = Db()) Check(await db.ProgressNotes.CountAsync(x => x.WrittenBy == teacher.UserId) == 1 && await AcademicNotices() == 4, "evaluation retry after rollback commits together");
        // Creating identical later feedback is legitimate. Without an operation key the API
        // cannot distinguish that operation from a retry after a lost success response.
        await using (var db = Db()) await new TeachingLearningProgressService(db).CreateStudentEvaluationAsync(cls.ClassId, child.UserId, evaluation, teacher.UserId);
        await using (var db = Db()) Check(await db.ProgressNotes.CountAsync(x => x.WrittenBy == teacher.UserId) == 2 && await AcademicNotices() == 5, "feedback has no idempotency key: identical later feedback remains possible (documented blocker)");
        return checks;
    }

    private sealed class RejectNotificationSave : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            if (eventData.Context!.ChangeTracker.Entries<Notification>().Any(x => x.State == EntityState.Added)) throw new InvalidOperationException("Injected notification failure");
            return ValueTask.FromResult(result);
        }
    }
}
