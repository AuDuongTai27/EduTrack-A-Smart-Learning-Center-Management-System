import { DataState } from '../../../components/Common/DataState';
import { dashboardUnavailable, dashboardFailureMessage, countFailureImpacts } from '../../../components/Common/dataStateModel';
import { ReadFailureNotice } from '../../../components/Common/ReadFailureNotice';
import { useReadQuery } from '../../../hooks/useReadQuery';
import { useNotificationInbox } from '../../../hooks/useNotificationInbox';
import '../../../../assets/css/management-dashboard-kpis.css';
import welcomeIllustration from '../../../../assets/illustrations/manager-welcome.svg';
import feedbackDAL from '../../../../DAL/feedbackDAL';
import { getManagerPendingRequests } from '../../../../BLL/services/centerManagerDashboardService';
import PendingApprovalRequestsCard, { type PendingRequestsState } from '../../../components/admin/CenterManager/PendingApprovalRequestsCard';
import { DashboardNotificationsCard } from '../../../components/shared/notifications/NotificationQuickViews';
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../../../components/Common/PageHeader";
import KpiCard from "../../../components/admin/ManagementDashboardKpi";
import userDAL from "../../../../DAL/userDAL";
import classDAL from "../../../../DAL/classDAL";
import type { UserDto } from "../../../../BLL/models/UserDto";
import { useCenterSettings } from "../../../../contexts/CenterSettingsContext";
import AddStudentModal from '../../../components/management/AddStudentModal';
import { useTuitionData } from "../../../hooks/useTuitionData";
import { calculateTuitionMetrics } from "../../../../BLL/services/tuitionMetricsService";
import {useSelectedUser} from '../../../hooks/useSelectedUser';

export default function CenterManagerDashboardPage() {
  const { centerName } = useCenterSettings();
  const { user, permission, loading: identityLoading, error: identityError, reload: retryIdentity } = useSelectedUser();
  const manager = permission?.includes("center_manager") ? user : undefined;
  const managerId = manager?.userId;
  const userQuery = useReadQuery(async () => { const result = await userDAL.getAllUsers(); if (!Array.isArray(result.data)) throw new Error('Invalid user list.'); return result.data; });
  const classQuery = useReadQuery(async () => (await classDAL.getAllClasses()).data);
  const users = userQuery.data ?? [];
  const classes = classQuery.data ?? [];
  const setUsers = (next: UserDto[] | ((previous: UserDto[]) => UserDto[])) => userQuery.setData(previous => typeof next === 'function' ? next(previous ?? []) : next);
  const usersReady = userQuery.data != null && !userQuery.error;
  const classesReady = classQuery.data != null && !classQuery.error;
  const finance = useTuitionData();
  const { rows: tuitions, payments, now, balanceReady, monthlyCollected, monthlyError } = finance;
  const approvals = useReadQuery(async () => {
    const result = await feedbackDAL.getAllRequests();
    if (!Array.isArray(result.data)) throw new Error('Approval Requests API returned invalid data.');
    return getManagerPendingRequests(result.data, managerId!);
  }, String(managerId ?? ''), !!managerId);
  const pendingState: PendingRequestsState = !manager
    ? { requests: [], loading: identityLoading, error: identityLoading ? null : identityError || 'Select a Center Manager account to load approval requests.' }
    : { requests: approvals.data ?? [], loading: approvals.loading, error: approvals.error };
  const retryApprovals = managerId ? approvals.reload : retryIdentity;
  const notifications = useNotificationInbox();
  const statisticsFailures = [{key:'users',error:userQuery.error},{key:'classes',error:classQuery.error},
    {key:'invoices',error:finance.invoices.error},{key:'payments',error:payments.error},{key:'collection',error:monthlyError}];
  const failures = [...statisticsFailures,{key:'approvals',error:approvals.error},{key:'notifications',error:notifications.error}];
  const widespreadFailure = countFailureImpacts(failures.map(item => ({...item,impact:['invoices','payments','collection'].includes(item.key)?'finance':item.key}))) > 1;
  const retryDashboard = (only?: string[]) => Promise.all([
    ...Object.entries({users:userQuery,classes:classQuery,approvals}).filter(([key, query]) => query.error && (!only || only.includes(key))).map(([, query]) => query.reload()),
    ...(finance.invoices.error || payments.error ? [finance.retryFailed(only)] : []),
    ...(monthlyError && !payments.error && (!only || only.includes('collection')) ? [finance.reloadPayments()] : []),
    ...(notifications.error && (!only || only.includes('notifications')) ? [notifications.store.refresh()] : []),
    ...(!managerId && pendingState.error && (!only || only.includes('approvals')) ? [retryIdentity()] : []),
  ]);

  const primaryResources = [
    { available: usersReady, error: userQuery.error },
    { available: classesReady, error: classQuery.error },
    { available: monthlyCollected !== null, error: payments.error || monthlyError },
    { available: balanceReady, error: finance.invoices.error || payments.error },
    { available: approvals.data !== null && !pendingState.error, error: pendingState.error },
  ];
  const blocked = dashboardUnavailable(primaryResources);

  // Quick Action Modal states
  const [showQuickStudentModal, setShowQuickStudentModal] =
    useState<boolean>(false);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);

  // All figures below are calculated from real API records, without fabricated defaults.
  const metrics = useMemo(() => {
    const studentCount = users.filter(
      (u) => u.roles?.some((r) => r.toLowerCase() === "student") && u.status?.toLowerCase() === "active",
    ).length;
    const staffCount = users.filter(
      (u) => u.roles?.some((r) =>
        ["teacher", "teaching_assistant", "admin_staff"].includes(r.toLowerCase()),
      ) && u.status?.toLowerCase() === "active",
    ).length;
    const activeClassesCount = classes.filter((c) => c.status?.toLowerCase() === "active").length;

    return {
      studentCount,
      staffCount,
      activeClassesCount,
      totalClasses: classes.length,
      totalStudents: users.filter((u) => u.roles?.some((r) => r.toLowerCase() === "student")).length,
    };
  }, [users, classes]);
  const tuitionMetrics = useMemo(() => balanceReady ? calculateTuitionMetrics(tuitions, payments.data!, now) : null, [tuitions, payments.data, balanceReady, now]);

  if (blocked) return <>
    <PageHeader title="Center Manager Dashboard" breadcrumbItems={[
      { label: 'Center Manager', path: '/center-manager' }, { label: 'Dashboard' },
    ]} />
    <DataState context="dashboard" size="page" error
      message={dashboardFailureMessage(primaryResources.map(resource => resource.error))}
      onRetry={() => retryDashboard()} />
  </>;

  return (
    <div className="cm-dashboard">
      {/* Breadcrumb and Quick Access */}
      <PageHeader
        title="Center Manager Dashboard"
        breadcrumbItems={[
          { label: "Center Manager", path: "/center-manager" },
          { label: "Dashboard" },
        ]}
      />


      {/* Success Notification Alert */}
      {actionSuccessMsg && (
        <div
          className="alert alert-success alert-dismissible fade show d-flex align-items-center mb-4 shadow-sm"
          role="alert"
        >
          <i className="bi bi-check-circle-fill fs-5 me-2" />
          <div>{actionSuccessMsg}</div>
          <button
            type="button"
            className="btn-close"
            onClick={() => setActionSuccessMsg(null)}
            aria-label="Close"
          />
        </div>
      )}

      {/* Welcome */}
      <div className="card dashboard-welcome mb-4 border-0 shadow-sm">
        <div className="card-body d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div className="cm-welcome-copy">
            <h4 className="mb-1 text-white fw-bold">
              Welcome back, {manager ? manager.fullName : "Center Manager"}
            </h4>
            <div className="cm-welcome-summary">
            <p className="text-white-50">
              {centerName || "Center"} - Daily summary activity report.
            </p>
            </div>
            <div className="d-flex my-xl-auto right-content align-items-center flex-wrap gap-2">
              <div className="mb-2">
                <button
                  type="button"
                  className="btn btn-light d-flex align-items-center shadow-sm"
                  onClick={() => setShowQuickStudentModal(true)}
                >
                  <i className="bi bi-plus-square me-2" />
                  Add Student
                </button>
              </div>
              <div className="mb-2">
                <Link
                  to="/center-manager/tuition"
                  className="btn btn-outline-light d-flex align-items-center shadow-sm"
                >
                  <i className="bi bi-cash-stack me-2" />
                  Tuition Details
                </Link>
              </div>
            </div>
          </div>
          <div className="welcome-date text-white rounded-pill">
            <i className="bi bi-calendar3 me-2" aria-hidden="true" />
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>
          <div className="cm-welcome-aside">
          <img className="cm-welcome-illustration" src={welcomeIllustration} alt="" aria-hidden="true" />
          </div>
        </div>
      </div>

      <section aria-label="Dashboard statistics">
      <div data-dashboard-notice>
        <ReadFailureNotice failures={widespreadFailure ? failures : statisticsFailures} size={widespreadFailure ? 'compact' : 'section'} title={widespreadFailure ? "Dashboard data is temporarily unavailable" : "Some dashboard statistics are unavailable"} description="Some information couldn't be loaded. Please try again." onRetry={retryDashboard} retrying={userQuery.loading || classQuery.loading || finance.invoices.loading || payments.loading || approvals.loading || notifications.loading} />
      </div>
      {/* Dashboard KPI Cards */}
      <div className="dashboard-kpis cm-dashboard-kpis mb-4">
        {/* Active Students */}
        <KpiCard
          kind="student"
          decorativeWatermark
          title="Active Students"
          value={usersReady ? metrics.studentCount : "—"}
        />

        {/* Active Classes */}
        <KpiCard
          kind="class"
          decorativeWatermark
          title="Active Classes"
          value={classesReady ? metrics.activeClassesCount : "—"}
        />

        {/* Active Staff */}
        <KpiCard
          kind="staff"
          decorativeWatermark
          title="Active Staff"
          value={usersReady ? metrics.staffCount : "—"}
        />

        {/* Monthly Tuition Collected */}
        <KpiCard
          kind="collected"
          decorativeWatermark
          title="Monthly Tuition Collected"
          currency="VND"
          value={monthlyCollected}
        />

        {/* Overdue Tuition */}
        <KpiCard
          kind="overdue"
          decorativeWatermark
          title="Overdue Tuition"
          currency="VND"

          value={tuitionMetrics?.overdueAmount ?? null}
        />
        <KpiCard kind="approval" decorativeWatermark title="Pending Approval Requests"
          value={pendingState.error ? '—' : pendingState.loading ? 'Loading…' : pendingState.requests.length} />
      </div>

      </section>
      <div className="cm-dashboard-panels mb-4">
        <PendingApprovalRequestsCard {...pendingState} retry={retryApprovals} compactErrors={widespreadFailure} />
        <DashboardNotificationsCard viewAllInHeader compactErrors={widespreadFailure} />
      </div>

      <AddStudentModal open={showQuickStudentModal} onClose={() => setShowQuickStudentModal(false)}
        onSaved={(student, recovered) => {
          if (userQuery.data != null) setUsers(previous => [student, ...previous.filter(user => user.userId !== student.userId)]);
          setActionSuccessMsg(recovered ? `Loaded saved student "${student.fullName}".` : `Created student profile "${student.fullName}" successfully!`);
          void Promise.all([userQuery.reload(), classQuery.reload()]);
        }} />
    </div>
  );
}
