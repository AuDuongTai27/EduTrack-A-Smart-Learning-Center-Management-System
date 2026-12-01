using System.Data;
using System.Security.Claims;
using EduTrack.API.Helpers.Auth;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace EduTrack.API.Services.Management.Implementation;

public sealed class AccountStatusService(EduTrackDbContext db)
{
    public async Task EnsureDeletionAllowed(int id, ClaimsPrincipal principal, CancellationToken ct = default)
    {
        var actorId = ActorId(principal);
        if (actorId == id) throw new AccountStatusException("self_delete", "You cannot delete your own account.");
        EnsureScope(await LoadUser(actorId, ct), await LoadUser(id, ct));
    }

    public async Task<UserStatusLog> Transition(int id, AccountStatusTransitionDto request, ClaimsPrincipal principal, CancellationToken ct = default)
    {
        var reason = AccountStatusPolicy.Validate(request.ExpectedStatus, request.TargetStatus, request.Reason);
        var actorId = ActorId(principal);
        AccountStatusPolicy.EnsureSelfProtection(actorId, id, request.TargetStatus);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        // A common role row serializes status commands, including two managers trying
        // to disable each other. Parent locks also serialize enrollment/assignment writes.
        _ = await db.Roles.FromSqlRaw("SELECT * FROM roles WHERE role_name = 'center_manager' FOR UPDATE").ToListAsync(ct);
        foreach (var userId in new[] { actorId, id }.Distinct().Order())
            _ = await db.Users.FromSqlInterpolated($"SELECT * FROM users WHERE user_id = {userId} FOR UPDATE").ToListAsync(ct);
        var target = await LoadUser(id, ct);
        var actor = await LoadUser(actorId, ct);
        EnsureScope(actor, target);
        if (target.Status != request.ExpectedStatus)
            throw new AccountStatusException("stale_status", "Account status has changed. Refresh the list before trying again.");
        AccountStatusPolicy.EnsureManagerAvailability(target.UserRoles.Any(r => r.Role.RoleName == "center_manager"), request.TargetStatus,
            await db.Users.CountAsync(u => u.UserId != id && u.Status == "active"
                && u.UserRoles.Any(r => r.Role.RoleName == "center_manager"), ct));
        if (request.TargetStatus == "inactive")
        {
            var blockers = await DeactivationBlockers(id, ct);
            if (blockers.Count > 0)
                throw new AccountStatusException("operational_relationships", "Resolve these enrollments or teaching responsibilities in the existing management workflow before deactivating this account.", blockers: blockers);
        }
        var log = new UserStatusLog { UserId = id, PreviousStatus = target.Status,
            NewStatus = request.TargetStatus, Reason = reason, ChangedBy = actorId, ChangedAt = DateTime.UtcNow };
        target.Status = request.TargetStatus;
        db.UserStatusLogs.Add(log);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return log;
    }

    public async Task<AccountStatusHistoryPage> History(int id, int page, int pageSize, ClaimsPrincipal principal, CancellationToken ct = default)
    {
        if (page < 1 || page > 1_000_000 || pageSize < 1 || pageSize > 100)
            throw new AccountStatusException("pagination", "Page must be positive and page size must be between 1 and 100.", 400);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        EnsureScope(await LoadUser(ActorId(principal), ct), await LoadUser(id, ct));
        var query = db.UserStatusLogs.AsNoTracking().Where(x => x.UserId == id);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(x => x.ChangedAt).ThenByDescending(x => x.LogId)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new AccountStatusHistoryItem(x.LogId, x.PreviousStatus, x.NewStatus, x.Reason,
                x.ChangedBy, x.Actor.FullName, x.Actor.UserCode, x.Actor.AvatarUrl, x.ChangedAt)).ToListAsync(ct);
        await tx.CommitAsync(ct);
        return new(items, page, pageSize, total);
    }

    private static int ActorId(ClaimsPrincipal principal) =>
        principal.Identity?.IsAuthenticated == true && JwtAuthHelper.GetAuthenticatedUserId(principal) is int id && id > 0
            ? id : throw new AccountStatusException("authentication", "Sign in to manage account status.", 401);

    private async Task<User> LoadUser(int id, CancellationToken ct) =>
        await db.Users.Include(u => u.UserRoles).ThenInclude(r => r.Role).SingleOrDefaultAsync(u => u.UserId == id, ct)
        ?? throw new AccountStatusException("user_missing", "Account not found.", 404);

    private static void EnsureScope(User actor, User target)
    {
        if (actor.Status != "active") throw new AccountStatusException("account_unavailable", "An active account is required.", 401);
        if (AccountStatusPolicy.CanManage(actor.UserRoles.Select(r => r.Role.RoleName), target.UserRoles.Select(r => r.Role.RoleName))) return;
        throw new AccountStatusException("status_forbidden", "You do not have permission to manage this account's status or history.", 403);
    }

    private async Task<List<AccountStatusBlocker>> DeactivationBlockers(int id, CancellationToken ct)
    {
        var today = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(7)).Date;
        // Reuse the class lifecycle vocabulary. Inactive classes are suspended, so
        // their non-ended relationships still need resolution; completed history does not.
        var enrollments = await db.StudentClasses.Where(e => e.StudentId == id && e.Status == "active" && e.DroppedAt == null
            && e.Class.Status != "completed" && e.Class.Status != "cancelled"
            && (e.Class.EndDate == null || e.Class.EndDate >= today))
            .Select(e => new AccountStatusBlocker(e.ClassId, e.Class.ClassName, "Student enrollment", "enrollments")).ToListAsync(ct);
        var teacher = await db.TeacherClasses.Where(e => e.TeacherId == id && e.Status == "active"
            && (e.Class.Status != "completed" && e.Class.Status != "cancelled" && (e.Class.EndDate == null || e.Class.EndDate >= today)
                || e.Class.ClassSessions.Any(s => s.Status != "completed" && s.Status != "cancelled")))
            .Select(e => new AccountStatusBlocker(e.ClassId, e.Class.ClassName, "Teacher assignment", "classes")).ToListAsync(ct);
        var assistant = await db.TaClasses.Where(e => e.TaId == id && e.Status == "active"
            && (e.Class.Status != "completed" && e.Class.Status != "cancelled" && (e.Class.EndDate == null || e.Class.EndDate >= today)
                || e.Class.ClassSessions.Any(s => s.Status != "completed" && s.Status != "cancelled")))
            .Select(e => new AccountStatusBlocker(e.ClassId, e.Class.ClassName, "Teaching Assistant assignment", "classes")).ToListAsync(ct);
        // Assignment creators can retain unfinished work after an assignment ends.
        var work = await db.Assignments.Where(a => a.CreatedBy == id && (!a.IsClosed || a.Submissions.Any(s => s.Status != "graded")))
            .Select(a => new AccountStatusBlocker(a.ClassId, a.Class.ClassName, "Unresolved assignment: " + a.Title, "classes")).ToListAsync(ct);
        return enrollments.Concat(teacher).Concat(assistant).Concat(work).Distinct().ToList();
    }
}
