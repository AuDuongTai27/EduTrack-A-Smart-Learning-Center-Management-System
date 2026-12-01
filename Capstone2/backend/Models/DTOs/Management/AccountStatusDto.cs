using System.ComponentModel.DataAnnotations;

namespace EduTrack.API.Models.DTOs.Management;

public sealed class AccountStatusTransitionDto
{
    [Required, StringLength(20)] public string ExpectedStatus { get; set; } = null!;
    [Required, StringLength(20)] public string TargetStatus { get; set; } = null!;
    [Required, StringLength(500)] public string Reason { get; set; } = null!;
}

public sealed record AccountStatusHistoryItem(long LogId, string PreviousStatus, string NewStatus,
    string Reason, int ChangedBy, string ActorName, string ActorCode, string? ActorAvatarUrl, DateTime ChangedAt);
public sealed record AccountStatusHistoryPage(IReadOnlyList<AccountStatusHistoryItem> Items, int Page, int PageSize, int Total);
public sealed record AccountStatusBlocker(int ClassId, string ClassName, string Responsibility, string Workflow);
