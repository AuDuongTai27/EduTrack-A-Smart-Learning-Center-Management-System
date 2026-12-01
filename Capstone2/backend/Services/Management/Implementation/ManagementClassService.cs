using System;
using System.Threading.Tasks;
using EduTrack.API.Models.DTOs;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.Entities;
using EduTrack.API.Repositories.Interfaces;
using EduTrack.API.Services.Management.Interfaces;
using EduTrack.API.Models.EF;
using EduTrack.API.Repositories;
using Microsoft.EntityFrameworkCore;
using System.Data;

namespace EduTrack.API.Services.Management.Implementation
{
    public class ManagementClassService : IManagementClassService
    {
        private readonly IClassRepository _repository;
        private readonly ISubjectRepository _subjects;
        private readonly IGenericRepository<Grade> _grades;
        private readonly EduTrackDbContext _db;

        public ManagementClassService(IClassRepository repository, ISubjectRepository subjects, IGenericRepository<Grade> grades, EduTrackDbContext db)
        {
            _repository = repository;
            _subjects = subjects;
            _grades = grades;
            _db = db;
        }

        public async Task<ClassDto> CreateClassAsync(CreateClassDto dto)
        {
            await using var transaction = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            await EnsureGradeAsync(dto.GradeId);
            await EnsureActiveReferences(dto.SubjectId, dto.GradeId);
            var initialStatus = string.IsNullOrWhiteSpace(dto.Status) ? "upcoming" : dto.Status.Trim().ToLowerInvariant();
            ClassValidation.EnsureValid(dto.ClassName, dto.SubjectId, dto.Room, dto.TuitionFee, dto.StartDate, dto.EndDate, initialStatus, creating: true);
            if (await _subjects.GetByIdAsync(dto.SubjectId) == null)
                throw new ArgumentException("Môn học đã chọn không tồn tại. Vui lòng tải lại danh sách môn học.");
            var newClass = new Class
            {
                ClassName = dto.ClassName.Trim(),
                GradeId = dto.GradeId,
                SubjectId = dto.SubjectId,
                Room = string.IsNullOrWhiteSpace(dto.Room) ? null : dto.Room.Trim(),
                TuitionFee = dto.TuitionFee,
                StartDate = dto.StartDate,
                EndDate = dto.EndDate,
                Status = "upcoming"
            };

            var added = await _repository.AddAsync(newClass);
            var loaded = await _repository.GetByIdAsync(added.ClassId);
            await transaction.CommitAsync();
            return MapToDto(loaded ?? added);
        }

        public async Task<ClassDto?> UpdateClassAsync(int id, UpdateClassDto dto)
        {
            await using var transaction = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            if (!await _db.Classes.AnyAsync(c => c.ClassId == id)) return null;
            var existing = await ClassOperationsService.LockClass(_db, id);
            ClassManagementPolicy.EnsureMetadataStatus(existing.Status, dto.Status);
            var changing = existing.SubjectId != dto.SubjectId || existing.GradeId != dto.GradeId;
            if (changing && await _db.Classes.Where(c => c.ClassId == id).AnyAsync(ClassDeletionPolicy.HasRetainedData))
                throw new ClassRuleException("reclassification_locked", ClassManagementPolicy.HistoryMessage);
            await EnsureActiveReferences(dto.SubjectId, dto.GradeId, existing);

            // Legacy classes may stay unclassified; a classified class cannot lose its grade.
            await EnsureGradeAsync(dto.GradeId, allowUnclassified: existing.GradeId == null);

            ClassValidation.EnsureValid(dto.ClassName, dto.SubjectId, dto.Room, dto.TuitionFee, dto.StartDate, dto.EndDate, dto.Status);
            if (await _subjects.GetByIdAsync(dto.SubjectId) == null)
                throw new ArgumentException("Môn học đã chọn không tồn tại. Vui lòng tải lại danh sách môn học.");

            existing.ClassName = dto.ClassName.Trim();
            existing.GradeId = dto.GradeId;
            existing.SubjectId = dto.SubjectId;
            existing.Room = string.IsNullOrWhiteSpace(dto.Room) ? null : dto.Room.Trim();
            existing.TuitionFee = dto.TuitionFee;
            existing.StartDate = dto.StartDate;
            existing.EndDate = dto.EndDate;
            // Metadata edits never alter lifecycle state, including unknown legacy values.

            await _repository.UpdateAsync(existing);
            var updated = await _repository.GetByIdAsync(id);
            await transaction.CommitAsync();
            return MapToDto(updated ?? existing);
        }

        public async Task<(bool Success, string Message)> DeleteClassAsync(int id)
        {
            try
            {
                var success = await _repository.DeleteAsync(id);
                if (!success)
                {
                    return (false, $"Không tìm thấy lớp học có ID = {id}");
                }
                return (true, "Xóa lớp học thành công.");
            }
            catch (InvalidOperationException ex)
            {
                return (false, ex.Message);
            }
            catch (Exception ex)
            {
                return (false, $"Lỗi khi xóa lớp học: {ex.Message}");
            }
        }

        private async Task EnsureActiveReferences(int subjectId, int? gradeId, Class? current = null)
        {
            if (current == null || current.SubjectId != subjectId)
                if (!await _db.Subjects.AnyAsync(s => s.SubjectId == subjectId && s.Status == "active"))
                    throw new ClassRuleException("subject_inactive", "Select an existing active subject.", 400);
            if ((current == null || current.GradeId != gradeId) && gradeId.HasValue)
                if (!await _db.Grades.AnyAsync(g => g.GradeId == gradeId && g.Status == "active"))
                    throw new ClassRuleException("grade_inactive", "Select an existing active grade.", 400);
        }

        private async Task EnsureGradeAsync(int? gradeId, bool allowUnclassified = false)
        {
            if (gradeId == null && allowUnclassified) return;
            if (gradeId is null or <= 0 || await _grades.GetByIdAsync(gradeId.Value) == null)
                throw new ArgumentException("Vui lòng chọn khối lớp hợp lệ từ danh mục hiện tại.");
        }

        private static ClassDto MapToDto(Class x)
        {
            return new ClassDto
            {
                ClassId = x.ClassId,
                ClassName = x.ClassName,
                GradeId = x.GradeId,
                GradeName = x.Grade?.GradeName,
                SubjectId = x.SubjectId,
                SubjectName = x.Subject?.SubjectName ?? string.Empty,
                SubjectCode = x.Subject?.SubjectCode ?? string.Empty,
                Room = x.Room,
                TuitionFee = x.TuitionFee,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                Status = x.Status
            };
        }
    }
}
