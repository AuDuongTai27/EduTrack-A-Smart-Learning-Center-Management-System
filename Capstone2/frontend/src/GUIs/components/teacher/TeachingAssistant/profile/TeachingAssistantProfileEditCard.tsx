import UserAvatar from "../../../Common/UserAvatar";
import React, { useEffect, useRef, useState } from 'react';
import type { TeacherProfileDto, UpdateTeacherProfilePayload } from '../../../../../BLL/models/teaching/TeachingProfileDto';
import { teachingDAL } from '../../../../../DAL/teachingDAL';

export interface TeachingAssistantProfileEditCardProps {
  profile: TeacherProfileDto;
  isSaving?: boolean;
  onSave: (payload: UpdateTeacherProfilePayload) => void | Promise<void>;
  onCancel: () => void;
}

export function TeachingAssistantProfileEditCard({
  profile,
  isSaving = false,
  onSave,
  onCancel,
}: TeachingAssistantProfileEditCardProps) {
  const [fullName, setFullName] = useState(profile.fullName || '');
  const [dateOfBirth, setDateOfBirth] = useState(() => {
    if (!profile.dateOfBirth) return '';
    if (profile.dateOfBirth.includes('-')) return profile.dateOfBirth.slice(0, 10);
    const parts = profile.dateOfBirth.split('/');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    return profile.dateOfBirth;
  });
  const [gender, setGender] = useState(profile.gender || '');
  const [specialty, setSpecialty] = useState(profile.specialty || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [email, setEmail] = useState(profile.email || '');
  const [address] = useState(profile.address || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setValidationError('Avatar image must be at most 5 MB.');
      return;
    }

    setValidationError(null);
    setPendingAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isUploadingAvatar) return;
    if (!fullName.trim()) {
      setValidationError('Full name cannot be empty.');
      return;
    }
    if (!email.trim()) {
      setValidationError('Contact email cannot be empty.');
      return;
    }
    if (!phone.trim()) {
      setValidationError('Phone number cannot be empty.');
      return;
    }

    setValidationError(null);
    let finalAvatarUrl = avatarUrl.trim();
    if (pendingAvatarFile) {
      setIsUploadingAvatar(true);
      try {
        finalAvatarUrl = await teachingDAL.uploadAvatar(pendingAvatarFile);
        setAvatarUrl(finalAvatarUrl);
        setPendingAvatarFile(null);
        setAvatarPreviewUrl(null);
      } catch (err) {
        setValidationError(err instanceof Error ? err.message : 'Failed to upload avatar image.');
        return;
      } finally {
        setIsUploadingAvatar(false);
      }
    }

    await onSave({
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      dateOfBirth,
      gender,
      specialty: specialty.trim(),
      avatarUrl: finalAvatarUrl,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="border rounded-3 p-4 bg-white shadow-sm">
      <div className="d-flex align-items-center justify-content-between pb-3 mb-4 border-bottom">
        <div>
          <h5 className="mb-1 text-dark fw-bold">
            <i className="bi bi-pencil-square text-primary me-2" />
            Edit Teaching Assistant Information
          </h5>
          <p className="text-muted small mb-0">
            Update your personal information and teaching assistant account on the EduTrack system.
          </p>
        </div>
        <span className="badge bg-warning-subtle text-warning-emphasis border border-warning px-3 py-2">
          <i className="bi bi-pencil-fill me-1" /> Editing
        </span>
      </div>

      {validationError && (
        <div className="alert alert-danger py-2 px-3 mb-4 d-flex align-items-center gap-2" role="alert">
          <i className="bi bi-exclamation-triangle-fill flex-shrink-0" />
          <div>{validationError}</div>
        </div>
      )}

      {/* Avatar Section */}
      <div className="card bg-light border-0 p-3 mb-4 rounded-3">
        <label className="form-label fw-bold text-dark small mb-2">
          <i className="bi bi-person-bounding-box me-1 text-primary" />
          Avatar
        </label>
        <div className="d-flex flex-wrap align-items-center gap-4">
          <div
            className="profile-avatar-wrap border border-2 border-primary"
            style={{ width: 80, height: 80 }}
          >
            <UserAvatar name={fullName} avatarUrl={avatarPreviewUrl || avatarUrl} className="profile-avatar-img d-flex align-items-center justify-content-center bg-primary-subtle text-primary fw-bold" style={{ width: "100%", height: "100%", fontSize: 24 }} />
          </div>
          <div className="flex-grow-1">
            <div className="small text-muted mb-2">
              Upload an image from your device (PNG, JPG, WEBP, or GIF, max 5 MB):
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => avatarFileInputRef.current?.click()}
                disabled={isSaving || isUploadingAvatar}
                className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
              >
                <i className="bi bi-upload" />
                <span>{isUploadingAvatar ? 'Uploading...' : 'Upload Avatar'}</span>
              </button>
              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="d-none"
                onChange={handleAvatarFileChange}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Grid Fields */}
      <div className="row g-3 mb-4">
        {/* Full Name */}
        <div className="col-md-6">
          <label className="form-label fw-bold text-dark small" htmlFor="ta-edit-fullName">
            Full Name <span className="text-danger">*</span>
          </label>
          <div className="input-group">
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-person text-primary" />
            </span>
            <input
              id="ta-edit-fullName"
              type="text"
              className="form-control border-start-0 ps-0"
              placeholder="Enter full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Specialty */}
        <div className="col-md-6">
          <label className="form-label fw-bold text-dark small" htmlFor="ta-edit-specialty">
            Specialty / Subject Support
          </label>
          <div className="input-group">
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-mortarboard text-primary" />
            </span>
            <input
              id="ta-edit-specialty"
              type="text"
              className="form-control border-start-0 ps-0"
              placeholder="E.g., Math & Science TA"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
            />
          </div>
        </div>

        {/* Date of Birth */}
        <div className="col-md-6">
          <label className="form-label fw-bold text-dark small" htmlFor="ta-edit-dob">
            Date of Birth
          </label>
          <div className="input-group">
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-calendar-event text-primary" />
            </span>
            <input
              id="ta-edit-dob"
              type="date"
              className="form-control border-start-0 ps-0"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
            />
          </div>
        </div>

        {/* Gender */}
        <div className="col-md-6">
          <label className="form-label fw-bold text-dark small" htmlFor="ta-edit-gender">
            Gender
          </label>
          <div className="input-group">
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-gender-ambiguous text-primary" />
            </span>
            <select
              id="ta-edit-gender"
              className="form-select border-start-0 ps-0"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="Nam">Male</option>
              <option value="Nữ">Female</option>
              <option value="Khác">Other</option>
            </select>
          </div>
        </div>

        {/* Phone */}
        <div className="col-md-6">
          <label className="form-label fw-bold text-dark small" htmlFor="ta-edit-phone">
            Phone Number <span className="text-danger">*</span>
          </label>
          <div className="input-group">
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-telephone text-primary" />
            </span>
            <input
              id="ta-edit-phone"
              type="tel"
              className="form-control border-start-0 ps-0"
              placeholder="0912345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Email */}
        <div className="col-md-6">
          <label className="form-label fw-bold text-dark small" htmlFor="ta-edit-email">
            Contact Email <span className="text-danger">*</span>
          </label>
          <div className="input-group">
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-envelope text-primary" />
            </span>
            <input
              id="ta-edit-email"
              type="email"
              className="form-control border-start-0 ps-0"
              placeholder="name@edutrack.edu.vn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Address */}
        <div className="col-12">
          <label className="form-label fw-bold text-dark small" htmlFor="ta-edit-address">
            Work / Contact Address
          </label>
          <div className="input-group">
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-geo-alt text-primary" />
            </span>
            <input
              id="ta-edit-address"
              type="text"
              className="form-control border-start-0 ps-0"
              placeholder="123 Nguyen Van Cu, District 5, Ho Chi Minh City"
              value={address}
              disabled
              title="Address editing is currently unavailable"
            />
          </div>
        </div>
      </div>

      {/* System Controlled Fields Notice */}
      <div className="p-3 bg-light rounded-3 border mb-4">
        <div className="d-flex align-items-center gap-2 mb-2 text-primary fw-semibold small">
          <i className="bi bi-shield-lock-fill" />
          <span>Information managed by the EduTrack administrative system</span>
        </div>
        <div className="row g-2 text-muted small">
          <div className="col-md-4">
            <span className="me-1">Staff ID:</span>
            <strong className="badge bg-secondary-subtle text-secondary-emphasis">#{profile.userCode}</strong>
          </div>
          <div className="col-md-4">
            <span className="me-1">System Role:</span>
            <strong className="badge bg-primary-subtle text-primary">{profile.roleTitle || profile.role}</strong>
          </div>
          <div className="col-md-4">
            <span className="me-1">Joined Date:</span>
            <strong className="text-dark">{profile.enrolledSince || '15/08/2023'}</strong>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="d-flex justify-content-end align-items-center gap-2 pt-3 border-top">
        <button
          type="button"
          className="btn btn-outline-secondary px-4 d-inline-flex align-items-center gap-2"
          onClick={onCancel}
          disabled={isSaving}
        >
          <i className="bi bi-x-lg" /> Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary px-4 d-inline-flex align-items-center gap-2"
          disabled={isSaving}
        >
          {isSaving ? (
            <>
              <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <i className="bi bi-check-lg fs-6" />
              <span>Save Changes</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export default TeachingAssistantProfileEditCard;

