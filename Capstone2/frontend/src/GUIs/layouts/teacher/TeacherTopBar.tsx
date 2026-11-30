import { DataState } from '../../components/Common/DataState';

import { toggleMobileSidebar } from '../../hooks/useSidebarToggle';
import '../../../assets/css/simplified-topbar.css';
import { NotificationBellDropdown } from '../../components/shared/notifications/NotificationQuickViews';
import { TopbarAccountMenu } from '../../components/shared/TopbarAccountMenu';
import { useNavigate } from 'react-router-dom';
import { useSelectedUser } from '../../hooks/useSelectedUser';
import { authApi, getAuthUser, getStaffWorkspaces, switchActiveWorkspace } from '../../../api/authApi';

export function TeacherTopBar() {
  const navigate = useNavigate();
  const { user: teacher, loading: accountLoading, error: accountError, reload: retryAccount } = useSelectedUser();

  const userCode = teacher?.userCode || '--';
  const displayName = teacher?.fullName || getAuthUser()?.fullName || (accountLoading ? 'Loading account...' : accountError ? 'Account information unavailable' : 'No account selected');
  const effectiveRoles = teacher?.roles?.length ? teacher.roles : getAuthUser()?.roles;
  const workspaces = getStaffWorkspaces(effectiveRoles);


  return (
    <header className="topbar et-simplified-topbar et-unified-topbar">
      <div className="topbar-left">
        <button
          className="mobile-menu-btn"
          id="mobileMenuBtn"
          type="button"
          onClick={toggleMobileSidebar}
          aria-label="Open menu"
        >
          <i className="bi bi-list" />
        </button>
      </div>
      <div className="topbar-actions">
        <NotificationBellDropdown />
        <TopbarAccountMenu
          recovery={accountError ? <DataState size="compact" error message={accountError} onRetry={retryAccount} /> : undefined}
          roleLabel="Teacher"
          displayName={displayName}
          avatarUrl={teacher?.avatarUrl}
          email={teacher?.email}
          subtitle={userCode !== '--' ? userCode : 'Teacher'}
          detail="Teacher"
          profilePath="/teacher/profile"
          accountIdentity={teacher?.userId}
          workspaces={workspaces}
          currentWorkspaceKey="teaching"
          onSelectWorkspace={(ws) => {
            switchActiveWorkspace(ws.role, ws.path);
            navigate(ws.path);
          }}
          onLogout={() => {
            authApi.logout();
            navigate('/');
          }}
          wrapperClassName="ntf-scope position-relative"
          triggerClassName="ntf-account-trigger teaching-account-trigger"
          avatarWrapperClassName="flex-shrink-0"
          labelWrapperClassName="ntf-account-label"
          chevronClassName="bi bi-chevron-down text-muted flex-shrink-0"
        />

      </div>
    </header>
  );
}

export default TeacherTopBar;
