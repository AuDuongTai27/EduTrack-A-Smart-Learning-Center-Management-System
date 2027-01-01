using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using EduTrack.API.Models.DTOs.Management;

namespace EduTrack.API.Services.Teaching.AiGrading
{
    /// <summary>
    /// Shared provider for all OpenAI-compatible chat/completions APIs (OpenAI, Hugging Face Router, Groq, OpenRouter, DeepSeek, Ollama).
    /// </summary>
    public class OpenAiCompatibleProvider : IAiGradingProvider
    {
        private static readonly HttpClient SharedHttpClient = new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(60)
        };

        public string ProviderKey => "openai_compatible";
        public bool SupportsVision => false;
        public bool SupportsNativePdf => false;

        public async Task<AiGradingResult> GradeAsync(AiGradingInput input, ResolvedAiProviderConfig config)
        {
            bool isOpenAi = string.Equals(config.Provider, "openai", StringComparison.OrdinalIgnoreCase);
            bool hasBinarySubmission = input.Attachments.Any(a => a.IsSubmission);

            // Text-only providers cannot read image or scanned-PDF submissions directly
            if (!isOpenAi && !input.HasSubmissionText && hasBinarySubmission)
            {
                throw new InvalidOperationException(
                    $"Nhà cung cấp hiện tại ({config.Provider}) chỉ hỗ trợ văn bản nên không đọc được bài nộp dạng ảnh hoặc PDF scan. " +
                    "Vui lòng chuyển sang Google Gemini (Multimodal) trong Center Settings hoặc chấm điểm thủ công.");
            }

            var userContentList = new List<object>
            {
                new { type = "text", text = input.UserPromptText }
            };

            if (isOpenAi)
            {
                foreach (var att in input.Attachments)
                {
                    if (att.MimeType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
                    {
                        userContentList.Add(new { type = "text", text = $"[Hình ảnh đính kèm cho mục: {att.SectionLabel} - Tệp: {att.FileName}]" });
                        userContentList.Add(new
                        {
                            type = "image_url",
                            image_url = new { url = $"data:{att.MimeType};base64,{att.Base64Data}" }
                        });
                    }
                    else if (string.Equals(att.MimeType, "application/pdf", StringComparison.OrdinalIgnoreCase))
                    {
                        userContentList.Add(new { type = "text", text = $"[Tệp PDF đính kèm cho mục: {att.SectionLabel} - Tệp: {att.FileName}]" });
                        userContentList.Add(new
                        {
                            type = "file",
                            file = new
                            {
                                filename = att.FileName,
                                file_data = $"data:application/pdf;base64,{att.Base64Data}"
                            }
                        });
                    }
                }
            }

            var baseUrl = config.BaseUrl.TrimEnd('/');
            var url = $"{baseUrl}/chat/completions";

            object userContent = userContentList.Count > 1 ? userContentList : input.UserPromptText;
            var (statusCode, responseText) = await SendCompletionAsync(url, config, input.SystemPrompt, userContent, includeJsonFormat: isOpenAi);

            // Retry text-only if OpenAI rejects attachment payload shape
            if (statusCode == HttpStatusCode.BadRequest && isOpenAi && userContentList.Count > 1)
            {
                (statusCode, responseText) = await SendCompletionAsync(url, config, input.SystemPrompt, input.UserPromptText, includeJsonFormat: true);
            }

            if ((int)statusCode < 200 || (int)statusCode >= 300)
            {
                throw AiResponseNormalizer.MapGradingHttpError(config.Provider, statusCode, responseText);
            }

            var content = ExtractMessageContent(responseText);
            return AiResponseNormalizer.ParseGradingJson(content, input.MaxScore, config.Provider, config.Model);
        }

        private static async Task<(HttpStatusCode StatusCode, string Body)> SendCompletionAsync(
            string url,
            ResolvedAiProviderConfig config,
            string systemPrompt,
            object userContent,
            bool includeJsonFormat)
        {
            object payload = includeJsonFormat
                ? new
                {
                    model = config.Model,
                    temperature = 0.2,
                    response_format = new { type = "json_object" },
                    messages = new object[]
                    {
                        new { role = "system", content = systemPrompt },
                        new { role = "user", content = userContent }
                    }
                }
                : new
                {
                    model = config.Model,
                    temperature = 0.2,
                    messages = new object[]
                    {
                        new { role = "system", content = systemPrompt },
                        new { role = "user", content = userContent }
                    }
                };

            using var httpReq = new HttpRequestMessage(HttpMethod.Post, url);
            httpReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", config.ApiKey);
            httpReq.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            try
            {
                using var response = await SharedHttpClient.SendAsync(httpReq);
                var body = await response.Content.ReadAsStringAsync();
                return (response.StatusCode, body);
            }
            catch (TaskCanceledException)
            {
                throw new InvalidOperationException(
                    $"Yêu cầu phân tích AI ({config.Provider}) quá thời gian chờ (60s). Vui lòng thử lại hoặc chấm điểm thủ công.");
            }
            catch (Exception)
            {
                throw new InvalidOperationException(
                    $"Không thể kết nối tới máy chủ AI ({config.Provider}). Vui lòng kiểm tra kết nối mạng hoặc chấm điểm thủ công.");
            }
        }

        private static string ExtractMessageContent(string responseText)
        {
            try
            {
                using var doc = JsonDocument.Parse(responseText);
                var content = doc.RootElement
                    .GetProperty("choices")[0]
                    .GetProperty("message")
                    .GetProperty("content")
                    .GetString();

                return content ?? string.Empty;
            }
            catch
            {
                throw new InvalidOperationException("Không thể đọc nội dung phản hồi từ dịch vụ AI. Vui lòng thử lại.");
            }
        }
    }
}
