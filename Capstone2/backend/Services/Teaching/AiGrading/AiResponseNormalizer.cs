using System;
using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace EduTrack.API.Services.Teaching.AiGrading
{
    /// <summary>
    /// Normalizes heterogeneous LLM outputs into clean JSON scores/feedback and maps provider HTTP errors
    /// into clear, user-friendly Vietnamese messages without leaking secrets.
    /// </summary>
    public static class AiResponseNormalizer
    {
        public static AiGradingResult ParseGradingJson(string rawContent, decimal maxScore, string provider, string model)
        {
            if (string.IsNullOrWhiteSpace(rawContent))
            {
                throw new InvalidOperationException("AI không trả về nội dung đánh giá. Vui lòng thử lại hoặc chấm điểm thủ công.");
            }

            var jsonText = ExtractJsonObject(rawContent);

            try
            {
                using var parsed = JsonDocument.Parse(jsonText);
                var root = parsed.RootElement;

                decimal score = 0m;
                if (root.TryGetProperty("aiScore", out var scoreEl))
                {
                    if (scoreEl.ValueKind == JsonValueKind.Number && scoreEl.TryGetDecimal(out var dec))
                    {
                        score = dec;
                    }
                    else if (scoreEl.ValueKind == JsonValueKind.String &&
                             decimal.TryParse(scoreEl.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedDec))
                    {
                        score = parsedDec;
                    }
                }

                if (score < 0m) score = 0m;
                if (score > maxScore) score = maxScore;
                score = Math.Round(score * 4m, MidpointRounding.AwayFromZero) / 4m;

                string feedback = "Đã phân tích bài làm theo Rubric của giáo viên.";
                if (root.TryGetProperty("aiFeedback", out var fbEl) && fbEl.ValueKind == JsonValueKind.String)
                {
                    var str = fbEl.GetString()?.Trim();
                    if (!string.IsNullOrWhiteSpace(str))
                    {
                        feedback = str;
                    }
                }

                return new AiGradingResult
                {
                    Score = score,
                    Feedback = feedback,
                    RawJson = jsonText,
                    Provider = provider,
                    Model = model
                };
            }
            catch (JsonException)
            {
                throw new InvalidOperationException(
                    "Không thể đọc định dạng phản hồi JSON từ AI. Vui lòng thử lại, đổi sang model khác hoặc chấm điểm thủ công.");
            }
        }

        public static InvalidOperationException MapGradingHttpError(string provider, HttpStatusCode statusCode, string rawBody)
        {
            var lower = (rawBody ?? string.Empty).ToLowerInvariant();
            var detail = ExtractProviderErrorDetail(rawBody);
            var suffix = !string.IsNullOrWhiteSpace(detail) ? $" Chi tiết: {detail}" : string.Empty;

            if (statusCode == HttpStatusCode.PaymentRequired)
            {
                return new InvalidOperationException(
                    $"Nhà cung cấp AI ({provider}) yêu cầu xác thực thanh toán hoặc nạp credit (HTTP 402). Vui lòng đổi sang Google Gemini trong Center Settings hoặc chấm điểm thủ công.{suffix}");
            }

            if (statusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden
                || lower.Contains("invalid_api_key")
                || lower.Contains("api_key_invalid")
                || lower.Contains("api key not valid"))
            {
                return new InvalidOperationException(
                    $"Khóa kết nối AI ({provider}) không hợp lệ hoặc không đủ quyền (HTTP {(int)statusCode}). Vui lòng kiểm tra lại cấu hình trong Center Settings.{suffix}");
            }

            if (statusCode == HttpStatusCode.NotFound || lower.Contains("model_not_found"))
            {
                return new InvalidOperationException(
                    $"Không tìm thấy Model hoặc Base URL của {provider} (HTTP {(int)statusCode}). Vui lòng kiểm tra lại trong Center Settings.{suffix}");
            }

            if (statusCode == HttpStatusCode.TooManyRequests
                || lower.Contains("insufficient_quota")
                || lower.Contains("quota")
                || lower.Contains("rate limit"))
            {
                return new InvalidOperationException(
                    $"Tài khoản AI ({provider}) đã hết hạn mức hoặc đang bị giới hạn tốc độ gọi (HTTP 429). Vui lòng thử lại sau hoặc đổi nhà cung cấp.{suffix}");
            }

            if (statusCode == HttpStatusCode.ServiceUnavailable && provider == "huggingface")
            {
                return new InvalidOperationException(
                    $"Model trên Hugging Face đang khởi động lại (HTTP 503). Vui lòng đợi 15–30 giây rồi thử lại hoặc chấm điểm thủ công.{suffix}");
            }

            return new InvalidOperationException(
                $"Dịch vụ AI ({provider}) tạm thời không xử lý được yêu cầu (HTTP {(int)statusCode}). Vui lòng thử lại sau hoặc chấm điểm thủ công.{suffix}");
        }

        private static string ExtractJsonObject(string raw)
        {
            var trimmed = raw.Trim();

            // Strip markdown ```json ... ``` fences if present
            var fenceMatch = Regex.Match(trimmed, @"```(?:json)?\s*([\s\S]*?)\s*```", RegexOptions.IgnoreCase);
            if (fenceMatch.Success)
            {
                trimmed = fenceMatch.Groups[1].Value.Trim();
            }

            var firstBrace = trimmed.IndexOf('{');
            var lastBrace = trimmed.LastIndexOf('}');
            if (firstBrace >= 0 && lastBrace > firstBrace)
            {
                return trimmed[firstBrace..(lastBrace + 1)];
            }

            return trimmed;
        }

        private static string? ExtractProviderErrorDetail(string? rawBody)
        {
            if (string.IsNullOrWhiteSpace(rawBody)) return null;
            try
            {
                using var doc = JsonDocument.Parse(rawBody);
                if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                    doc.RootElement.TryGetProperty("error", out var errEl))
                {
                    if (errEl.ValueKind == JsonValueKind.Object &&
                        errEl.TryGetProperty("message", out var msgEl) &&
                        msgEl.ValueKind == JsonValueKind.String)
                    {
                        var msg = msgEl.GetString()?.Trim();
                        if (!string.IsNullOrWhiteSpace(msg))
                        {
                            return msg.Length > 220 ? msg[..220] + "..." : msg;
                        }
                    }

                    if (errEl.ValueKind == JsonValueKind.String)
                    {
                        var msg = errEl.GetString()?.Trim();
                        if (!string.IsNullOrWhiteSpace(msg))
                        {
                            return msg.Length > 220 ? msg[..220] + "..." : msg;
                        }
                    }
                }
            }
            catch
            {
                // Ignore non-JSON error payloads
            }

            return null;
        }
    }
}
