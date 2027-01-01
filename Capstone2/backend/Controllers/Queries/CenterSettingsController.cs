using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using EduTrack.API.Helpers.Auth;
using EduTrack.API.Models.DTOs;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Services.Interfaces;
using EduTrack.API.Services.Management.Interfaces;

namespace EduTrack.API.Controllers.Queries
{
    [ApiController]
    [Authorize]
    [Route("api/centersettings")]
    [Tags("Center Settings")]
    public class CenterSettingsController : ControllerBase
    {
        private readonly ICenterSettingService _service;
        private readonly IAiSettingsService? _aiSettingsService;

        public CenterSettingsController(ICenterSettingService service, IAiSettingsService? aiSettingsService = null)
        {
            _service = service;
            _aiSettingsService = aiSettingsService;
        }

        /// <summary>
        /// Lấy toàn bộ danh sách CenterSetting
        /// GET: api/centersettings
        /// </summary>
        [HttpGet]
        [AllowAnonymous]
        public async Task<ActionResult<IEnumerable<PublicCenterSettingDto>>> GetAll()
        {
            var list = await _service.GetAllCenterSettingsAsync();
            return Ok(list.Where(x => x.SettingKey == "center_name").Select(Public));
        }

        [HttpGet("management")]
        [Authorize(Roles = JwtAuthHelper.RoleCenterManager)]
        public async Task<ActionResult<IEnumerable<CenterSettingDto>>> GetManagement() =>
            Ok(await _service.GetAllCenterSettingsAsync());

        private static PublicCenterSettingDto Public(CenterSettingDto item) => new()
        { SettingId = item.SettingId, SettingKey = item.SettingKey, SettingValue = item.SettingValue };

        /// <summary>
        /// Lấy chi tiết CenterSetting theo ID
        /// GET: api/centersettings/{id}
        /// </summary>
        [HttpGet("{id:int}")]
        [AllowAnonymous]
        public async Task<ActionResult<PublicCenterSettingDto>> GetById(int id)
        {
            var item = await _service.GetCenterSettingByIdAsync(id);
            if (item == null)
            {
                return NotFound(new { message = "Không tìm thấy dữ liệu có ID = " + id });
            }

            return Ok(Public(item));
        }

        // PUT /api/centersettings/bulk
        [HttpPut("bulk")]
        [Authorize(Roles = JwtAuthHelper.RoleCenterManager)]
        public async Task<ActionResult<IReadOnlyList<CenterSettingDto>>> UpdateBulk(
            [FromBody] CenterSettingsBulkUpdateDto request)
        {
            try
            {
                var updaterId = JwtAuthHelper.GetAuthenticatedUserId(User);
                if (updaterId == null) return Unauthorized(new {message = "Authenticated Center Manager identity is required."});
                var saved = await _service.SaveSettingsAsync(request.Settings, updaterId.Value);
                return Ok(saved);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Forbid();
            }
            catch (DbUpdateException)
            {
                return Conflict(new { message = "Cấu hình đang được cập nhật bởi phiên khác. Vui lòng thử lại." });
            }
        }

        // GET /api/centersettings/ai
        [HttpGet("ai")]
        [Authorize(Roles = JwtAuthHelper.RoleCenterManager)]
        public async Task<ActionResult<AiGradingSettingsDto>> GetAiSettings()
        {
            if (_aiSettingsService == null)
            {
                return StatusCode(500, new { message = "AI settings service is not registered." });
            }

            return Ok(await _aiSettingsService.GetSettingsAsync());
        }

        // PUT /api/centersettings/ai
        [HttpPut("ai")]
        [Authorize(Roles = JwtAuthHelper.RoleCenterManager)]
        public async Task<ActionResult<AiGradingSettingsDto>> UpdateAiSettings(
            [FromBody] UpdateAiGradingSettingsRequestDto request)
        {
            if (_aiSettingsService == null)
            {
                return StatusCode(500, new { message = "AI settings service is not registered." });
            }

            try
            {
                var updaterId = JwtAuthHelper.GetAuthenticatedUserId(User);
                if (updaterId == null)
                {
                    return Unauthorized(new { message = "Authenticated Center Manager identity is required." });
                }

                var saved = await _aiSettingsService.SaveSettingsAsync(request, updaterId.Value);
                return Ok(saved);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Forbid();
            }
            catch (DbUpdateException)
            {
                return Conflict(new { message = "Cấu hình đang được cập nhật bởi phiên khác. Vui lòng thử lại." });
            }
        }

        // POST /api/centersettings/ai/test
        [HttpPost("ai/test")]
        [Authorize(Roles = JwtAuthHelper.RoleCenterManager)]
        public async Task<ActionResult<TestAiConnectionResponseDto>> TestAiConnection(
            [FromBody] TestAiConnectionRequestDto request)
        {
            if (_aiSettingsService == null)
            {
                return StatusCode(500, new { message = "AI settings service is not registered." });
            }

            try
            {
                var result = await _aiSettingsService.TestConnectionAsync(request);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        // POST /api/centersettings/ai/models
        [HttpPost("ai/models")]
        [Authorize(Roles = JwtAuthHelper.RoleCenterManager)]
        public async Task<ActionResult<FetchAiModelsResponseDto>> FetchAiModels(
            [FromBody] FetchAiModelsRequestDto request)
        {
            if (_aiSettingsService == null)
            {
                return StatusCode(500, new { message = "AI settings service is not registered." });
            }

            try
            {
                var result = await _aiSettingsService.FetchModelsAsync(request);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }
    }
}
