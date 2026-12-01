import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import DateInput from '../../Common/DateInput';
import ModalIcon from '../../Common/ModalIcon';
import ModalSurface from '../../Common/ModalSurface';
import TimeInput24h from '../../Common/TimeInput24h';
import type { RecurringScheduleCreateResult } from '../../../../BLL/models/ScheduleManagement';
import {
  WEEKDAYS,
  buildClassRecurringWeeks,
  displayScheduleDate,
  plannedDateInWeek,
  vietnamClock,
} from '../../../../BLL/services/scheduleViewService';
import { scheduleManagementDAL } from '../../../../DAL/scheduleManagementDAL';

export interface ManageSessionsModalProps {
  classId: number;
  className?: string;
  startDate: string;
  endDate?: string | null;
  defaultRoom?: string | null;
  onClose: () => void;
  onCreated: (noticeMessage: string, navigateDate?: string) => void;
}

type ModalTab = 'single' | 'recurring';

export function ManageSessionsModal({
  classId,
  className,
  startDate,
  endDate,
  defaultRoom,
  onClose,
  onCreated,
}: ManageSessionsModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('single');
  const todayVietnam = vietnamClock().date;
  const classStartDay = startDate.slice(0, 10);
  const classEndDay = endDate ? endDate.slice(0, 10) : '';

  // Tab 1: Single / Makeup Session state
  const [singleDate, setSingleDate] = useState(() => {
    if (todayVietnam < classStartDay) return classStartDay;
    if (classEndDay && todayVietnam > classEndDay) return classEndDay;
    return todayVietnam;
  });
  const [singleBadDate, setSingleBadDate] = useState(false);
  const [singleStart, setSingleStart] = useState('18:00');
  const [singleEnd, setSingleEnd] = useState('20:00');
  const [singleRoom, setSingleRoom] = useState(() => defaultRoom ?? '');
  const [singleBusy, setSingleBusy] = useState(false);
  const [singleError, setSingleError] = useState('');

  // Tab 2: Recurring Schedule state (one weekday at a time)
  const [dayOfWeek, setDayOfWeek] = useState<string>('Monday');
  const [recStart, setRecStart] = useState('18:00');
  const [recEnd, setRecEnd] = useState('20:00');
  const [recRoom, setRecRoom] = useState(() => defaultRoom ?? '');
  const [selectedWeeks, setSelectedWeeks] = useState<string[]>([]);
  const [weeksOpen, setWeeksOpen] = useState(false);
  const [recBusy, setRecBusy] = useState(false);
  const [recError, setRecError] = useState('');
  const [conflictResult, setConflictResult] = useState<RecurringScheduleCreateResult | null>(null);

  const weeksDropdownRef = useRef<HTMLDivElement>(null);

  const recurringWeeks = useMemo(
    () => buildClassRecurringWeeks(startDate, endDate, todayVietnam),
    [startDate, endDate, todayVietnam],
  );

  const weekEntries = useMemo(() => {
    return recurringWeeks.map((week) => {
      const plannedDate = plannedDateInWeek(week.monday, dayOfWeek);
      const inRange = plannedDate >= week.rangeStart && plannedDate <= week.rangeEnd;
      return { week, plannedDate, inRange };
    });
  }, [recurringWeeks, dayOfWeek]);

  const selectableWeekMondays = useMemo(
    () => weekEntries.filter((w) => w.inRange).map((w) => w.week.monday),
    [weekEntries],
  );

  useEffect(() => {
    setSelectedWeeks((prev) => prev.filter((m) => selectableWeekMondays.includes(m)));
  }, [selectableWeekMondays]);

  useEffect(() => {
    if (!weeksOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (!weeksDropdownRef.current?.contains(event.target as Node)) {
        setWeeksOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setWeeksOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [weeksOpen]);

  const allSelectableChecked =
    selectableWeekMondays.length > 0 &&
    selectableWeekMondays.every((m) => selectedWeeks.includes(m));

  const toggleSelectAll = () => {
    if (allSelectableChecked) {
      setSelectedWeeks([]);
    } else {
      setSelectedWeeks(selectableWeekMondays);
    }
  };

  const toggleWeek = (monday: string) => {
    setSelectedWeeks((prev) =>
      prev.includes(monday) ? prev.filter((m) => m !== monday) : [...prev, monday],
    );
  };

  const weeksSummaryLabel = useMemo(() => {
    if (selectableWeekMondays.length === 0) return 'No valid weeks available';
    if (selectedWeeks.length === 0) return 'Select study weeks...';
    if (allSelectableChecked) return `All ${selectableWeekMondays.length} weeks selected`;
    return `${selectedWeeks.length} ${selectedWeeks.length === 1 ? 'week' : 'weeks'} selected`;
  }, [selectableWeekMondays.length, selectedWeeks.length, allSelectableChecked]);

  async function handleSubmitSingle(event: FormEvent) {
    event.preventDefault();
    if (singleBusy) return;
    const dateEl = event.currentTarget.querySelector<HTMLInputElement>('#singleSessionDate');
    const isBadDate = singleBadDate || Boolean(dateEl?.validity.badInput);
    if (isBadDate) {
      setSingleError('Invalid calendar date. Please check the day, month, and leap year.');
      return;
    }
    if (!singleDate || !singleStart || !singleEnd || singleStart >= singleEnd) {
      setSingleError('Please select a valid date and ensure the start time is before the end time.');
      return;
    }
    if (singleDate < classStartDay || (classEndDay && singleDate > classEndDay)) {
      const rangeMsg = classEndDay
        ? `${displayScheduleDate(classStartDay)} to ${displayScheduleDate(classEndDay)}`
        : `from ${displayScheduleDate(classStartDay)} onwards`;
      setSingleError(`Session date must be within the class duration (${rangeMsg}).`);
      return;
    }
    if (singleRoom.trim().length > 50) {
      setSingleError('Room must be at most 50 characters.');
      return;
    }

    setSingleBusy(true);
    setSingleError('');
    try {
      const created = await scheduleManagementDAL.createSessionDirect({
        classId,
        sessionDate: singleDate,
        startTime: singleStart,
        endTime: singleEnd,
        room: singleRoom.trim() || null,
      });
      onCreated(
        `Added session on ${displayScheduleDate(created.sessionDate)} (${created.startTime.slice(0, 5)}–${created.endTime.slice(0, 5)}).`,
        created.sessionDate,
      );
    } catch (err) {
      setSingleError(err instanceof Error ? err.message : 'Unable to create session.');
    } finally {
      setSingleBusy(false);
    }
  }

  async function submitRecurring(skipConflicts: boolean) {
    if (recBusy) return;
    if (!recStart || !recEnd || recStart >= recEnd) {
      setRecError('Start time must be before end time.');
      return;
    }
    if (recRoom.trim().length > 50) {
      setRecError('Room must be at most 50 characters.');
      return;
    }
    if (selectedWeeks.length === 0) {
      setRecError('Please select at least one study week.');
      return;
    }

    setRecBusy(true);
    setRecError('');
    try {
      const result = await scheduleManagementDAL.createRecurringSchedule({
        classId,
        dayOfWeek,
        startTime: recStart,
        endTime: recEnd,
        room: recRoom.trim() || null,
        weekMondays: selectedWeeks,
        skipConflicts,
      });

      if (result.requiresConfirmation && !skipConflicts) {
        setConflictResult(result);
        return;
      }

      const firstValidMonday = selectedWeeks
        .filter((m) => !result.conflicts.some((c) => c.weekMonday === m))
        .sort()[0];
      const skipNote = result.skippedCount > 0 ? ` (${result.skippedCount} conflicting session(s) skipped)` : '';
      onCreated(
        `Created ${result.createdCount} ${dayOfWeek} session(s) (${recStart}–${recEnd})${skipNote}.`,
        firstValidMonday ? plannedDateInWeek(firstValidMonday, dayOfWeek) : undefined,
      );
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'Unable to create recurring schedule.');
    } finally {
      setRecBusy(false);
    }
  }

  const handleSubmitRecurringForm = (event: FormEvent) => {
    event.preventDefault();
    void submitRecurring(false);
  };

  const anyBusy = singleBusy || recBusy;

  return (
    <div
      className="modal fade show d-block"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-sessions-title"
      tabIndex={-1}
      style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <ModalSurface className="modal-content border-0 shadow-lg">
          <div className="modal-header bg-light border-bottom">
            <h5 id="manage-sessions-title" className="modal-title fw-bold text-dark d-flex align-items-center gap-2">
              <ModalIcon name="schedule" />
              <span>Manage Sessions{className ? ` · ${className}` : ''}</span>
            </h5>
            <button type="button" className="btn-close" aria-label="Close" disabled={anyBusy} onClick={onClose} />
          </div>

          <div className="px-4 pt-3 border-bottom bg-white">
            <ul className="nav nav-tabs border-bottom-0" role="tablist">
              <li className="nav-item" role="presentation">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'single'}
                  disabled={anyBusy}
                  className={`nav-link fw-semibold ${activeTab === 'single' ? 'active text-primary' : 'text-secondary'}`}
                  onClick={() => {
                    setActiveTab('single');
                    setConflictResult(null);
                  }}
                >
                  <i className="bi bi-calendar-event me-1" />
                  Single / Makeup Session
                </button>
              </li>
              <li className="nav-item" role="presentation">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'recurring'}
                  disabled={anyBusy}
                  className={`nav-link fw-semibold ${activeTab === 'recurring' ? 'active text-primary' : 'text-secondary'}`}
                  onClick={() => setActiveTab('recurring')}
                >
                  <i className="bi bi-arrow-repeat me-1" />
                  Recurring Schedule
                </button>
              </li>
            </ul>
          </div>

          {activeTab === 'single' ? (
            <form onSubmit={handleSubmitSingle} noValidate>
              <div className="modal-body p-4">
                <p className="small text-muted mb-3">
                  Create a single or makeup session. Room defaults to the class setting and can be changed for this session.
                </p>
                {singleError && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {singleError}
                  </div>
                )}
                <div className="row g-3">
                  <div className="col-12">
                    <label className="form-label small fw-semibold mb-1" htmlFor="singleSessionDate">
                      Session Date <span className="text-danger">*</span>
                    </label>
                    <DateInput
                      id="singleSessionDate"
                      className={singleBadDate ? 'is-invalid' : ''}
                      required
                      min={classStartDay}
                      max={classEndDay || undefined}
                      value={singleDate}
                      onChange={(iso, bad) => {
                        setSingleBadDate(Boolean(bad));
                        setSingleDate(iso);
                        if (bad) {
                          setSingleError('Invalid calendar date. Please check the day, month, and leap year.');
                        } else {
                          setSingleError('');
                        }
                      }}
                      disabled={singleBusy}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="singleStartTime">
                      Start Time <span className="text-danger">*</span>
                    </label>
                    <TimeInput24h
                      id="singleStartTime"
                      value={singleStart}
                      onChange={setSingleStart}
                      disabled={singleBusy}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="singleEndTime">
                      End Time <span className="text-danger">*</span>
                    </label>
                    <TimeInput24h
                      id="singleEndTime"
                      value={singleEnd}
                      onChange={setSingleEnd}
                      disabled={singleBusy}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold mb-1" htmlFor="singleRoom">
                      Room (optional)
                    </label>
                    <input
                      id="singleRoom"
                      type="text"
                      className="form-control"
                      maxLength={50}
                      placeholder="e.g., Room 201"
                      value={singleRoom}
                      onChange={(e) => setSingleRoom(e.target.value)}
                      disabled={singleBusy}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer bg-light d-flex justify-content-between">
                <button type="button" className="btn btn-outline-secondary btn-sm px-3" onClick={onClose} disabled={singleBusy}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm px-4" disabled={singleBusy}>
                  {singleBusy ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-1" role="status" />
                      Creating…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check-lg me-1" />
                      Create Session
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : conflictResult?.requiresConfirmation ? (
            <>
              <div className="modal-body p-4">
                <div className="alert alert-warning d-flex align-items-start gap-2 mb-3" role="alert">
                  <i className="bi bi-exclamation-triangle-fill fs-5 flex-shrink-0 mt-1" />
                  <div>
                    <div className="fw-bold">Schedule Conflicts Detected</div>
                    <div className="small">
                      <strong>{conflictResult.conflicts.length}</strong> session(s) conflict with existing schedules.{' '}
                      <strong>{conflictResult.validCount}</strong> valid session(s) can still be created.
                    </div>
                  </div>
                </div>

                {recError && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {recError}
                  </div>
                )}

                <div className="border rounded-3 overflow-auto" style={{ maxHeight: 240 }}>
                  <ul className="list-group list-group-flush small">
                    {conflictResult.conflicts.map((conflict) => (
                      <li key={conflict.weekMonday} className="list-group-item py-2 px-3">
                        <div className="fw-semibold text-dark">
                          {displayScheduleDate(conflict.sessionDate)} · {conflict.startTime}–{conflict.endTime}
                        </div>
                        <div className="text-danger">{conflict.reason}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="modal-footer bg-light d-flex justify-content-between flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm px-3"
                  disabled={recBusy}
                  onClick={() => {
                    setConflictResult(null);
                    setRecError('');
                  }}
                >
                  <i className="bi bi-arrow-left me-1" />
                  Back to Edit
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm px-4"
                  disabled={recBusy || conflictResult.validCount === 0}
                  onClick={() => void submitRecurring(true)}
                >
                  {recBusy ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-1" role="status" />
                      Creating…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check2-circle me-1" />
                      Create Valid Sessions Only ({conflictResult.validCount}) &amp; Skip {conflictResult.conflicts.length} Conflict(s)
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmitRecurringForm} noValidate>
              <div className="modal-body p-4">
                <p className="small text-muted mb-3">
                  Schedule one weekly weekday across selected study weeks. Add separate entries if the class meets on multiple days with different times or rooms.
                </p>
                {recError && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {recError}
                  </div>
                )}
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="recDayOfWeek">
                      Day of Week <span className="text-danger">*</span>
                    </label>
                    <select
                      id="recDayOfWeek"
                      className="form-select"
                      value={dayOfWeek}
                      onChange={(e) => setDayOfWeek(e.target.value)}
                      disabled={recBusy}
                    >
                      {WEEKDAYS.map((day) => (
                        <option key={day} value={day}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="recRoom">
                      Room (optional)
                    </label>
                    <input
                      id="recRoom"
                      type="text"
                      className="form-control"
                      maxLength={50}
                      placeholder="e.g., Room 201"
                      value={recRoom}
                      onChange={(e) => setRecRoom(e.target.value)}
                      disabled={recBusy}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="recStartTime">
                      Start Time <span className="text-danger">*</span>
                    </label>
                    <TimeInput24h
                      id="recStartTime"
                      value={recStart}
                      onChange={setRecStart}
                      disabled={recBusy}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="recEndTime">
                      End Time <span className="text-danger">*</span>
                    </label>
                    <TimeInput24h
                      id="recEndTime"
                      value={recEnd}
                      onChange={setRecEnd}
                      disabled={recBusy}
                    />
                  </div>

                  <div className="col-12" ref={weeksDropdownRef}>
                    <label className="form-label small fw-semibold mb-1" htmlFor="recWeeksToggle">
                      Study Weeks <span className="text-danger">*</span>
                    </label>
                    <div className="position-relative">
                      <button
                        id="recWeeksToggle"
                        type="button"
                        className="form-select text-start d-flex align-items-center justify-content-between"
                        aria-expanded={weeksOpen}
                        disabled={recBusy || weekEntries.length === 0}
                        onClick={() => setWeeksOpen((open) => !open)}
                      >
                        <span className={selectedWeeks.length === 0 ? 'text-muted' : 'text-dark'}>
                          {weeksSummaryLabel}
                        </span>
                      </button>

                      {weeksOpen && (
                        <div
                          className="border rounded-3 bg-white shadow-sm mt-1 p-2"
                          style={{ maxHeight: 240, overflowY: 'auto' }}
                        >
                          {selectableWeekMondays.length > 0 && (
                            <label className="d-flex align-items-center gap-2 px-2 py-1 border-bottom mb-1 fw-semibold small text-primary" style={{ cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                className="form-check-input mt-0"
                                checked={allSelectableChecked}
                                onChange={toggleSelectAll}
                              />
                              <span>Select All ({selectableWeekMondays.length})</span>
                            </label>
                          )}
                          {weekEntries.map(({ week, plannedDate, inRange }) => (
                            <label
                              key={week.monday}
                              className={`d-flex align-items-center justify-content-between gap-2 px-2 py-1 rounded small ${
                                inRange ? 'text-dark' : 'text-muted opacity-75'
                              }`}
                              style={{ cursor: inRange ? 'pointer' : 'not-allowed' }}
                            >
                              <span className="d-flex align-items-center gap-2">
                                <input
                                  type="checkbox"
                                  className="form-check-input mt-0"
                                  disabled={!inRange}
                                  checked={inRange && selectedWeeks.includes(week.monday)}
                                  onChange={() => toggleWeek(week.monday)}
                                />
                                <span>{week.label}</span>
                              </span>
                              <span className="text-muted" style={{ fontSize: '11.5px' }}>
                                {inRange ? displayScheduleDate(plannedDate) : 'Outside class dates'}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                    {!endDate && (
                      <div className="form-text text-muted small">
                        No class end date set — showing a rolling 4-week window from the current week.
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="modal-footer bg-light d-flex justify-content-between">
                <button type="button" className="btn btn-outline-secondary btn-sm px-3" onClick={onClose} disabled={recBusy}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm px-4" disabled={recBusy}>
                  {recBusy ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-1" role="status" />
                      Checking &amp; Creating…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check-lg me-1" />
                      Create Recurring Schedule
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </ModalSurface>
      </div>
    </div>
  );
}
export default ManageSessionsModal;
