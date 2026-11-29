import React from 'react';
import UserAvatar from '../../Common/UserAvatar';

export interface DashboardWelcomeBannerProps {
  studentName?: string;
  avatarInitials?: string;
  avatarUrl?: string | null;
}

export function DashboardWelcomeBanner({
  studentName = 'Le Van An',
  avatarInitials = 'VA',
  avatarUrl,
}: DashboardWelcomeBannerProps) {
  const getFormattedDate = (): string => {
    try {
      const now = new Date();
      const formatted = now.toLocaleDateString('en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      return formatted.charAt(0).toUpperCase() + formatted.slice(1);
    } catch {
      return 'Today';
    }
  };

  return (
    <div className="welcome-banner">
      <UserAvatar
        name={studentName}
        avatarUrl={avatarUrl}
        fallbackText={avatarInitials}
        className="banner-avatar overflow-hidden"
      />
      <div className="banner-content">
        <h2 className="banner-title">Welcome back, {studentName}!</h2>
        <p className="banner-date" id="currentDateText">{getFormattedDate()}</p>
      </div>
      <div className="banner-watermark">
        <i className="bi bi-mortarboard"></i>
      </div>
    </div>
  );
}

export default DashboardWelcomeBanner;
