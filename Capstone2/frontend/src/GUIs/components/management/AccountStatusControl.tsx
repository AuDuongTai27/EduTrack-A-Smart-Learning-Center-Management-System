import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { UserDto } from '../../../BLL/models/UserDto';
import { canManageAccount, statusActions, statusLabel, transitionLabel, validStatusReason, STATUS_REASON_LIMIT, type StatusAction } from '../../../BLL/services/accountStatusPolicy';
import { accountStatusApi, AccountStatusError, type StatusBlocker, type StatusHistoryPage } from '../../../api/accountStatusApi';
import { getAuthUser } from '../../../api/authApi';
import ModalSurface from '../Common/ModalSurface';
import ModalIcon from '../Common/ModalIcon';
import UserAvatar from '../Common/UserAvatar';
import DotStatusBadge from '../Common/DotStatusBadge';
import { DataState } from '../Common/DataState';
import './account-status.css';
import AccountActionIcon from './AccountActionIcon';

export default function AccountStatusControl({ user, onChanged, onManageEnrollments }: {
  user: UserDto; onChanged: (status: string) => void; onManageEnrollments?: () => void;
}) {
  const actor = getAuthUser();
  const [action, setAction] = useState<StatusAction | null>(null);
  const [history, setHistory] = useState(false);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const keyboardOpen = useRef<'first' | 'last' | null>(null);
  const available = actor?.userId !== user.userId ? statusActions(user.status) : [];
  useEffect(() => {
    const closeOther = () => setOpen(false);
    window.addEventListener('account-menu-open', closeOther);
    return () => window.removeEventListener('account-menu-open', closeOther);
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false);
    };
    const dismiss = (event: Event) => { if (!(event.target instanceof Node) || !menu.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    if (keyboardOpen.current) {
      const items = menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
      (keyboardOpen.current === 'last' ? items?.[items.length - 1] : items?.[0])?.focus({ preventScroll: true });
    }
    return () => { document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', dismiss); window.removeEventListener('scroll', dismiss, true); };
  }, [open]);
  function closeMenu() { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
  function toggleMenu(focus: 'first' | 'last' | null = null) {
    if (open) { closeMenu(); return; }
    window.dispatchEvent(new Event('account-menu-open'));
    keyboardOpen.current = focus;
    const rect = trigger.current!.getBoundingClientRect();
    const height = available.length * 38 + 61;
    setPosition({ left: Math.max(8, Math.min(rect.right - 224, window.innerWidth - 232)),
      top: rect.bottom + height + 8 <= window.innerHeight ? rect.bottom + 6 : Math.max(8, rect.top - height - 6) });
    setOpen(true);
  }
  const permitted = canManageAccount(actor, user);
  if (!permitted) return null;
  return <>
    <button ref={trigger} type="button" className="account-more-button" title="More Actions" aria-label={`More Actions for ${user.fullName}`}
      aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
      onClick={event => { event.stopPropagation(); toggleMenu(event.detail === 0 ? 'first' : null); }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) { event.preventDefault(); closeMenu(); }
        if (event.key === 'Tab' && open) setOpen(false);
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
          event.preventDefault();
          if (open) {
            const items = menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
            (event.key === 'ArrowUp' ? items?.[items.length - 1] : items?.[0])?.focus({ preventScroll: true });
          } else toggleMenu(event.key === 'ArrowUp' ? 'last' : 'first');
        }
      }}><i className="bi bi-three-dots-vertical" aria-hidden="true" /></button>
    {open && createPortal(<div ref={menu} id={menuId} className="account-actions-menu" role="menu" aria-label={`Actions for ${user.fullName}`} style={position}
      onClick={event => event.stopPropagation()} onBlur={event => { if (event.relatedTarget !== trigger.current && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
        const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
        const index = items.indexOf(document.activeElement as HTMLButtonElement);
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu(); }
        if (event.key === 'Tab') { event.preventDefault(); closeMenu(); }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus({ preventScroll: true }); }
      }}>
      {available.map(item => <button type="button" role="menuitem" key={item.target} data-target={item.target} className={`account-menu-${item.tone}`}
        onClick={() => { closeMenu(); setAction(item); }}><AccountActionIcon name={item.target === 'active' ? user.status === 'locked' ? 'unlock' : 'reactivate' : item.target} />{item.label}</button>)}
      {!!available.length && <div role="separator" />}
      <button type="button" role="menuitem" data-target="history" onClick={() => { closeMenu(); setHistory(true); }}><AccountActionIcon name="history" />View Status History</button>
    </div>, document.body)}
    {action && createPortal(<TransitionModal user={user} action={action} onClose={() => setAction(null)} onChanged={onChanged} onManageEnrollments={onManageEnrollments} />, document.body)}
    {history && createPortal(<StatusHistory user={user} onClose={() => setHistory(false)} />, document.body)}
  </>;
}

function TransitionModal({ user, action, onClose, onChanged, onManageEnrollments }: {
  user: UserDto; action: StatusAction; onClose: () => void; onChanged: (status: string) => void; onManageEnrollments?: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [blockers, setBlockers] = useState<StatusBlocker[]>([]);
  const inFlight = useRef(false);
  const reasonId = useId();
  const actor = getAuthUser();
  const rolePath = actor?.roles.includes('center_manager') ? 'center-manager' : 'admin-staff';
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (inFlight.current || !validStatusReason(reason) || blockers.length) return;
    inFlight.current = true; setBusy(true); setError('');
    try {
      const result = await accountStatusApi.transition(user.userId, user.status, action.target, reason);
      onChanged(result.status); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account status could not be updated.');
      if (err instanceof AccountStatusError) setBlockers(err.blockers);
    } finally { inFlight.current = false; setBusy(false); }
  }
  return <div className="modal show d-block account-status-overlay" tabIndex={-1}>
    <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
      <ModalSurface className={`modal-content account-status-modal account-status-${action.tone}`}>
        <form onSubmit={submit} className="d-flex flex-column overflow-hidden">
          <div className="modal-header"><ModalIcon name={blockers.length ? 'warning' : action.icon} /><h5 className="modal-title">{blockers.length ? 'Resolve responsibilities first' : action.label}</h5>
            <button type="button" className="btn-close" disabled={busy} onClick={onClose} /></div>
          <div className="modal-body p-4">
            <div className="account-status-identity"><UserAvatar name={user.fullName} avatarUrl={user.avatarUrl} /><div><strong>{user.fullName}</strong><small className="d-block text-muted">#{user.userCode}</small></div></div>
            <div className="account-status-summary" aria-label={`${statusLabel(user.status)} changes to ${statusLabel(action.target)}`}><DotStatusBadge account status={user.status} /><span className="account-status-arrow" aria-hidden="true">→</span><DotStatusBadge account status={action.target} /></div>
            <p className="text-secondary">{action.description}</p>
            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            {blockers.length > 0 && <div className="account-status-blockers">
              <ul>{blockers.map((item, index) => <li key={`${item.classId}-${index}`}><strong>{item.className}</strong><span className="d-block text-secondary">{item.responsibility}</span>
                {item.workflow === 'enrollments' && onManageEnrollments
                  ? <button type="button" className="btn btn-link p-0" onClick={() => { onClose(); onManageEnrollments(); }}>Manage Enrollments</button>
                  : <Link to={`/${rolePath}/classes/${item.classId}`} onClick={onClose}>Open Class Management</Link>}
              </li>)}</ul>
            </div>}
            <label className="form-label fw-semibold" htmlFor={reasonId}>Reason <span className="text-danger">*</span></label>
            <textarea id={reasonId} className="form-control" rows={4} required maxLength={STATUS_REASON_LIMIT} value={reason}
              disabled={busy} onChange={event => setReason(event.target.value)} />
          </div>
          <div className="modal-footer"><button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={onClose}>Cancel</button>
            {!blockers.length && <button type="submit" className={`btn account-status-confirm account-confirm-${action.tone}`} disabled={busy || !validStatusReason(reason)}>{busy ? 'Updating…' : action.label}</button>}
          </div>
        </form>
      </ModalSurface>
    </div>
  </div>;
}

function StatusHistory({ user, onClose }: { user: UserDto; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<StatusHistoryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    accountStatusApi.history(user.userId, page, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Status history could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [user.userId, page, revision]);
  return <div className="modal show d-block account-status-overlay" tabIndex={-1}><div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
    <ModalSurface className="modal-content account-status-modal">
      <div className="modal-header"><ModalIcon name="file" /><h5 className="modal-title">Status History</h5><button type="button" className="btn-close" onClick={onClose} /></div>
      <div className="modal-body p-4">
        <div className="account-status-identity mb-4"><UserAvatar name={user.fullName} avatarUrl={user.avatarUrl} /><div><strong>{user.fullName}</strong><small className="d-block text-muted">#{user.userCode}</small></div></div>
        {loading ? <div role="status" aria-live="polite" className="text-secondary py-4"><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Loading status history…</div>
          : error ? <DataState error size="compact" message={error} onRetry={() => { setLoading(true); setError(''); setRevision(v => v + 1); }} />
          : !data?.items.length ? <DataState size="compact" title="No status changes yet" description="History starts with the first recorded account status transition." />
          : <ol className="account-status-timeline">{data.items.map(item => <li key={item.logId}>
            <strong>{transitionLabel(item.previousStatus, item.newStatus)}</strong>
            <div className="account-status-summary my-2"><DotStatusBadge account status={item.previousStatus} /><span className="account-status-arrow" aria-hidden="true">→</span><DotStatusBadge account status={item.newStatus} /></div>
            <p className="account-status-reason">{item.reason}</p>
            <small className="text-muted">{item.actorName} · #{item.actorCode} · <time dateTime={item.changedAt}>{new Date(item.changedAt).toLocaleString('en-GB')}</time></small>
          </li>)}</ol>}
      </div>
      <div className="modal-footer justify-content-between">
        <div className="d-flex align-items-center gap-2"><button className="btn btn-outline-secondary btn-sm" disabled={loading || page === 1} onClick={() => { setLoading(true); setError(''); setData(null); setPage(v => v - 1); }}>Previous</button>
          <span className="small text-muted">Page {page}</span><button className="btn btn-outline-secondary btn-sm" disabled={loading || !data || page * data.pageSize >= data.total} onClick={() => { setLoading(true); setError(''); setData(null); setPage(v => v + 1); }}>Next</button></div>
        <button className="btn btn-outline-secondary" onClick={onClose}>Close</button>
      </div>
    </ModalSurface>
  </div></div>;
}
