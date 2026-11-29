import React from "react";
import type { TeacherProfileDto } from "../../../../../BLL/models/teaching/TeachingProfileDto";
import type { UserDto } from "../../../../../BLL/models/UserDto";

export interface TeachingProfilePrimaryInfoProps {
  ta?: TeacherProfileDto | UserDto | null;
  profile?: TeacherProfileDto | null;
}

export function TeachingProfilePrimaryInfo({ ta, profile }: TeachingProfilePrimaryInfoProps) {
  const data = profile || ta;
  const fullName = data?.fullName || "Âu Dương Tài";
  const userCode = data?.userCode || "TA001";
  const roleName =
    (data as any)?.roleTitle ||
    ((data as any)?.roles && (data as any).roles.length > 0 ? (data as any).roles[0] : "Teaching Assistant");
  const avatarUrl = data?.avatarUrl || "/assets/img/profiles/avatar-27.jpg";
  const specialty = data?.specialty || "Math & Science Teaching Assistant";

  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 pb-4 mb-4 border-bottom">
      <div className="d-flex align-items-center gap-3">
        <div className="profile-avatar-wrap shadow-sm" style={{ width: 80, height: 80 }}>
          <img
            src={avatarUrl}
            alt={fullName}
            className="profile-avatar-img"
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/assets/img/profiles/avatar-27.jpg";
            }}
          />
        </div>
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <h4 className="mb-0 text-dark fw-bold">{fullName}</h4>
            <span className="badge bg-primary text-capitalize">{roleName}</span>
            <span className="badge bg-primary-subtle text-primary">#{userCode}</span>
          </div>
          <p className="text-muted mb-0 small">
            <i className="bi bi-buildings me-1 text-primary" />
            EduTrack Smart Learning Center • Specialty: <strong>{specialty}</strong>
          </p>
        </div>
      </div>
    </div>
  );
}

export default TeachingProfilePrimaryInfo;
