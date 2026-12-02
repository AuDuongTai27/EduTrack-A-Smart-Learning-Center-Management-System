using EduTrack.API.Models.DTOs;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Repositories.Interfaces;
using EduTrack.API.Services.Interfaces;
using EduTrack.API.Services.Management;
using Microsoft.EntityFrameworkCore;

namespace EduTrack.API.Services.Implementation;

public class CenterSettingService(ICenterSettingRepository repository, EduTrackDbContext context) : ICenterSettingService
{
    public async Task<IEnumerable<CenterSettingDto>> GetAllCenterSettingsAsync() =>
        (await repository.GetAllAsync()).Where(x => CenterSettingPolicy.ReadableKeys.Contains(x.SettingKey)).Select(MapToDto).ToList();

    public async Task<CenterSettingDto?> GetCenterSettingByIdAsync(int id)
    {
        var item = await repository.GetByIdAsync(id);
        return item?.SettingKey == "center_name" ? MapToDto(item) : null;
    }

    public async Task<IReadOnlyList<CenterSettingDto>> SaveSettingsAsync(IReadOnlyList<CenterSettingValueInputDto> changes, int updaterId)
    {
        var sanitized = CenterSettingPolicy.Validate(changes);
        await using var transaction = await context.Database.BeginTransactionAsync();
        if (updaterId <= 0 || !await context.Users.AnyAsync(u => u.UserId == updaterId && u.Status == "active"
            && u.UserRoles.Any(r => r.Role.RoleName == "center_manager")))
            throw new UnauthorizedAccessException("Only an active Center Manager may modify settings.");
        var keys = sanitized.Select(x => x.Key).ToArray();
        var existing = await context.CenterSettings.Where(s => keys.Contains(s.SettingKey)).ToListAsync();
        var touched = new List<CenterSetting>();
        foreach (var (key, value) in sanitized)
        {
            var entity = existing.SingleOrDefault(s => string.Equals(s.SettingKey, key, StringComparison.OrdinalIgnoreCase));
            if (entity == null) { entity = new CenterSetting {SettingKey = key}; context.CenterSettings.Add(entity); }
            entity.SettingValue = value;
            entity.UpdatedBy = updaterId;
            touched.Add(entity);
        }
        await context.SaveChangesAsync();
        await transaction.CommitAsync();
        return touched.Select(MapToDto).ToList();
    }

    private static CenterSettingDto MapToDto(CenterSetting x) => new()
    {
        SettingId = x.SettingId, SettingKey = x.SettingKey, SettingValue = x.SettingValue,
        UpdatedBy = x.UpdatedBy, UpdaterName = x.Updater?.FullName
    };
}
