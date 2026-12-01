using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using EduTrack.API.Models.DTOs.Teaching;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Services.Teaching.Interfaces;

namespace EduTrack.API.Services.Teaching.Implementation
{
    public class TeachingLearningProgressService : ITeachingLearningProgressService
    {
        private readonly EduTrackDbContext _context;

        public TeachingLearningProgressService(EduTrackDbContext context)
        {
            _context = context;
        }

        public async Task<TeachingClassProgressDto?> GetClassLearningProgressAsync(int classId, int? userId = null)
        {
            // 1. Nếu không truyền classId hoặc classId <= 0, tự động lấy lớp đầu tiên của giáo viên/trợ giảng
            if (classId <= 0 && userId.HasValue && userId.Value > 0)
            {
                var assignedClassId = await _context.TeacherClasses
                    .AsNoTracking()
                    .Where(tc => tc.TeacherId == userId.Value && tc.Status == "active")
                    .Select(tc => tc.ClassId)
                    .FirstOrDefaultAsync();

                if (assignedClassId == 0)
                {
                    assignedClassId = await _context.TaClasses
                        .AsNoTracking()
                        .Where(tac => tac.TaId == userId.Value && tac.Status == "active")
                        .Select(tac => tac.ClassId)
                        .FirstOrDefaultAsync();
                }

                if (assignedClassId > 0)
                {
                    classId = assignedClassId;
                }
            }

            if (classId <= 0)
            {
                return null;
            }

            // 2. Lấy thông tin lớp học
            var cls = await _context.Classes
                .AsNoTracking()
                .Include(c => c.Subject)
                .Include(c => c.TeacherClasses)
                    .ThenInclude(tc => tc.Teacher)
                .FirstOrDefaultAsync(c => c.ClassId == classId);

            if (cls == null)
            {
                return null;
            }

            string teacherName = cls.TeacherClasses?
                .FirstOrDefault(tc => tc.Status == "active")?
                .Teacher?.FullName ?? "Chưa phân công";

            // 3. Lấy danh sách buổi học của lớp
            var sessions = await _context.ClassSessions
                .AsNoTracking()
                .Where(s => s.ClassId == classId)
                .OrderBy(s => s.SessionDate)
                .ToListAsync();

            int totalSessions = sessions.Count;
            var vietnamNow = TeachingTimeHelper.VietnamNow();
            int completedSessions = sessions.Count(s => s.SessionDate <= vietnamNow || s.Status == "completed");

            // 4. Lấy bài tập mới nhất của lớp
            var latestAssignment = await _context.Assignments
                .AsNoTracking()
                .Where(a => a.ClassId == classId)
                .OrderByDescending(a => a.DueDate)
                .FirstOrDefaultAsync();

            string latestAssignmentTitle = latestAssignment?.Title ?? "Chưa có bài tập";

            // 5. Lấy danh sách học viên theo lớp (qua bảng student_classes)
            var enrolledStudentRecords = await _context.StudentClasses
                .AsNoTracking()
                .Include(sc => sc.Student)
                .Where(sc => sc.ClassId == classId && sc.Status == "active")
                .ToListAsync();

            List<User> students = enrolledStudentRecords
                .Where(sc => sc.Student != null)
                .Select(sc => sc.Student)
                .ToList();

            // 6. Lấy dữ liệu điểm danh theo các buổi học
            var sessionIds = sessions.Select(s => s.SessionId).ToList();
            var attendances = await _context.Attendances
                .AsNoTracking()
                .Where(a => sessionIds.Contains(a.SessionId))
                .ToListAsync();

            // 7. Lấy bài nộp cho bài tập mới nhất
            List<Submission> submissions = new();
            if (latestAssignment != null)
            {
                submissions = await _context.Submissions
                    .AsNoTracking()
                    .Where(s => s.AssignmentId == latestAssignment.AssignmentId)
                    .ToListAsync();
            }

            // 8. Lấy ghi chú tiến độ học tập (Progress Notes)
            var progressNotes = await _context.ProgressNotes
                .AsNoTracking()
                .Where(pn => pn.ClassId == classId)
                .OrderByDescending(pn => pn.CreatedAt)
                .ToListAsync();

            // 9. Map danh sách học viên thành DTO
            var studentItems = new List<TeachingStudentProgressItemDto>();

            foreach (var stu in students)
            {
                var stuAttendances = attendances.Where(a => a.StudentId == stu.UserId).ToList();

                int presentDays = stuAttendances.Count(a => a.Status.ToLower() == "present");
                int absentDays = stuAttendances.Count(a => a.Status.ToLower() == "absent");
                int lateDays = stuAttendances.Count(a => a.Status.ToLower() == "late");
                int totalRecorded = stuAttendances.Count;

                int pct = totalRecorded > 0 ? (int)Math.Round((double)(presentDays + lateDays) / totalRecorded * 100) : 0;
                string attStatus = totalRecorded == 0 ? "Pending" : (pct >= 80 ? "Present" : (pct >= 60 ? "Late" : "Absent"));

                var sub = submissions.FirstOrDefault(s => s.StudentId == stu.UserId);
                string assignStatus = "Pending";
                decimal? assignScore = null;

                if (sub != null)
                {
                    assignScore = sub.Score ?? sub.AiScore;
                    assignStatus = string.Equals(sub.Status, "graded", StringComparison.OrdinalIgnoreCase)
                        ? "Graded"
                        : (string.Equals(sub.Status, "late", StringComparison.OrdinalIgnoreCase) ? "Late" : "Submitted");
                }
                else if (latestAssignment != null && latestAssignment.DueDate < DateTime.UtcNow)
                {
                    assignStatus = "Missing";
                }

                var note = progressNotes.FirstOrDefault(pn => pn.StudentId == stu.UserId)?.Content;

                studentItems.Add(new TeachingStudentProgressItemDto
                {
                    StudentId = stu.UserId,
                    StudentCode = stu.UserCode ?? $"STU{stu.UserId:D3}",
                    FullName = stu.FullName,
                    AvatarInitials = GetInitials(stu.FullName),
                    AvatarUrl = stu.AvatarUrl,
                    Email = stu.Email ?? string.Empty,
                    Phone = stu.Phone ?? string.Empty,
                    PresentDays = presentDays,
                    AbsentDays = absentDays,
                    LateDays = lateDays,
                    TotalDays = totalRecorded,
                    AttendancePercentage = pct,
                    AttendanceStatus = attStatus,
                    LatestAssignmentTitle = latestAssignmentTitle,
                    LatestAssignmentStatus = assignStatus,
                    LatestAssignmentScore = assignScore,
                    MaxScore = latestAssignment?.MaxScore ?? 10.0m,
                    LatestNote = note
                });
            }

            return new TeachingClassProgressDto
            {
                ClassId = cls.ClassId,
                ClassName = cls.ClassName,
                SubjectName = cls.Subject?.SubjectName ?? "Tổng hợp",
                TeacherName = teacherName,
                TotalStudents = studentItems.Count,
                TotalSessions = totalSessions,
                CompletedSessions = completedSessions,
                LatestAssignmentTitle = latestAssignmentTitle,
                Students = studentItems
            };
        }

        public async Task<TeachingStudentProgressDetailDto?> GetStudentProgressDetailAsync(int classId, int studentId)
        {
            var cls = await _context.Classes
                .AsNoTracking()
                .Include(c => c.Subject)
                .FirstOrDefaultAsync(c => c.ClassId == classId);

            if (cls == null) return null;

            var student = await _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.UserId == studentId);

            if (student == null) return null;

            // Sessions & Attendance
            var sessions = await _context.ClassSessions
                .AsNoTracking()
                .Where(s => s.ClassId == classId)
                .ToListAsync();

            var sessionIds = sessions.Select(s => s.SessionId).ToList();
            var attendances = await _context.Attendances
                .AsNoTracking()
                .Where(a => sessionIds.Contains(a.SessionId) && a.StudentId == studentId)
                .ToListAsync();

            int totalRecorded = attendances.Count;
            int presentDays = attendances.Count(a => a.Status.ToLower() == "present");
            int absentDays = attendances.Count(a => a.Status.ToLower() == "absent");
            int attendancePct = totalRecorded > 0 ? (int)Math.Round((double)presentDays / totalRecorded * 100) : 0;

            // Assignments
            var classAssignments = await _context.Assignments
                .AsNoTracking()
                .Where(a => a.ClassId == classId)
                .OrderBy(a => a.DueDate)
                .ToListAsync();

            var assignmentIds = classAssignments.Select(a => a.AssignmentId).ToList();
            var submissions = await _context.Submissions
                .AsNoTracking()
                .Where(s => assignmentIds.Contains(s.AssignmentId) && s.StudentId == studentId)
                .ToListAsync();

            var assignmentItems = new List<TeachingStudentAssignmentDetailItemDto>();
            int aIdx = 0;
            foreach (var assign in classAssignments)
            {
                aIdx++;
                var sub = submissions.FirstOrDefault(s => s.AssignmentId == assign.AssignmentId);
                assignmentItems.Add(new TeachingStudentAssignmentDetailItemDto
                {
                    AssignmentId = assign.AssignmentId,
                    Title = assign.Title,
                    WeekTitle = $"Tuần {aIdx}. {assign.Title}",
                    DueDate = TeachingTimeHelper.FormatVietnamDateTime(assign.DueDate),
                    SubmittedAt = sub?.SubmittedAt.HasValue == true ? TeachingTimeHelper.FormatVietnamDateTime(sub.SubmittedAt.Value) : null,
                    Status = sub != null ? (string.Equals(sub.Status, "graded", StringComparison.OrdinalIgnoreCase) ? "graded" : "submitted") : "pending",
                    Score = sub?.Score ?? sub?.AiScore,
                    MaxScore = assign.MaxScore,
                    AiScore = sub?.AiScore,
                    SubmissionFileUrl = sub?.FileUrl,
                    TeacherFeedback = sub?.Feedback,
                    AiFeedback = sub?.AiFeedbackJson
                });
            }

            // Progress Notes (Evaluations)
            var notes = await _context.ProgressNotes
                .AsNoTracking()
                .Include(pn => pn.Author)
                .Where(pn => pn.ClassId == classId && pn.StudentId == studentId)
                .OrderByDescending(pn => pn.CreatedAt)
                .ToListAsync();

            var evaluationItems = new List<TeachingStudentEvaluationItemDto>();
            foreach (var n in notes)
            {
                var (metaTypeLabel, rating, ratingLabel) = MapEvaluationMeta(n.NoteType);
                string content = n.Content;
                string? suggestions = null;
                if (content.Contains(" | Notes: "))
                {
                    var split = content.Split(" | Notes: ", 2);
                    content = split[0];
                    suggestions = split[1];
                }
                else if (content.Contains(" | Recommendation: "))
                {
                    var split = content.Split(" | Recommendation: ", 2);
                    content = split[0];
                    suggestions = split[1];
                }
                else if (content.Contains(" | Đề xuất: "))
                {
                    var split = content.Split(" | Đề xuất: ", 2);
                    content = split[0];
                    suggestions = split[1];
                }

                string typeLabel = metaTypeLabel;
                if (content.StartsWith("[") && content.Contains("] "))
                {
                    var endIdx = content.IndexOf("] ");
                    typeLabel = content.Substring(1, endIdx - 1);
                    content = content.Substring(endIdx + 2);
                }

                evaluationItems.Add(new TeachingStudentEvaluationItemDto
                {
                    Id = n.NoteId,
                    EvaluatorName = n.Author?.FullName ?? "Teacher",
                    EvaluatorAvatarUrl = n.Author?.AvatarUrl,
                    EvaluatorRole = n.WrittenBy == 5 ? "Teaching Assistant" : "Teacher",
                    EvaluationType = n.NoteType,
                    TypeLabel = typeLabel,
                    Rating = rating,
                    RatingLabel = ratingLabel,
                    Content = content,
                    Suggestions = suggestions,
                    CreatedAt = TeachingTimeHelper.FormatVietnamDate(n.CreatedAt)
                });
            }

            var gradedList = assignmentItems.Where(a => a.Score.HasValue).ToList();
            string avgScore = gradedList.Count > 0
                ? (gradedList.Average(a => a.Score!.Value)).ToString("0.0")
                : "0.0";

            return new TeachingStudentProgressDetailDto
            {
                StudentId = student.UserId,
                StudentCode = student.UserCode ?? $"STU{student.UserId:D3}",
                FullName = student.FullName,
                AvatarInitials = GetInitials(student.FullName),
                AvatarUrl = student.AvatarUrl,
                Email = student.Email ?? string.Empty,
                Phone = student.Phone ?? string.Empty,
                PresentDays = presentDays,
                AbsentDays = absentDays,
                TotalDays = totalRecorded,
                AttendancePercentage = attendancePct,
                ClassName = cls.ClassName,
                SubjectName = cls.Subject?.SubjectName ?? "Môn học",
                AvgScore = avgScore,
                Assignments = assignmentItems,
                Evaluations = evaluationItems
            };
        }

        public async Task<TeachingStudentEvaluationItemDto?> CreateStudentEvaluationAsync(int classId, int studentId, CreateTeachingEvaluationRequest request, int authorId)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

            var rating = (request.Rating ?? string.Empty).Trim().ToLowerInvariant();
            var evalType = (request.EvaluationType ?? string.Empty).Trim().ToLowerInvariant();

            string noteType;
            if (rating is "concern" or "warning" || evalType is "warning" or "concern")
            {
                noteType = "warning";
            }
            else if (rating is "needs_improvement")
            {
                noteType = "needs_improvement";
            }
            else if (rating is "excellent" or "praise" || evalType is "praise")
            {
                noteType = "praise";
            }
            else
            {
                noteType = "feedback";
            }

            string typeLabel = !string.IsNullOrWhiteSpace(request.TypeLabel)
                ? request.TypeLabel.Trim()
                : evalType switch
                {
                    "academic" => "Tư duy & Năng lực chuyên môn",
                    "progress" => "Sự tiến bộ theo giai đoạn",
                    "parent_note" => "Nhận xét gửi Phụ huynh",
                    _ => "Thái độ & Tinh thần học tập"
                };

            string rawContent = request.Content?.Trim() ?? string.Empty;
            string formattedContent = rawContent.StartsWith("[") && rawContent.Contains("]")
                ? rawContent
                : $"[{typeLabel}] {rawContent}";

            if (!string.IsNullOrWhiteSpace(request.Suggestions))
            {
                formattedContent += $" | Notes: {request.Suggestions.Trim()}";
            }

            var entity = new ProgressNote
            {
                StudentId = studentId,
                ClassId = classId,
                WrittenBy = authorId > 0 ? authorId : 3,
                Content = formattedContent,
                NoteType = noteType,
                CreatedAt = DateTime.UtcNow
            };

            await _context.ProgressNotes.AddAsync(entity);
            await _context.SaveChangesAsync();

            var author = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.UserId == entity.WrittenBy);
            var cls = await _context.Classes.AsNoTracking().FirstOrDefaultAsync(c => c.ClassId == classId);
            var authorName = author?.FullName ?? request.EvaluatorName ?? "Teacher";
            var className = cls?.ClassName ?? $"Class #{classId}";
            var suggestionPart = !string.IsNullOrWhiteSpace(request.Suggestions)
                ? $" | Notes: {request.Suggestions.Trim()}"
                : string.Empty;

            await TeachingLearnerNotificationHelper.NotifyStudentAndParentsAsync(
                _context,
                studentId,
                classId,
                entity.WrittenBy,
                "class",
                $"New Teacher Feedback: {className}",
                $"[{typeLabel}] {authorName} sent feedback in {className}: {rawContent}{suggestionPart}");

            await transaction.CommitAsync();
            return new TeachingStudentEvaluationItemDto
            {
                Id = entity.NoteId,
                EvaluatorName = author?.FullName ?? request.EvaluatorName ?? "Teacher",
                EvaluatorAvatarUrl = author?.AvatarUrl,
                EvaluatorRole = request.EvaluatorRole ?? (entity.WrittenBy == 5 ? "Teaching Assistant" : "Teacher"),
                EvaluationType = entity.NoteType,
                TypeLabel = typeLabel,
                Rating = string.IsNullOrWhiteSpace(request.Rating) ? "good" : request.Rating,
                RatingLabel = string.IsNullOrWhiteSpace(request.RatingLabel) ? "Good / Satisfactory" : request.RatingLabel,
                Content = rawContent,
                Suggestions = request.Suggestions,
                CreatedAt = TeachingTimeHelper.FormatVietnamDate(entity.CreatedAt)
            };
        }

        private static (string typeLabel, string rating, string ratingLabel) MapEvaluationMeta(string? noteType)
        {
            return noteType?.ToLower() switch
            {
                "academic" => ("Academic Mindset & Competence", "good", "Good / Satisfactory"),
                "progress" => ("Periodic Progress", "good", "Good Progress"),
                "attitude" => ("Learning Attitude & Spirit", "good", "Good / Satisfactory"),
                "needs_improvement" => ("Needs Improvement", "needs_improvement", "Needs Improvement"),
                "warning" or "concern" => ("Needs Attention / Reminder", "concern", "Needs Attention"),
                "praise" or "excellent" => ("Praise & Encouragement", "excellent", "Excellent / Very Positive"),
                "feedback" or "good" => ("General Feedback", "good", "Good / Satisfactory"),
                _ => ("General Evaluation", "good", "Good / Satisfactory")
            };
        }

        private static string GetInitials(string? name)
        {
            if (string.IsNullOrWhiteSpace(name)) return "ST";
            var parts = name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length >= 2)
            {
                return $"{parts[0][0]}{parts[^1][0]}".ToUpper();
            }
            return name.Length >= 2 ? name[..2].ToUpper() : name.ToUpper();
        }
    }
}
