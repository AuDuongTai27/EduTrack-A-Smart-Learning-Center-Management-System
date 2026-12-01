import { classifyDataError } from '../../Common/dataStateModel';
import { DataState } from '../../Common/DataState';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ScheduleRole } from '../../../../BLL/models/ScheduleSession';
import { addScheduleDays, buildSemesterWeeks, displayScheduleDate, mondayOf, vietnamClock } from '../../../../BLL/services/scheduleViewService';
import { useAutoDismiss } from '../../../hooks/useAutoDismiss';
import { useScheduleReadModel } from './useScheduleReadModel';
import { ScheduleCalendar } from './ScheduleCalendar';
import { ScheduleList } from './ScheduleList';
import { ScheduleSessionDetail } from './ScheduleSessionDetail';
import { ManageSessionsModal } from './ManageSessionsModal';
import ScheduleListToolbar from '../../teacher/Teacher/schedule/ScheduleListToolbar';
import '../../../../assets/css/schedule-calendar.css';
import './schedule.css';

export function ScheduleWorkspace({
  role = 'student',
  userId,
  lockedClassId,
  className,
  classStartDate,
  classEndDate,
  defaultRoom,
  onSessionMutated,
  renderHeader,
  failureSize = 'page',
}: {
  role?: ScheduleRole;
  userId?: number;
  lockedClassId?: number;
  className?: string;
  classStartDate?: string;
  classEndDate?: string | null;
  defaultRoom?: string | null;
  onSessionMutated?: () => void;
  renderHeader?: (actions: ReactNode) => ReactNode;
  failureSize?: 'page' | 'section';
}) {
  const model = useScheduleReadModel(role, userId, lockedClassId);
  const refreshSchedule = model.retry;
  useEffect(() => {
    const refresh = () => refreshSchedule();
    window.addEventListener('edutrack:schedule-applied', refresh);
    return () => window.removeEventListener('edutrack:schedule-applied', refresh);
  }, [refreshSchedule]);
  const [expanded, setExpanded] = useState(false);
  const [manageSessionsOpen, setManageSessionsOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const clearNotice = useCallback(() => setNotice(null), []);
  useAutoDismiss(notice, clearNotice, 5000);

  const todayDate = vietnamClock(model.now).date;
  const currentMonday = mondayOf(todayDate);
  const lockedClassSummary = useMemo(
    () => (lockedClassId ? model.classes.find((c) => c.classId === lockedClassId) : undefined),
    [lockedClassId, model.classes],
  );
  const effectiveStartDate = classStartDate || lockedClassSummary?.startDate || todayDate;
  const effectiveEndDate = classEndDate !== undefined ? classEndDate : (lockedClassSummary?.endDate ?? null);
  const effectiveClassName = className || lockedClassSummary?.className;

  const weeks = useMemo(() => {
    if (!model.classesLoaded || model.classes.length === 0) {
      return [{
        monday: model.monday,
        weekNumber: 1,
        label: `[Week 1] ${displayScheduleDate(model.monday)} - ${displayScheduleDate(addScheduleDays(model.monday, 6))}`,
      }];
    }
    return buildSemesterWeeks(model.classes, model.filters.classId, todayDate);
  }, [model.classesLoaded, model.classes, model.monday, model.filters.classId, todayDate]);

  const classOptions = useMemo<[string, string][]>(() => {
    if (model.classesLoaded) {
      return [...model.classes]
        .sort((a, b) => a.className.localeCompare(b.className, 'vi', {numeric: true}))
        .map((c) => [String(c.classId), c.className]);
    }
    const pairs = model.sessions.map((s) => [String(s.classId), s.className] as [string, string]);
    return Array.from(new Map(pairs)).sort((a, b) => a[1].localeCompare(b[1], 'vi', {numeric: true}));
  }, [model.classesLoaded, model.classes, model.sessions]);

  const displayedSessions = model.filtered;

  function handleClassFilter(key: keyof typeof model.filters, value: string) {
    model.updateFilter(key, value);
    if (key === 'classId' && model.classesLoaded) {
      const nextWeeks = buildSemesterWeeks(model.classes, value, todayDate);
      if (nextWeeks.length > 0 && !nextWeeks.some((w) => w.monday === model.monday)) {
        if (nextWeeks.some((w) => w.monday === currentMonday)) {
          model.navigate(currentMonday);
        } else {
          model.navigate(nextWeeks[0].monday);
        }
      }
    }
  }

  const isCurrentWeek = model.monday === currentMonday;

  function handleToday() {
    if (isCurrentWeek) return;
    model.navigate(currentMonday);
  }

  const weekControls = (
    <div className="week-navigator-controls d-flex align-items-center flex-wrap gap-2">
      <button
        type="button"
        className={`btn-week-today ${isCurrentWeek ? 'is-current' : ''}`}
        id="btnWeekToday"
        onClick={handleToday}
        disabled={isCurrentWeek}
        title={isCurrentWeek ? 'Currently viewing this week' : 'Jump to current week'}
      >
        Today
      </button>
      <select
        id="scheduleWeekSelect"
        aria-label="Select week"
        className="form-select form-select-sm schedule-week-select"
        value={weeks.some((w) => w.monday === model.monday) ? model.monday : ''}
        disabled={weeks.length === 0}
        onChange={(e) => {
          if (e.target.value) model.navigate(e.target.value);
        }}
      >
        {weeks.length === 0 ? (
          <option value="">No weeks available</option>
        ) : (
          weeks.map((w) => (
            <option key={w.monday} value={w.monday}>
              {w.label}
            </option>
          ))
        )}
      </select>
    </div>
  );
  const toolbar = (
    <ScheduleListToolbar
      filters={model.filters}
      classOptions={classOptions}
      classesAvailable={model.classesLoaded}
      classesLoading={model.classesLoading}
      onFilter={handleClassFilter}
      onClear={model.clear}
      expanded={expanded}
    >
      {weekControls}
    </ScheduleListToolbar>
  );
  const compatibleFailures = classifyDataError(model.error) === classifyDataError(model.classesError);
  if (model.error && model.classesError && failureSize === 'page') return <div className="et-schedule-blocked">
    {renderHeader?.(null)}
    {!compatibleFailures && <DataState size="compact" error title="Class information unavailable" message={model.classesError} onRetry={model.retryClasses} />}
    <DataState context="schedule" size="page" error message={model.error} onRetry={compatibleFailures ? model.retryFailed : model.retryWeek} retrying={model.loading || model.classesLoading} />
  </div>;
  return <>
    {renderHeader?.(null)}
    <section className="et-schedule schedule-official" aria-label="Official session schedule">
      {['center-manager', 'admin-staff'].includes(role) && lockedClassId && (
        <div className="d-flex flex-wrap gap-2 mb-3">
          <button
            type="button"
            className="btn btn-primary d-inline-flex align-items-center gap-1 shadow-sm"
            onClick={() => setManageSessionsOpen(true)}
          >
            <i className="bi bi-calendar-plus" />
            Manage Sessions
          </button>
        </div>
      )}

      {notice && (
        <div className="alert alert-success alert-dismissible mb-3" role="status">
          {notice}
          <button type="button" className="btn-close" aria-label="Close notification" onClick={clearNotice} />
        </div>
      )}

      {manageSessionsOpen && ['center-manager', 'admin-staff'].includes(role) && lockedClassId && (
        <ManageSessionsModal
          classId={lockedClassId}
          className={effectiveClassName}
          startDate={effectiveStartDate}
          endDate={effectiveEndDate}
          defaultRoom={defaultRoom}
          onClose={() => setManageSessionsOpen(false)}
          onCreated={(message, navigateDate) => {
            setManageSessionsOpen(false);
            setNotice(message);
            if (navigateDate) model.navigate(mondayOf(navigateDate));
            model.retry();
            onSessionMutated?.();
          }}
        />
      )}
      <div className="d-flex align-items-center justify-content-between p-3 bg-white rounded-4 border shadow-sm et-schedule-summary">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-3 py-2 rounded-pill fw-semibold">
            <i className="bi bi-calendar-week me-1" />Weekly Schedule</span>
        </div>
        <div className="d-flex align-items-center gap-2">
          <div className="btn-group btn-group-sm" role="group" aria-label="View mode">
            <button type="button" className={'btn ' + (model.view === 'calendar' ? 'btn-primary' : 'btn-outline-secondary')}
              aria-pressed={model.view === 'calendar'} onClick={() => model.setView('calendar')} title="Calendar" aria-label="Calendar">
              <i className="bi bi-calendar3" /><span className="visually-hidden">Calendar</span></button>
            <button type="button" className={'btn ' + (model.view === 'list' ? 'btn-primary' : 'btn-outline-secondary')}
              aria-pressed={model.view === 'list'} onClick={() => model.setView('list')} title="List" aria-label="List">
              <i className="bi bi-list-ul" /><span className="visually-hidden">List</span></button>
          </div>
          <button type="button" className="btn btn-sm btn-outline-secondary et-schedule-filter-toggle" aria-controls="et-schedule-filters"
            aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>Filters{Object.values(model.filters).some(Boolean) ? ' •' : ''}</button>
        </div>
      </div>
      {model.classesError && <DataState size="compact" error message={model.classesError} title="Class information unavailable" description="The class filter couldn't be loaded. Other schedule controls remain available." onRetry={model.retryClasses} retrying={model.classesLoading} />}
      <div className="schedule-body-card">{toolbar}
        {model.loading && !model.error ? <div className="p-5 text-center bg-white rounded-4 border shadow-sm my-3 et-schedule-state" role="status">
          <div className="spinner-border text-primary mx-auto mb-2" role="status" /><p className="text-muted mb-0">Loading schedule…</p></div> :
          model.error ? <DataState context="schedule" size="section" error message={model.error} onRetry={model.retryWeek} retrying={model.loading} /> : displayedSessions.length === 0 ? <DataState size="section" title={model.sessions.length ? "No sessions match these filters" : "No sessions scheduled this week"} description="Use the week navigation to view another week." /> : <>
          {model.view === 'calendar' ? <ScheduleCalendar sessions={displayedSessions} monday={model.monday} now={model.now} onOpen={model.open}
            partner={role === 'teacher' ? 'ta' : 'teacher'} /> :
            <ScheduleList sessions={displayedSessions} now={model.now} role={role}
              page={model.page} pageSize={model.pageSize} onPage={model.setPage} onOpen={model.open} />}
        </>}
      </div>
      {model.selected && (
        <ScheduleSessionDetail
          session={model.selected}
          now={model.now}
          role={role}
          onClose={model.close}
          onMutated={(targetDate) => {
            model.close();
            if (targetDate) model.navigate(mondayOf(targetDate));
            model.retry();
            onSessionMutated?.();
          }}
        />
      )}
    </section>
  </>;
}
