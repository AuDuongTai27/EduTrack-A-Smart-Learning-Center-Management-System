namespace EduTrack.API.Services.Reports;
public interface IReportExportService
{
    Task<byte[]> Export(string category, ReportFilter filter, string authorizedRole);
}
