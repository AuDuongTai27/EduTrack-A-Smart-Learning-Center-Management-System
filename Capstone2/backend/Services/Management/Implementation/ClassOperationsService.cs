using System.Data;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Repositories;
using Microsoft.EntityFrameworkCore;

namespace EduTrack.API.Services.Management.Implementation;

public sealed class ClassOperationsService(EduTrackDbContext db)
{
    // InnoDB's parent X lock serializes Class commands and blocks FK-dependent inserts.
    // Serializable dependency reads protect existing rows/ranges too. Never use InMemory
    // as evidence for these concurrency guarantees.
    public static async Task<Class> LockClass(EduTrackDbContext db, int id) =>
        (await db.Classes.FromSqlInterpolated($"SELECT * FROM classes WHERE class_id={id} FOR UPDATE").ToListAsync()).SingleOrDefault()
        ?? throw new ClassRuleException("class_missing", "Class not found.", 404);

    public async Task<object> EditingEligibility(int id)
    {
        if (!await db.Classes.AnyAsync(c => c.ClassId == id)) throw new ClassRuleException("class_missing", "Class not found.", 404);
        var locked = await db.Classes.Where(c => c.ClassId == id).AnyAsync(ClassDeletionPolicy.HasRetainedData);
        return new { canReclassify = !locked, reason = locked ? ClassManagementPolicy.HistoryMessage : null };
    }

    public async Task<Class> Transition(int id, ClassTransitionDto input)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var item = await LockClass(db, id);
        if (item.Status != input.ExpectedStatus)
            throw new ClassRuleException("stale_status", "Class status has changed. Reload the class before confirming another transition.");
        if (!ClassManagementPolicy.TransitionAllowed(item.Status, input.TargetStatus))
            throw new ClassRuleException("transition_not_allowed", "This class status transition is not supported.");
        var today = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(7)).Date;
        if (item.StartDate.Year < 1000 || item.EndDate?.Year < 1000 || item.EndDate?.Date < item.StartDate.Date)
            throw new ClassRuleException("class_dates", "The stored class dates must be corrected before changing status.");
        if (input.TargetStatus == "active")
        {
            if (today < item.StartDate.Date || item.EndDate?.Date < today)
                throw new ClassRuleException("activation_dates", "Activation requires the current date to be within the stored class dates. Dates will not be changed automatically.");
            if (item.Status == "upcoming")
            {
                if (!await db.TeacherClasses.AnyAsync(tc => tc.ClassId == id && tc.Status == "active"))
                    throw new ClassRuleException("activation_teacher", "Activation requires at least one active teacher assigned to this class.");
                if (!await db.ClassSchedules.AnyAsync(cs => cs.ClassId == id))
                    throw new ClassRuleException("activation_schedule", "Activation requires at least one weekly schedule configured for this class.");
            }
            if (!await db.Subjects.AnyAsync(s => s.SubjectId == item.SubjectId && s.Status == "active") || item.GradeId == null
                || !await db.Grades.AnyAsync(g => g.GradeId == item.GradeId && g.Status == "active"))
                throw new ClassRuleException("activation_references", "Activation requires an active subject and grade. Historical references will not be replaced automatically.");
            // No approved cross-class recurring conflict reconciliation on resumption.
            if (item.Status == "inactive" && await db.ClassSchedules.AnyAsync(s => s.ClassId == id))
                throw new ClassRuleException("resume_schedule_review", "Reactivation requires a schedule conflict review. Resuming existing recurring schedules is not yet supported by the approved workflow.");
            if (item.Status == "inactive" && await db.StudentClasses.AnyAsync(s => s.ClassId == id))
                throw new ClassRuleException("resume_billing_review", "Reactivation with enrollment history requires a suspension-period billing review. Suspension dates and billing exceptions will not be invented.");
        }
        if (input.TargetStatus is "inactive" or "completed")
        {
            if (await db.ClassSessions.AnyAsync(s => s.ClassId == id && s.Status != "completed" && s.Status != "cancelled"))
                throw new ClassRuleException("unresolved_sessions", "Resolve existing scheduled or unfinished sessions before changing class status. No sessions will be deleted or completed automatically.");
            if (input.TargetStatus == "inactive" && await db.StudentClasses.AnyAsync(s => s.ClassId == id))
                throw new ClassRuleException("suspension_billing_review", "Suspension with enrollment history requires an approved suspension-period billing policy. Existing enrollments and invoices have been preserved.");
            if (input.TargetStatus == "completed")
            {
                if (!item.EndDate.HasValue || item.EndDate.Value.Date > today)
                    throw new ClassRuleException("completion_date", "Completion requires a stored end date that has been reached. Early completion or a missing end date requires a separate business decision.");
                if (await db.Assignments.AnyAsync(a => a.ClassId == id && (a.DueDate > today || !a.Submissions.Any() || a.Submissions.Any(s => s.Status != "graded")
                    || db.StudentClasses.Any(sc => sc.ClassId == id && sc.Status == "active" && !a.Submissions.Any(s => s.StudentId == sc.StudentId && s.Status == "graded")))))
                    throw new ClassRuleException("academic_work", "Resolve future assignments and ungraded submissions before completing the class. Academic records will not be rewritten.");
            }
        }
        item.Status = input.TargetStatus;
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return item;
    }

    public async Task<List<ClassEnrollmentCandidate>> Candidates(int id)
    {
        var item = await db.Classes.AsNoTracking().SingleOrDefaultAsync(c => c.ClassId == id)
            ?? throw new ClassRuleException("class_missing", "Class not found.", 404);
        var history = await db.StudentClasses.AsNoTracking().Where(s => s.ClassId == id).ToDictionaryAsync(s => s.StudentId);
        var students = await db.Users.AsNoTracking().Include(u => u.Grade).Where(u => u.UserRoles.Any(r => r.Role.RoleName == "student"))
            .OrderBy(u => u.FullName).ToListAsync();
        return students.Select(u => {
            var reason = !ClassManagementPolicy.CanManage(item.Status) ? "This class is not accepting enrollment."
                : history.TryGetValue(u.UserId, out var row) ? row.Status == "active" ? "Already enrolled" : "Enrollment history retained; re-enrollment is unavailable"
                : u.Status != "active" ? "Inactive student" : u.GradeId == null ? "Profile grade required"
                : u.GradeId != item.GradeId ? "Grade does not match this class" : null;
            return new ClassEnrollmentCandidate(u.UserId, u.UserCode, u.FullName, u.Grade?.GradeName, reason == null, reason);
        }).ToList();
    }

    public async Task<ClassEnrollmentResult> Enroll(int id, BulkClassEnrollmentDto input)
    {
        if (input.StudentIds is null || input.StudentIds.Count is < 1 or > 100 || input.StudentIds.Any(i => i <= 0))
            throw new ClassRuleException("batch_invalid", "Select between 1 and 100 valid student IDs.", 400);
        var ids = input.StudentIds.Distinct().Order().ToArray();
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var item = await LockClass(db, id);
        if (!ClassManagementPolicy.CanManage(item.Status)) throw new ClassRuleException("class_ineligible", "This class is not accepting new enrollments.");
        var newIds = new List<int>(); var existingIds = new List<int>();
        // Deterministic user lock order protects mutable account/grade/role eligibility.
        foreach (var studentId in ids)
        {
            var user = (await db.Users.FromSqlInterpolated($"SELECT * FROM users WHERE user_id={studentId} FOR UPDATE").ToListAsync()).SingleOrDefault()
                ?? throw new ClassRuleException("student_missing", $"Student #{studentId} was not found.");
            var row = await db.StudentClasses.SingleOrDefaultAsync(s => s.ClassId == id && s.StudentId == studentId);
            if (row != null)
            {
                if (row.Status != "active") throw new ClassRuleException("enrollment_history", $"Student #{studentId} has retained enrollment history and cannot be re-enrolled.");
                existingIds.Add(studentId); continue;
            }
            await db.Entry(user).Collection(u => u.UserRoles).Query().Include(r => r.Role).LoadAsync();
            ClassManagementPolicy.EnsureStudent(user);
            if (user.GradeId != item.GradeId)
                throw new ClassRuleException("grade_mismatch", $"Student #{studentId}'s saved grade does not match this class.");
            if (user.GradeId == null || !await db.Grades.AnyAsync(g => g.GradeId == user.GradeId))
                throw new ClassRuleException("student_grade", $"Student #{studentId} needs a valid saved profile grade.");
            StudentEnrollmentPolicy.EnsureEligible(user.GradeId, [id], [item]);
            newIds.Add(studentId);
        }
        foreach (var studentId in newIds)
            db.StudentClasses.Add(new StudentClass { StudentId = studentId, ClassId = id, Status = "active", EnrolledDate = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return new(id, newIds.ToArray(), existingIds.ToArray(), ids.Length);
    }
}
