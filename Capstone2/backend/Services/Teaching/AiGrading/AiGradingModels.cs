using System.Collections.Generic;

namespace EduTrack.API.Services.Teaching.AiGrading
{
    public class AiBinaryAttachment
    {
        public string SectionLabel { get; set; } = string.Empty;
        public string FileName { get; set; } = string.Empty;
        public string MimeType { get; set; } = string.Empty;
        public string Base64Data { get; set; } = string.Empty;
        public bool IsSubmission { get; set; }
    }

    public class AiGradingInput
    {
        public string SystemPrompt { get; set; } = string.Empty;
        public string UserPromptText { get; set; } = string.Empty;
        public decimal MaxScore { get; set; } = 10m;
        public bool HasSubmissionText { get; set; }
        public List<AiBinaryAttachment> Attachments { get; set; } = new();
    }

    public class AiGradingResult
    {
        public decimal Score { get; set; }
        public string Feedback { get; set; } = string.Empty;
        public string RawJson { get; set; } = string.Empty;
        public string Provider { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
    }

    public class AiGradingStatusDto
    {
        public bool Enabled { get; set; }
        public bool Configured { get; set; }
        public string Provider { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
        public bool SupportsVision { get; set; }
        public bool SupportsNativePdf { get; set; }
    }
}
