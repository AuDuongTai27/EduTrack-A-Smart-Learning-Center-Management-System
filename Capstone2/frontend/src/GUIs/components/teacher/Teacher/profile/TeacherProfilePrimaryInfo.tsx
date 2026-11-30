import UserAvatar from "../../../Common/UserAvatar";
import React from "react";
import type { TeacherProfileDto } from "../../../../../BLL/models/teaching/TeachingProfileDto";
import type { UserDto } from "../../../../../BLL/models/UserDto";

export interface TeacherProfilePrimaryInfoProps {
  teacher?: TeacherProfileDto | UserDto | null;
  profile?: TeacherProfileDto | null;
}

export function TeacherProfilePrimaryInfo({ teacher, profile }: TeacherProfilePrimaryInfoProps) {
  const data = profile || teacher;
  const fullName = data?.fullName || "Not provided";
  const userCode = data?.userCode || "Not provided";
  const roleRaw =
    (data as any)?.roleTitle ||
    ((data as any)?.roles && (data as any).roles.length > 0 ? (data as any).roles[0] : "Teacher");
  const roleName = roleRaw === "Giáo viên" ? "Teacher" : roleRaw === "Trợ giảng" ? "Teaching Assistant" : roleRaw;
  const avatarUrl = data?.avatarUrl;
  const specialty = data?.specialty || "Not provided";


  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 pb-4 mb-4 border-bottom">
      <div className="d-flex align-items-center gap-3 flex-wrap min-w-0 w-100">
        <div className="profile-avatar-wrap shadow-sm flex-shrink-0" style={{ width: 80, height: 80 }}>
          <UserAvatar name={fullName} avatarUrl={avatarUrl} className="profile-avatar-img d-flex align-items-center justify-content-center bg-primary-subtle text-primary fw-bold" style={{ width: "100%", height: "100%", fontSize: 24 }} />
        </div>
        <div className="flex-grow-1 min-w-0" style={{ flexBasis: 200 }}>
          <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
            <h4 className="mb-0 text-dark fw-bold text-break">{fullName}</h4>
            <span className="badge bg-primary text-capitalize">{roleName}</span>
            <span className="badge bg-primary-subtle text-primary">#{userCode}</span>
          </div>
          <p className="text-muted mb-0 small text-break">
            <i className="bi bi-buildings me-1 text-primary" />
            EduTrack Smart Learning Center • Specialty: <strong>{specialty}</strong>
          </p>
        </div>
      </div>
    </div>
  );
}

export default TeacherProfilePrimaryInfo;
