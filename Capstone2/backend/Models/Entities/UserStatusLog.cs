using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EduTrack.API.Models.Entities;

[Table("user_status_logs")]
public sealed class UserStatusLog
{
    [Key, Column("log_id")] public long LogId { get; set; }
    [Column("user_id")] public int UserId { get; set; }
    [Required, StringLength(20), Column("previous_status")] public string PreviousStatus { get; set; } = null!;
    [Required, StringLength(20), Column("new_status")] public string NewStatus { get; set; } = null!;
    [Required, StringLength(500), Column("reason")] public string Reason { get; set; } = null!;
    [Column("changed_by")] public int ChangedBy { get; set; }
    [Column("changed_at")] public DateTime ChangedAt { get; set; }
    public User User { get; set; } = null!;
    public User Actor { get; set; } = null!;
}
