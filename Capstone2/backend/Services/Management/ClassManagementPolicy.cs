using EduTrack.API.Models.Entities;

namespace EduTrack.API.Services.Management;

public sealed class ClassRuleException(string code, string message, int status = 409) : InvalidOperationException(message)
{
    public string Code { get; } = code;
    public int Status { get; } = status;
}

public static class ClassManagementPolicy
{
    public const string HistoryMessage = "Subject and grade cannot be changed because this class already has related academic or management records.";
    public static readonly string[] Statuses = ["upcoming", "active", "inactive", "completed"];
    public static bool CanManage(string status) => status is "active" or "upcoming";
    public static bool TransitionAllowed(string current, string target) => (current, target) is
        ("upcoming", "active") or ("active", "inactive") or ("active", "completed") or ("inactive", "active");
    public static void EnsureMetadataStatus(string current, string requested)
    {
        // Preserve an unknown legacy value verbatim, but never create/convert one.
        if (current != requested)
            throw new ClassRuleException("lifecycle_required", "Status cannot be changed in Edit Class. Use the class lifecycle actions.");
    }
    public static void EnsureStudent(User student)
    {
        if (!student.UserRoles.Any(r => r.Role.RoleName == "student"))
            throw new ClassRuleException("student_role", $"User #{student.UserId} is not a student.");
        if (!string.Equals(student.Status, "active", StringComparison.OrdinalIgnoreCase))
            throw new ClassRuleException("student_inactive", $"Student #{student.UserId} is inactive and cannot be newly enrolled.");
    }
}
