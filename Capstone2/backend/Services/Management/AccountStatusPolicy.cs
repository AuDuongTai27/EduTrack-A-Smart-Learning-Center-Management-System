namespace EduTrack.API.Services.Management;

public sealed class AccountStatusException(string code, string message, int status = 409,
    IReadOnlyList<Models.DTOs.Management.AccountStatusBlocker>? blockers = null) : InvalidOperationException(message)
{
    public string Code { get; } = code;
    public int Status { get; } = status;
    public IReadOnlyList<Models.DTOs.Management.AccountStatusBlocker> Blockers { get; } = blockers ?? [];
}

public static class AccountStatusPolicy
{
    public const int ReasonLimit = 500;
    public static bool IsCanonical(string? status) => status is "active" or "inactive" or "locked";
    public static bool TransitionAllowed(string current, string target) => (current, target) is
        ("active", "inactive") or ("inactive", "active") or ("active", "locked") or ("locked", "active");

    public static string Validate(string? expected, string? target, string? reason)
    {
        if (!IsCanonical(expected) || !IsCanonical(target))
            throw new AccountStatusException("unknown_status", "Use Active, Inactive, or Locked account status.", 400);
        if (!TransitionAllowed(expected!, target!))
            throw new AccountStatusException("transition_not_allowed", "This account status transition is not allowed.");
        var trimmed = reason?.Trim();
        if (string.IsNullOrEmpty(trimmed) || reason!.Length > ReasonLimit)
            throw new AccountStatusException("invalid_reason", "Enter a reason between 1 and 500 characters.", 400);
        return trimmed;
    }

    public static void EnsureSelfProtection(int actorId, int targetId, string target)
    {
        if (actorId == targetId && target is "inactive" or "locked")
            throw new AccountStatusException("self_status", "You cannot deactivate or lock your own account.");
    }

    public static bool CanManage(IEnumerable<string> actorRoles, IEnumerable<string> targetRoles)
    {
        var actors = actorRoles.Select(Helpers.Auth.JwtAuthHelper.NormalizeRoleName).ToHashSet();
        var targets = targetRoles.Select(Helpers.Auth.JwtAuthHelper.NormalizeRoleName).ToArray();
        return actors.Contains("center_manager") || actors.Contains("admin_staff")
            && targets.Length > 0 && targets.All(r => r is "student" or "parent");
    }

    public static void EnsureManagerAvailability(bool isManager, string target, int otherActiveManagers)
    {
        if (isManager && target != "active" && otherActiveManagers == 0)
            throw new AccountStatusException("last_manager", "The last active Center Manager account must remain operational.");
    }
}
