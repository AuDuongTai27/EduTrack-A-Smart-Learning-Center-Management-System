namespace EduTrack.API.Models.DTOs.Management
{
    public class AiGradingSettingsDto
    {
        public bool Enabled { get; set; }
        public string Provider { get; set; } = "gemini";
        public string Model { get; set; } = "gemini-3.5-flash-lite";
        public string? BaseUrl { get; set; }
        public bool HasApiKey { get; set; }
        public string? MaskedApiKey { get; set; }
        public string? UpdatedByName { get; set; }
    }

    public class UpdateAiGradingSettingsRequestDto
    {
        public bool Enabled { get; set; }
        public string Provider { get; set; } = "gemini";
        public string? Model { get; set; }
        public string? BaseUrl { get; set; }
        public string? ApiKey { get; set; }
        public bool ClearApiKey { get; set; }
    }

    public class TestAiConnectionRequestDto
    {
        public string Provider { get; set; } = "gemini";
        public string? Model { get; set; }
        public string? BaseUrl { get; set; }
        public string? ApiKey { get; set; }
    }

    public class TestAiConnectionResponseDto
    {
        public bool Success { get; set; }
        public string Provider { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
        public long LatencyMs { get; set; }
        public string Message { get; set; } = string.Empty;
    }

    public class FetchAiModelsRequestDto
    {
        public string Provider { get; set; } = "gemini";
        public string? BaseUrl { get; set; }
        public string? ApiKey { get; set; }
    }

    public class AiModelOptionDto
    {
        public string Id { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
    }

    public class FetchAiModelsResponseDto
    {
        public bool Success { get; set; }
        public string Provider { get; set; } = string.Empty;
        public List<AiModelOptionDto> Models { get; set; } = new();
        public string Message { get; set; } = string.Empty;
    }

    /// <summary>
    /// Internal runtime configuration resolved (with decrypted API key) for AI grading providers.
    /// Never serialize or return this DTO directly from API controllers.
    /// </summary>
    public class ResolvedAiProviderConfig
    {
        public bool Enabled { get; set; }
        public string Provider { get; set; } = "gemini";
        public string Model { get; set; } = "gemini-3.5-flash-lite";
        public string BaseUrl { get; set; } = string.Empty;
        public string ApiKey { get; set; } = string.Empty;
    }
}
