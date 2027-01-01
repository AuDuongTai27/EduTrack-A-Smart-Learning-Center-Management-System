using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Microsoft.AspNetCore.Hosting;
using UglyToad.PdfPig;

namespace EduTrack.API.Services.Teaching.AiGrading
{
    /// <summary>
    /// Extracts text from assignment, rubric, and student submission documents using PdfPig (PDF),
    /// OpenXML (DOCX), and plain text readers; falls back to base64 attachments for images and scanned PDFs.
    /// </summary>
    public class AiDocumentPreprocessor
    {
        private const int MaxExtractedChars = 18000;
        private const int MaxBinaryBytes = 8 * 1024 * 1024; // 8 MB inline attachment cap
        private const int MinPdfReadableChars = 40;

        public AiGradingInput BuildInput(
            IWebHostEnvironment? env,
            string assignmentTitle,
            string? assignmentDescription,
            decimal maxScore,
            string? assignmentFileUrl,
            string answerKeyFileUrl,
            string? answerKeyNotes,
            string studentName,
            string submissionFileUrl)
        {
            var effectiveMaxScore = maxScore > 0 ? maxScore : 10m;

            var assignmentPath = ResolvePhysicalPath(env, assignmentFileUrl);
            var rubricPath = ResolvePhysicalPath(env, answerKeyFileUrl);
            var submissionPath = ResolvePhysicalPath(env, submissionFileUrl);

            var assignmentDocText = ExtractDocumentText(assignmentPath);
            var rubricDocText = ExtractDocumentText(rubricPath);
            var submissionDocText = ExtractDocumentText(submissionPath);

            var systemPrompt =
                "Bạn là trợ lý chấm bài AI chuyên nghiệp của hệ thống giáo dục EduTrack (Human-in-the-loop). " +
                "Nhiệm vụ của bạn là đối chiếu Bài nộp của học sinh với Đề bài và File Rubric / Đáp án & Cách giải của Giáo viên để đưa ra: " +
                $"1. Điểm số ước lượng (aiScore) trong khoảng từ 0 đến {effectiveMaxScore:0.##} (làm tròn đến 0.25). " +
                "2. Nhận xét chi tiết, rõ ràng, mang tính xây dựng bằng tiếng Việt hoặc tiếng Anh phù hợp với ngôn ngữ bài tập (aiFeedback): " +
                "nêu rõ những phần/câu học sinh làm đúng, những bước làm tốt được điểm thành phần, và những chỗ sai hoặc thiếu sót cần khắc phục để Giáo viên xem xét trước khi chốt điểm. " +
                "BẮT BUỘC chỉ trả về đúng định dạng JSON thuần: {\"aiScore\": <number>, \"aiFeedback\": \"<string>\"}. Không bọc markdown.";

            var sb = new StringBuilder();
            sb.AppendLine("=== 1. THÔNG TIN BÀI TẬP (ASSIGNMENT) ===");
            sb.AppendLine($"Tiêu đề: {assignmentTitle}");
            sb.AppendLine($"Thang điểm tối đa: {effectiveMaxScore:0.##}");
            if (!string.IsNullOrWhiteSpace(assignmentDescription))
            {
                sb.AppendLine($"Mô tả đề bài: {assignmentDescription}");
            }
            if (!string.IsNullOrWhiteSpace(assignmentDocText))
            {
                sb.AppendLine($"Nội dung trích xuất từ file đề bài ({Path.GetFileName(assignmentFileUrl)}):\n{assignmentDocText}");
            }

            sb.AppendLine("\n=== 2. RUBRIC / ĐÁP ÁN & CÁCH GIẢI CỦA GIÁO VIÊN ===");
            sb.AppendLine($"Tên file Rubric: {Path.GetFileName(answerKeyFileUrl)}");
            if (!string.IsNullOrWhiteSpace(answerKeyNotes))
            {
                sb.AppendLine($"Lưu ý chấm điểm của Giáo viên: {answerKeyNotes}");
            }
            if (!string.IsNullOrWhiteSpace(rubricDocText))
            {
                sb.AppendLine($"Nội dung trích xuất từ file Rubric / Đáp án:\n{rubricDocText}");
            }

            sb.AppendLine("\n=== 3. BÀI NỘP CỦA HỌC SINH (SUBMISSION) ===");
            sb.AppendLine($"Học sinh: {studentName}");
            sb.AppendLine($"Tên file bài nộp: {Path.GetFileName(submissionFileUrl)}");
            if (!string.IsNullOrWhiteSpace(submissionDocText))
            {
                sb.AppendLine($"Nội dung trích xuất từ file bài làm của học sinh:\n{submissionDocText}");
            }

            var attachments = new List<AiBinaryAttachment>();
            TryAddAttachment(
                attachments,
                "ĐỀ BÀI (ASSIGNMENT QUESTION)",
                assignmentPath,
                needPdfAttachment: string.IsNullOrWhiteSpace(assignmentDocText) || assignmentDocText.Length < MinPdfReadableChars,
                isSubmission: false);
            TryAddAttachment(
                attachments,
                "RUBRIC / ĐÁP ÁN & LỜI GIẢI MẪU CỦA GIÁO VIÊN (TEACHER RUBRIC / ANSWER KEY)",
                rubricPath,
                needPdfAttachment: string.IsNullOrWhiteSpace(rubricDocText) || rubricDocText.Length < MinPdfReadableChars,
                isSubmission: false);
            TryAddAttachment(
                attachments,
                "BÀI LÀM CỦA HỌC SINH (STUDENT SUBMISSION)",
                submissionPath,
                needPdfAttachment: string.IsNullOrWhiteSpace(submissionDocText) || submissionDocText.Length < MinPdfReadableChars,
                isSubmission: true);

            return new AiGradingInput
            {
                SystemPrompt = systemPrompt,
                UserPromptText = sb.ToString(),
                MaxScore = effectiveMaxScore,
                HasSubmissionText = !string.IsNullOrWhiteSpace(submissionDocText) && submissionDocText.Length >= MinPdfReadableChars,
                Attachments = attachments
            };
        }

        public static string? ResolvePhysicalPath(IWebHostEnvironment? env, string? fileUrl)
        {
            if (string.IsNullOrWhiteSpace(fileUrl) || fileUrl == "#") return null;

            var cleanUrl = fileUrl.Trim();
            if (cleanUrl.StartsWith("https://storage.edutrack.edu.vn/", StringComparison.OrdinalIgnoreCase))
            {
                var fileName = cleanUrl.Split('/').LastOrDefault();
                if (!string.IsNullOrWhiteSpace(fileName))
                {
                    cleanUrl = $"/uploads/teaching/{fileName}";
                }
            }

            var relativePath = cleanUrl.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            var webRoot = env?.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");

            var candidate1 = Path.Combine(webRoot, relativePath);
            if (File.Exists(candidate1)) return candidate1;

            var baseFileName = Path.GetFileName(relativePath);
            if (!string.IsNullOrWhiteSpace(baseFileName))
            {
                var teachingPath = Path.Combine(webRoot, "uploads", "teaching", baseFileName);
                if (File.Exists(teachingPath)) return teachingPath;

                var subPath = Path.Combine(webRoot, "uploads", "submissions", baseFileName);
                if (File.Exists(subPath)) return subPath;

                var frontendPublicPath = Path.GetFullPath(
                    Path.Combine(Directory.GetCurrentDirectory(), "..", "frontend", "public", relativePath));
                if (File.Exists(frontendPublicPath)) return frontendPublicPath;
            }

            return null;
        }

        public static string ExtractDocumentText(string? physicalPath)
        {
            if (string.IsNullOrWhiteSpace(physicalPath) || !File.Exists(physicalPath))
            {
                return string.Empty;
            }

            var ext = Path.GetExtension(physicalPath).ToLowerInvariant();
            try
            {
                return ext switch
                {
                    ".pdf" => ExtractPdfTextWithPdfPig(physicalPath),
                    ".docx" => ExtractDocxText(physicalPath),
                    ".txt" or ".md" or ".csv" or ".json" => TruncateText(File.ReadAllText(physicalPath, Encoding.UTF8)),
                    ".doc" => ExtractLegacyDocText(physicalPath),
                    _ => string.Empty
                };
            }
            catch
            {
                return string.Empty;
            }
        }

        private static string ExtractPdfTextWithPdfPig(string filePath)
        {
            var sb = new StringBuilder();
            using var document = PdfDocument.Open(filePath);
            foreach (var page in document.GetPages())
            {
                var pageText = page.Text?.Trim();
                if (!string.IsNullOrWhiteSpace(pageText))
                {
                    if (sb.Length > 0) sb.AppendLine();
                    sb.Append(pageText);
                    if (sb.Length >= MaxExtractedChars) break;
                }
            }

            return TruncateText(sb.ToString());
        }

        private static string ExtractDocxText(string filePath)
        {
            using var archive = ZipFile.OpenRead(filePath);
            var entry = archive.GetEntry("word/document.xml");
            if (entry == null) return string.Empty;

            using var stream = entry.Open();
            var xdoc = XDocument.Load(stream);
            XNamespace w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

            var paragraphs = new List<string>();
            foreach (var p in xdoc.Descendants(w + "p"))
            {
                var texts = p.Descendants(w + "t").Select(t => t.Value);
                var line = string.Concat(texts).Trim();
                if (!string.IsNullOrWhiteSpace(line))
                {
                    paragraphs.Add(line);
                }
            }

            return TruncateText(string.Join("\n", paragraphs));
        }

        private static string ExtractLegacyDocText(string filePath)
        {
            var bytes = File.ReadAllBytes(filePath);
            var raw = Encoding.UTF8.GetString(bytes);
            var matches = Regex.Matches(raw, @"[\p{L}\p{N}\p{P}\p{Zs}]{4,}");
            var sb = new StringBuilder();
            foreach (Match m in matches)
            {
                var val = m.Value.Trim();
                if (val.Length >= 4) sb.AppendLine(val);
                if (sb.Length >= MaxExtractedChars) break;
            }

            return TruncateText(sb.ToString());
        }

        private static string TruncateText(string? text)
        {
            if (string.IsNullOrWhiteSpace(text)) return string.Empty;
            var cleaned = text.Trim();
            return cleaned.Length > MaxExtractedChars ? cleaned[..MaxExtractedChars] : cleaned;
        }

        private static void TryAddAttachment(
            List<AiBinaryAttachment> attachments,
            string sectionLabel,
            string? physicalPath,
            bool needPdfAttachment,
            bool isSubmission)
        {
            if (string.IsNullOrWhiteSpace(physicalPath) || !File.Exists(physicalPath)) return;

            try
            {
                var info = new FileInfo(physicalPath);
                if (info.Length <= 0 || info.Length > MaxBinaryBytes) return;

                var ext = info.Extension.ToLowerInvariant();
                string? mime = ext switch
                {
                    ".png" => "image/png",
                    ".jpg" or ".jpeg" => "image/jpeg",
                    ".pdf" when needPdfAttachment => "application/pdf",
                    _ => null
                };

                if (mime == null) return;

                attachments.Add(new AiBinaryAttachment
                {
                    SectionLabel = sectionLabel,
                    FileName = info.Name,
                    MimeType = mime,
                    Base64Data = Convert.ToBase64String(File.ReadAllBytes(physicalPath)),
                    IsSubmission = isSubmission
                });
            }
            catch
            {
                // Ignore attachment read failure
            }
        }
    }
}
