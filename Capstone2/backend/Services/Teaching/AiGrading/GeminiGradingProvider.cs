using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using EduTrack.API.Models.DTOs.Management;

namespace EduTrack.API.Services.Teaching.AiGrading
{
    /// <summary>
    /// Native Google Gemini provider supporting multimodal PDF scans and handwritten images.
    /// </summary>
    public class GeminiGradingProvider : IAiGradingProvider
    {
        private static readonly HttpClient SharedHttpClient = new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(60)
        };

        public string ProviderKey => "gemini";
        public bool SupportsVision => true;
        public bool SupportsNativePdf => true;

        public async Task<AiGradingResult> GradeAsync(AiGradingInput input, ResolvedAiProviderConfig config)
        {
            var parts = new List<object>
            {
                new { text = input.UserPromptText }
            };

            foreach (var att in input.Attachments)
            {
                parts.Add(new { text = $"[Tài liệu đính kèm cho mục: {att.SectionLabel} - Tệp: {att.FileName}]" });
                parts.Add(new
                {
                    inline_data = new
                    {
                        mime_type = att.MimeType,
                        data = att.Base64Data
                    }
                });
            }

            var requestBody = new
            {
                system_instruction = new
                {
                    parts = new[] { new { text = input.SystemPrompt } }
                },
                contents = new[]
                {
                    new
                    {
                        role = "user",
                        parts
                    }
                },
                generationConfig = new
                {
                    temperature = 0.2,
                    responseMimeType = "application/json"
                }
            };

            var baseUrl = string.IsNullOrWhiteSpace(config.BaseUrl)
                ? "https://generativelanguage.googleapis.com/v1beta"
                : config.BaseUrl.TrimEnd('/');
            var model = config.Model.Trim();
            if (model.StartsWith("models/", StringComparison.OrdinalIgnoreCase))
            {
                model = model["models/".Length..].Trim();
            }

            var url = $"{baseUrl}/models/{Uri.EscapeDataString(model)}:generateContent";
            using var httpReq = new HttpRequestMessage(HttpMethod.Post, url);
            httpReq.Headers.Add("x-goog-api-key", config.ApiKey);
            httpReq.Content = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");

            HttpResponseMessage response;
            try
            {
                response = await SharedHttpClient.SendAsync(httpReq);
            }
            catch (TaskCanceledException)
            {
                throw new InvalidOperationException(
                    "Yêu cầu phân tích AI (Google Gemini) quá thời gian chờ (60s). Vui lòng thử lại, đổi sang model nhẹ hơn (vd: gemini-3.5-flash-lite) hoặc chấm điểm thủ công.");
            }
            catch (Exception)
            {
                throw new InvalidOperationException(
                    "Không thể kết nối tới máy chủ Google Gemini. Vui lòng kiểm tra kết nối mạng hoặc chấm điểm thủ công.");
            }

            using (response)
            {
                var responseText = await response.Content.ReadAsStringAsync();
                if (!response.IsSuccessStatusCode)
                {
                    throw AiResponseNormalizer.MapGradingHttpError(config.Provider, response.StatusCode, responseText);
                }

                var content = ExtractCandidateText(responseText);
                return AiResponseNormalizer.ParseGradingJson(content, input.MaxScore, config.Provider, model);
            }
        }

        private static string ExtractCandidateText(string responseText)
        {
            try
            {
                using var doc = JsonDocument.Parse(responseText);
                if (!doc.RootElement.TryGetProperty("candidates", out var candidates) ||
                    candidates.ValueKind != JsonValueKind.Array ||
                    candidates.GetArrayLength() == 0)
                {
                    throw new InvalidOperationException("Google Gemini không trả về kết quả đánh giá. Vui lòng thử lại.");
                }

                var candidate = candidates[0];
                if (!candidate.TryGetProperty("content", out var contentEl) ||
                    !contentEl.TryGetProperty("parts", out var partsEl) ||
                    partsEl.ValueKind != JsonValueKind.Array)
                {
                    throw new InvalidOperationException("Không đọc được nội dung phản hồi từ Google Gemini.");
                }

                var sb = new StringBuilder();
                foreach (var part in partsEl.EnumerateArray())
                {
                    if (part.ValueKind != JsonValueKind.Object) continue;

                    // Skip internal reasoning/thinking parts returned by thinking-enabled Gemini models
                    if (part.TryGetProperty("thought", out var thoughtEl) &&
                        thoughtEl.ValueKind == JsonValueKind.True)
                    {
                        continue;
                    }

                    if (part.TryGetProperty("text", out var textEl) &&
                        textEl.ValueKind == JsonValueKind.String)
                    {
                        sb.Append(textEl.GetString());
                    }
                }

                return sb.ToString();
            }
            catch (InvalidOperationException)
            {
                throw;
            }
            catch
            {
                throw new InvalidOperationException("Không thể phân tích phản hồi JSON từ Google Gemini. Vui lòng thử lại.");
            }
        }
    }
}
