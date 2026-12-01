using Microsoft.EntityFrameworkCore;
using EduTrack.API.Models.Entities;

namespace EduTrack.API.Models.EF
{
    public class EduTrackDbContext : DbContext
    {
        public EduTrackDbContext(DbContextOptions<EduTrackDbContext> options) : base(options)
        {
        }

        // Runtime subclasses have their own model cache and typed options. The base
        // context remains the unchanged Contract model used by EF migrations.
        protected EduTrackDbContext(DbContextOptions options) : base(options)
        {
        }

        // 22 DbSets for EduTrack Schema
        public virtual DbSet<User> Users { get; set; } = null!;
        public virtual DbSet<UserStatusLog> UserStatusLogs { get; set; } = null!;

        private void EnsureAppendOnlyStatusHistory()
        {
            if (ChangeTracker.Entries<UserStatusLog>().Any(e => e.State is EntityState.Modified or EntityState.Deleted))
                throw new InvalidOperationException("Account status history is append-only.");
        }

        public override int SaveChanges(bool acceptAllChangesOnSuccess)
        {
            EnsureAppendOnlyStatusHistory();
            return base.SaveChanges(acceptAllChangesOnSuccess);
        }

        public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
        {
            EnsureAppendOnlyStatusHistory();
            return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }
        public virtual DbSet<Role> Roles { get; set; } = null!;
        public virtual DbSet<UserRole> UserRoles { get; set; } = null!;
        public virtual DbSet<UserSubject> UserSubjects { get; set; } = null!;
        public virtual DbSet<UserGrade> UserGrades { get; set; } = null!;
        public virtual DbSet<UserSubjectGrade> UserSubjectGrades { get; set; } = null!;
        public virtual DbSet<ParentStudent> ParentStudents { get; set; } = null!;
        public virtual DbSet<Subject> Subjects { get; set; } = null!;
        public virtual DbSet<Class> Classes { get; set; } = null!;
        public virtual DbSet<Grade> Grades { get; set; } = null!;
        public virtual DbSet<TeacherClass> TeacherClasses { get; set; } = null!;
        public virtual DbSet<TaClass> TaClasses { get; set; } = null!;
        public virtual DbSet<StudentClass> StudentClasses { get; set; } = null!;
        public virtual DbSet<ClassSchedule> ClassSchedules { get; set; } = null!;
        public virtual DbSet<ClassScheduleVersion> ClassScheduleVersions { get; set; } = null!;
        public virtual DbSet<ScheduleChangeRequestDetail> ScheduleChangeRequestDetails { get; set; } = null!;
        public virtual DbSet<ClassSession> ClassSessions { get; set; } = null!;
        public virtual DbSet<ContentUnit> ContentUnits { get; set; } = null!;
        public virtual DbSet<Attendance> Attendances { get; set; } = null!;
        public virtual DbSet<Assignment> Assignments { get; set; } = null!;
        public virtual DbSet<Submission> Submissions { get; set; } = null!;
        public virtual DbSet<AiEvaluation> AiEvaluations { get; set; } = null!;
        public virtual DbSet<ProgressNote> ProgressNotes { get; set; } = null!;
        public virtual DbSet<TuitionInvoice> TuitionInvoices { get; set; } = null!;
        public virtual DbSet<Payment> Payments { get; set; } = null!;
        public virtual DbSet<ApprovalRequest> ApprovalRequests { get; set; } = null!;
        public virtual DbSet<Notification> Notifications { get; set; } = null!;
        public virtual DbSet<CenterSetting> CenterSettings { get; set; } = null!;
        public virtual DbSet<NotificationRecipient> NotificationRecipients
        { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<UserStatusLog>(log =>
            {
                log.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
                log.HasOne(x => x.Actor).WithMany().HasForeignKey(x => x.ChangedBy).OnDelete(DeleteBehavior.Restrict);
                log.HasIndex(x => new { x.UserId, x.ChangedAt, x.LogId }).HasDatabaseName("IX_status_history");
                log.HasIndex(x => x.ChangedBy).HasDatabaseName("IX_status_actor");
                log.Property(x => x.ChangedAt).HasConversion(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
            });
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<ScheduleChangeRequestDetail>(d =>
            {
                d.ToTable("schedule_change_request_details", t =>
                {
                    t.HasCheckConstraint("CK_change_kind", "change_kind IN ('reschedule','cancel','makeup')");
                    t.HasCheckConstraint("CK_change_target", "(change_kind='cancel' AND proposed_session_date IS NULL AND proposed_start_time IS NULL AND proposed_end_time IS NULL AND proposed_room IS NULL) OR (change_kind IN ('reschedule','makeup') AND proposed_session_date IS NOT NULL AND proposed_start_time IS NOT NULL AND proposed_end_time IS NOT NULL AND proposed_start_time >= '00:00:00' AND proposed_start_time < proposed_end_time AND proposed_end_time < '24:00:00')");
                });
                d.Property(x => x.RequestId).ValueGeneratedNever();
                d.HasOne(x => x.Request).WithOne().HasForeignKey<ScheduleChangeRequestDetail>(x => x.RequestId).OnDelete(DeleteBehavior.Restrict);
                d.HasOne(x => x.Session).WithMany().HasForeignKey(x => x.SessionId).OnDelete(DeleteBehavior.Restrict);
                d.HasIndex(x => x.ClientRequestKey).IsUnique().HasDatabaseName("UQ_change_client_key");
            });

            modelBuilder.Entity<ClassSchedule>().HasAlternateKey(s => new { s.ScheduleId, s.ClassId }).HasName("AK_schedule_class");
            modelBuilder.Entity<ClassScheduleVersion>(v =>
            {
                v.ToTable("class_schedule_versions", t =>
                {
                    t.HasCheckConstraint("CK_version_effective", "WEEKDAY(effective_from) = 0 AND (effective_to IS NULL OR (effective_to > effective_from AND WEEKDAY(effective_to) = 0))");
                    t.HasCheckConstraint("CK_version_weekday", "day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')");
                    t.HasCheckConstraint("CK_version_times", "start_time >= '00:00:00' AND start_time < end_time AND end_time < '24:00:00'");
                });
                v.HasAlternateKey(x => new { x.ScheduleVersionId, x.ScheduleId }).HasName("AK_version_schedule");
                v.HasIndex(x => new { x.ScheduleId, x.EffectiveFrom }).IsUnique().HasDatabaseName("UQ_schedule_version_from");
                v.Property(x => x.EffectiveFrom).HasColumnType("date");
                v.Property(x => x.EffectiveTo).HasColumnType("date");
                v.HasOne(x => x.Schedule).WithMany(s => s.Versions).HasForeignKey(x => x.ScheduleId).OnDelete(DeleteBehavior.Restrict);
            });
            modelBuilder.Entity<ClassSession>(s =>
            {
                s.ToTable("class_sessions", t => t.HasCheckConstraint("CK_occurrence_week_known", "occurrence_week_start IS NOT NULL"));
                s.Property(x => x.ScheduleId).IsRequired();
                s.Property(x => x.ScheduleVersionId).IsRequired();
                s.Property(x => x.PlannedOccurrenceDate).HasColumnType("date").IsRequired();
                s.Property(x => x.OccurrenceWeekStart).HasColumnType("date")
                    .HasComputedColumnSql("DATE_SUB(planned_occurrence_date, INTERVAL WEEKDAY(planned_occurrence_date) DAY)", stored: true);
                s.HasIndex(x => new { x.SessionDate, x.StartTime }).HasDatabaseName("IX_session_actual_range");
                s.HasIndex(x => new { x.ScheduleId, x.OccurrenceWeekStart }).IsUnique().HasDatabaseName("UQ_schedule_occurrence_week");
                s.HasOne(x => x.Schedule).WithMany(x => x.ClassSessions)
                    .HasForeignKey(x => new { x.ScheduleId, x.ClassId })
                    .HasPrincipalKey(x => new { x.ScheduleId, x.ClassId }).OnDelete(DeleteBehavior.Restrict);
                s.HasOne(x => x.ScheduleVersion).WithMany(x => x.ClassSessions)
                    .HasForeignKey(x => new { x.ScheduleVersionId, x.ScheduleId })
                    .HasPrincipalKey(x => new { x.ScheduleVersionId, x.ScheduleId }).OnDelete(DeleteBehavior.Restrict);
            });

            // 1. Composite Key for parent_students
            modelBuilder.Entity<ParentStudent>(entity =>
            {
                entity.HasKey(ps => new { ps.ParentId, ps.StudentId });

                entity.HasOne(ps => ps.Parent)
                    .WithMany(u => u.ParentLinks)
                    .HasForeignKey(ps => ps.ParentId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(ps => ps.Student)
                    .WithMany(u => u.StudentLinks)
                    .HasForeignKey(ps => ps.StudentId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 2. UserRole unique constraint
            modelBuilder.Entity<UserRole>(entity =>
            {
                entity.HasIndex(ur => new { ur.UserId, ur.RoleId }).IsUnique();

                entity.HasOne(ur => ur.User)
                    .WithMany(u => u.UserRoles)
                    .HasForeignKey(ur => ur.UserId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(ur => ur.Role)
                    .WithMany(r => r.UserRoles)
                    .HasForeignKey(ur => ur.RoleId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 2b. UserSubject & UserGrade composite primary keys (Multi-specialty & Multi-grade for staff)
            modelBuilder.Entity<UserSubject>(entity =>
            {
                entity.HasKey(us => new { us.UserId, us.SubjectId });

                entity.HasOne(us => us.User)
                    .WithMany(u => u.UserSubjects)
                    .HasForeignKey(us => us.UserId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(us => us.Subject)
                    .WithMany(s => s.UserSubjects)
                    .HasForeignKey(us => us.SubjectId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<UserGrade>(entity =>
            {
                entity.HasKey(ug => new { ug.UserId, ug.GradeId });

                entity.HasOne(ug => ug.User)
                    .WithMany(u => u.UserGrades)
                    .HasForeignKey(ug => ug.UserId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(ug => ug.Grade)
                    .WithMany(g => g.UserGrades)
                    .HasForeignKey(ug => ug.GradeId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<UserSubjectGrade>(entity =>
            {
                entity.HasKey(usg => new { usg.UserId, usg.SubjectId, usg.GradeId });

                entity.HasOne(usg => usg.User)
                    .WithMany(u => u.UserSubjectGrades)
                    .HasForeignKey(usg => usg.UserId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(usg => usg.Subject)
                    .WithMany(s => s.UserSubjectGrades)
                    .HasForeignKey(usg => usg.SubjectId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(usg => usg.Grade)
                    .WithMany(g => g.UserSubjectGrades)
                    .HasForeignKey(usg => usg.GradeId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 3. User indexes
            modelBuilder.Entity<User>(entity =>
            {
                entity.HasIndex(u => u.UserCode).IsUnique();
                entity.HasIndex(u => u.Email).IsUnique();
                entity.HasOne(u => u.Grade).WithMany().HasForeignKey(u => u.GradeId)
                    .OnDelete(DeleteBehavior.Restrict);
            });

            // 4. Classes & Academic Relationships
            modelBuilder.Entity<Subject>(entity =>
            {
                entity.Property(s => s.Status).HasDefaultValue("active");
            });

            modelBuilder.Entity<Grade>(entity =>
            {
                entity.Property(g => g.GradeId).ValueGeneratedNever();
                entity.Property(g => g.Status).HasDefaultValue("active");
                entity.HasData(Enumerable.Range(1, 12)
                    .Select(id => new Grade { GradeId = id, GradeName = $"Khối {id}", Status = "active" }));
            });

            modelBuilder.Entity<Class>()
                .HasOne(c => c.Grade).WithMany(g => g.Classes)
                .HasForeignKey(c => c.GradeId).OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<TeacherClass>(entity =>
            {
                entity.HasIndex(tc => new { tc.TeacherId, tc.ClassId }).IsUnique();

                entity.HasOne(tc => tc.Teacher)
                    .WithMany(u => u.TeacherClasses)
                    .HasForeignKey(tc => tc.TeacherId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(tc => tc.Class)
                    .WithMany(c => c.TeacherClasses)
                    .HasForeignKey(tc => tc.ClassId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<TaClass>(entity =>
            {
                entity.HasIndex(tac => new { tac.TaId, tac.ClassId }).IsUnique();

                entity.HasOne(tac => tac.Ta)
                    .WithMany(u => u.TaClasses)
                    .HasForeignKey(tac => tac.TaId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(tac => tac.Class)
                    .WithMany(c => c.TaClasses)
                    .HasForeignKey(tac => tac.ClassId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<StudentClass>(entity =>
            {
                entity.HasIndex(sc => new { sc.StudentId, sc.ClassId }).IsUnique();

                entity.HasOne(sc => sc.Student)
                    .WithMany(u => u.StudentClasses)
                    .HasForeignKey(sc => sc.StudentId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(sc => sc.Class)
                    .WithMany(c => c.StudentClasses)
                    .HasForeignKey(sc => sc.ClassId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 5. Attendance (dual relations to User: Student and Recorder)
            modelBuilder.Entity<Attendance>(entity =>
            {
                entity.HasIndex(a => new { a.SessionId, a.StudentId }).IsUnique();

                entity.HasOne(a => a.Student)
                    .WithMany(u => u.Attendances)
                    .HasForeignKey(a => a.StudentId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(a => a.Recorder)
                    .WithMany(u => u.RecordedAttendances)
                    .HasForeignKey(a => a.RecordedBy)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(a => a.Session)
                    .WithMany(s => s.Attendances)
                    .HasForeignKey(a => a.SessionId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 6. Submissions (dual relations to User: Student and Grader)
            modelBuilder.Entity<Submission>(entity =>
            {
                entity.HasIndex(s => new { s.AssignmentId, s.StudentId }).IsUnique();

                entity.HasOne(s => s.Student)
                    .WithMany(u => u.Submissions)
                    .HasForeignKey(s => s.StudentId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(s => s.Grader)
                    .WithMany(u => u.GradedSubmissions)
                    .HasForeignKey(s => s.GradedBy)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(s => s.Assignment)
                    .WithMany(a => a.Submissions)
                    .HasForeignKey(s => s.AssignmentId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 7. ProgressNote
            modelBuilder.Entity<ProgressNote>(entity =>
            {
                entity.HasOne(pn => pn.Student)
                    .WithMany(u => u.StudentProgressNotes)
                    .HasForeignKey(pn => pn.StudentId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(pn => pn.Author)
                    .WithMany(u => u.WrittenProgressNotes)
                    .HasForeignKey(pn => pn.WrittenBy)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(pn => pn.Class)
                    .WithMany(c => c.ProgressNotes)
                    .HasForeignKey(pn => pn.ClassId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 8. Payment (dual relations to User: Payer and Recorder)
            modelBuilder.Entity<Payment>(entity =>
            {
                entity.HasOne(p => p.Invoice)
                    .WithMany(i => i.Payments)
                    .HasForeignKey(p => p.InvoiceId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(p => p.Payer)
                    .WithMany(u => u.PaymentsMade)
                    .HasForeignKey(p => p.PaidByUserId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(p => p.Recorder)
                    .WithMany(u => u.PaymentsRecorded)
                    .HasForeignKey(p => p.RecordedBy)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            // 9. ApprovalRequest (triple relations to User: Student, Requester, Reviewer)
            modelBuilder.Entity<ApprovalRequest>(entity =>
            {
                entity.HasIndex(ar => ar.RequestCode).IsUnique();

                entity.HasOne(ar => ar.Student)
                    .WithMany(u => u.StudentApprovalRequests)
                    .HasForeignKey(ar => ar.StudentId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(ar => ar.Requester)
                    .WithMany(u => u.RequestedApprovalRequests)
                    .HasForeignKey(ar => ar.RequestedBy)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(ar => ar.Reviewer)
                    .WithMany(u => u.ReviewedApprovalRequests)
                    .HasForeignKey(ar => ar.ReviewedBy)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(ar => ar.Class)
                    .WithMany(c => c.ApprovalRequests)
                    .HasForeignKey(ar => ar.ClassId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(ar => ar.Invoice)
                    .WithMany(i => i.ApprovalRequests)
                    .HasForeignKey(ar => ar.InvoiceId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            // 10. CenterSetting
            modelBuilder.Entity<CenterSetting>(entity =>
            {
                entity.HasIndex(cs => cs.SettingKey).IsUnique();

                entity.HasOne(cs => cs.Updater)
                    .WithMany(u => u.UpdatedSettings)
                    .HasForeignKey(cs => cs.UpdatedBy)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            // 11. ContentUnit self-reference
            modelBuilder.Entity<ContentUnit>(entity =>
            {
                entity.HasOne(cu => cu.ParentUnit)
                    .WithMany(cu => cu.SubUnits)
                    .HasForeignKey(cu => cu.ParentUnitId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(cu => cu.Class)
                    .WithMany(c => c.ContentUnits)
                    .HasForeignKey(cu => cu.ClassId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // 12. Notification
            modelBuilder.Entity<Notification>(entity =>
            {
                entity.HasOne(n => n.User)
                    .WithMany(u => u.Notifications)
                    .HasForeignKey(n => n.UserId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(n => n.Class)
                    .WithMany(c => c.Notifications)
                    .HasForeignKey(n => n.ClassId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<Notification>(entity =>
{
    entity.HasOne(n => n.Sender)
        .WithMany()
        .HasForeignKey(n => n.SenderId)
        .OnDelete(DeleteBehavior.SetNull);
});

            modelBuilder.Entity<NotificationRecipient>(entity =>
            {
                entity.HasIndex(r => new { r.NotificationId, r.UserId })
                    .IsUnique();

                entity.HasOne(r => r.Notification)
                    .WithMany(n => n.Recipients)
                    .HasForeignKey(r => r.NotificationId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(r => r.User)
                    .WithMany()
                    .HasForeignKey(r => r.UserId)
                    .OnDelete(DeleteBehavior.Restrict);
            });
        }
    }
}
