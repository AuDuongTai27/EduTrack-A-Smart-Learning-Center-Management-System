using ClosedXML.Excel;
using EduTrack.API.Services.Reports;

namespace EduTrack.API.Services.Reports.Implementation;

public sealed class ReportExportService(ReportReadService reports) : IReportExportService
{
    public async Task<byte[]> Export(string category, ReportFilter filter, string authorizedRole) =>
        CreateWorkbook(await reports.Read(category, filter), authorizedRole);

    public static byte[] CreateWorkbook(ReportData data, string authorizedRole)
    {
        using var workbook = new XLWorkbook();
        var summary = workbook.Worksheets.Add("Summary");
        Text(summary.Cell(1, 1), data.Title);
        Text(summary.Cell(2, 1), data.CenterName);
        Text(summary.Cell(3, 1), "Generated (Vietnam time, UTC+7)");
        summary.Cell(3, 2).Value = data.GeneratedAt.DateTime;
        summary.Cell(3, 2).Style.DateFormat.Format = "dd/MM/yyyy HH:mm";
        Text(summary.Cell(4, 1), "Authorized role"); Text(summary.Cell(4, 2), authorizedRole);
        var row = 6;
        foreach (var filter in data.Filters) { Text(summary.Cell(row, 1), filter.Key); Text(summary.Cell(row++, 2), filter.Value); }
        row++;
        foreach (var metric in data.Metrics)
        {
            Text(summary.Cell(row, 1), metric.Label); summary.Cell(row, 2).Value = metric.Value;
            summary.Cell(row++, 2).Style.NumberFormat.Format = metric.Currency ? "#,##0.00 \"VND\"" : "0";
        }
        Text(summary.Cell(row, 1), "Matching records"); summary.Cell(row, 2).Value = data.Rows.Count;
        var details = workbook.Worksheets.Add("Details");
        Text(details.Cell(1, 1), "No.");
        for (var col = 0; col < data.Columns.Count; col++) Text(details.Cell(1, col + 2), data.Columns[col].Label);
        for (var index = 0; index < data.Rows.Count; index++)
        {
            details.Cell(index + 2, 1).Value = index + 1;
            for (var col = 0; col < data.Columns.Count; col++)
            {
                var cell = details.Cell(index + 2, col + 2);
                var value = data.Rows[index].Cells[col];
                var type = data.Columns[col].Type;
                if (value == null) continue;
                if (type is "currency" or "number") { cell.Value = Convert.ToDecimal(value); cell.Style.NumberFormat.Format = type == "currency" ? "#,##0.00 \"VND\"" : "0"; }
                else if (type is "date" or "datetime") { cell.Value = value is DateTime date ? date : DateTime.Parse(value.ToString()!, System.Globalization.CultureInfo.InvariantCulture); cell.Style.DateFormat.Format = type == "date" ? "dd/MM/yyyy" : "dd/MM/yyyy HH:mm"; }
                else Text(cell, value.ToString()!);
            }
        }
        foreach (var sheet in workbook.Worksheets)
        {
            sheet.Row(1).Style.Font.Bold = true;
            sheet.Row(1).Style.Fill.BackgroundColor = XLColor.FromHtml("#d9f3e9");
            sheet.ColumnsUsed().AdjustToContents(10, 45);
            sheet.SheetView.FreezeRows(1);
        }
        details.Range(1, 1, Math.Max(1, data.Rows.Count + 1), data.Columns.Count + 1).SetAutoFilter();
        using var stream = new MemoryStream(); workbook.SaveAs(stream); return stream.ToArray();
    }

    // ClosedXML's string value API writes literal text. Never assign FormulaA1.
    private static void Text(IXLCell cell, string value) { cell.SetValue(value); cell.Style.IncludeQuotePrefix = true; }
}
