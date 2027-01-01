using Microsoft.Extensions.DependencyInjection;
using EduTrack.API.Services.Management.Interfaces;
using EduTrack.API.Services.Management.Implementation;
using EduTrack.API.Services.Reports;
using EduTrack.API.Services.Reports.Implementation;

namespace EduTrack.API.Helpers.DependencyInjection
{
    /// <summary>
    /// [Thành viên 1 - Center Manager & Admin Staff]
    /// Đăng ký các Services chuyên biệt thuộc Bounded Context: Management
    /// </summary>
    public static class ManagementServiceExtensions
    {
        public static IServiceCollection AddManagementServices(this IServiceCollection services)
        {
            services.AddScoped<IManagementUserService, ManagementUserService>();
            services.AddScoped<AccountStatusService>();
            services.AddScoped<IManagementClassService, ManagementClassService>();
            services.AddScoped<IManagementClassStaffService, ManagementClassStaffService>();
            services.AddScoped<IManagementSubjectService, ManagementSubjectService>();
            services.AddScoped<IManagementGradeService, ManagementGradeService>();
            services.AddScoped<IManagementTuitionService, ManagementTuitionService>();
            services.AddScoped<IManagementApprovalRequestService, ManagementApprovalRequestService>();
            services.AddScoped<IManagementNotificationService, ManagementNotificationService>();
            services.AddScoped<IAiSettingsService, AiSettingsService>();
            services.AddScoped<IReportExportService, ReportExportService>();
            services.AddSingleton<TimeProvider>(TimeProvider.System);
            services.AddScoped<ReportReadService>();

            return services;
        }
    }
}
