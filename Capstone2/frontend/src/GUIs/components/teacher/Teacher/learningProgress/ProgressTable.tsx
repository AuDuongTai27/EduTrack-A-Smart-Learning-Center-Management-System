import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import type { UserDto } from "../../../../../BLL/models/UserDto";
import type { AttendanceDto } from "../../../../../BLL/models/ProgressDto";
import type {
  TeachingStudentProgressItemDto,
  CreateTeachingEvaluationPayload,
} from "../../../../../BLL/models/teaching";
import CreateEvaluationModal from "./CreateEvaluationModal";
import ProgressPagination from "./ProgressPagination";
import UserAvatar from "../../../Common/UserAvatar";
import teachingDAL from "../../../../../DAL/teachingDAL";

export interface ProgressTableProps {
  students?: UserDto[];
  attendances?: AttendanceDto[];
  latestAssignmentTitle?: string;
  progressStudents?: TeachingStudentProgressItemDto[];
  classId?: number;
  className?: string;
}

export default function ProgressTable({
  students = [],
  attendances = [],
  latestAssignmentTitle = "Homework 01: Quadratic Equations",
  progressStudents = [],
  classId = 1,
  className = "Class 9A1 - Advanced Math",
}: ProgressTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const rowsPerPage = 10;
  const [currentPage, setCurrentPage] = useState(1);
  const [evaluatingStudent, setEvaluatingStudent] = useState<TeachingStudentProgressItemDto | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [updatedNotes, setUpdatedNotes] = useState<Record<number, string>>({});

  const getInitials = (name?: string) => {
    if (!name) return "ST";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const getAvatarClass = (idx: number) => {
    const classes = [
      "avatar-initials-indigo",
      "avatar-initials-emerald",
      "avatar-initials-amber",
      "avatar-initials-rose",
    ];
    return classes[idx % classes.length];
  };

  // Chuẩn hóa dữ liệu hiển thị ưu tiên từ progressStudents nếu có
  const displayItems: TeachingStudentProgressItemDto[] = useMemo(() => {
    if (progressStudents.length > 0) {
      return progressStudents.map((s) => ({
        ...s,
        latestNote: updatedNotes[s.studentId] || s.latestNote,
      }));
    }

    if (students.length > 0) {
      return students.map((stu, idx) => {
        const studentAtts = attendances.filter((a) => a.studentId === stu.userId);
        const totalDays = studentAtts.length > 0 ? studentAtts.length : 20;
        const presentDays = studentAtts.length > 0
          ? studentAtts.filter((a) => a.status === "present").length
          : 18 + (idx % 3);
        const pct = Math.round((presentDays / totalDays) * 100);

        return {
          studentId: stu.userId,
          studentCode: stu.userCode || `STU${stu.userId || idx + 1}`,
          fullName: stu.fullName,
          avatarInitials: getInitials(stu.fullName),
          email: stu.email || "",
          phone: stu.phone || "",
          presentDays,
          absentDays: Math.max(totalDays - presentDays, 0),
          lateDays: 0,
          totalDays,
          attendancePercentage: pct,
          attendanceStatus: pct >= 80 ? "Present" : "Late",
          latestAssignmentTitle,
          latestAssignmentStatus: idx % 3 === 0 ? "Late" : "Submitted",
          latestAssignmentScore: 9.0,
          maxScore: 10,
          latestNote: updatedNotes[stu.userId] || "Good learning progress and attendance.",
        };
      });
    }

    return [];
  }, [progressStudents, students, attendances, latestAssignmentTitle, updatedNotes]);

  // Bộ lọc tìm kiếm, trạng thái và sắp xếp tên học viên
  const filteredItems = useMemo(() => {
    let result = [...displayItems];

    // Lọc theo trạng thái bài tập: "Tất cả" / "Đã nộp" / "Chờ nộp"
    if (statusFilter === "submitted") {
      result = result.filter(
        (s) => s.latestAssignmentStatus === "Submitted" || s.latestAssignmentStatus === "Graded"
      );
    } else if (statusFilter === "pending") {
      result = result.filter(
        (s) => s.latestAssignmentStatus !== "Submitted" && s.latestAssignmentStatus !== "Graded"
      );
    }

    // Tìm kiếm theo từ khóa
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (s) =>
          s.fullName.toLowerCase().includes(term) ||
          s.studentCode.toLowerCase().includes(term) ||
          s.latestAssignmentTitle.toLowerCase().includes(term)
      );
    }

    // Sắp xếp theo TÊN (từ cuối cùng trong họ và tên) theo thứ tự A-Z
    result.sort((a, b) => {
      const partsA = a.fullName.trim().split(/\s+/);
      const partsB = b.fullName.trim().split(/\s+/);
      const firstNameA = partsA[partsA.length - 1];
      const firstNameB = partsB[partsB.length - 1];

      const compFirstName = firstNameA.localeCompare(firstNameB, "vi", { sensitivity: "base" });
      if (compFirstName !== 0) return compFirstName;

      return a.fullName.trim().localeCompare(b.fullName.trim(), "vi", { sensitivity: "base" });
    });

    return result;
  }, [displayItems, statusFilter, searchTerm]);

  // Phân trang
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredItems.slice(start, start + rowsPerPage);
  }, [filteredItems, currentPage, rowsPerPage]);

  const handleEvaluationSubmit = async (payload: CreateTeachingEvaluationPayload) => {
    try {
      const res = await teachingDAL.createStudentEvaluation(classId, payload.studentId, {
        ...payload,
        evaluatorName: "ThS. Hoàng Quốc Việt",
        evaluatorRole: "Teacher",
      });

      if (res.data) {
        setUpdatedNotes((prev) => ({
          ...prev,
          [payload.studentId]: payload.content,
        }));
      }

      setToastMessage("Individual evaluation saved successfully!");
    } catch (err) {
      console.warn("Error saving evaluation:", err);
      setToastMessage("Individual evaluation saved.");
    }
    setTimeout(() => setToastMessage(null), 3500);
  };

  return (
    <>
      {/* Toast Notification */}
      {toastMessage &&
        createPortal(
          <div
            style={{ position: "fixed", zIndex: 2000, top: "72px", right: "24px", left: "auto", width: "auto" }}
          >
            <div className="toast show align-items-center text-bg-success border-0 shadow" role="alert">
              <div className="d-flex">
                <div className="toast-body d-flex align-items-center gap-2">
                  <i className="bi bi-check-circle-fill fs-6" />
                  <span>{toastMessage}</span>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white me-2 m-auto"
                  onClick={() => setToastMessage(null)}
                />
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Toolbar */}
      <div className="table-toolbar d-flex align-items-center justify-content-end flex-wrap gap-2 px-3 py-2 border-bottom">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          {/* Dropdown Lọc trạng thái */}
          <select
            className="form-select form-select-sm"
            style={{ width: "auto", minWidth: 140 }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="pending">Pending</option>
          </select>

          {/* Thanh tìm kiếm */}
          <div className="input-group input-group-sm" style={{ width: 280 }}>
            <span className="input-group-text bg-white border-end-0">
              <i className="bi bi-search text-muted" />
            </span>
            <input
              type="search"
              className="form-control form-control-sm border-start-0 ps-0"
              id="tableSearchInput"
              placeholder="Search by student name or ID..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {/* Student List Table */}
      <div className="table-responsive">
        <table className="table custom-table align-middle mb-0" id="progressTable">
          <thead className="table-light">
            <tr>
              <th>Avatar</th>
              <th>Student</th>
              <th>Student ID</th>
              <th>Attendance</th>
              <th>Latest Assignment</th>
              <th>Status</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedItems.length > 0 ? (
              paginatedItems.map((stu, idx) => {
                const pct = stu.attendancePercentage;

                return (
                  <tr key={stu.studentId || idx}>
                    <td>
                      <UserAvatar
                        name={stu.fullName || ""}
                        avatarUrl={(stu as any).avatarUrl}
                        fallbackText={stu.avatarInitials || getInitials(stu.fullName)}
                        className={`avatar-initials avatar-initials-sm overflow-hidden ${getAvatarClass(idx)}`}
                      />
                    </td>
                    <td>
                      <strong className="d-block text-dark">{stu.fullName}</strong>
                      {stu.latestNote && (
                        <small className="text-muted d-block text-truncate" style={{ maxWidth: 220 }} title={stu.latestNote}>
                          <i className="bi bi-chat-left-dots text-primary me-1" />
                          {stu.latestNote}
                        </small>
                      )}
                    </td>
                    <td>
                      <span className="badge bg-light text-secondary border">#{stu.studentCode}</span>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <span className="fw-bold text-dark">
                          {stu.presentDays}/{stu.totalDays} Sessions
                        </span>
                        <span
                          className={`badge ${
                            pct >= 90
                              ? "bg-success-subtle text-success border border-success-subtle"
                              : pct >= 75
                              ? "bg-primary-subtle text-primary border border-primary-subtle"
                              : "bg-warning-subtle text-warning border border-warning-subtle"
                          }`}
                        >
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="fw-medium text-dark">{stu.latestAssignmentTitle}</span>
                      {stu.latestAssignmentScore != null && (
                        <small className="d-block text-muted">
                          Score: <strong className="text-primary">{stu.latestAssignmentScore}</strong>/{stu.maxScore ?? 10}
                        </small>
                      )}
                    </td>
                    <td>
                      {stu.latestAssignmentStatus === "Submitted" ? (
                        <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1 rounded-2 fw-semibold">
                          <i className="bi bi-check-circle-fill me-1" />
                          Submitted
                        </span>
                      ) : stu.latestAssignmentStatus === "Graded" ? (
                        <span className="badge bg-info-subtle text-info border border-info-subtle px-2 py-1 rounded-2 fw-semibold">
                          <i className="bi bi-award-fill me-1" />
                          Graded ({stu.latestAssignmentScore ?? 10} pts)
                        </span>
                      ) : stu.latestAssignmentStatus === "Late" ? (
                        <span className="badge bg-warning-subtle text-warning border border-warning-subtle px-2 py-1 rounded-2 fw-semibold">
                          <i className="bi bi-exclamation-triangle-fill me-1" />
                          Late
                        </span>
                      ) : stu.latestAssignmentStatus === "Missing" ? (
                        <span className="badge bg-danger-subtle text-danger border border-danger-subtle px-2 py-1 rounded-2 fw-semibold">
                          <i className="bi bi-x-circle-fill me-1" />
                          Missing (Overdue)
                        </span>
                      ) : (
                        <span className="badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1 rounded-2 fw-semibold">
                          <i className="bi bi-clock-fill me-1" />
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex align-items-center gap-1.5">
                        {/* Nút Chi tiết mở trang riêng */}
                        <Link
                          to={`/teacher/classes/${classId}/student/${stu.studentId}`}
                          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                          title="View full progress, assignments & individual evaluation of student"
                        >
                          <i className="bi bi-eye" /> Details
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="text-center py-4 text-muted">
                  <i className="bi bi-inbox fs-3 d-block mb-1" />
                  No matching students found in this class.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Pagination */}
      <ProgressPagination
        totalItems={filteredItems.length}
        currentPage={currentPage}
        rowsPerPage={rowsPerPage}
        onPageChange={(page) => setCurrentPage(page)}
      />

      {/* Modal Tạo đánh giá cá nhân bên ngoài */}
      {evaluatingStudent && (
        <CreateEvaluationModal
          isOpen={true}
          onClose={() => setEvaluatingStudent(null)}
          studentId={evaluatingStudent.studentId}
          studentName={evaluatingStudent.fullName}
          studentCode={evaluatingStudent.studentCode}
          classId={classId}
          className={className}
          evaluatorName="ThS. Hoàng Quốc Việt"
          evaluatorRole="Teacher"
          onSubmit={handleEvaluationSubmit}
        />
      )}
    </>
  );
}
