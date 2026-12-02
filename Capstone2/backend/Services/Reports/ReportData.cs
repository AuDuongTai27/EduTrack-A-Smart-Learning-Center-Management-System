using System.ComponentModel.DataAnnotations;

namespace EduTrack.API.Services.Reports;

public sealed class ReportFilter
{
    [StringLength(200)] public string? SearchTerm { get; set; }
    public int? GradeId { get; set; }
    public int? SubjectId { get; set; }
    public int? ClassId { get; set; }
    [StringLength(50)] public string? Status { get; set; }
    [Range(1, 12)] public int? Month { get; set; }
    [Range(1900, 9998)] public int? Year { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    [StringLength(50)] public string? PaymentMethod { get; set; }
}
public record ReportColumn(string Label, string Type = "text");
public record ReportMetric(string Label, decimal Value, bool Currency = false);
public record ReportPoint(string Label, decimal Value);
public record ReportChart(string Title, List<ReportPoint> Points, bool Currency = false);
public record ReportOption(string Value, string Label);
public record ReportRow(int Id, object?[] Cells);
public record TuitionOverdueSummary(decimal TotalOverdue, int? ClassId, DateTimeOffset GeneratedAt, string Scope = "Overdue invoices across all billing periods and years");
public sealed class ReportData
{
    public string Title { get; set; } = "";
    public string CenterName { get; set; } = "";
    public DateTimeOffset GeneratedAt { get; set; }
    public Dictionary<string, string> Filters { get; set; } = new();
    public Dictionary<string, List<ReportOption>> Options { get; set; } = new();
    public List<ReportColumn> Columns { get; set; } = new();
    public List<ReportMetric> Metrics { get; set; } = new();
    public List<ReportChart> Charts { get; set; } = new();
    public List<ReportRow> Rows { get; set; } = new();
}
