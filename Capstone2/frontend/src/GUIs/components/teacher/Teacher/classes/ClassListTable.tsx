import { DataState } from '../../../Common/DataState';
import React from "react";
import { Link } from "react-router-dom";
import type { ClassDto } from "../../../../../BLL/models/ClassDto";
import type { TeachingClassItemDto } from "../../../../../BLL/models/teaching/TeachingClassItemDto";

export interface ClassListTableProps {
  classes?: (ClassDto | TeachingClassItemDto)[];
}

export function ClassListTable({
  classes = [],
}: ClassListTableProps) {
  const hasMixedClassRoles =
    classes.some((c: any) => c.myRoleInClass === "teaching_assistant") &&
    classes.some((c: any) => !c.myRoleInClass || c.myRoleInClass === "teacher");

  return (
    <div className="table-responsive-container">
      <table className="table custom-table align-middle mb-0" id="classesTable">
        <thead>
          <tr>
            <th>Class</th>
            <th>Subject</th>
            <th>Room</th>
            <th>Teacher / TA</th>
            <th>Status</th>
            <th className="text-end">Action</th>
          </tr>
        </thead>
        <tbody>
          {classes.length > 0 ? (
            classes.map((cls) => {
              const item = cls as any;
              const normalizedStatus = (cls.status || "").trim().toLowerCase();
              const isActive =
                normalizedStatus === "active" ||
                cls.status === "Đang học" ||
                normalizedStatus === "open";
              const isUpcoming =
                normalizedStatus === "upcoming" || cls.status === "Sắp khai giảng";
              const isInactive =
                normalizedStatus === "inactive" || normalizedStatus === "suspended";

              const isTaRoleInClass = item.myRoleInClass === "teaching_assistant";
              const partnerDisplayName = isTaRoleInClass
                ? item.teacherName || item.partnerName || "Unassigned"
                : item.taName || item.partnerName || "Unassigned";

              return (
                <tr key={cls.classId}>
                  <td>
                    <div className="d-flex align-items-center flex-wrap gap-2">
                      <span className="fw-bold text-dark">{cls.className}</span>
                      {(isTaRoleInClass || hasMixedClassRoles) && (
                        <span
                          className={`badge rounded-pill border fw-semibold ${
                            isTaRoleInClass
                              ? "bg-info-subtle text-info-emphasis border-info-subtle"
                              : "bg-primary-subtle text-primary border-primary-subtle"
                          }`}
                          style={{ fontSize: "11px" }}
                        >
                          {isTaRoleInClass ? "TA" : "Teacher"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className="badge bg-primary bg-opacity-10 text-primary px-2.5 py-1 rounded-pill">
                      {cls.subjectName || "Subject"}
                    </span>
                  </td>
                  <td>
                    <span className="text-secondary small">
                      <i className="bi bi-geo-alt me-1 text-muted" />
                      {cls.room || "Not provided"}
                    </span>
                  </td>
                  <td>
                    <div className="small fw-medium text-dark">{partnerDisplayName}</div>
                    {partnerDisplayName !== "Unassigned" && (
                      <div className="text-muted" style={{ fontSize: "11.5px" }}>
                        {isTaRoleInClass ? "Teacher" : "TA"}
                      </div>
                    )}
                  </td>
                  <td>
                    {isUpcoming ? (
                      <span className="badge-status bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                        Upcoming
                      </span>
                    ) : (
                      <span
                        className={`badge-status ${
                          isActive ? "badge-status-active" : "badge-status-inactive"
                        }`}
                      >
                        {isActive ? "Active" : isInactive ? "Inactive" : "Completed"}
                      </span>
                    )}
                  </td>
                  <td className="text-end">
                    <Link
                      to={`/teacher/classes/${cls.classId}`}
                      className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                    >
                      <i className="bi bi-eye" /> Details
                    </Link>
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={6} className="text-center py-4 text-muted">

                <DataState context="classes" size="section" message="No classes assigned yet" description="Assigned classes matching your search and filters will appear here." />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default ClassListTable;
