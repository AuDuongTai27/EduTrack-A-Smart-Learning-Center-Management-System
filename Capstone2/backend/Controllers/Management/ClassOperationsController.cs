using EduTrack.API.Helpers.Auth;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.EF;
using EduTrack.API.Services.Management;
using EduTrack.API.Services.Management.Implementation;
using EduTrack.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace EduTrack.API.Controllers.Management;

[ApiController, Authorize(Roles = JwtAuthHelper.RolesManagement), Route("api/classes/{classId:int:min(1)}")]
public sealed class ClassOperationsController(EduTrackDbContext db, IClassService classes) : ControllerBase
{
    private async Task<IActionResult> Run(Func<Task<object>> action)
    {
        try { return Ok(await action()); }
        catch (ClassRuleException ex) { return StatusCode(ex.Status, new { code = ex.Code, message = ex.Message }); }
        catch (ArgumentException ex) { return BadRequest(new { code = "eligibility", message = ex.Message }); }
        catch (MySqlException ex) when (ex.Number is 1205 or 1213)
        { return Conflict(new { code = "concurrent_update", message = "Class data is being updated. Reload to verify the current result before retrying." }); }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 or 1205 or 1213 })
        { return Conflict(new { code = "concurrent_update", message = "Class data changed concurrently. Reload to verify the current result before retrying." }); }
    }
    [HttpGet("editing-eligibility")]
    public Task<IActionResult> Editing(int classId) => Run(() => new ClassOperationsService(db).EditingEligibility(classId));
    [HttpGet("enrollment-candidates")]
    public Task<IActionResult> Candidates(int classId) => Run(async () => await new ClassOperationsService(db).Candidates(classId));
    [HttpPost("enrollments/bulk")]
    public Task<IActionResult> Enroll(int classId, BulkClassEnrollmentDto input) => Run(async () => await new ClassOperationsService(db).Enroll(classId, input));
    [HttpPost("status-transitions")]
    public Task<IActionResult> Transition(int classId, ClassTransitionDto input) => Run(async () => {
        await new ClassOperationsService(db).Transition(classId, input);
        return (object)(await classes.GetClassByIdAsync(classId))!;
    });
}
