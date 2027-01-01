using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using EduTrack.API.Models.DTOs.Teaching;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Services.Management.Interfaces;
using EduTrack.API.Services.Teaching.AiGrading;
using EduTrack.API.Services.Teaching.Interfaces;

namespace EduTrack.API.Services.Teaching.Implementation
{
    public class TeachingAssignmentService : ITeachingAssignmentService
    {
        private readonly EduTrackDbContext _context;
        private readonly IConfiguration? _configuration;
        private readonly IWebHostEnvironment? _env;
        private readonly IAiSettingsService? _aiSettingsService;
        private readonly AiDocumentPreprocessor? _documentPreprocessor;
        private readonly AiProviderFactory? _aiProviderFactory;

        public TeachingAssignmentService(
            EduTrackDbContext context,
            IConfiguration? configuration = null,
            IWebHostEnvironment? env = null,
            IAiSettingsService? aiSettingsService = null,
            AiDocumentPreprocessor? documentPreprocessor = null,
            AiProviderFactory? aiProviderFactory = null)
        {
            _context = context;
            _configuration = configuration;
            _env = env;
            _aiSettingsService = aiSettingsService;
            _documentPreprocessor = documentPreprocessor;
            _aiProviderFactory = aiProviderFactory;
        }

        public async Task<TeachingAssignmentItemDto> CreateAssignmentAsync(CreateTeachingAssignmentRequestDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Title))
            {
                throw new ArgumentException("Tiêu đề bài tập không được để trống.");
            }

            var cls = await _context.Classes.FindAsync(request.ClassId);
            if (cls == null)
            {
                throw new ArgumentException($"Không tìm thấy lớp học có ID = {request.ClassId}.");
            }

            var creator = await _context.Users.FindAsync(request.CreatedBy);
            if (creator == null)
            {
                // Fallback to teacher 3
                request.CreatedBy = 3;
            }

            var assignment = new Assignment
            {
                ClassId = request.ClassId,
                Title = request.Title.Trim(),
                Description = request.Description?.Trim(),
                DueDate = request.DueDate != default ? TeachingTimeHelper.NormalizeUtc(request.DueDate) : DateTime.UtcNow.AddDays(7),
                MaxScore = request.MaxScore > 0 ? request.MaxScore : 10.00m,
                FileUrl = !string.IsNullOrWhiteSpace(request.FileUrl) ? request.FileUrl.Trim() : "/assets/docs/assignment_default.pdf",
                AnswerKeyFileUrl = !string.IsNullOrWhiteSpace(request.AnswerKeyFileUrl) ? request.AnswerKeyFileUrl.Trim() : null,
                AnswerKeyText = !string.IsNullOrWhiteSpace(request.AnswerKeyText) ? request.AnswerKeyText.Trim() : null,
                CreatedBy = request.CreatedBy,
                IsAiGradingEnabled = request.IsAiGradingEnabled
            };

            _context.Assignments.Add(assignment);
            await _context.SaveChangesAsync();

            return await MapToDtoAsync(assignment);
        }

        public async Task<List<TeachingAssignmentItemDto>> GetClassAssignmentsAsync(int classId)
        {
            var assignments = await _context.Assignments
                .AsNoTracking()
                .Include(a => a.Class)
                .Include(a => a.Creator)
                .Include(a => a.Submissions)
                .Where(a => a.ClassId == classId)
                .OrderByDescending(a => a.AssignmentId)
                .ToListAsync();

            var list = new List<TeachingAssignmentItemDto>();
            foreach (var a in assignments)
            {
                int submissionsCount = a.Submissions?.Count ?? 0;
                int gradedCount = a.Submissions?.Count(s => s.Score.HasValue) ?? 0;
                string status = a.IsClosed ? "closed" : (DateTime.UtcNow > a.DueDate ? "overdue" : "active");

                list.Add(new TeachingAssignmentItemDto
                {
                    AssignmentId = a.AssignmentId,
                    ClassId = a.ClassId,
                    ClassName = a.Class?.ClassName ?? $"Class #{a.ClassId}",
                    Title = a.Title,
                    Description = a.Description,
                    FileUrl = a.FileUrl,
                    AnswerKeyFileUrl = NormalizeFileUrl(a.AnswerKeyFileUrl, "teaching"),
                    AnswerKeyText = a.AnswerKeyText,
                    DueDate = TeachingTimeHelper.ToUtcIsoString(a.DueDate),
                    DueDateFormatted = TeachingTimeHelper.FormatVietnamDateTime(a.DueDate),
                    MaxScore = a.MaxScore,
                    CreatedBy = a.CreatedBy,
                    CreatorName = a.Creator?.FullName ?? "Giáo viên chuyên môn",
                    AssignmentType = "Written Assignment",
                    SubmissionCount = submissionsCount,
                    GradedCount = gradedCount,
                    Status = status,
                    IsClosed = a.IsClosed,
                    ClosedAt = a.ClosedAt.HasValue ? TeachingTimeHelper.ToUtcIsoString(a.ClosedAt.Value) : null,
                    IsAiGradingEnabled = a.IsAiGradingEnabled,
                    CreatedAt = TeachingTimeHelper.FormatVietnamDate(DateTime.UtcNow)
                });
            }

            return list;
        }

        public async Task<TeachingAssignmentItemDto?> GetAssignmentByIdAsync(int assignmentId)
        {
            var a = await _context.Assignments
                .AsNoTracking()
                .Include(x => x.Class)
                .Include(x => x.Creator)
                .Include(x => x.Submissions)
                .FirstOrDefaultAsync(x => x.AssignmentId == assignmentId);

            if (a == null) return null;

            int submissionsCount = a.Submissions?.Count ?? 0;
            int gradedCount = a.Submissions?.Count(s => s.Score.HasValue) ?? 0;
            string status = a.IsClosed ? "closed" : (DateTime.UtcNow > a.DueDate ? "overdue" : "active");

            return new TeachingAssignmentItemDto
            {
                AssignmentId = a.AssignmentId,
                ClassId = a.ClassId,
                ClassName = a.Class?.ClassName ?? $"Class #{a.ClassId}",
                Title = a.Title,
                Description = a.Description,
                FileUrl = NormalizeFileUrl(a.FileUrl, "teaching"),
                AnswerKeyFileUrl = NormalizeFileUrl(a.AnswerKeyFileUrl, "teaching"),
                AnswerKeyText = a.AnswerKeyText,
                DueDate = TeachingTimeHelper.ToUtcIsoString(a.DueDate),
                DueDateFormatted = TeachingTimeHelper.FormatVietnamDateTime(a.DueDate),
                MaxScore = a.MaxScore,
                CreatedBy = a.CreatedBy,
                CreatorName = a.Creator?.FullName ?? "Giáo viên chuyên môn",
                AssignmentType = "Written Assignment",
                SubmissionCount = submissionsCount,
                GradedCount = gradedCount,
                Status = status,
                IsClosed = a.IsClosed,
                ClosedAt = a.ClosedAt.HasValue ? TeachingTimeHelper.ToUtcIsoString(a.ClosedAt.Value) : null,
                IsAiGradingEnabled = a.IsAiGradingEnabled,
                CreatedAt = TeachingTimeHelper.FormatVietnamDate(DateTime.UtcNow)
            };
        }

        public async Task<TeachingAssignmentItemDto> UpdateAssignmentAsync(int assignmentId, UpdateTeachingAssignmentRequestDto request)
        {
            var assignment = await _context.Assignments.FindAsync(assignmentId);
            if (assignment == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài tập có ID = {assignmentId}.");
            }

            if (!string.IsNullOrWhiteSpace(request.Title))
            {
                assignment.Title = request.Title.Trim();
            }

            if (request.Description != null)
            {
                assignment.Description = request.Description.Trim();
            }

            if (request.DueDate.HasValue && request.DueDate.Value != default)
            {
                assignment.DueDate = TeachingTimeHelper.NormalizeUtc(request.DueDate.Value);
            }

            if (!string.IsNullOrWhiteSpace(request.FileUrl))
            {
                assignment.FileUrl = request.FileUrl.Trim();
            }

            if (request.AnswerKeyFileUrl != null)
            {
                assignment.AnswerKeyFileUrl = string.IsNullOrWhiteSpace(request.AnswerKeyFileUrl)
                    ? null
                    : request.AnswerKeyFileUrl.Trim();
            }

            if (request.AnswerKeyText != null)
            {
                assignment.AnswerKeyText = string.IsNullOrWhiteSpace(request.AnswerKeyText)
                    ? null
                    : request.AnswerKeyText.Trim();
            }

            if (request.MaxScore.HasValue && request.MaxScore.Value > 0)
            {
                assignment.MaxScore = request.MaxScore.Value;
            }

            if (request.IsAiGradingEnabled.HasValue)
            {
                assignment.IsAiGradingEnabled = request.IsAiGradingEnabled.Value;
            }

            await _context.SaveChangesAsync();
            return await MapToDtoAsync(assignment);
        }

        public async Task<bool> DeleteAssignmentAsync(int assignmentId)
        {
            var assignment = await _context.Assignments
                .Include(a => a.Submissions)
                .FirstOrDefaultAsync(a => a.AssignmentId == assignmentId);

            if (assignment == null)
            {
                return false;
            }

            if (assignment.Submissions != null && assignment.Submissions.Any())
            {
                _context.Submissions.RemoveRange(assignment.Submissions);
            }

            _context.Assignments.Remove(assignment);
            await _context.SaveChangesAsync();
            return true;
        }

        private static string NormalizeFileUrl(string? url, string folder)
        {
            if (string.IsNullOrWhiteSpace(url)) return string.Empty;
            if (url.StartsWith("https://storage.edutrack.edu.vn/"))
            {
                var fileName = url.Split('/').LastOrDefault() ?? "document.pdf";
                return $"/uploads/{folder}/{fileName}";
            }
            return url;
        }

        public async Task<List<TeachingSubmissionItemDto>> GetAssignmentSubmissionsAsync(int assignmentId)
        {
            var assignment = await _context.Assignments
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.AssignmentId == assignmentId);

            if (assignment == null)
            {
                return new List<TeachingSubmissionItemDto>();
            }

            // 1. Lấy danh sách học sinh đang theo học trong lớp
            var enrolledStudents = await _context.StudentClasses
                .AsNoTracking()
                .Where(sc => sc.ClassId == assignment.ClassId && sc.Status != "dropped")
                .Include(sc => sc.Student)
                .OrderBy(sc => sc.StudentId)
                .ToListAsync();

            var studentsList = enrolledStudents.Select(sc => sc.Student).Where(s => s != null).ToList();

            // 2. Lấy các bài nộp thực tế đã có trong bảng submissions
            var existingSubmissions = await _context.Submissions
                .AsNoTracking()
                .Where(s => s.AssignmentId == assignmentId)
                .Include(s => s.Student)
                .Include(s => s.Grader)
                .Include(s => s.AiEvaluations)
                .ToListAsync();

            var result = new List<TeachingSubmissionItemDto>();
            var processedStudentIds = new HashSet<int>();

            // 3. Với mỗi học sinh trong lớp, hiển thị bài nộp nếu có, hoặc hiển thị trạng thái chưa nộp
            foreach (var student in studentsList)
            {
                processedStudentIds.Add(student.UserId);
                var sub = existingSubmissions.FirstOrDefault(s => s.StudentId == student.UserId);

                if (sub != null)
                {
                    result.Add(new TeachingSubmissionItemDto
                    {
                        SubmissionId = sub.SubmissionId,
                        AssignmentId = assignmentId,
                        StudentId = student.UserId,
                        StudentName = student.FullName,
                        StudentCode = student.UserCode,
                        StudentAvatarUrl = student.AvatarUrl,
                        FileUrl = NormalizeFileUrl(sub.FileUrl, "submissions"),
                        SubmittedAt = sub.SubmittedAt.HasValue ? TeachingTimeHelper.ToUtcIsoString(sub.SubmittedAt.Value) : string.Empty,
                        SubmittedAtFormatted = sub.SubmittedAt.HasValue ? TeachingTimeHelper.FormatVietnamDateTime(sub.SubmittedAt.Value) : "—",
                        Score = sub.Score,
                        Feedback = sub.Feedback,
                        AiScore = sub.AiScore,
                        AiFeedback = ExtractAiFeedbackText(sub),
                        Status = sub.Status,
                        GradedBy = sub.GradedBy,
                        GraderName = sub.Grader?.FullName ?? (sub.Score.HasValue ? "ThS. Hoàng Quốc Việt" : null)
                    });
                }
                else
                {
                    // Học sinh trong lớp chưa nộp bài
                    result.Add(new TeachingSubmissionItemDto
                    {
                        SubmissionId = 0,
                        AssignmentId = assignmentId,
                        StudentId = student.UserId,
                        StudentName = student.FullName,
                        StudentCode = student.UserCode,
                        StudentAvatarUrl = student.AvatarUrl,
                        FileUrl = null,
                        SubmittedAt = string.Empty,
                        SubmittedAtFormatted = "Chưa nộp bài",
                        Score = null,
                        Feedback = null,
                        AiScore = null,
                        AiFeedback = null,
                        Status = "not_submitted",
                        GradedBy = null,
                        GraderName = null
                    });
                }
            }

            // 4. Nếu có học sinh ngoài danh sách lớp mà đã nộp bài, bổ sung vào cuối
            foreach (var sub in existingSubmissions.Where(s => !processedStudentIds.Contains(s.StudentId)))
            {
                result.Add(new TeachingSubmissionItemDto
                {
                    SubmissionId = sub.SubmissionId,
                    AssignmentId = assignmentId,
                    StudentId = sub.StudentId,
                    StudentName = sub.Student?.FullName ?? $"Học sinh #{sub.StudentId}",
                    StudentCode = sub.Student?.UserCode ?? $"STU{sub.StudentId:D3}",
                    StudentAvatarUrl = sub.Student?.AvatarUrl,
                    FileUrl = sub.FileUrl,
                    SubmittedAt = sub.SubmittedAt.HasValue ? TeachingTimeHelper.ToUtcIsoString(sub.SubmittedAt.Value) : string.Empty,
                    SubmittedAtFormatted = sub.SubmittedAt.HasValue ? TeachingTimeHelper.FormatVietnamDateTime(sub.SubmittedAt.Value) : "—",
                    Score = sub.Score,
                    Feedback = sub.Feedback,
                    AiScore = sub.AiScore,
                    AiFeedback = ExtractAiFeedbackText(sub),
                    Status = sub.Status,
                    GradedBy = sub.GradedBy,
                    GraderName = sub.Grader?.FullName
                });
            }

            return result;
        }

        private static string? ExtractAiFeedbackText(Submission sub)
        {
            var latestEval = sub.AiEvaluations?
                .OrderByDescending(e => e.EvaluationId)
                .FirstOrDefault(e => !string.IsNullOrWhiteSpace(e.AiFeedback));
            if (!string.IsNullOrWhiteSpace(latestEval?.AiFeedback))
            {
                return latestEval.AiFeedback;
            }

            if (!string.IsNullOrWhiteSpace(sub.AiFeedbackJson))
            {
                try
                {
                    using var doc = JsonDocument.Parse(sub.AiFeedbackJson);
                    if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                        doc.RootElement.TryGetProperty("aiFeedback", out var fbEl) &&
                        fbEl.ValueKind == JsonValueKind.String)
                    {
                        return fbEl.GetString();
                    }
                }
                catch
                {
                    return sub.AiFeedbackJson;
                }
            }

            return null;
        }

        private async Task EnsureTeacherPermissionForAiAndRubricAsync(int classId, int userId)
        {
            if (userId <= 0)
            {
                throw new UnauthorizedAccessException("Không xác định được tài khoản Giáo viên thực hiện thao tác.");
            }

            var user = await _context.Users
                .AsNoTracking()
                .Include(u => u.UserRoles)
                    .ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.UserId == userId);

            if (user == null)
            {
                throw new UnauthorizedAccessException("Tài khoản không tồn tại.");
            }

            var roles = user.UserRoles
                .Select(ur => ur.Role?.RoleName?.ToLowerInvariant())
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .ToHashSet();

            bool hasTeacherRole = roles.Contains("teacher");
            if (!hasTeacherRole)
            {
                throw new UnauthorizedAccessException(
                    "Chỉ Giáo viên chính (Teacher) mới được phép gắn Rubric và sử dụng AI chấm điểm. Trợ giảng (TA) chỉ có quyền chấm điểm và sửa điểm thủ công.");
            }

            bool isAssignedTeacherInClass = await _context.TeacherClasses
                .AsNoTracking()
                .AnyAsync(tc => tc.ClassId == classId && tc.TeacherId == userId && tc.Status == "active");

            if (!isAssignedTeacherInClass)
            {
                bool isAssignedTaInClass = await _context.TaClasses
                    .AsNoTracking()
                    .AnyAsync(tac => tac.ClassId == classId && tac.TaId == userId && tac.Status == "active");

                if (isAssignedTaInClass)
                {
                    throw new UnauthorizedAccessException(
                        "Trong lớp học này bạn đang giữ vai trò Trợ giảng (TA) nên không được sử dụng AI chấm điểm hay sửa Rubric. Bạn vẫn có thể chấm bài và sửa điểm thủ công.");
                }

                throw new UnauthorizedAccessException(
                    "Bạn không được phân công làm Giáo viên chính (Teacher) của lớp học này nên không có quyền gắn Rubric hoặc sử dụng AI chấm điểm.");
            }
        }

        public async Task<TeachingAssignmentItemDto> UpdateAssignmentRubricAsync(int assignmentId, UpdateAssignmentRubricRequestDto request)
        {
            var assignment = await _context.Assignments.FindAsync(assignmentId);
            if (assignment == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài tập có ID = {assignmentId}.");
            }

            await EnsureTeacherPermissionForAiAndRubricAsync(assignment.ClassId, request.RequestedBy);

            if (string.IsNullOrWhiteSpace(request.AnswerKeyFileUrl))
            {
                throw new ArgumentException("Vui lòng chọn file Rubric / Đáp án (PDF hoặc Word) hợp lệ.");
            }

            assignment.AnswerKeyFileUrl = request.AnswerKeyFileUrl.Trim();
            if (request.AnswerKeyText != null)
            {
                assignment.AnswerKeyText = string.IsNullOrWhiteSpace(request.AnswerKeyText)
                    ? null
                    : request.AnswerKeyText.Trim();
            }
            assignment.IsAiGradingEnabled = true;

            await _context.SaveChangesAsync();
            return await MapToDtoAsync(assignment);
        }

        public async Task<AiGradeSubmissionResponseDto> AiEvaluateSubmissionAsync(int assignmentId, int submissionId, int requestedByUserId)
        {
            var assignment = await _context.Assignments
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.AssignmentId == assignmentId);

            if (assignment == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài tập có ID = {assignmentId}.");
            }

            await EnsureTeacherPermissionForAiAndRubricAsync(assignment.ClassId, requestedByUserId);

            if (string.IsNullOrWhiteSpace(assignment.AnswerKeyFileUrl))
            {
                throw new InvalidOperationException(
                    "Bài tập này chưa có file Rubric / Đáp án (PDF hoặc Word). Vui lòng bấm 'Add Rubric' trên bài tập trước khi sử dụng AI chấm điểm.");
            }

            var submission = await _context.Submissions
                .Include(s => s.Student)
                .FirstOrDefaultAsync(s => s.SubmissionId == submissionId && s.AssignmentId == assignmentId);

            if (submission == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài nộp ID = {submissionId} của bài tập này.");
            }

            if (string.IsNullOrWhiteSpace(submission.FileUrl) || submission.FileUrl == "#")
            {
                throw new InvalidOperationException("Học sinh này chưa nộp file bài làm nên không thể dùng AI chấm điểm.");
            }

            if (_aiSettingsService == null || _documentPreprocessor == null || _aiProviderFactory == null)
            {
                throw new InvalidOperationException("Dịch vụ AI Multi-Provider chưa được đăng ký đầy đủ trên máy chủ.");
            }

            var aiConfig = await _aiSettingsService.GetResolvedConfigAsync();
            if (!aiConfig.Enabled)
            {
                throw new InvalidOperationException(
                    "Tính năng chấm bài AI hiện đang được tắt bởi Quản lý trung tâm (Center Settings). Vui lòng chấm điểm thủ công.");
            }

            if (string.IsNullOrWhiteSpace(aiConfig.ApiKey))
            {
                throw new InvalidOperationException(
                    "Trung tâm chưa cấu hình API Key cho dịch vụ AI trong Center Settings. Vui lòng liên hệ Center Manager hoặc chấm điểm thủ công.");
            }

            var studentName = submission.Student?.FullName ?? $"Student #{submission.StudentId}";

            var input = _documentPreprocessor.BuildInput(
                _env,
                assignment.Title,
                assignment.Description,
                assignment.MaxScore > 0 ? assignment.MaxScore : 10m,
                assignment.FileUrl,
                assignment.AnswerKeyFileUrl,
                assignment.AnswerKeyText,
                studentName,
                submission.FileUrl);

            var provider = _aiProviderFactory.GetProvider(aiConfig.Provider);
            var aiResult = await provider.GradeAsync(input, aiConfig);
            var aiScore = aiResult.Score;
            var aiFeedback = aiResult.Feedback;
            var rawJson = aiResult.RawJson;

            // Human-in-the-loop: Chỉ cập nhật ai_score và ai_feedback_json (bản nháp của AI), KHÔNG ghi vào score chính thức cho đến khi Teacher bấm Confirm!
            submission.AiScore = aiScore;
            submission.AiFeedbackJson = JsonSerializer.Serialize(new
            {
                aiScore,
                aiFeedback,
                provider = aiResult.Provider,
                model = aiResult.Model,
                evaluatedAt = DateTime.UtcNow.ToString("o")
            });

            var evalEntity = new AiEvaluation
            {
                SubmissionId = submission.SubmissionId,
                RequestedBy = requestedByUserId > 0 ? requestedByUserId : 3,
                AiScore = aiScore,
                AiFeedback = aiFeedback,
                RawResponse = rawJson,
                Status = "completed",
                CreatedAt = DateTime.UtcNow
            };

            _context.AiEvaluations.Add(evalEntity);
            await _context.SaveChangesAsync();

            return new AiGradeSubmissionResponseDto
            {
                EvaluationId = evalEntity.EvaluationId,
                SubmissionId = submission.SubmissionId,
                AssignmentId = assignment.AssignmentId,
                AiScore = aiScore,
                AiFeedback = aiFeedback,
                EvaluatedAt = TeachingTimeHelper.FormatVietnamDateTime(evalEntity.CreatedAt)
            };
        }

        public async Task<TeachingSubmissionItemDto> GradeSubmissionAsync(int assignmentId, int submissionId, GradeTeachingSubmissionRequestDto request)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
            await _context.Submissions.FromSqlInterpolated($"SELECT * FROM submissions WHERE submission_id={submissionId} AND assignment_id={assignmentId} FOR UPDATE").LoadAsync();

            var sub = await _context.Submissions
                .Include(s => s.Student)
                .Include(s => s.Grader)
                .Include(s => s.AiEvaluations)
                .Include(s => s.Assignment)
                    .ThenInclude(a => a.Class)
                .FirstOrDefaultAsync(s => s.SubmissionId == submissionId && s.AssignmentId == assignmentId);

            if (sub == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài nộp ID = {submissionId} của bài tập ID = {assignmentId}.");
            }

            var changed = sub.Status != "graded" || sub.Score != request.Score || sub.Feedback != request.Feedback?.Trim() || sub.GradedBy != (request.GradedBy > 0 ? request.GradedBy : 3);
            sub.Score = request.Score;
            sub.Feedback = request.Feedback?.Trim();
            sub.GradedBy = request.GradedBy > 0 ? request.GradedBy : 3;
            sub.Status = "graded";

            await _context.SaveChangesAsync();

            var grader = await _context.Users.FindAsync(sub.GradedBy);
            var assignmentTitle = sub.Assignment?.Title ?? $"Assignment #{assignmentId}";
            var className = sub.Assignment?.Class?.ClassName ?? $"Class #{sub.Assignment?.ClassId}";
            var maxScoreText = sub.Assignment?.MaxScore.ToString("0.##") ?? "10";
            var scoreText = $"{sub.Score?.ToString("0.##") ?? "0"}/{maxScoreText}";
            var graderName = grader?.FullName ?? "Teacher";
            var commentPart = !string.IsNullOrWhiteSpace(sub.Feedback)
                ? $" Comment: {sub.Feedback}"
                : string.Empty;

            if (changed) await TeachingLearnerNotificationHelper.NotifyStudentAndParentsAsync(
                _context,
                sub.StudentId,
                sub.Assignment?.ClassId ?? 0,
                sub.GradedBy,
                "homework",
                $"Assignment Graded: {assignmentTitle}",
                $"Submission for \"{assignmentTitle}\" ({className}) has been graded by {graderName}. Score: {scoreText}.{commentPart}");

            await transaction.CommitAsync();
            return new TeachingSubmissionItemDto
            {
                SubmissionId = sub.SubmissionId,
                AssignmentId = sub.AssignmentId,
                StudentId = sub.StudentId,
                StudentName = sub.Student?.FullName ?? $"Học sinh #{sub.StudentId}",
                StudentCode = sub.Student?.UserCode ?? $"STU{sub.StudentId:D3}",
                FileUrl = sub.FileUrl,
                SubmittedAt = sub.SubmittedAt.HasValue ? TeachingTimeHelper.ToUtcIsoString(sub.SubmittedAt.Value) : string.Empty,
                SubmittedAtFormatted = sub.SubmittedAt.HasValue ? TeachingTimeHelper.FormatVietnamDateTime(sub.SubmittedAt.Value) : string.Empty,
                Score = sub.Score,
                Feedback = sub.Feedback,
                AiScore = sub.AiScore,
                AiFeedback = ExtractAiFeedbackText(sub),
                Status = sub.Status,
                GradedBy = sub.GradedBy,
                GraderName = grader?.FullName ?? "ThS. Hoàng Quốc Việt"
            };
        }

        public async Task<TeachingAssignmentItemDto> CloseAssignmentAsync(int assignmentId)
        {
            var assignment = await _context.Assignments.FindAsync(assignmentId);
            if (assignment == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài tập ID = {assignmentId}.");
            }

            if (DateTime.UtcNow <= assignment.DueDate)
            {
                throw new InvalidOperationException("Chỉ có thể đóng bài tập sau khi đã hết hạn nộp.");
            }

            if (!assignment.IsClosed)
            {
                assignment.IsClosed = true;
                assignment.ClosedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }

            return await MapToDtoAsync(assignment);
        }

        public async Task<TeachingAssignmentItemDto> ReopenAssignmentAsync(int assignmentId)
        {
            var assignment = await _context.Assignments.FindAsync(assignmentId);
            if (assignment == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài tập ID = {assignmentId}.");
            }

            if (assignment.IsClosed)
            {
                assignment.IsClosed = false;
                assignment.ClosedAt = null;
                await _context.SaveChangesAsync();
            }

            return await MapToDtoAsync(assignment);
        }

        private async Task<TeachingAssignmentItemDto> MapToDtoAsync(Assignment a)
        {
            var cls = await _context.Classes.FindAsync(a.ClassId);
            var creator = await _context.Users.FindAsync(a.CreatedBy);
            int subCount = await _context.Submissions.CountAsync(s => s.AssignmentId == a.AssignmentId);
            int gradedCount = await _context.Submissions.CountAsync(s => s.AssignmentId == a.AssignmentId && s.Score.HasValue);

            return new TeachingAssignmentItemDto
            {
                AssignmentId = a.AssignmentId,
                ClassId = a.ClassId,
                ClassName = cls?.ClassName ?? $"Class #{a.ClassId}",
                Title = a.Title,
                Description = a.Description,
                FileUrl = NormalizeFileUrl(a.FileUrl, "teaching"),
                AnswerKeyFileUrl = NormalizeFileUrl(a.AnswerKeyFileUrl, "teaching"),
                AnswerKeyText = a.AnswerKeyText,
                DueDate = TeachingTimeHelper.ToUtcIsoString(a.DueDate),
                DueDateFormatted = TeachingTimeHelper.FormatVietnamDateTime(a.DueDate),
                MaxScore = a.MaxScore,
                CreatedBy = a.CreatedBy,
                CreatorName = creator?.FullName ?? "ThS. Hoàng Quốc Việt",
                AssignmentType = "Written Assignment",
                SubmissionCount = subCount,
                GradedCount = gradedCount,
                Status = a.IsClosed ? "closed" : (DateTime.UtcNow > a.DueDate ? "overdue" : "active"),
                IsClosed = a.IsClosed,
                ClosedAt = a.ClosedAt.HasValue ? TeachingTimeHelper.ToUtcIsoString(a.ClosedAt.Value) : null,
                IsAiGradingEnabled = a.IsAiGradingEnabled,
                CreatedAt = TeachingTimeHelper.FormatVietnamDate(DateTime.UtcNow)
            };
        }
    }
}
