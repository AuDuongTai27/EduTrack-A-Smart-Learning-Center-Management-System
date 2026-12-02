using EduTrack.API.Helpers.Auth;
using EduTrack.API.Services.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;

namespace EduTrack.API.Controllers.Management;

[ApiController, Route("api/reports"), Authorize(Roles = JwtAuthHelper.RolesManagement)]
public sealed class ReportsController(ReportReadService reports, IReportExportService exports) : ControllerBase
{
    private bool Allowed(string category) => category is "students" or "tuition"
        || (category is "classes" or "revenue" && User.IsInRole(JwtAuthHelper.RoleCenterManager));

    [HttpGet("tuition/overdue")]
    public async Task<IActionResult> Overdue([FromQuery, Range(1, int.MaxValue)] int? classId = null) =>
        Ok(await reports.ReadOverdue(classId));

    [HttpGet("{category}")]
    public async Task<IActionResult> Read(string category, [FromQuery] ReportFilter filter)
    {
        if (!Known(category)) return NotFound();
        if (!Allowed(category)) return Forbid();
        try { return Ok(await reports.Read(category, filter)); }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("{category}/export")]
    public async Task<IActionResult> Export(string category, [FromQuery] ReportFilter filter)
    {
        if (!Known(category)) return NotFound();
        if (!Allowed(category)) return Forbid();
        try
        {
            var role = User.IsInRole(JwtAuthHelper.RoleCenterManager) ? "Center Manager" : "Admin Staff";
            var bytes = await exports.Export(category, filter, role);
            var title = category switch { "students" => "Student", "classes" => "Class", "tuition" => "Tuition", _ => "Revenue" };
            return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"EduTrack_{title}_Report_{DateTimeOffset.UtcNow.ToOffset(ReportReadService.VietnamOffset):yyyyMMdd}.xlsx");
        }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
    }
    private static bool Known(string category) => category is "students" or "classes" or "tuition" or "revenue";
}
