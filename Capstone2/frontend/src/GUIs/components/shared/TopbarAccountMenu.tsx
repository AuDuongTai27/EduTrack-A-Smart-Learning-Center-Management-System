import type { ReactNode } from 'react';
import { useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { StaffWorkspaceOption } from '../../../api/authApi';
import { announceTopbarPanel, useTopbarDismiss } from '../../hooks/useTopbarDismiss';
import CenterManagerTopbarAvatar from '../admin/CenterManager/CenterManagerTopbarAvatar';

export interface TopbarAccountMenuProps {
  recovery?: ReactNode;
  roleLabel: string;
  displayName: string;
  avatarUrl?: string | null;
  email?: string | null;
  subtitle?: string | null;
  detail?: string | null;
  profilePath?: string;
  accountIdentity?: string | number | null;
  workspaces?: StaffWorkspaceOption[];
  currentWorkspaceKey?: string;
  onSelectWorkspace?: (workspace: StaffWorkspaceOption) => void;
  onLogout: () => void;
  wrapperClassName?: string;
  triggerClassName?: string;
  avatarWrapperClassName?: string;
  labelWrapperClassName?: string;
  chevronClassName?: string;
}

/**
 * Shared topbar account trigger + dropdown menu used across Student, Parent,
 * Teacher, and Teaching Assistant portals.
 */
export function TopbarAccountMenu({
  recovery,
  roleLabel,
  displayName,
  avatarUrl,
  email,
  subtitle,
  detail,
  profilePath,
  accountIdentity,
  workspaces = [],
  currentWorkspaceKey,
  onSelectWorkspace,
  onLogout,
  wrapperClassName = 'learner-account',
  triggerClassName = 'learner-account-trigger',
  avatarWrapperClassName = 'learner-account-avatar',
  labelWrapperClassName = 'learner-account-label',
  chevronClassName = 'bi bi-chevron-down learner-account-chevron',
}: TopbarAccountMenuProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const location = useLocation();
  const accountKey = `${location.key}:${accountIdentity ?? ''}`;
  const open = openKey === accountKey;

  useTopbarDismiss(open, () => setOpenKey(null), containerRef, triggerRef);

  return (
    <div
      className={wrapperClassName}
      ref={containerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpenKey(null);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          setOpenKey(null);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        type="button"
        className={triggerClassName}
        ref={triggerRef}
        onClick={() => {
          if (!open) announceTopbarPanel(containerRef);
          setOpenKey(open ? null : accountKey);
        }}
        title={displayName}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`${roleLabel} account: ${displayName}`}
      >
        <span className={avatarWrapperClassName} aria-hidden="true">
          <CenterManagerTopbarAvatar key={avatarUrl ?? ''} name={displayName} url={avatarUrl} />
        </span>
        <span className={labelWrapperClassName}>
          <strong title={displayName}>{displayName}</strong>
        </span>
        <i className={chevronClassName} aria-hidden="true" />
      </button>

      {open && (
        <div
          className="learner-account-panel"
          id={panelId}
          role="region"
          aria-label={`${roleLabel} account options`}
        >
          {recovery}
          <div className="learner-account-summary">
            <strong>{displayName}</strong>
            {email && <span>{email}</span>}
            {subtitle && <span>{subtitle}</span>}
            {detail && detail !== subtitle && <span>{detail}</span>}
          </div>

          {workspaces.length >= 2 && onSelectWorkspace && (
            <div className="learner-account-workspaces">
              <div className="learner-account-section-label">Switch Workspace</div>
              {workspaces.map((ws) => {
                const isCurrent = ws.key === currentWorkspaceKey;
                return (
                  <button
                    key={ws.key}
                    type="button"
                    disabled={isCurrent}
                    className={isCurrent ? 'is-active' : undefined}
                    onClick={() => {
                      setOpenKey(null);
                      onSelectWorkspace(ws);
                    }}
                  >
                    <i className="bi bi-arrow-left-right" aria-hidden="true" />
                    <span className="flex-grow-1">{ws.label}</span>
                    {isCurrent && <span className="learner-account-ws-badge">Active</span>}
                  </button>
                );
              })}
            </div>
          )}

          {profilePath && (
            <Link to={profilePath} onClick={() => setOpenKey(null)}>
              <i className="bi bi-person" aria-hidden="true" /> Profile
            </Link>
          )}

          <button
            type="button"
            className="learner-account-logout"
            onClick={() => {
              setOpenKey(null);
              onLogout();
            }}
          >
            <i className="bi bi-box-arrow-right" aria-hidden="true" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}

export default TopbarAccountMenu;
