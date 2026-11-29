import { dashboardUnavailable, dashboardFailureMessage, countFailureImpacts } from '../../../components/Common/dataStateModel';
import { ReadFailureNotice } from '../../../components/Common/ReadFailureNotice';
import { useNotificationInbox } from '../../../hooks/useNotificationInbox';
import type { DashboardSections } from '../../../../DAL/adminStaffDashboardDAL';
import { DataState } from '../../../components/Common/DataState';
import ModalIcon from '../../../components/Common/ModalIcon';
import ModalSurface from '../../../components/Common/ModalSurface';
import '../../../../assets/css/management-dashboard-kpis.css';
import { DashboardNotificationsCard } from '../../../components/shared/notifications/NotificationQuickViews';
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import staffWelcome from "../../../../assets/illustrations/staff-welcome.svg";
import PageHeader from "../../../components/Common/PageHeader";
import StatusBadge from "../../../components/Common/StatusBadge";
import DotStatusBadge from "../../../components/Common/DotStatusBadge";
import KpiCard from "../../../components/admin/ManagementDashboardKpi";
import { adminStaffDashboardDAL, type AdminStaffDashboardData } from "../../../../DAL/adminStaffDashboardDAL";
import {
  CENTER_TIME_ZONE,
  centerDateKey,
  formatRequestType,
  getRequestContent,
  getRequestStatus,
  getReviewerDisplayInfo,
  getSessionStatus,
  getStaffUserId,
  type DashboardSection,
} from "../../../../BLL/services/adminStaffDashboardService";
import {useSelectedUser} from '../../../hooks/useSelectedUser';
import type { ApprovalRequestDto } from "../../../../BLL/models/ApprovalRequestDto";

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-US", { timeZone: CENTER_TIME_ZONE });
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-US", { timeZone: CENTER_TIME_ZONE });
}

export default function AdminStaffDashboardPage() {
  const { user, permission, loading: selectionLoading } = useSelectedUser();
  const staffUserId = getStaffUserId(user, permission);
  const inbox = useNotificationInbox();
  const pendingRetry = useRef<Promise<void> | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [data, setData] = useState<AdminStaffDashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [now, setNow] = useState(() => new Date());
  const today = centerDateKey(now);
  // Hide the previous account's data immediately when identity changes.
  const dashboard = !selectionLoading && data?.userId === staffUserId && data?.today === today ? data : null;
  const currentUser = dashboard?.staff.data;
  const schedules = dashboard?.schedule.data ?? [];
  const requests = dashboard?.requests.data ?? [];
  const recentRequests = requests.slice(0, 4);
  const pendingRequests = requests.filter((request) => request.status.trim().toLowerCase() === "pending");
  const sectionText = (section: DashboardSection<unknown> | undefined, empty: string) =>
    section?.data == null ? "Loading data..." : empty;

  // Detail Modal state
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequestDto | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (selectionLoading) return;
    async function loadDashboardData() {
      setLoading(true);
      setData(null);
      setSelectedRequest(null);
      try {
        const next = await adminStaffDashboardDAL.getDashboard(staffUserId, today, partial => {
          if (isMounted) setData(partial);
        });
        if (isMounted) setData(next);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [staffUserId, selectionLoading, today]);

  const currentScope = useRef(''); currentScope.current = `${staffUserId}:${today}`;
  const keys: (keyof DashboardSections)[] = ['students','tuition','schedule','staff','requests','incomingPending'];
  const failures = [...keys.map(key => ({ key, error: dashboard?.[key].error })), {key:'notifications',error:inbox.error}];
  const widespreadFailure = countFailureImpacts(failures.map(item => ({...item,impact:item.key==='incomingPending'?'requests':item.key}))) > 1;
  const retryFailed = (only?: string[]) => {
    if (pendingRetry.current) return pendingRetry.current;
    if (!dashboard) return Promise.resolve();
    setRetrying(true);
    const scope = currentScope.current;
    const publish = (next: AdminStaffDashboardData) => { if (currentScope.current === scope) setData(next); };
    const task = (async () => {
      try { await Promise.all([
        ...(keys.some(key => dashboard[key].error && (!only || only.includes(key))) ? [adminStaffDashboardDAL.getDashboard(staffUserId, today, publish, dashboard, only?.filter(key => keys.includes(key as keyof DashboardSections)) as (keyof DashboardSections)[] | undefined).then(publish)] : []),
        ...(inbox.error && (!only || only.includes('notifications')) ? [inbox.store.refresh()] : []),
      ]); } finally { pendingRetry.current = null; setRetrying(false); }
    })();
    pendingRetry.current = task; return task;
  };
  // Account reference success is not a successful business module.
  const primaryResources = (['students', 'tuition', 'schedule', 'requests', 'incomingPending'] as const)
    .map(key => ({ available: dashboard?.[key].data != null && !dashboard[key].error, error: dashboard?.[key].error }));
  const blocked = dashboardUnavailable(primaryResources);
  const totalOutstanding = dashboard?.tuition.data?.outstanding;
  const todayStr = now.toLocaleDateString("en-US", {
    timeZone: CENTER_TIME_ZONE,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (blocked) return <>
    <PageHeader title="Admin Staff Dashboard" breadcrumbItems={[
      { label: 'Admin Staff', path: '/admin-staff' }, { label: 'Dashboard' },
    ]} />
    <DataState context="dashboard" size="page" error message={dashboardFailureMessage(primaryResources.map(resource => resource.error))}
      onRetry={() => retryFailed()} retrying={retrying} />
  </>;

  return (
    <div className="staff-dashboard">
      {/* Breadcrumb and Quick Access */}
      <PageHeader
        title="Admin Staff Dashboard"
        breadcrumbItems={[
          { label: "Admin Staff", path: "/admin-staff" },
          { label: "Dashboard" },
        ]}
      />

      {(loading || selectionLoading) && (
        <div className="alert alert-info py-2 px-3 mb-3 d-flex align-items-center gap-2" role="status">
          <div className="spinner-border spinner-border-sm" role="status" />
          <span>Loading center statistics...</span>
        </div>
      )}
      {/* Welcome */}
      <div className="card dashboard-welcome mb-4 border-0">
        <div className="card-body">
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
            <div className="cm-welcome-copy">
              <h3 className="welcome-title mb-2">
                Welcome back, {currentUser?.fullName || "Admin Staff"}
              </h3>
              <p className="welcome-text mb-0">
                Have a productive working day managing academic operations at EduTrack!
              </p>
            </div>
            <div className="welcome-date rounded-pill">
              <i className="bi bi-calendar3 me-2" />
              {todayStr}
            </div>
            <div className="cm-welcome-aside"><img className="cm-welcome-illustration" src={staffWelcome} alt="" aria-hidden="true" /></div>
          </div>
        </div>
      </div>

      {/* Display-only Dashboard KPIs */}
      <section aria-label="Dashboard statistics">
      <div data-dashboard-notice><ReadFailureNotice failures={widespreadFailure ? failures : failures.filter(item => ['students','tuition','staff','incomingPending'].includes(item.key) && (item.key !== 'incomingPending' || !dashboard?.requests.error))} size={widespreadFailure ? 'compact' : 'section'} title={widespreadFailure ? "Dashboard data is temporarily unavailable" : "Some dashboard statistics are unavailable"} description="Some information couldn't be loaded. Please try again." onRetry={retryFailed} retrying={retrying} /></div>
      <div className="staff-dashboard-kpis mb-4">
        <KpiCard decorativeWatermark kind="student" title="Active Students" value={dashboard?.students.data ?? '—'} />
        <KpiCard decorativeWatermark kind="outstanding" title="Outstanding Tuition" currency="VND" value={totalOutstanding ?? null} />
        <KpiCard decorativeWatermark kind="approval" title="Pending Approval Requests" value={dashboard?.requests.data == null ? '—' : pendingRequests.length} />
        <KpiCard decorativeWatermark kind="feedback" title="Pending Feedback &amp; Requests" value={dashboard?.incomingPending.data ?? '—'} />
      </div>

      </section>
      {/* Today's Schedule and Latest Notifications */}
      <div className="staff-dashboard-panels mb-4">
        {/* Today's Schedule */}
        <div className="staff-schedule-panel">
          <div className="card dashboard-card h-100 border-0">
            <div className="dashboard-card-header d-flex justify-content-between align-items-center">
              <div>
                <h5 className="mb-0"><i className="bi bi-calendar-week staff-panel-icon" aria-hidden="true" />Today's Schedule &amp; Teaching Sessions</h5>
                <small className="text-muted">Sessions today; teachers according to class assignment</small>
              </div>
              <Link to="/admin-staff/teaching-monitoring" className="dashboard-view-link academy-dashboard-link">
                Detailed Monitoring
                <i className="bi bi-arrow-right" aria-hidden="true" />
              </Link>
            </div>
            <div className="dashboard-card-body p-0">
              <div className="schedule-list">
                {dashboard?.schedule.error ? <DataState size={widespreadFailure ? 'compact' : 'section'} error context="schedule" message={dashboard.schedule.error} onRetry={() => retryFailed(['schedule'])} retrying={retrying} /> : schedules.length > 0 ? (
                  schedules.slice(0, 4).map((s) => (
                    <div key={s.sessionId} className="schedule-item">
                      <div className="schedule-time">
                        <strong>{s.startTime ? s.startTime.substring(0, 5) : "—"}</strong>
                        <span>{s.endTime ? s.endTime.substring(0, 5) : "—"}</span>
                      </div>
                      <div className="schedule-line" />
                      <div className="schedule-info">
                        <h6>{s.className || `Class #${s.classId}`}</h6>
                        <div className="schedule-meta">
                          <span>
                            <i className="bi bi-person me-1" />
                            {s.teacherNames || "No assigned teacher"}
                          </span>
                          <span>
                            <i className="bi bi-geo-alt me-1" />
                            {s.room || "No room assigned"}
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={getSessionStatus(s, now)} />
                    </div>
                  ))
                ) : (
                  <div className={`staff-schedule-empty p-4 text-center ${dashboard?.schedule.error ? "text-danger" : "text-muted"}`}
                    role={dashboard?.schedule.error ? "alert" : "status"}>
                    <i className="bi bi-calendar2-check" aria-hidden="true" />
                    {sectionText(dashboard?.schedule, "No sessions scheduled for today.")}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="staff-notifications-panel"><DashboardNotificationsCard viewAllInHeader compactErrors={widespreadFailure} /></div>
      </div>

      {/* Recent Approval Requests */}
      <div className="card user-list-card staff-requests-panel border-0 mb-4">
        <div className="staff-requests-heading d-flex align-items-center justify-content-between px-3 py-3 border-bottom">
          <div>
            <h5 className="mb-1 fw-bold"><i className="bi bi-send staff-panel-icon" aria-hidden="true" />Recent Requests Sent to Center Manager</h5>
            <small className="text-muted">Approval requests submitted by Admin Staff</small>
          </div>
          <Link to="/admin-staff/approval-requests" className="dashboard-view-link academy-dashboard-link">
            View all requests
            <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
        <div className="table-responsive">
          <table className="table user-table align-middle mb-0">
            <thead>
              <tr>
                <th>No.</th>
                <th>Request Type</th>
                <th>Title / Subject</th>
                <th>Submitted Date</th>
                <th>Priority</th>
                <th>Status</th>
                <th className="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {dashboard?.requests.error ? <tr><td colSpan={7}><DataState size={widespreadFailure ? 'compact' : 'section'} error context="approvals" message={dashboard.requests.error} onRetry={() => retryFailed(['requests','incomingPending'])} retrying={retrying} /></td></tr> : recentRequests.length > 0 ? (
                recentRequests.map((req, idx) => {
                  const reqDate = formatDate(req.createdAt);
                  const displayType = formatRequestType(req.requestType);
                  const targetLabel = req.studentName
                    ? `Student: ${req.studentName}`
                    : req.className
                      ? `Class: ${req.className}`
                      : null;
                  return (
                    <tr key={req.requestId || idx}>
                      <td>{idx + 1}</td>
                      <td>
                        <span className="badge bg-secondary-subtle text-secondary-emphasis">
                          {displayType}
                        </span>
                      </td>
                      <td>
                        <div className="fw-semibold text-dark">
                          {req.title || displayType}
                        </div>
                        {targetLabel && (
                          <small className="text-muted d-block">
                            <i className="bi bi-person me-1" />
                            {targetLabel}
                          </small>
                        )}
                      </td>
                      <td>{reqDate}</td>
                      <td>
                        <StatusBadge status={req.priority || "Medium"} />
                      </td>
                      <td>
                        <DotStatusBadge status={getRequestStatus(req)} />
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                          onClick={() => setSelectedRequest(req)}
                        >
                          <i className="bi bi-eye" /> Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className={`text-center py-3 ${dashboard?.requests.error ? "text-danger" : "text-muted"}`}
                    role={dashboard?.requests.error ? "alert" : "status"}>
                    {sectionText(dashboard?.requests, "No requests submitted yet.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details modal of the selected request */}
      {dashboard && selectedRequest && (() => {
        const reviewerInfo = getReviewerDisplayInfo(selectedRequest);
        const reqCode = selectedRequest.requestCode || `#${selectedRequest.requestId}`;
        const displayType = formatRequestType(selectedRequest.requestType);
        const content = getRequestContent(selectedRequest);
        const normalizedStatus = (selectedRequest.status || "").trim().toLowerCase();

        return (
          <div className="modal fade show d-block" tabIndex={-1} style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
            <div className="modal-dialog modal-dialog-centered modal-lg">
              <ModalSurface className="modal-content shadow-lg border-0">
                <div className="modal-header bg-light border-bottom"><ModalIcon name="file" />
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-primary fs-6 font-monospace">
                      {reqCode}
                    </span>
                    <h5 className="modal-title fw-bold mb-0 text-dark">
                      Approval Request Details
                    </h5>
                  </div>
                  <button type="button" className="btn-close" onClick={() => setSelectedRequest(null)} />
                </div>
                <div className="modal-body p-4">
                  {/* Title and top meta */}
                  <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3 pb-3 border-bottom">
                    <div>
                      <h5 className="fw-bold text-dark mb-1">
                        {selectedRequest.title || displayType}
                      </h5>
                      <div className="d-flex flex-wrap align-items-center gap-3 text-muted small mt-2">
                        <span>
                          <i className="bi bi-tag-fill me-1 text-primary" />
                          Request Type: <strong>{displayType}</strong>
                        </span>
                        <span>
                          <i className="bi bi-clock me-1 text-secondary" />
                          Submitted Date: <strong>{formatDateTime(selectedRequest.createdAt)}</strong>
                        </span>
                        <span>
                          <i className="bi bi-person me-1 text-secondary" />
                          Requester: <strong>{selectedRequest.requesterName || currentUser?.fullName || "Admin Staff"}</strong>
                        </span>
                      </div>
                    </div>
                    <div className="d-flex flex-column align-items-end gap-1">
                      <DotStatusBadge status={getRequestStatus(selectedRequest)} />
                      <StatusBadge status={selectedRequest.priority || "Medium"} />
                    </div>
                  </div>

                  {/* 2-column details info */}
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <div className="p-3 bg-light rounded-3 h-100 border">
                        <small className="text-muted d-block mb-1 fw-semibold">
                          <i className="bi bi-person-badge me-1" /> Student / Related Subject
                        </small>
                        <div className="fw-bold text-dark fs-6">
                          {selectedRequest.studentName || "Not associated with a specific student"}
                        </div>
                        {selectedRequest.className && (
                          <div className="small text-muted mt-1">
                            Class: <strong>{selectedRequest.className}</strong>
                          </div>
                        )}
                        {selectedRequest.invoiceId && (
                          <div className="small text-muted mt-1">
                            Reference Invoice: <strong>#{selectedRequest.invoiceId}</strong>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="p-3 bg-light rounded-3 h-100 border">
                        <small className="text-muted d-block mb-1 fw-semibold">
                          <i className="bi bi-shield-check me-1" /> Approver (Center Manager)
                        </small>
                        <div className="fw-bold text-dark fs-6">
                          {reviewerInfo.reviewerText}
                        </div>
                        <div className="small text-muted mt-1">
                          Response Time: <strong>{reviewerInfo.reviewedAtText}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Content / Reason */}
                  <div className="mb-3">
                    <label className="text-muted small fw-semibold d-block mb-1">
                      <i className="bi bi-card-text me-1" /> Details &amp; Justification:
                    </label>
                    <div className="p-3 bg-light rounded border text-secondary" style={{ whiteSpace: "pre-line", minHeight: "70px" }}>
                      {content}
                    </div>
                  </div>

                  {/* Review Notes from Center Manager */}
                  {reviewerInfo.reviewNotes ? (
                    <div className="mb-3">
                      <label className="text-muted small fw-semibold d-block mb-1">
                        <i className="bi bi-chat-left-quote-fill text-warning me-1" /> Feedback from Center Manager:
                      </label>
                      <div
                        className="p-3 bg-warning-subtle text-dark rounded border border-warning"
                        style={{ whiteSpace: "pre-line" }}
                      >
                        {reviewerInfo.reviewNotes}
                      </div>
                    </div>
                  ) : reviewerInfo.isReviewed ? (
                    <div className="mb-3">
                      <div className="p-2 bg-light text-muted small rounded border text-center">
                        <i className="bi bi-info-circle me-1" />
                        The Center Manager has {normalizedStatus === "approved" ? "approved" : "rejected"} this request without additional notes.
                      </div>
                    </div>
                  ) : null}
                </div>
                <div className="modal-footer bg-light d-flex justify-content-between">
                  <Link
                    to="/admin-staff/approval-requests"
                    className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
                    onClick={() => setSelectedRequest(null)}
                  >
                    <i className="bi bi-box-arrow-up-right" /> Open request management
                  </Link>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedRequest(null)}>
                    Close
                  </button>
                </div>
              </ModalSurface>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
