import { useSyncExternalStore } from 'react';
import { DataState } from '../../Common/DataState';
import { TopbarNotificationPopover } from './TopbarNotificationPopover';
import { TopbarNotificationContent } from './TopbarNotificationContent';
import { Link, useNavigate } from 'react-router-dom';
import { useNotificationInbox, clearNotificationInbox } from '../../../hooks/useNotificationInbox';
import { useSelectedUser } from '../../../hooks/useSelectedUser';
import { authApi, getAuthUser, getStaffWorkspaces, subscribeAuth, switchActiveWorkspace } from '../../../../api/authApi';
import { notificationTime } from '../../../../BLL/services/notificationInbox';
import { notificationRoleLabel, notificationTypeLabel } from '../../../../BLL/services/notificationPresentation';
import './notifications.css';
import NotificationEmptyState from './NotificationEmptyState';
import { TopbarAccountMenu } from '../TopbarAccountMenu';

function TypeIcon({ type }: { type: string }) {
  const path = type === 'schedule' ? 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2'
    : type === 'tuition' ? 'M3 5h16v14H3zM15 10h7v5h-7z'
    : type === 'reminder' ? 'M12 8v5l3 2M5 3 2 6m17-3 3 3M12 5a8 8 0 1 1 0 16 8 8 0 0 1 0-16'
    : 'M3 10v4h4l12 5V5L7 10zM7 14l2 7h4';
  return <svg className="ntf-type-icon" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d={path} /></svg>;
}
function QuickList({ close, dashboard = false, showViewAll = true, compactErrors = false }: { close?: () => void; dashboard?: boolean; showViewAll?: boolean; compactErrors?: boolean }) {
  const { data, quick, error, loading, store, basePath } = useNotificationInbox();
  return <>
    {error ? <DataState size={compactErrors ? "compact" : "section"} error context="notifications" message={error} onRetry={store.refresh} retrying={loading} />
      : !data && loading ? <p role="status" className="p-3">Loading notifications...</p>
      : quick.length ? <ul className="ntf-quick-list">{quick.map(n => <li key={n.notificationId}>
        <Link to={`${basePath}?notificationId=${n.notificationId}`} onClick={close} className={`ntf-item ${!n.isRead ? 'ntf-unread' : ''}`}>
          <TypeIcon type={n.type} />
          <div><strong>{n.title}</strong><p className="ntf-clamp">{n.content}</p>
            <small>{notificationTypeLabel(n.type)} · {n.senderName || 'No sender information'} · {notificationTime(n.createdAt)}</small>
          </div>{!n.isRead && <span className="ntf-dot" aria-label="Unread" />}
        </Link></li>)}</ul>
      : dashboard && data ? <NotificationEmptyState /> : <p className="p-3 text-muted">You're all caught up with new notifications.</p>}
    {showViewAll && <Link className="ntf-view-all" to={basePath} onClick={close}>View All</Link>}
  </>;
}
export function DashboardNotificationsCard({ viewAllInHeader = false, compactErrors = false }: { viewAllInHeader?: boolean; compactErrors?: boolean }) {
  const { data, basePath } = useNotificationInbox();
  return <section className="ntf-scope card dashboard-card border-0 shadow-sm ntf-dashboard" aria-label="Recent notifications">
    <div className="ntf-heading"><h5>{viewAllInHeader && <svg className="cm-panel-icon" aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>}Recent Notifications</h5>
      {viewAllInHeader ? <div className="cm-panel-actions"><span aria-label="Unread notifications count">{data ? data.unreadCount : '—'}</span><Link className="cm-panel-view-all academy-dashboard-link" to={basePath}>View All <i className="bi bi-arrow-right" aria-hidden="true" /></Link></div>
        : <span aria-label="Unread notifications count">{data ? data.unreadCount : '—'}</span>}
    </div>
    <QuickList dashboard showViewAll={!viewAllInHeader} compactErrors={compactErrors} />
  </section>;
}
export function NotificationBellDropdown() {
  const { data, quick, error, loading, store, basePath, identityKey } = useNotificationInbox();
  return <TopbarNotificationPopover unreadCount={error ? null : data?.unreadCount ?? null}>{close =>
    <TopbarNotificationContent
      key={identityKey}
      items={data ? quick : null}
      loading={loading}
      error={error}
      retry={store.refresh}
      basePath={basePath}
      close={close}
      onItemClick={(item) => {
        if (!item.isRead) {
          return store.mutate('read', item.notificationId).then(() => undefined).catch(async (cause) => { await store.refresh(); throw cause; });
        }
      }}
    />
  }</TopbarNotificationPopover>;
}
export function AdminAccountDropdown({ centerManager = false, adminStaff = false }: { centerManager?: boolean; adminStaff?: boolean }) {
  const authUser = useSyncExternalStore(subscribeAuth, getAuthUser);
  const { user: identity, error, loading, reload } = useSelectedUser();
  const navigate = useNavigate();
  const effectiveRoles = authUser?.roles?.length ? authUser.roles : identity?.roles;
  const workspaces = getStaffWorkspaces(effectiveRoles);
  const currentKey = centerManager ? 'center_manager' : adminStaff ? 'admin_staff' : 'teaching';
  const roleLabel = centerManager ? 'Center Manager' : adminStaff ? 'Admin Staff' : 'Admin';
  const displayName = authUser?.fullName || identity?.fullName || (loading ? 'Loading account...' : 'No account selected');
  const avatarUrl = authUser ? authUser.avatarUrl : identity?.avatarUrl;
  const email = authUser ? authUser.email : identity?.email;
  const subtitle = authUser?.userCode || identity?.userCode || roleLabel;
  const accountIdentity = authUser?.userId ?? identity?.userId;
  const detail = (effectiveRoles || []).map(notificationRoleLabel).join(', ') || error || null;

  return (
    <TopbarAccountMenu
      recovery={error && !authUser ? <DataState size="compact" error message={error} onRetry={reload} /> : undefined}
      roleLabel={roleLabel}
      displayName={displayName}
      avatarUrl={avatarUrl}
      email={email || (accountIdentity ? 'No email' : null)}
      subtitle={subtitle}
      detail={detail}
      accountIdentity={accountIdentity}
      workspaces={workspaces}
      currentWorkspaceKey={currentKey}
      onSelectWorkspace={(ws) => {
        switchActiveWorkspace(ws.role, ws.path);
        navigate(ws.path);
      }}
      onLogout={() => {
        clearNotificationInbox();
        authApi.logout();
        navigate('/');
      }}
      wrapperClassName="ntf-scope ntf-anchor position-relative"
      triggerClassName="ntf-account-trigger"
      avatarWrapperClassName="flex-shrink-0"
      labelWrapperClassName="ntf-account-label"
      chevronClassName="bi bi-chevron-down text-muted flex-shrink-0"
    />
  );

}
