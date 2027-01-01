using System.Threading.Tasks;
using EduTrack.API.Models.DTOs.Management;

namespace EduTrack.API.Services.Management.Interfaces
{
    public interface IAiSettingsService
    {
        Task<AiGradingSettingsDto> GetSettingsAsync();
        Task<AiGradingSettingsDto> SaveSettingsAsync(UpdateAiGradingSettingsRequestDto request, int updaterId);
        Task<TestAiConnectionResponseDto> TestConnectionAsync(TestAiConnectionRequestDto request);
        Task<FetchAiModelsResponseDto> FetchModelsAsync(FetchAiModelsRequestDto request);
        Task<ResolvedAiProviderConfig> GetResolvedConfigAsync();
    }
}
