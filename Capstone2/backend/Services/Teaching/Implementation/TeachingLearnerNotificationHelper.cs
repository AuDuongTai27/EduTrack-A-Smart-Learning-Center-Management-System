using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace EduTrack.API.Services.Teaching.Implementation
{
    internal static class TeachingLearnerNotificationHelper
    {
        public static async Task NotifyStudentAndParentsAsync(
            EduTrackDbContext context,
            int studentId,
            int classId,
            int? senderId,
            string type,
            string title,
            string content)
        {
            if (studentId <= 0)
            {
                return;
            }

            var recipientIds = new HashSet<int> { studentId };
            var linkedParentIds = await context.ParentStudents
                .AsNoTracking()
                .Where(ps => ps.StudentId == studentId)
                .Select(ps => ps.ParentId)
                .ToListAsync();

            foreach (var parentId in linkedParentIds)
            {
                if (parentId > 0)
                {
                    recipientIds.Add(parentId);
                }
            }

            var nowUtc = DateTime.UtcNow;
            var notif = new Notification
            {
                SenderId = senderId is > 0 ? senderId : null,
                UserId = studentId,
                ClassId = classId > 0 ? classId : null,
                Title = title.Length > 200 ? title[..200] : title,
                Content = content.Length > 4000 ? content[..4000] : content,
                Type = type,
                TargetScope = "user",
                TargetRole = "student",
                IsRead = false,
                CreatedAt = nowUtc,
                Recipients = recipientIds.Select(uid => new NotificationRecipient
                {
                    UserId = uid,
                    IsRead = false,
                    ReadAt = null
                }).ToList()
            };

            context.Notifications.Add(notif);
            await context.SaveChangesAsync();
        }
    }
}
