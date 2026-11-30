import { classifyDataError } from '../../Common/dataStateModel';
import { DataState } from '../../Common/DataState';
import { useReadQuery } from '../../../hooks/useReadQuery';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../Common/PageHeader';
import Pagination from '../../Common/Pagination';
import { useNotificationInbox } from '../../../hooks/useNotificationInbox';
import { newest, notificationTime } from '../../../../BLL/services/notificationInbox';
import { notificationInboxApi } from '../../../../api/notificationInboxApi';
import type { NotificationDto } from '../../../../BLL/models/NotificationDto';
import ComposeNotificationModal from './ComposeNotificationModal';
import { notificationTypes, notificationTypeLabel, notificationRoleLabel, notificationScopeLabel } from '../../../../BLL/services/notificationPresentation';
import './notifications.css';

const EMPTY: NotificationDto[] = [];
const message = (error: unknown) => error instanceof Error ? error.message : 'Operation failed.';

export default function NotificationInboxPage({ showPaginationSummary = true }: { showPaginationSummary?: boolean } = {}) {
  const inbox = useNotificationInbox();
  // Reset selection, compose and sent history immediately at every identity/role boundary.
  return <NotificationPage key={inbox.identityKey} inbox={inbox} showPaginationSummary={showPaginationSummary} />;

}
function NotificationPage({
  inbox,
  showPaginationSummary,
}: {
  inbox: ReturnType<typeof useNotificationInbox>;
  showPaginationSummary: boolean;
}) {
  const { data, loading, error, store, busy, manager } = inbox;
  const [params, setParams] = useSearchParams(); const rawId = params.get('notificationId');
  const selectedId = rawId && /^\d+$/.test(rawId) && Number.isSafeInteger(Number(rawId)) ? Number(rawId) : null;
  const [tab, setTab] = useState<'inbox' | 'sent'>('inbox');
  const sentQuery = useReadQuery(() => notificationInboxApi.sent(), inbox.identityKey, false);
  const {data: sent, error: sentError, loading: sentLoading} = sentQuery;
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [compose, setCompose] = useState(false); const [search, setSearch] = useState('');
  const [type, setType] = useState('all'); const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1); const attempted = useRef('');
  useEffect(() => {
    // Sent stays lazy and independent; an Inbox failure does not classify Sent.
    if (tab === 'sent' && sent === null && !sentError) void sentQuery.reload();
  }, [tab, sent, sentError, sentQuery.reload]);
  const rows = tab === 'sent' ? sent ?? EMPTY : data?.inbox ?? EMPTY;
  const activeError = error && ['unauthorized', 'forbidden'].includes(classifyDataError(error)) ? error : tab === 'sent' ? sentError : error;
  const activeAvailable = !(error && ['unauthorized', 'forbidden'].includes(classifyDataError(error))) && (tab === 'sent' ? sent !== null : data !== null);
  const identityBlocked = error && ['unauthorized', 'forbidden'].includes(classifyDataError(error));
  const retryActive = identityBlocked ? store.refresh : tab === 'sent' ? sentQuery.reload : store.refresh;
  const selected = rows.find(n => n.notificationId === selectedId);
  useEffect(() => {
    const attemptKey = `${tab}:${rawId}`;
    if (tab === 'inbox' && selected && !selected.isRead && !busy && attempted.current !== attemptKey) {
      attempted.current = attemptKey;
      void store.mutate('read', selected.notificationId).catch(e => setActionError(message(e)));
    }
  }, [selected, rawId, tab, busy, store]);
  const filtered = useMemo(() => rows.filter(n => `${n.title} ${n.content}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))
    && (type === 'all' || n.type === type) && (tab === 'sent' || status === 'all' || n.isRead === (status === 'read')))
    .sort(newest), [rows, search, type, status, tab]);
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 5)));
  async function act(operation: 'read' | 'read-all', id?: number) {
    setActionError(null); setSuccess(null);
    try {
      await store.mutate(operation, id);
    } catch (e) { setActionError(message(e)); }
  }
  function switchTab(next: typeof tab) { if (next === tab) return; setTab(next); setParams({}); setPage(1); setActionError(null); attempted.current = ''; }
  const dashboardPath = inbox.role === 'teacher' ? '/teacher/dashboard' : inbox.role === 'teaching-assistant' ? '/teaching-assistant/dashboard' : inbox.role === 'center-manager' ? '/center-manager/dashboard' : '/admin-staff/dashboard';
  return <div className="ntf-scope ntf-page">
    <PageHeader title="Notifications" breadcrumbItems={[{ label: 'Dashboard', path: dashboardPath }, { label: 'Notifications' }]} action={manager && data && <button className="btn btn-primary" onClick={() => setCompose(true)}>Send Notification</button>} />
    {manager && data && <ComposeNotificationModal open={compose} onClose={() => setCompose(false)} onSent={() => { setCompose(false); setSuccess('Notification sent.'); switchTab('sent'); void sentQuery.reload(); void store.refresh(); }} />}
    {actionError && <p role="alert" className="alert alert-danger">{actionError}</p>}
    {success && <p role="status" className="alert alert-success">{success}</p>}
    {manager && <div className="ntf-tabs" role="tablist" aria-label="Mailbox">
      {(['inbox', 'sent'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} type="button"
        className={`btn ${tab === t ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => switchTab(t)}>
        {t === 'inbox' ? `Inbox (${data?.unreadCount ?? '—'} unread)` : 'Sent'}
      </button>)}
    </div>}
    {activeAvailable && <div className="ntf-toolbar">
      <input className="form-control" style={{ maxWidth: 300 }} aria-label="Search notifications" placeholder="Search title, content..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      <select className="form-select w-auto" aria-label="Notification type" value={type} onChange={e => { setType(e.target.value); setPage(1); }}><option value="all">All Types</option>{Object.entries(notificationTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      {tab !== 'sent' && <select className="form-select w-auto" aria-label="Read status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="all">All Statuses</option><option value="unread">Unread</option><option value="read">Read</option></select>}
      {tab === 'inbox' && <button type="button" className="btn btn-outline-primary" disabled={busy || !data?.unreadCount} onClick={() => void act('read-all')}>Mark All as Read</button>}
    </div>}
    {activeError && <DataState context="notifications" title={tab === 'sent' ? "Couldn't load sent notifications" : "Couldn't load your inbox"} description={classifyDataError(activeError) === 'error' ? tab === 'sent' ? "Your sent notifications couldn't be loaded. Please try again." : "Your notifications couldn't be loaded. Please try again." : undefined} size={activeAvailable ? "compact" : "page"} error message={activeError} onRetry={retryActive} retrying={tab === 'sent' ? sentLoading : loading} />}
    {!activeAvailable && activeError ? null : (tab === 'inbox' ? loading && !data : sentLoading && !sent) ? <p role="status">Loading notifications...</p> : <div className="ntf-layout">
      <section className="card" aria-label="Notification list">
        {!filtered.length ? <DataState context="notifications" size="section" message="No notifications yet" />
          : filtered.slice((safePage - 1) * 5, safePage * 5).map(n => <button type="button" key={n.notificationId} className={`ntf-list-button ${tab !== 'sent' && !n.isRead ? 'ntf-unread' : ''}`}
            aria-pressed={selectedId === n.notificationId} onClick={() => { attempted.current = ''; setParams({ notificationId: String(n.notificationId) }); }}>
            <span className="ntf-type-label">{notificationTypeLabel(n.type)}</span><strong>{n.title}</strong><p className="ntf-clamp my-1">{n.content}</p><small>{notificationTime(n.createdAt)} · {tab === 'sent' ? `${n.recipientCount ?? 0} recipients` : n.senderName || 'EduTrack System'}</small>
          </button>)}
        {!!filtered.length && <div className="p-3"><Pagination currentPage={safePage} totalItems={filtered.length} entriesPerPage={5} itemLabel="notifications" onPageChange={setPage} showSummary={showPaginationSummary} /></div>}
      </section>
      <section className="card ntf-detail" aria-label="Notification details">
        {selected ? <><h4>{selected.title}</h4><p className="text-muted">{selected.senderName || 'EduTrack System'} · {notificationTime(selected.createdAt)}</p>
          {tab === 'sent' && <p>Scope: {notificationScopeLabel(selected.targetScope ?? '')} {selected.targetRole ? `· ${notificationRoleLabel(selected.targetRole)}` : selected.className ? `· ${selected.className}` : ''} · {selected.recipientCount ?? 0} recipients</p>}
          <span className="ntf-type-label">{notificationTypeLabel(selected.type)}</span><div className="ntf-body">{selected.content}</div></>
          : <p role={rawId ? 'alert' : 'status'}>{rawId ? 'Notification not found in this mailbox or you do not have permission to view it.' : 'Select a notification to view its content.'}</p>}
      </section>
    </div>}
  </div>;
}
