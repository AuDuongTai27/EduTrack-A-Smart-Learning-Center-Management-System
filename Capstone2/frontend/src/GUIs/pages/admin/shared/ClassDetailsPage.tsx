import ClassEnrollmentActions from "../../../components/management/classes/ClassEnrollmentActions";
import { enrollmentStatus } from '../../../../BLL/services/studentCenterEnrollmentService';
import InitialsAvatar from '../../../components/Common/InitialsAvatar';
import { useCallback, useState, type ReactNode, type KeyboardEvent } from 'react';
import { useAutoDismiss } from '../../../hooks/useAutoDismiss';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../../../components/Common/PageHeader';
import DotStatusBadge from '../../../components/Common/DotStatusBadge';
import ModalIcon, { type ModalIconName } from '../../../components/Common/ModalIcon';
import { DataState } from '../../../components/Common/DataState';
import { useClassDetails } from '../../../hooks/useClassManagement';
import { useReadQuery } from '../../../hooks/useReadQuery';
import { scheduleManagementDAL } from '../../../../DAL/scheduleManagementDAL';
import type { ClassQuery, ManagementRole } from '../../../../BLL/models/ClassManagement';
import { classDate, classGradeLabel } from '../../../../BLL/services/classManagementService';
import { vietnamClock } from '../../../../BLL/services/scheduleViewService';
import { formatVND } from '../../../utils/formatCurrency';
import ClassStaffAssignments from '../../../components/management/classes/ClassStaffAssignments';
import ClassDetailEditor from '../../../components/management/classes/ClassDetailEditor';
import ClassLifecycle from '../../../components/management/classes/ClassLifecycle';
import EnrollStudentsModal from '../../../components/management/classes/EnrollStudentsModal';
import '../../../../assets/css/management-class-detail.css';

const tabs = ['Overview', 'Teaching Staff', 'Students', 'Schedule'] as const;
type Tab = typeof tabs[number];
const active = (row: { status: string }) => ['active', 'studying'].includes(row.status?.trim().toLowerCase());
const time = (value: string) => value?.slice(0, 5) || '—';
const available = <T,>(query: ClassQuery<T[]>) => query.data !== null && !query.error;

function Empty({ icon, title, description, action }: { icon: ModalIconName; title: string; description?: string; action?: ReactNode }) {
  return <div className="cd-empty"><span className="cd-empty-icon"><ModalIcon name={icon} /></span><div><h3>{title}</h3>{description && <p>{description}</p>}{action}</div></div>;
}
function ReadContent<T>({ query, retry, title, empty, children }: { query: ClassQuery<T[]>; retry: () => Promise<void>; title: string; empty: ReactNode; children: (rows: T[]) => ReactNode }) {
  if (query.error) return <DataState size="compact" error title={title} message={query.error} onRetry={retry} />;
  if (query.loading || query.data === null) return <p className="cd-loading" role="status"><span className="spinner-border spinner-border-sm" /> Loading information…</p>;
  return query.data.length ? children(query.data) : empty;
}
function Panel({ title, eyebrow, action, children, className = '' }: { title: string; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`cd-panel ${className}`}><header className="cd-panel-heading"><div>{eyebrow && <span className="cd-panel-note">{eyebrow}</span>}<h2>{title}</h2></div>{action}</header>{children}</section>;
}
export default function ClassDetailsPage({ role }: { role: ManagementRole }) {
  const { id } = useParams();
  return <ClassDetailWorkspace key={`${role}:${id}`} id={id} role={role} />;
}
function ClassDetailWorkspace({ id, role }: { id?: string; role: ManagementRole }) {
  const classId = id && /^\d+$/.test(id) ? Number(id) : NaN;
  const { sections, refresh, retryRelation } = useClassDetails(classId);
  const [tab, setTab] = useState<Tab>('Overview');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const clearNotice = useCallback(() => setNotice(null), []);
  useAutoDismiss(notice, clearNotice);
  const item = sections.overview.data;
  const scheduleCapabilities = useReadQuery(() => scheduleManagementDAL.capabilities(), String(classId), !!item);
  const header = <PageHeader title="Class Details" breadcrumbItems={[
    { label: role === 'center-manager' ? 'Center Manager' : 'Admin Staff', path: `/${role}` },
    { label: 'Classes', path: `/${role}/classes` }, { label: item?.className || 'Class Details' },
  ]} action={<Link className="btn btn-outline-secondary" to={`/${role}/classes`}>Back to List</Link>} />;
  if (sections.overview.error) return <>{header}<DataState context="classes" size="page" error message={sections.overview.error} onRetry={refresh} /></>;
  if (sections.overview.loading || !item) return <>{header}<p className="cd-loading" role="status"><span className="spinner-border spinner-border-sm" /> Loading class details…</p></>;

  const teachers = sections.teachers.data?.filter(active) ?? [];
  const assistants = sections.assistants.data?.filter(active) ?? [];
  const students = sections.students.data?.filter(active) ?? [];
  const sortedSessions = [...(sections.sessions.data ?? [])].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.startTime.localeCompare(b.startTime));
  const todayVietnam = vietnamClock().date;
  const startDay = item.startDate?.slice(0, 10) ?? '';
  const endDay = item.endDate?.slice(0, 10) ?? '';
  const activationBlockers: string[] = [];
  if (item.status === 'upcoming') {
    if (sections.teachers.loading || sections.teachers.data === null || sections.schedules.loading || sections.schedules.data === null) {
      activationBlockers.push('Checking teacher and schedule setup…');
    } else {
      if (teachers.length === 0) activationBlockers.push('Assign at least 1 active teacher');
      if (sections.schedules.data.length === 0) activationBlockers.push('Add at least 1 weekly schedule');
    }
    if (startDay && todayVietnam < startDay) activationBlockers.push(`Starts on ${classDate(item.startDate)}`);
    if (endDay && endDay < todayVietnam) activationBlockers.push('End date has passed');
  }
  const upcoming = sortedSessions.filter(session => session.sessionDate.slice(0, 10) >= todayVietnam && !['cancelled', 'canceled', 'completed'].includes(session.status.toLowerCase()));
  const previewSessions = upcoming.length ? upcoming.slice(0, 3) : sortedSessions.slice(-3).reverse();
  const visibleStudents = (sections.students.data ?? []).filter(student => `${student.studentName} ${student.studentCode}`.toLowerCase().includes(search.trim().toLowerCase()));
  const enroll = <button type="button" className="btn btn-primary" disabled={!['active', 'upcoming'].includes(item.status)} onClick={() => setEnrolling(true)}><ModalIcon name="student" />Enroll Students</button>;
  const eligibleForSchedule = !scheduleCapabilities.error && scheduleCapabilities.data?.classes.some(option => option.classId === item.classId);
  const scheduleAction = () => eligibleForSchedule && (scheduleCapabilities.data?.canCreateSessions || scheduleCapabilities.data?.canManageTemplates)
    ? <Link className="btn btn-outline-primary" to={`/${role}/schedule?classId=${item.classId}`} state={{ from: 'class-details' }}><ModalIcon name="schedule" />Manage Schedule</Link> : null;
  const view = (name: Tab, label = 'View all') => <button type="button" className="cd-text-action" onClick={() => setTab(name)}>{label}<span aria-hidden="true"> ↗</span></button>;
  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : null;
    if (target === null) return;
    event.preventDefault(); setTab(tabs[target]); document.getElementById(`class-tab-${tabs[target]}`)?.focus();
  }
  return <>{header}<div className="class-detail">
    <section className="cd-hero" aria-labelledby="class-name">
      <div className="cd-hero-top"><div className="cd-hero-identity"><span className="cd-hero-icon"><ModalIcon name="class" /></span><div>
        <h1 id="class-name">{item.className}</h1>
        <div className="cd-chips"><span className="cd-code">#CLS{item.classId}</span><span>{classGradeLabel(item)}</span><span>{item.subjectName || `Subject #${item.subjectId}`}</span><DotStatusBadge status={item.status} /></div>
      </div></div><div className="cd-hero-actions"><ClassLifecycle item={item} activationBlockers={activationBlockers} onReload={refresh} onSaved={() => { setNotice("Class status updated successfully."); refresh(); }} /><button type="button" className="btn btn-primary cd-edit" onClick={() => setEditing(true)}><ModalIcon name="edit" />Edit Class</button></div></div>
      <div className="cd-hero-meta">
        <div><ModalIcon name="class" /><span>Room<strong>{item.room || 'Not assigned'}</strong></span></div>
        <div><ModalIcon name="schedule" /><span>Start date<strong>{classDate(item.startDate)}</strong></span></div>
        <div><ModalIcon name="schedule" /><span>Expected end<strong>{item.endDate ? classDate(item.endDate) : 'Not set'}</strong></span></div>
        <div className="cd-tuition"><ModalIcon name="tuition" /><span>Monthly tuition<strong>{formatVND(item.tuitionFee)}<small> / month</small></strong></span></div>
      </div>
    </section>
    {notice && <div className="cd-notice" role="status"><ModalIcon name="confirm" /><span>{notice}</span><button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}>×</button></div>}
    <div className="cd-tabs" role="tablist" aria-label="Class details">{tabs.map((name, index) => <button key={name} id={`class-tab-${name}`} type="button" role="tab" aria-selected={tab === name} aria-controls="class-tab-content" tabIndex={tab === name ? 0 : -1} onKeyDown={event => navigateTabs(event, index)} onClick={() => setTab(name)}>
      <ModalIcon name={(['class', 'parent', 'student', 'schedule'] as const)[index]} />{name}{name === 'Students' && available(sections.students) && <span className="cd-tab-count">{students.length}</span>}
    </button>)}</div>
    <div id="class-tab-content" role="tabpanel" aria-labelledby={`class-tab-${tab}`} tabIndex={0} className="cd-tab-content">
      {tab === 'Overview' && <>
        <div className="cd-overview-grid">
          <Panel title="Teaching Staff" action={view('Teaching Staff', 'Manage Teaching Staff')}>
            {sections.teachers.error || sections.assistants.error ? (
              <DataState
                size="compact"
                error
                title="Teaching staff unavailable"
                message={sections.teachers.error || sections.assistants.error || 'Unable to load teaching staff.'}
                onRetry={() => {
                  if (sections.teachers.error) void retryRelation('teachers');
                  if (sections.assistants.error) void retryRelation('assistants');
                }}
              />
            ) : sections.teachers.loading || sections.teachers.data === null || sections.assistants.loading || sections.assistants.data === null ? (
              <p className="cd-loading" role="status"><span className="spinner-border spinner-border-sm" /> Loading information…</p>
            ) : teachers.length === 0 && assistants.length === 0 ? (
              <Empty icon="user" title="No teacher and assistant assigned yet." />
            ) : (
              <ul className="cd-preview-list">
                {teachers.slice(0, 2).map(teacher => (
                  <li key={`t-${teacher.teacherClassId}`}>
                    <InitialsAvatar name={teacher.teacherName} className="cd-avatar" />
                    <div>
                      <strong>{teacher.teacherName || `Teacher #${teacher.teacherId}`}</strong>
                      <small>Teacher{teacher.teacherCode && ` · ${teacher.teacherCode}`}</small>
                    </div>
                  </li>
                ))}
                {assistants.slice(0, 2).map(assistant => (
                  <li key={`a-${assistant.taClassId}`}>
                    <InitialsAvatar name={assistant.taName} className="cd-avatar" />
                    <div>
                      <strong>{assistant.taName || `Assistant #${assistant.taId}`}</strong>
                      <small>Teaching Assistant{assistant.taCode && ` · ${assistant.taCode}`}</small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Enrolled Students" action={view('Students')}>
            <ReadContent query={sections.students} title="Students unavailable" retry={() => retryRelation('students')} empty={<Empty icon="student" title="No students enrolled yet." />}>{() => students.length ? <><ul className="cd-preview-list">{students.slice(0, 4).map(student => <li key={student.scId}><InitialsAvatar name={student.studentName} className="cd-avatar" /><div><strong>{student.studentName || `Student #${student.studentId}`}</strong><small>{student.studentCode || 'Code not provided'}</small></div><span className="cd-student-dot" aria-label="Active enrollment" /></li>)}</ul>{students.length > 4 && <p className="text-muted small mb-0 mt-2">+{students.length - 4} more {students.length - 4 === 1 ? 'student' : 'students'}</p>}</> : <Empty icon="student" title="No active enrollments." action={view('Students', 'View enrollment history')} />}</ReadContent>
          </Panel>
          <Panel className="cd-sessions-preview" title={upcoming.length ? 'Upcoming sessions' : 'Class sessions'} action={view('Schedule', 'View schedule')}>
            <ReadContent query={sections.sessions} title="Sessions unavailable" retry={() => retryRelation('sessions')} empty={<Empty icon="schedule" title="No sessions have been created yet." description="Plan the next learning session for your class." action={scheduleAction()} />}>{() => <div className="cd-session-previews">{previewSessions.map(session => <div className="cd-session-preview" key={session.sessionId}><span className="cd-date-tile"><ModalIcon name="schedule" /></span><div><strong>{classDate(session.sessionDate)}</strong><span>{time(session.startTime)} – {time(session.endTime)} · {session.room || 'Room not assigned'}</span></div><DotStatusBadge status={session.status} /></div>)}</div>}</ReadContent>
          </Panel>
        </div>
      </>}
      {tab === 'Teaching Staff' && <ClassStaffAssignments key={item.classId} item={item} teachers={sections.teachers} assistants={sections.assistants} onRetry={retryRelation} onSaved={message => { setNotice(message); void retryRelation('teachers'); void retryRelation('assistants'); }} />}
      {tab === 'Students' && <Panel title="Enrolled Students" action={enroll}>
        <ReadContent query={sections.students} title="Students unavailable" retry={() => retryRelation('students')} empty={<Empty icon="student" title="No students enrolled yet." description="Enroll eligible existing students directly in this class." />}>{() => <>
          <div className="cd-roster-toolbar"><label className="cd-search"><span><ModalIcon name="search" /></span><input type="search" aria-label="Search enrolled students" placeholder="Search students..." value={search} onChange={event => setSearch(event.target.value)} /></label>{search.trim() && <span role="status">{visibleStudents.length} matching {visibleStudents.length === 1 ? 'record' : 'records'}</span>}</div>
          {!visibleStudents.length ? <Empty icon="student" title="No matching students." description="Try another name or student code." action={<button type="button" className="cd-text-action" onClick={() => setSearch('')}>Clear search</button>} /> : <div className="cd-table-wrap"><table className="cd-table"><thead><tr><th>Student</th><th>Status</th><th>Join Date</th><th>Actions</th></tr></thead><tbody>{visibleStudents.map(student => <tr key={student.scId}><td data-label="Student"><div className="cd-person-cell"><InitialsAvatar name={student.studentName} size="compact" className="cd-avatar" /><strong>{student.studentName || `Student #${student.studentId}`}</strong></div></td><td data-label="Status"><span className={`badge ${enrollmentStatus(student.status).badge}`}>{enrollmentStatus(student.status).label}</span></td><td data-label="Join Date">{student.enrolledDate ? classDate(student.enrolledDate) : 'Not recorded'}</td><td data-label="Actions"><ClassEnrollmentActions student={student} className={item.className} role={role} onDropped={async () => { await retryRelation('students'); setNotice('Enrollment dropped. Historical records are preserved.'); }} /></td></tr>)}</tbody></table></div>}
        </>}</ReadContent>
      </Panel>}
      {tab === 'Schedule' && <div className="cd-schedule-grid">
        {scheduleCapabilities.error && <DataState size="compact" error context="schedule" title="Schedule management unavailable" message={scheduleCapabilities.error} onRetry={scheduleCapabilities.reload} retrying={scheduleCapabilities.loading} />}
        <Panel title="Weekly schedule" action={scheduleAction()}>
          <ReadContent query={sections.schedules} title="Weekly schedule unavailable" retry={() => retryRelation('schedules')} empty={<Empty icon="schedule" title="No weekly schedule has been set." description="Set a recurring time for this class." />}>{rows => <div className="cd-weekly-slots">{rows.map(slot => <div className="cd-weekly-slot" key={slot.scheduleId}><span className="cd-weekday">{slot.dayOfWeek}</span><strong>{time(slot.startTime)} – {time(slot.endTime)}</strong><span>{slot.room || 'Room not assigned'}</span></div>)}</div>}</ReadContent>
        </Panel>
        <Panel title="Created sessions" eyebrow={available(sections.sessions) ? `${sections.sessions.data!.length} sessions · ${upcoming.length} upcoming` : 'Class calendar'}>
          <ReadContent query={sections.sessions} title="Sessions unavailable" retry={() => retryRelation('sessions')} empty={<Empty icon="schedule" title="No sessions have been created yet." description="Create sessions from the class's recurring schedule." />}>{() => <div className="cd-table-wrap"><table className="cd-table"><thead><tr><th>Date</th><th>Time</th><th>Room</th><th>Status</th></tr></thead><tbody>{[...sortedSessions].reverse().map(session => <tr key={session.sessionId}><td data-label="Date"><strong>{classDate(session.sessionDate)}</strong></td><td data-label="Time">{time(session.startTime)} – {time(session.endTime)}</td><td data-label="Room">{session.room || 'Not assigned'}</td><td data-label="Status"><DotStatusBadge status={session.status} /></td></tr>)}</tbody></table></div>}</ReadContent>
        </Panel>
      </div>}
    </div>
    {editing && <ClassDetailEditor classId={item.classId} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setNotice('Class updated successfully.'); refresh(); }} />}
    {enrolling && <EnrollStudentsModal item={item} onClose={() => setEnrolling(false)} onSaved={message => { setEnrolling(false); setNotice(message); void retryRelation('students'); }} />}
  </div></>;
}
