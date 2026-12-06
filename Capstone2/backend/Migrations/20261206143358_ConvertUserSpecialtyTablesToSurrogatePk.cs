using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EduTrack.API.Migrations
{
    /// <inheritdoc />
    public partial class ConvertUserSpecialtyTablesToSurrogatePk : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Create covering unique indexes first so MySQL FK constraints on user_id remain satisfied
            migrationBuilder.CreateIndex(
                name: "IX_user_subjects_user_id_subject_id",
                table: "user_subjects",
                columns: new[] { "user_id", "subject_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_user_subject_grades_user_id_subject_id_grade_id",
                table: "user_subject_grades",
                columns: new[] { "user_id", "subject_id", "grade_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_user_grades_user_id_grade_id",
                table: "user_grades",
                columns: new[] { "user_id", "grade_id" },
                unique: true);

            migrationBuilder.DropPrimaryKey(
                name: "PK_user_subjects",
                table: "user_subjects");

            migrationBuilder.DropPrimaryKey(
                name: "PK_user_subject_grades",
                table: "user_subject_grades");

            migrationBuilder.DropPrimaryKey(
                name: "PK_user_grades",
                table: "user_grades");

            // Add AUTO_INCREMENT column and PRIMARY KEY in a single ALTER TABLE (MySQL Error 1075 prevention)
            migrationBuilder.Sql(
                "ALTER TABLE `user_subjects` ADD COLUMN `user_subject_id` int NOT NULL AUTO_INCREMENT FIRST, ADD PRIMARY KEY (`user_subject_id`);");

            migrationBuilder.Sql(
                "ALTER TABLE `user_subject_grades` ADD COLUMN `user_subject_grade_id` int NOT NULL AUTO_INCREMENT FIRST, ADD PRIMARY KEY (`user_subject_grade_id`);");

            migrationBuilder.Sql(
                "ALTER TABLE `user_grades` ADD COLUMN `user_grade_id` int NOT NULL AUTO_INCREMENT FIRST, ADD PRIMARY KEY (`user_grade_id`);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_user_subjects",
                table: "user_subjects");

            migrationBuilder.DropColumn(
                name: "user_subject_id",
                table: "user_subjects");

            migrationBuilder.AddPrimaryKey(
                name: "PK_user_subjects",
                table: "user_subjects",
                columns: new[] { "user_id", "subject_id" });

            migrationBuilder.DropIndex(
                name: "IX_user_subjects_user_id_subject_id",
                table: "user_subjects");

            migrationBuilder.DropPrimaryKey(
                name: "PK_user_subject_grades",
                table: "user_subject_grades");

            migrationBuilder.DropColumn(
                name: "user_subject_grade_id",
                table: "user_subject_grades");

            migrationBuilder.AddPrimaryKey(
                name: "PK_user_subject_grades",
                table: "user_subject_grades",
                columns: new[] { "user_id", "subject_id", "grade_id" });

            migrationBuilder.DropIndex(
                name: "IX_user_subject_grades_user_id_subject_id_grade_id",
                table: "user_subject_grades");

            migrationBuilder.DropPrimaryKey(
                name: "PK_user_grades",
                table: "user_grades");

            migrationBuilder.DropColumn(
                name: "user_grade_id",
                table: "user_grades");

            migrationBuilder.AddPrimaryKey(
                name: "PK_user_grades",
                table: "user_grades",
                columns: new[] { "user_id", "grade_id" });

            migrationBuilder.DropIndex(
                name: "IX_user_grades_user_id_grade_id",
                table: "user_grades");
        }
    }
}
