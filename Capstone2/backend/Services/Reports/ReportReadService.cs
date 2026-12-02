using EduTrack.API.Models.EF;
using EduTrack.API.Services.Management;
using Microsoft.EntityFrameworkCore;

namespace EduTrack.API.Services.Reports;

// No tracked entities, SaveChanges, status updates, or generation workflows.
public sealed class ReportReadService(EduTrackDbContext db, TimeProvider clock)
{
    public static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    private static string Label(string? value) => string.IsNullOrWhiteSpace(value) ? "Unknown" : value;
    private static bool Match(string? value, string? filter) => string.IsNullOrWhiteSpace(filter) || string.Equals(value, filter, StringComparison.OrdinalIgnoreCase);
    private static bool Search(ReportRow row, string? term) => string.IsNullOrWhiteSpace(term) || row.Cells.OfType<string>().Any(s => s.Contains(term.Trim(), StringComparison.OrdinalIgnoreCase));
    private static List<ReportOption> Options(IEnumerable<(int Id, string Name)> items) => items.Distinct().OrderBy(x => x.Name).Select(x => new ReportOption(x.Id.ToString(), x.Name)).ToList();
    private static List<ReportPoint> Distribution(IEnumerable<ReportRow> rows, int cell) => rows.GroupBy(r => r.Cells[cell]?.ToString() ?? "Unknown").OrderBy(g => g.Key).Select(g => new ReportPoint(g.Key, g.Count())).ToList();

    // Same overdue policy as the monthly tuition report, across all billing periods.
    // No account/class lifecycle joins can discard historical overdue debt.
    public async Task<TuitionOverdueSummary> ReadOverdue(int? classId)
    {
        var generatedAt = clock.GetUtcNow().ToOffset(VietnamOffset);
        var balances = await db.TuitionInvoices.AsNoTracking()
            .Where(invoice => (!classId.HasValue || invoice.ClassId == classId)
                && invoice.DueDate.Date < generatedAt.Date)
            .Select(invoice => new { invoice.AmountDue, Paid = invoice.Payments.Sum(payment => payment.Amount), invoice.DueDate, invoice.Status })
            .ToListAsync();
        return new(balances.Where(invoice => !Match(TuitionPolicy.ResolveStatus(invoice.AmountDue, invoice.Paid, invoice.DueDate, generatedAt, invoice.Status), "pending_adjustment"))
            .Sum(invoice => Math.Max(0, invoice.AmountDue - invoice.Paid)), classId, generatedAt);
    }

    public async Task<ReportData> Read(string category, ReportFilter f)
    {
        var now = clock.GetUtcNow();
        var local = now.ToOffset(VietnamOffset);
        var result = new ReportData { GeneratedAt = local };
        result.CenterName = await db.CenterSettings.AsNoTracking().Where(s => s.SettingKey == "center_name").Select(s => s.SettingValue).FirstOrDefaultAsync() ?? "Center name unavailable";
        result.Filters["Search"] = f.SearchTerm?.Trim() ?? "All";
        if (category == "students")
        {
            result.Title = "Student Report";
            result.Columns = [new("Student"), new("Grade"), new("Active Enrollments", "number"), new("Status", "status")];
            var students = await db.Users.AsNoTracking().Where(u => u.UserRoles.Any(r => r.Role.RoleName == "student"))
                .Select(u => new { u.UserId, u.UserCode, u.FullName, u.Status, u.GradeId, Grade = u.Grade == null ? "Unassigned" : u.Grade.GradeName,
                    Enrollments = u.StudentClasses.Where(e => e.Status == "active" && e.DroppedAt == null && e.Class.Status != "completed" && e.Class.Status != "cancelled" && (e.Class.EndDate == null || e.Class.EndDate >= local.Date)).Select(e => e.ClassId).Distinct().Count() }).ToListAsync();
            result.Options["gradeId"] = Options(students.Where(u => u.GradeId.HasValue).Select(u => (u.GradeId!.Value, u.Grade)));
            if (students.Any(u => u.GradeId == null)) result.Options["gradeId"].Add(new("0", "Unassigned"));
            result.Options["status"] = students.Select(u => u.Status).Concat(["active", "inactive", "locked"]).Distinct().Order().Select(s => new ReportOption(s, s)).ToList();
            result.Rows = students.Where(u => (!f.GradeId.HasValue || (f.GradeId == 0 ? u.GradeId == null : u.GradeId == f.GradeId)) && Match(u.Status, f.Status))
                .OrderBy(u => u.FullName).ThenBy(u => u.UserId).Select(u => new ReportRow(u.UserId, [$"{u.FullName} ({u.UserCode})", u.Grade, u.Enrollments, u.Status])).Where(r => Search(r, f.SearchTerm)).ToList();
            result.Metrics.Add(new("Total Students", result.Rows.Count));
            foreach (var status in new[] { "active", "inactive", "locked" }) result.Metrics.Add(new($"{char.ToUpper(status[0])}{status[1..]} Students", result.Rows.Count(r => Match(r.Cells[3]?.ToString(), status))));
            result.Charts.Add(new("Students by Grade", Distribution(result.Rows, 1)));
            AddOptionFilter(result, "Grade", "gradeId", f.GradeId?.ToString());
        }
        else if (category == "classes")
        {
            result.Title = "Class Report";
            result.Columns = [new("Class"), new("Subject"), new("Grade"), new("Students", "number"), new("Teachers"), new("Teaching Assistants"), new("Start Date", "date"), new("End Date", "date"), new("Status", "status")];
            // Separate collection projections prevent cartesian multiplication of students and staff.
            var classQuery = from c in db.Classes.AsNoTracking()
                join s in db.Subjects.AsNoTracking() on c.SubjectId equals s.SubjectId into subjects
                from s in subjects.DefaultIfEmpty()
                select new { Class = c, SubjectName = s == null ? "Unknown subject" : s.SubjectName };
            var classes = await classQuery.Select(x => new { x.Class.ClassId, x.Class.ClassName, x.Class.SubjectId, Subject = x.SubjectName,
                x.Class.GradeId, Grade = x.Class.Grade == null ? "Unassigned" : x.Class.Grade.GradeName, x.Class.Status, x.Class.StartDate, x.Class.EndDate,
                Students = x.Class.StudentClasses.Where(e => e.Status == "active" && e.DroppedAt == null && x.Class.Status != "completed" && x.Class.Status != "cancelled" && (x.Class.EndDate == null || x.Class.EndDate >= local.Date)).Select(e => e.StudentId).Distinct().Count(),
                Teachers = x.Class.TeacherClasses.Where(t => t.Status == "active").Select(t => new { t.TeacherId, Name = t.Teacher.FullName }).Distinct().ToList(),
                Assistants = x.Class.TaClasses.Where(t => t.Status == "active").Select(t => new { t.TaId, Name = t.Ta.FullName }).Distinct().ToList() }).ToListAsync();
            result.Options["subjectId"] = Options(classes.Select(c => (c.SubjectId, c.Subject)));
            result.Options["gradeId"] = Options(classes.Where(c => c.GradeId.HasValue).Select(c => (c.GradeId!.Value, c.Grade)));
            if (classes.Any(c => c.GradeId == null)) result.Options["gradeId"].Add(new("0", "Unassigned"));
            result.Options["status"] = classes.Select(c => c.Status).Concat(ClassManagementPolicy.Statuses).Distinct().Order().Select(s => new ReportOption(s, s)).ToList();
            result.Rows = classes.Where(c => (!f.SubjectId.HasValue || c.SubjectId == f.SubjectId) && (!f.GradeId.HasValue || (f.GradeId == 0 ? c.GradeId == null : c.GradeId == f.GradeId)) && Match(c.Status, f.Status))
                .OrderBy(c => c.ClassName).ThenBy(c => c.ClassId).Select(c => new ReportRow(c.ClassId, [c.ClassName, c.Subject, c.Grade, c.Students,
                    string.Join(", ", c.Teachers.Select(t => t.Name).Order()), string.Join(", ", c.Assistants.Select(t => t.Name).Order()), c.StartDate, c.EndDate, c.Status])).Where(r => Search(r, f.SearchTerm)).ToList();
            result.Metrics.Add(new("Total Classes", result.Rows.Count));
            foreach (var status in ClassManagementPolicy.Statuses) result.Metrics.Add(new($"{char.ToUpper(status[0])}{status[1..]} Classes", result.Rows.Count(r => Match(r.Cells[8]?.ToString(), status))));
            result.Charts.Add(new("Class Status Distribution", Distribution(result.Rows, 8)));
            AddOptionFilter(result, "Subject", "subjectId", f.SubjectId?.ToString());
            AddOptionFilter(result, "Grade", "gradeId", f.GradeId?.ToString());
        }
        else if (category == "tuition")
        {
            result.Title = "Tuition Report";
            f.Month ??= local.Month; f.Year ??= local.Year;
            result.Filters["Billing Month"] = f.Month.ToString()!; result.Filters["Billing Year"] = f.Year.ToString()!;
            result.Columns = [new("Student"), new("Class"), new("Billing Period"), new("Total Due", "currency"), new("Paid Amount", "currency"), new("Outstanding", "currency"), new("Due Date", "date"), new("Status", "status"), new("Invoice Reference")];
            var periods = await db.TuitionInvoices.AsNoTracking().Select(i => i.PeriodYear).Distinct().OrderByDescending(y => y).ToListAsync();
            result.Options["year"] = periods.Select(y => (int)y).Append(local.Year).Distinct().OrderDescending().Select(y => new ReportOption(y.ToString(), y.ToString())).ToList();
            result.Options["classId"] = await ClassOptions();
            result.Options["status"] = new[] { "unpaid", "partially_paid", "paid", "overdue", "pending_adjustment" }.Select(s => new ReportOption(s, s.Replace('_', ' '))).ToList();
            var invoices = await (from i in db.TuitionInvoices.AsNoTracking()
                join u in db.Users.AsNoTracking() on i.StudentId equals u.UserId into users
                from u in users.DefaultIfEmpty()
                join c in db.Classes.AsNoTracking() on i.ClassId equals c.ClassId into classes
                from c in classes.DefaultIfEmpty()
                where i.PeriodMonth == f.Month && i.PeriodYear == f.Year && (!f.ClassId.HasValue || i.ClassId == f.ClassId)
                select new { i.InvoiceId, Student = u == null ? "Unknown student" : u.FullName + " (" + u.UserCode + ")", Class = c == null ? "Unknown class" : c.ClassName,
                    i.PeriodMonth, i.PeriodYear, i.AmountDue, Paid = i.Payments.Sum(p => p.Amount), i.DueDate, i.Status }).ToListAsync();
            result.Rows = invoices.OrderBy(i => i.Student).ThenBy(i => i.InvoiceId).Select(i => new ReportRow(i.InvoiceId, [i.Student, i.Class, $"{i.PeriodMonth:D2}/{i.PeriodYear}", i.AmountDue, i.Paid, Math.Max(0, i.AmountDue - i.Paid), i.DueDate,
                    TuitionPolicy.ResolveStatus(i.AmountDue, i.Paid, i.DueDate, now, i.Status), $"INV-{i.InvoiceId:D5}"]))
                .Where(r => Search(r, f.SearchTerm) && (f.Status == "partially_paid" ? (decimal)r.Cells[4]! > 0 && (decimal)r.Cells[5]! > 0 : Match(r.Cells[7]?.ToString(), f.Status))).ToList();
            result.Metrics = [new("Total Tuition Due", Sum(result, 3), true), new("Collected", Sum(result, 4), true), new("Outstanding", Sum(result, 5), true),
                new("Overdue", result.Rows.Where(r => (decimal)r.Cells[5]! > 0 && !Match(r.Cells[7]?.ToString(), "pending_adjustment") && ((DateTime)r.Cells[6]!).Date < local.Date).Sum(r => (decimal)r.Cells[5]!), true)];
            result.Charts.Add(new("Tuition Collection", [new("Collected", Sum(result, 4)), new("Outstanding", Sum(result, 5))], true));
            AddOptionFilter(result, "Class", "classId", f.ClassId?.ToString());
        }
        else if (category == "revenue")
        {
            result.Title = "Revenue Report";
            f.StartDate ??= new DateOnly(local.Year, 1, 1); f.EndDate ??= new DateOnly(local.Year, 12, 31);
            if (f.EndDate < f.StartDate || f.EndDate == DateOnly.MaxValue) throw new ArgumentException("Choose a valid payment date range.");
            var start = new DateTimeOffset(f.StartDate.Value.ToDateTime(TimeOnly.MinValue), VietnamOffset).UtcDateTime;
            var end = new DateTimeOffset(f.EndDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue), VietnamOffset).UtcDateTime;
            result.Filters["Payment From"] = f.StartDate.Value.ToString("dd/MM/yyyy"); result.Filters["Payment Through"] = f.EndDate.Value.ToString("dd/MM/yyyy");
            result.Columns = [new("Payment Date", "datetime"), new("Student"), new("Class"), new("Invoice Reference"), new("Payment Method"), new("Amount", "currency")];
            result.Options["classId"] = await ClassOptions();
            result.Options["paymentMethod"] = (await db.Payments.AsNoTracking().Select(p => p.PaymentMethod).Distinct().ToListAsync()).Select(m => new ReportOption(m, Label(m))).ToList();
            // Start with payments and use explicit left joins to retain orphaned legacy transactions.
            var payments = await (from p in db.Payments.AsNoTracking()
                join i in db.TuitionInvoices.AsNoTracking() on p.InvoiceId equals i.InvoiceId into invoices
                from i in invoices.DefaultIfEmpty()
                join u in db.Users.AsNoTracking() on i.StudentId equals u.UserId into users
                from u in users.DefaultIfEmpty()
                join c in db.Classes.AsNoTracking() on i.ClassId equals c.ClassId into classes
                from c in classes.DefaultIfEmpty()
                where p.PaidAt >= start && p.PaidAt < end && (!f.ClassId.HasValue || i.ClassId == f.ClassId) && (f.PaymentMethod == null || p.PaymentMethod == f.PaymentMethod)
                select new { p.PaymentId, p.PaidAt, Student = u == null ? "Unknown student" : u.FullName + " (" + u.UserCode + ")", Class = c == null ? "Unknown class" : c.ClassName, p.InvoiceId, p.PaymentMethod, p.Amount, p.TransactionCode }).ToListAsync();
            result.Rows = payments.OrderByDescending(p => p.PaidAt).ThenBy(p => p.PaymentId).Where(p => string.IsNullOrWhiteSpace(f.SearchTerm) || ($"{p.Student} {p.Class} INV-{p.InvoiceId:D5} {p.TransactionCode} {p.PaymentMethod}").Contains(f.SearchTerm.Trim(), StringComparison.OrdinalIgnoreCase))
                .Select(p => new ReportRow(p.PaymentId, [DateTime.SpecifyKind(p.PaidAt, DateTimeKind.Utc).AddHours(7).ToString("yyyy-MM-ddTHH:mm:ss"), p.Student, p.Class, $"INV-{p.InvoiceId:D5}", Label(p.PaymentMethod), p.Amount])).ToList();
            var cash = result.Rows.Where(r => Match(r.Cells[4]?.ToString(), "cash")).Sum(r => (decimal)r.Cells[5]!);
            var electronic = result.Rows.Where(r => new[] { "bank_transfer", "vnpay", "momo" }.Contains(r.Cells[4]?.ToString()?.ToLowerInvariant())).Sum(r => (decimal)r.Cells[5]!);
            result.Metrics = [new("Total Revenue", Sum(result, 5), true), new("Total Transactions", result.Rows.Count), new("Cash", cash, true), new("Electronic Payments", electronic, true)];
            result.Charts = [new("Revenue by Month", result.Rows.GroupBy(r => r.Cells[0]!.ToString()![..7]).OrderBy(g => g.Key).Select(g => new ReportPoint(g.Key, g.Sum(r => (decimal)r.Cells[5]!))).ToList(), true),
                new("Revenue by Payment Method", result.Rows.GroupBy(r => r.Cells[4]!.ToString()!).OrderBy(g => g.Key).Select(g => new ReportPoint(g.Key, g.Sum(r => (decimal)r.Cells[5]!))).ToList(), true)];
            AddOptionFilter(result, "Class", "classId", f.ClassId?.ToString()); AddOptionFilter(result, "Payment Method", "paymentMethod", f.PaymentMethod);
        }
        else throw new ArgumentException("Unknown report category.");
        if (category != "revenue") AddOptionFilter(result, "Status", "status", f.Status);
        return result;
    }

    private async Task<List<ReportOption>> ClassOptions() => await db.Classes.AsNoTracking().OrderBy(c => c.ClassName).Select(c => new ReportOption(c.ClassId.ToString(), c.ClassName)).ToListAsync();
    private static decimal Sum(ReportData data, int cell) => data.Rows.Sum(r => (decimal)r.Cells[cell]!);
    private static void AddOptionFilter(ReportData data, string label, string key, string? value) => data.Filters[label] = value == null ? "All" : data.Options[key].FirstOrDefault(o => o.Value == value)?.Label ?? value;
}
