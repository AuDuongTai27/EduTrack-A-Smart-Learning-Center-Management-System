using System;

namespace EduTrack.API.Services.Teaching.AiGrading
{
    public class AiProviderFactory
    {
        private readonly GeminiGradingProvider _geminiProvider;
        private readonly OpenAiCompatibleProvider _openAiCompatibleProvider;

        public AiProviderFactory(
            GeminiGradingProvider geminiProvider,
            OpenAiCompatibleProvider openAiCompatibleProvider)
        {
            _geminiProvider = geminiProvider;
            _openAiCompatibleProvider = openAiCompatibleProvider;
        }

        public IAiGradingProvider GetProvider(string? provider)
        {
            var normalized = provider?.Trim().ToLowerInvariant();
            return normalized == "gemini" ? _geminiProvider : _openAiCompatibleProvider;
        }

        public (bool SupportsVision, bool SupportsNativePdf) GetCapabilities(string? provider)
        {
            var normalized = provider?.Trim().ToLowerInvariant();
            return normalized switch
            {
                "gemini" => (true, true),
                "openai" => (true, false),
                _ => (false, false)
            };
        }
    }
}
