using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Services.Management.Interfaces;

namespace EduTrack.API.Services.Management.Implementation
{
    public class AiSettingsService : IAiSettingsService
    {
        public const string KeyEnabled = "ai_enabled";
        public const string KeyProvider = "ai_provider";
        public const string KeyModel = "ai_model";
        public const string KeyBaseUrl = "ai_base_url";
        public const string KeyApiKeyEncrypted = "ai_api_key_encrypted";

        private static readonly string[] AllAiKeys =
        [
            KeyEnabled,
            KeyProvider,
            KeyModel,
            KeyBaseUrl,
            KeyApiKeyEncrypted
        ];

        private static readonly HttpClient PingHttpClient = new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(35)
        };

        private const string ProtectorPurpose = "EduTrack.AiSettings.ApiKey.v1";

        private static readonly Dictionary<string, (string BaseUrl, string DefaultModel)> ProviderPresets =
            new(StringComparer.OrdinalIgnoreCase)
            {
                ["gemini"] = ("https://generativelanguage.googleapis.com/v1beta", "gemini-3.5-flash-lite"),
                ["huggingface"] = ("https://router.huggingface.co/v1", "Qwen/Qwen2.5-72B-Instruct"),
                ["openai"] = ("https://api.openai.com/v1", "gpt-4o-mini"),
            };

        private readonly EduTrackDbContext _context;
        private readonly IDataProtector _protector;

        public AiSettingsService(EduTrackDbContext context, IDataProtectionProvider dataProtectionProvider)
        {
            _context = context;
            _protector = dataProtectionProvider.CreateProtector(ProtectorPurpose);
        }

        public async Task<AiGradingSettingsDto> GetSettingsAsync()
        {
            var rows = await _context.CenterSettings
                .AsNoTracking()
                .Include(s => s.Updater)
                .Where(s => AllAiKeys.Contains(s.SettingKey))
                .ToListAsync();

            var map = rows.ToDictionary(s => s.SettingKey, s => s.SettingValue, StringComparer.OrdinalIgnoreCase);

            var provider = NormalizeProviderOrDefault(GetMapValue(map, KeyProvider));
            var defaultModel = ProviderPresets.TryGetValue(provider, out var preset)
                ? preset.DefaultModel
                : string.Empty;
            var defaultBaseUrl = ProviderPresets.TryGetValue(provider, out var presetUrl)
                ? presetUrl.BaseUrl
                : null;

            var model = GetMapValue(map, KeyModel);
            if (string.IsNullOrWhiteSpace(model))
            {
                model = defaultModel;
            }

            var baseUrl = GetMapValue(map, KeyBaseUrl);
            if (string.IsNullOrWhiteSpace(baseUrl))
            {
                baseUrl = defaultBaseUrl;
            }

            var encryptedKey = GetMapValue(map, KeyApiKeyEncrypted);
            var decryptedKey = TryDecryptKey(encryptedKey);
            var hasKey = !string.IsNullOrWhiteSpace(decryptedKey);

            var enabled = bool.TryParse(GetMapValue(map, KeyEnabled), out var parsedEnabled) && parsedEnabled;
            var updatedByName = rows
                .OrderByDescending(r => r.SettingId)
                .Select(r => r.Updater?.FullName)
                .FirstOrDefault(n => !string.IsNullOrWhiteSpace(n));

            return new AiGradingSettingsDto
            {
                Enabled = enabled,
                Provider = provider,
                Model = model,
                BaseUrl = baseUrl,
                HasApiKey = hasKey,
                MaskedApiKey = hasKey ? MaskApiKey(decryptedKey) : null,
                UpdatedByName = updatedByName
            };
        }

        public async Task<AiGradingSettingsDto> SaveSettingsAsync(UpdateAiGradingSettingsRequestDto request, int updaterId)
        {
            if (request == null)
            {
                throw new ArgumentException("Invalid AI settings payload.");
            }

            await using var transaction = await _context.Database.BeginTransactionAsync();

            if (updaterId <= 0 || !await _context.Users.AnyAsync(u =>
                    u.UserId == updaterId &&
                    u.Status == "active" &&
                    u.UserRoles.Any(r => r.Role.RoleName == "center_manager")))
            {
                throw new UnauthorizedAccessException("Only an active Center Manager may modify AI settings.");
            }

            var (provider, model, baseUrl) = ValidateAndResolveEndpoint(request.Provider, request.Model, request.BaseUrl);

            var existingRows = await _context.CenterSettings
                .Where(s => AllAiKeys.Contains(s.SettingKey))
                .ToListAsync();

            var existingEncrypted = existingRows
                .FirstOrDefault(s => string.Equals(s.SettingKey, KeyApiKeyEncrypted, StringComparison.OrdinalIgnoreCase))
                ?.SettingValue;

            string finalEncryptedKey;
            if (request.ClearApiKey)
            {
                finalEncryptedKey = string.Empty;
            }
            else if (!string.IsNullOrWhiteSpace(request.ApiKey))
            {
                var trimmedKey = request.ApiKey.Trim();
                if (trimmedKey.Length > 500)
                {
                    throw new ArgumentException("API Key must be at most 500 characters.");
                }
                finalEncryptedKey = _protector.Protect(trimmedKey);
            }
            else
            {
                finalEncryptedKey = existingEncrypted ?? string.Empty;
            }

            var finalPlainCheck = TryDecryptKey(finalEncryptedKey);
            if (request.Enabled && string.IsNullOrWhiteSpace(finalPlainCheck))
            {
                throw new ArgumentException("An API key is required before enabling AI Grading.");
            }

            var updates = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                [KeyEnabled] = request.Enabled ? "true" : "false",
                [KeyProvider] = provider,
                [KeyModel] = model,
                [KeyBaseUrl] = baseUrl,
                [KeyApiKeyEncrypted] = finalEncryptedKey
            };

            foreach (var (key, value) in updates)
            {
                var entity = existingRows.FirstOrDefault(s => string.Equals(s.SettingKey, key, StringComparison.OrdinalIgnoreCase));
                if (entity == null)
                {
                    entity = new CenterSetting { SettingKey = key };
                    _context.CenterSettings.Add(entity);
                }

                entity.SettingValue = value;
                entity.UpdatedBy = updaterId;
            }

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return await GetSettingsAsync();
        }

        public async Task<TestAiConnectionResponseDto> TestConnectionAsync(TestAiConnectionRequestDto request)
        {
            if (request == null)
            {
                throw new ArgumentException("Invalid test connection payload.");
            }

            var (provider, model, baseUrl) = ValidateAndResolveEndpoint(request.Provider, request.Model, request.BaseUrl);

            string apiKey;
            if (!string.IsNullOrWhiteSpace(request.ApiKey))
            {
                apiKey = request.ApiKey.Trim();
            }
            else
            {
                var stored = await _context.CenterSettings
                    .AsNoTracking()
                    .FirstOrDefaultAsync(s => s.SettingKey == KeyApiKeyEncrypted);
                apiKey = TryDecryptKey(stored?.SettingValue);
            }

            if (string.IsNullOrWhiteSpace(apiKey))
            {
                return new TestAiConnectionResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Model = model,
                    LatencyMs = 0,
                    Message = "Please enter an API key (or save one first) before testing the connection."
                };
            }

            var stopwatch = Stopwatch.StartNew();
            try
            {
                using var httpRequest = BuildPingRequest(provider, baseUrl, model, apiKey);
                using var response = await PingHttpClient.SendAsync(httpRequest);
                var body = await response.Content.ReadAsStringAsync();

                if (response.IsSuccessStatusCode)
                {
                    stopwatch.Stop();
                    return new TestAiConnectionResponseDto
                    {
                        Success = true,
                        Provider = provider,
                        Model = model,
                        LatencyMs = stopwatch.ElapsedMilliseconds,
                        Message = $"Connection successful ({stopwatch.ElapsedMilliseconds} ms)."
                    };
                }

                stopwatch.Stop();
                return new TestAiConnectionResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Model = model,
                    LatencyMs = stopwatch.ElapsedMilliseconds,
                    Message = MapTestErrorMessage(provider, response.StatusCode, body)
                };
            }
            catch (TaskCanceledException)
            {
                stopwatch.Stop();
                return new TestAiConnectionResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Model = model,
                    LatencyMs = stopwatch.ElapsedMilliseconds,
                    Message = "Connection timed out after 35 seconds. Please check the Base URL, network, or provider status."
                };
            }
            catch (HttpRequestException ex)
            {
                stopwatch.Stop();
                return new TestAiConnectionResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Model = model,
                    LatencyMs = stopwatch.ElapsedMilliseconds,
                    Message = $"Network error while contacting provider: {ex.Message}"
                };
            }
            catch (Exception)
            {
                stopwatch.Stop();
                return new TestAiConnectionResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Model = model,
                    LatencyMs = stopwatch.ElapsedMilliseconds,
                    Message = "Unable to complete the connection test. Please verify your provider settings and try again."
                };
            }
        }

        private static readonly string[] GeminiExcludedKeywords =
        [
            "tts", "lyria", "transcribe", "embedding", "aqa", "robotics", "computer-use", "image", "nano-banana"
        ];

        private static readonly string[] OpenAiExcludedKeywords =
        [
            "whisper", "tts", "dall-e", "embedding", "moderation", "babbage", "davinci",
            "audio", "realtime", "sora", "transcribe", "omni-moderation"
        ];

        public async Task<FetchAiModelsResponseDto> FetchModelsAsync(FetchAiModelsRequestDto request)
        {
            if (request == null)
            {
                throw new ArgumentException("Invalid fetch models payload.");
            }

            var (provider, baseUrl) = ValidateProviderAndBaseUrl(request.Provider, request.BaseUrl);

            string apiKey;
            if (!string.IsNullOrWhiteSpace(request.ApiKey))
            {
                apiKey = request.ApiKey.Trim();
            }
            else
            {
                var stored = await _context.CenterSettings
                    .AsNoTracking()
                    .FirstOrDefaultAsync(s => s.SettingKey == KeyApiKeyEncrypted);
                apiKey = TryDecryptKey(stored?.SettingValue);
            }

            if (string.IsNullOrWhiteSpace(apiKey))
            {
                return new FetchAiModelsResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Models = new List<AiModelOptionDto>(),
                    Message = "Please enter an API key (or save one first) before fetching models."
                };
            }

            try
            {
                // Hugging Face's GET /v1/models is a public catalog and ignores auth headers.
                // Validate the token first via whoami-v2 so invalid/wrong-provider keys fail immediately.
                if (provider == "huggingface")
                {
                    using var whoAmIRequest = new HttpRequestMessage(HttpMethod.Get, "https://huggingface.co/api/whoami-v2");
                    whoAmIRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
                    using var whoAmIResponse = await PingHttpClient.SendAsync(whoAmIRequest);
                    if (!whoAmIResponse.IsSuccessStatusCode)
                    {
                        var whoAmIBody = await whoAmIResponse.Content.ReadAsStringAsync();
                        return new FetchAiModelsResponseDto
                        {
                            Success = false,
                            Provider = provider,
                            Models = new List<AiModelOptionDto>(),
                            Message = MapTestErrorMessage(provider, whoAmIResponse.StatusCode, whoAmIBody)
                        };
                    }
                }

                var url = $"{baseUrl.TrimEnd('/')}/models";
                using var httpRequest = new HttpRequestMessage(HttpMethod.Get, url);
                if (provider == "gemini")
                {
                    httpRequest.Headers.Add("x-goog-api-key", apiKey);
                }
                else
                {
                    httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
                }

                using var response = await PingHttpClient.SendAsync(httpRequest);
                var body = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    return new FetchAiModelsResponseDto
                    {
                        Success = false,
                        Provider = provider,
                        Models = new List<AiModelOptionDto>(),
                        Message = MapTestErrorMessage(provider, response.StatusCode, body)
                    };
                }

                var models = provider == "gemini"
                    ? ParseGeminiModels(body)
                    : ParseOpenAiCompatibleModels(body, provider);

                return new FetchAiModelsResponseDto
                {
                    Success = true,
                    Provider = provider,
                    Models = models,
                    Message = models.Count > 0
                        ? $"Loaded {models.Count} available model(s)."
                        : "Connected successfully, but no compatible models were returned."
                };
            }
            catch (TaskCanceledException)
            {
                return new FetchAiModelsResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Models = new List<AiModelOptionDto>(),
                    Message = "Request timed out after 35 seconds while fetching models."
                };
            }
            catch (HttpRequestException ex)
            {
                return new FetchAiModelsResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Models = new List<AiModelOptionDto>(),
                    Message = $"Network error while fetching models: {ex.Message}"
                };
            }
            catch (Exception)
            {
                return new FetchAiModelsResponseDto
                {
                    Success = false,
                    Provider = provider,
                    Models = new List<AiModelOptionDto>(),
                    Message = "Unable to parse the model list returned by the provider."
                };
            }
        }

        private static (string Provider, string BaseUrl) ValidateProviderAndBaseUrl(string? rawProvider, string? rawBaseUrl)
        {
            var provider = (rawProvider ?? string.Empty).Trim().ToLowerInvariant();
            if (provider != "gemini" && provider != "huggingface" && provider != "openai" && provider != "custom")
            {
                throw new ArgumentException($"Unsupported AI provider: '{rawProvider}'. Choose gemini, huggingface, openai, or custom.");
            }

            var baseUrl = rawBaseUrl?.Trim().TrimEnd('/') ?? string.Empty;
            if (provider == "custom")
            {
                if (string.IsNullOrWhiteSpace(baseUrl) ||
                    !Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) ||
                    (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                {
                    throw new ArgumentException("A valid http:// or https:// Base URL is required for the Custom provider.");
                }
            }
            else
            {
                var preset = ProviderPresets[provider];
                if (string.IsNullOrWhiteSpace(baseUrl))
                {
                    baseUrl = preset.BaseUrl;
                }
                else if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) ||
                         (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                {
                    throw new ArgumentException("Base URL must start with http:// or https://.");
                }
            }

            if (baseUrl.Length > 500)
            {
                throw new ArgumentException("Base URL must be at most 500 characters.");
            }

            return (provider, baseUrl);
        }

        private static List<AiModelOptionDto> ParseGeminiModels(string rawJson)
        {
            var list = new List<AiModelOptionDto>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            using var doc = JsonDocument.Parse(rawJson);
            if (!doc.RootElement.TryGetProperty("models", out var modelsEl) || modelsEl.ValueKind != JsonValueKind.Array)
            {
                return list;
            }

            foreach (var item in modelsEl.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.Object) continue;

                // Require generateContent support
                bool supportsGenerate = false;
                if (item.TryGetProperty("supportedGenerationMethods", out var methodsEl) && methodsEl.ValueKind == JsonValueKind.Array)
                {
                    foreach (var m in methodsEl.EnumerateArray())
                    {
                        if (m.ValueKind == JsonValueKind.String &&
                            string.Equals(m.GetString(), "generateContent", StringComparison.OrdinalIgnoreCase))
                        {
                            supportsGenerate = true;
                            break;
                        }
                    }
                }
                if (!supportsGenerate) continue;

                var name = item.TryGetProperty("name", out var nameEl) && nameEl.ValueKind == JsonValueKind.String
                    ? nameEl.GetString()?.Trim()
                    : null;
                if (string.IsNullOrWhiteSpace(name)) continue;

                var id = name.StartsWith("models/", StringComparison.OrdinalIgnoreCase)
                    ? name["models/".Length..].Trim()
                    : name;
                if (string.IsNullOrWhiteSpace(id)) continue;

                var lowerId = id.ToLowerInvariant();
                if (GeminiExcludedKeywords.Any(kw => lowerId.Contains(kw, StringComparison.Ordinal))) continue;
                if (!seen.Add(id)) continue;

                var displayName = item.TryGetProperty("displayName", out var dispEl) && dispEl.ValueKind == JsonValueKind.String
                    ? dispEl.GetString()?.Trim()
                    : null;

                list.Add(new AiModelOptionDto
                {
                    Id = id,
                    DisplayName = string.IsNullOrWhiteSpace(displayName) ? id : displayName
                });
            }

            return list
                .OrderBy(m => m.Id.StartsWith("gemini-3.5-", StringComparison.OrdinalIgnoreCase) ? 0
                    : m.Id.EndsWith("-latest", StringComparison.OrdinalIgnoreCase) ? 1
                    : m.Id.StartsWith("gemini-", StringComparison.OrdinalIgnoreCase) ? 2
                    : 3)
                .ThenBy(m => m.Id, StringComparer.OrdinalIgnoreCase)
                .Take(100)
                .ToList();
        }

        private static List<AiModelOptionDto> ParseOpenAiCompatibleModels(string rawJson, string provider)
        {
            var list = new List<AiModelOptionDto>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            using var doc = JsonDocument.Parse(rawJson);
            if (!doc.RootElement.TryGetProperty("data", out var dataEl) || dataEl.ValueKind != JsonValueKind.Array)
            {
                return list;
            }

            foreach (var item in dataEl.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.Object) continue;
                var id = item.TryGetProperty("id", out var idEl) && idEl.ValueKind == JsonValueKind.String
                    ? idEl.GetString()?.Trim()
                    : null;
                if (string.IsNullOrWhiteSpace(id)) continue;

                if (provider == "openai")
                {
                    var lowerId = id.ToLowerInvariant();
                    if (OpenAiExcludedKeywords.Any(kw => lowerId.Contains(kw, StringComparison.Ordinal))) continue;
                }

                if (!seen.Add(id)) continue;

                string? display = null;
                if (item.TryGetProperty("display_name", out var d1) && d1.ValueKind == JsonValueKind.String)
                {
                    display = d1.GetString()?.Trim();
                }
                else if (item.TryGetProperty("name", out var d2) && d2.ValueKind == JsonValueKind.String)
                {
                    display = d2.GetString()?.Trim();
                }

                list.Add(new AiModelOptionDto
                {
                    Id = id,
                    DisplayName = string.IsNullOrWhiteSpace(display) ? id : display
                });
            }

            return list
                .OrderBy(m => m.Id, StringComparer.OrdinalIgnoreCase)
                .Take(100)
                .ToList();
        }

        public async Task<ResolvedAiProviderConfig> GetResolvedConfigAsync()
        {
            var rows = await _context.CenterSettings
                .AsNoTracking()
                .Where(s => AllAiKeys.Contains(s.SettingKey))
                .ToListAsync();

            var map = rows.ToDictionary(s => s.SettingKey, s => s.SettingValue, StringComparer.OrdinalIgnoreCase);
            var provider = NormalizeProviderOrDefault(GetMapValue(map, KeyProvider));
            var defaultModel = ProviderPresets.TryGetValue(provider, out var preset) ? preset.DefaultModel : string.Empty;
            var defaultBaseUrl = ProviderPresets.TryGetValue(provider, out var presetUrl) ? presetUrl.BaseUrl : string.Empty;

            var model = GetMapValue(map, KeyModel);
            var baseUrl = GetMapValue(map, KeyBaseUrl);
            var enabled = bool.TryParse(GetMapValue(map, KeyEnabled), out var parsedEnabled) && parsedEnabled;
            var apiKey = TryDecryptKey(GetMapValue(map, KeyApiKeyEncrypted));

            return new ResolvedAiProviderConfig
            {
                Enabled = enabled,
                Provider = provider,
                Model = string.IsNullOrWhiteSpace(model) ? defaultModel : model,
                BaseUrl = (string.IsNullOrWhiteSpace(baseUrl) ? defaultBaseUrl : baseUrl).TrimEnd('/'),
                ApiKey = apiKey
            };
        }

        private static (string Provider, string Model, string BaseUrl) ValidateAndResolveEndpoint(
            string? rawProvider,
            string? rawModel,
            string? rawBaseUrl)
        {
            var provider = (rawProvider ?? string.Empty).Trim().ToLowerInvariant();
            if (provider != "gemini" && provider != "huggingface" && provider != "openai" && provider != "custom")
            {
                throw new ArgumentException($"Unsupported AI provider: '{rawProvider}'. Choose gemini, huggingface, openai, or custom.");
            }

            var model = rawModel?.Trim() ?? string.Empty;
            var baseUrl = rawBaseUrl?.Trim().TrimEnd('/') ?? string.Empty;

            if (provider == "custom")
            {
                if (string.IsNullOrWhiteSpace(baseUrl) ||
                    !Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) ||
                    (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                {
                    throw new ArgumentException("A valid http:// or https:// Base URL is required for the Custom provider.");
                }

                if (string.IsNullOrWhiteSpace(model))
                {
                    throw new ArgumentException("Model name is required for the Custom provider.");
                }
            }
            else
            {
                var preset = ProviderPresets[provider];
                if (string.IsNullOrWhiteSpace(baseUrl))
                {
                    baseUrl = preset.BaseUrl;
                }
                else if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) ||
                         (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                {
                    throw new ArgumentException("Base URL must start with http:// or https://.");
                }

                if (string.IsNullOrWhiteSpace(model))
                {
                    model = preset.DefaultModel;
                }
            }

            if (provider == "gemini" && model.StartsWith("models/", StringComparison.OrdinalIgnoreCase))
            {
                model = model["models/".Length..].Trim();
            }

            if (model.Length > 200)
            {
                throw new ArgumentException("Model name must be at most 200 characters.");
            }

            if (baseUrl.Length > 500)
            {
                throw new ArgumentException("Base URL must be at most 500 characters.");
            }

            return (provider, model, baseUrl);
        }

        private static HttpRequestMessage BuildPingRequest(string provider, string baseUrl, string model, string apiKey)
        {
            if (provider == "gemini")
            {
                var url = $"{baseUrl.TrimEnd('/')}/models/{Uri.EscapeDataString(model)}:generateContent";
                var payload = new
                {
                    contents = new[]
                    {
                        new
                        {
                            parts = new[] { new { text = "Reply with OK." } }
                        }
                    },
                    generationConfig = new
                    {
                        maxOutputTokens = 32,
                        temperature = 0
                    }
                };

                var req = new HttpRequestMessage(HttpMethod.Post, url);
                req.Headers.Add("x-goog-api-key", apiKey);
                req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
                return req;
            }
            else
            {
                var url = $"{baseUrl.TrimEnd('/')}/chat/completions";
                var payload = new
                {
                    model,
                    messages = new[]
                    {
                        new { role = "user", content = "Reply with OK." }
                    },
                    max_tokens = 8,
                    temperature = 0
                };

                var req = new HttpRequestMessage(HttpMethod.Post, url);
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
                req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
                return req;
            }
        }

        private static string MapTestErrorMessage(string provider, HttpStatusCode statusCode, string rawBody)
        {
            var lower = (rawBody ?? string.Empty).ToLowerInvariant();
            var detail = ExtractProviderErrorDetail(rawBody);
            var suffix = !string.IsNullOrWhiteSpace(detail) ? $" Details: {detail}" : string.Empty;

            if (statusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden
                || lower.Contains("invalid_api_key")
                || lower.Contains("api_key_invalid")
                || lower.Contains("api key not valid"))
            {
                return $"Authentication failed (HTTP {(int)statusCode}): Invalid API key or insufficient permissions.{suffix}";
            }

            if (statusCode == HttpStatusCode.NotFound || lower.Contains("model_not_found") || lower.Contains("not found"))
            {
                return $"Model or endpoint not found (HTTP {(int)statusCode}). Please check the Model name and Base URL.{suffix}";
            }

            if (statusCode == HttpStatusCode.TooManyRequests || lower.Contains("quota") || lower.Contains("rate limit"))
            {
                return $"Quota exceeded or rate-limited (HTTP 429) by {provider}. Try again shortly or switch provider.{suffix}";
            }

            if (statusCode == HttpStatusCode.ServiceUnavailable && provider == "huggingface")
            {
                return $"Hugging Face model is currently cold-starting (HTTP 503). Wait 15–30 seconds and test again.{suffix}";
            }

            return $"Provider returned HTTP {(int)statusCode}. Please verify the model name, Base URL, and API key.{suffix}";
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

        private string TryDecryptKey(string? encrypted)
        {
            if (string.IsNullOrWhiteSpace(encrypted)) return string.Empty;
            try
            {
                return _protector.Unprotect(encrypted);
            }
            catch (CryptographicException)
            {
                return string.Empty;
            }
        }

        public static string MaskApiKey(string? plainKey)
        {
            if (string.IsNullOrWhiteSpace(plainKey)) return string.Empty;
            var trimmed = plainKey.Trim();
            if (trimmed.Length <= 8)
            {
                return "••••••••";
            }

            return $"{trimmed[..4]}••••{trimmed[^4..]}";
        }

        private static string NormalizeProviderOrDefault(string? raw)
        {
            var val = raw?.Trim().ToLowerInvariant();
            return val is "gemini" or "huggingface" or "openai" or "custom" ? val : "gemini";
        }

        private static string GetMapValue(Dictionary<string, string?> map, string key) =>
            map.TryGetValue(key, out var val) && val != null ? val : string.Empty;
    }
}
