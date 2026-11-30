using System.ComponentModel.DataAnnotations;

namespace EduTrack.API.Models.DTOs.Management;

public sealed class ClassTransitionDto
{
    [Required] public string ExpectedStatus { get; set; } = "";
    [Required] public string TargetStatus { get; set; } = "";
}
public sealed class BulkClassEnrollmentDto
{
    [Required, MinLength(1), MaxLength(100)] public List<int> StudentIds { get; set; } = [];
}
public sealed record ClassEnrollmentResult(int ClassId, int[] NewlyEnrolledStudentIds, int[] AlreadyEnrolledStudentIds, int TotalConfirmed);
public sealed record ClassEnrollmentCandidate(int StudentId, string StudentCode, string FullName, string? GradeName, bool Eligible, string? Reason);
