using System.Threading.Tasks;
using EduTrack.API.Models.DTOs.Management;

namespace EduTrack.API.Services.Teaching.AiGrading
{
    /// <summary>
    /// Strategy Pattern contract for AI grading providers.
    /// </summary>
    public interface IAiGradingProvider
    {
        string ProviderKey { get; }
        bool SupportsVision { get; }
        bool SupportsNativePdf { get; }

        Task<AiGradingResult> GradeAsync(AiGradingInput input, ResolvedAiProviderConfig config);
    }
}
