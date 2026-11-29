import { LearnerNotificationBell } from './notifications/LearnerNotificationBell';
import '../../../assets/css/unified-topbar.css';
import { useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, getAuthUser, subscribeAuth } from '../../../api/authApi';
import { BrandIcon } from '../Common/BrandIcon';
import { TopbarAccountMenu } from './TopbarAccountMenu';
import '../../../assets/css/learner-topbar.css';

/** One responsive account presentation for the Student and Parent shells. */
export function LearnerTopbar({ role, onOpenMenu, accountDetail, selectedChildId, parentLoading }: {
  role: 'student' | 'parent';
  onOpenMenu: () => void;
  accountDetail?: string;
  selectedChildId?: number;
  parentLoading?: boolean;
}) {
  const authUser = useSyncExternalStore(subscribeAuth, getAuthUser);
  const user = authUser?.primaryRole === role || authUser?.roles?.includes(role) ? authUser : null;
  const displayName = user?.fullName?.trim() || 'Account';
  const roleLabel = role === 'student' ? 'Student' : 'Parent';
  const subtitle = user?.userCode?.trim() || roleLabel;
  const detail = role === 'student' && user?.gradeName ? `Student · ${user.gradeName}` : accountDetail || roleLabel;
  const navigate = useNavigate();

  return (
    <header className="learner-topbar et-unified-topbar">
      <div className="learner-topbar-mobile">
        <button className="btn-hamburger" type="button" onClick={onOpenMenu} aria-label="Open menu" aria-controls="mobileSidebar">
          <i className="bi bi-list fs-5" aria-hidden="true" />
        </button>
        <Link to={`/${role}/dashboard`} className="learner-topbar-brand" aria-label="EduTrack dashboard">
          <BrandIcon size={28} />
          <span>EduTrack</span>
        </Link>
      </div>
      <div className="learner-topbar-actions">
        <LearnerNotificationBell role={role} selectedChildId={selectedChildId} parentLoading={parentLoading} />
        <TopbarAccountMenu
          roleLabel={roleLabel}
          displayName={displayName}
          avatarUrl={user?.avatarUrl}
          email={user?.email}
          subtitle={subtitle}
          detail={detail}
          profilePath={`/${role}/profile`}
          accountIdentity={user?.userId}
          onLogout={() => {
            authApi.logout();
            navigate('/');
          }}
        />
      </div>
    </header>
  );
}
