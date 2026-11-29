import InitialsAvatar from '../../Common/InitialsAvatar';
import UserSelectionPicker from '../../Common/UserSelectionPicker';
import { classGradeLabel } from '../../../../BLL/services/classManagementService';
import { ReadFailureNotice } from '../../Common/ReadFailureNotice';
import { DataState } from '../../Common/DataState';
import ModalIcon from '../../Common/ModalIcon';
import ModalSurface from '../../Common/ModalSurface';
import { useEffect, useRef, useState } from "react";
import DotStatusBadge from "../../Common/DotStatusBadge";
import type { ClassDto } from "../../../../BLL/models/ClassDto";
import type { UserDto } from "../../../../BLL/models/UserDto";
import type { ClassQuery, ClassTeacherDto, ClassTaDto } from "../../../../BLL/models/ClassManagement";
import { classError } from "../../../../BLL/services/classManagementService";
import type { ClassStaffAssignment, ClassStaffKind } from "../../../../BLL/services/classStaffService";
import { classStaffDAL } from "../../../../DAL/classStaffDAL";

interface Props {
  item: ClassDto;
  teachers: ClassQuery<ClassTeacherDto[]>;
  assistants: ClassQuery<ClassTaDto[]>;
  onSaved: (message: string) => void;
  onRetry?: (kind: 'teachers' | 'assistants') => Promise<void>;
}
export default function ClassStaffAssignments({item, teachers, assistants, onSaved, onRetry}: Props) {
  const [kind, setKind] = useState<ClassStaffKind | null>(null);
  const [stopping, setStopping] = useState<{kind: ClassStaffKind; assignment: ClassStaffAssignment} | null>(null);
  const [candidates, setCandidates] = useState<ClassQuery<UserDto[]>>({data: null, loading: false, error: null});
  const [retry, setRetry] = useState(0);
  const [userId, setUserId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const mounted = useRef(false);
  const selectedAssignments = kind === "teachers" ? teachers.data : assistants.data;
  const combinedAssignments = selectedAssignments
    ? [...selectedAssignments, ...((kind === "teachers" ? assistants.data : teachers.data) ?? [])]
    : null;
  useEffect(() => {mounted.current = true; return () => {mounted.current = false;};}, []);
  useEffect(() => {
    if (!kind) return;
    let active = true;
    setCandidates({data: null, loading: true, error: null}); setUserId(""); setError(null);
    if (!combinedAssignments) {
      setCandidates({data: null, loading: false, error: "Could not load current assignments. Please reload class details."});
      return;
    }
    void classStaffDAL.getCandidates(kind, combinedAssignments).then(data => {
      if (active) setCandidates({data, loading: false, error: null});
    }).catch(cause => {if (active) setCandidates({data: null, loading: false, error: classError(cause)});});
    return () => {active = false;};
  }, [kind, retry, selectedAssignments, teachers.data, assistants.data]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!kind || savingRef.current || candidates.loading || !candidates.data?.some(user => String(user.userId) === userId)) return;
    savingRef.current = true; setSaving(true); setError(null);
    try {
      await classStaffDAL.assign(kind, item.classId, Number(userId));
      if (mounted.current) setKind(null);
      onSaved(kind === "teachers" ? "Teacher assigned to class successfully." : "Teaching assistant assigned to class successfully.");
    } catch (cause) {if (mounted.current) setError(classError(cause));}
    finally {savingRef.current = false; if (mounted.current) setSaving(false);}
  };
  const stop = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stopping || savingRef.current) return;
    savingRef.current = true; setSaving(true); setError(null);
    const assignment = stopping.assignment;
    const id = "teacherId" in assignment ? assignment.teacherClassId : assignment.taClassId;
    const staffId = "teacherId" in assignment ? assignment.teacherId : assignment.taId;
    try {
      await classStaffDAL.deactivate(stopping.kind, item.classId, id, staffId);
      if (mounted.current) setStopping(null);
      onSaved(stopping.kind === "teachers" ? "Teacher assignment ended successfully." : "Teaching assistant assignment ended successfully.");
    } catch (cause) {if (mounted.current) setError(classError(cause));}
    finally {savingRef.current = false; if (mounted.current) setSaving(false);}
  };
  const bothUnavailable = !!teachers.error && !!assistants.error;
  const section = (type: ClassStaffKind, query: ClassQuery<ClassStaffAssignment[]>) => {
    const teacher = type === "teachers";
    return <section className="cd-panel cd-staff-panel">
      <header className="cd-panel-heading">
        <div><h2>{teacher ? "Assigned Teachers" : "Assigned Teaching Assistants"}</h2></div>
        <button type="button" className="btn btn-primary" disabled={!['active', 'upcoming'].includes(item.status) || saving || query.loading || !!query.error || !query.data}
          onClick={() => {setUserId(""); setError(null); setKind(type);}}>Assign {teacher ? 'Teacher' : 'Teaching Assistant'}</button>
      </header>
      {query.loading && !query.error ? <div className="cd-loading" role="status">Loading assignments...</div>
        : query.error ? bothUnavailable ? <p className="text-muted py-3 mb-0">{teacher ? 'Assigned teachers are unavailable.' : 'Assigned teaching assistants are unavailable.'}</p> : <DataState size="section" error title={teacher ? "Couldn't load assigned teachers" : "Couldn't load assigned teaching assistants"} message={query.error} onRetry={onRetry ? () => onRetry(type) : undefined} />
          : !query.data?.length ? <div className="cd-empty"><span className="cd-empty-icon"><ModalIcon name={teacher ? 'user' : 'parent'} /></span><div><h3>No {teacher ? 'teachers' : 'teaching assistants'} assigned yet.</h3><p>{teacher ? 'Assign a teacher to lead this class.' : 'Add an assistant to support your teaching team.'}</p></div></div>
            : <ul className="cd-staff-list">
              {query.data.map(assignment => {
                const identity = "teacherId" in assignment
                  ? {id: assignment.teacherClassId, userId: assignment.teacherId, name: assignment.teacherName, code: assignment.teacherCode}
                  : {id: assignment.taClassId, userId: assignment.taId, name: assignment.taName, code: assignment.taCode};
                return <li key={identity.id}><InitialsAvatar name={identity.name} className="cd-avatar" /><div className="cd-staff-copy"><strong>{identity.name || `#${identity.userId}`}</strong><small>{identity.code || `#${identity.userId}`}</small><DotStatusBadge status={assignment.status} /></div>
                  <div>{assignment.status.toLowerCase() === "active" ? <button type="button" className="cd-unassign" disabled={saving}
                    aria-label={`Unassign ${identity.name || `#${identity.userId}`}`}
                    onClick={() => {setError(null); setStopping({kind: type, assignment});}}>Unassign</button> : <span className="text-muted small">Assignment ended</span>}</div></li>;
              })}
            </ul>}
    </section>;
  };
  return <>
    {bothUnavailable && <ReadFailureNotice failures={[{key:'teachers',error:teachers.error},{key:'assistants',error:assistants.error}]} title="Assigned staff information unavailable" description="Assigned teachers and teaching assistants couldn't be loaded." onRetry={onRetry ? keys => Promise.all(keys.filter(key => key === 'teachers' || key === 'assistants').map(key => onRetry(key as 'teachers' | 'assistants'))) : undefined} />}
    <div className="cd-people-grid">{section("teachers", teachers)}{section("assistants", assistants)}</div>
    {stopping && <div className="modal show d-block" role="dialog" aria-modal="true" aria-labelledby="class-staff-stop-title" tabIndex={-1} style={{backgroundColor: "rgba(0,0,0,0.5)"}}>
      <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable"><ModalSurface className="modal-content border-0 shadow-lg">
        <div className="modal-header"><ModalIcon name="unlink" />
          <h5 id="class-staff-stop-title" className="modal-title fw-bold">Unassign {stopping.kind === "teachers" ? "Teacher" : "Teaching Assistant"}</h5>
          <button type="button" className="btn-close" aria-label="Close" disabled={saving} onClick={() => setStopping(null)} />
        </div>
        <form onSubmit={stop} className="d-flex flex-column overflow-hidden">
          <div className="modal-body">
            {error && <DataState size="compact" error message={error} />}
            <p className="text-break">Unassign <strong>{"teacherId" in stopping.assignment
              ? stopping.assignment.teacherName || `#${stopping.assignment.teacherId}`
              : stopping.assignment.taName || `#${stopping.assignment.taId}`}</strong> from class <strong>{item.className}</strong>?</p>
            <p className="text-muted mb-0">Class schedule, materials, and assignments will be preserved.</p>
          </div>
          <div className="modal-footer bg-light">
            <button type="button" className="btn btn-outline-secondary" disabled={saving} onClick={() => setStopping(null)}>Cancel</button>
            <button type="submit" className="btn btn-danger" disabled={saving}>{saving ? "Saving..." : "Confirm Unassign"}</button>
          </div>
        </form>
      </ModalSurface></div>
    </div>}
    {kind && <div className="modal show d-block user-selection-modal" role="dialog" aria-modal="true" aria-labelledby="class-staff-title" tabIndex={-1} style={{backgroundColor: "rgba(0,0,0,0.5)"}}>
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"><ModalSurface className="modal-content border-0 shadow-lg">
        <div className="modal-header bg-primary text-white"><ModalIcon name={kind === "teachers" ? "user" : "parent"} />
          <h5 id="class-staff-title" className="modal-title fw-bold">Assign {kind === "teachers" ? "Teacher" : "Teaching Assistant"}</h5>
          <button type="button" className="btn-close btn-close-white" aria-label="Close" disabled={saving} onClick={() => setKind(null)} />
        </div>
        <form noValidate onSubmit={save} className="d-flex flex-column overflow-hidden">
          <div className="modal-body">
            <div className="usp-class-summary"><strong>{item.className}</strong><small>#CLS{item.classId} · {classGradeLabel(item)} · {item.subjectName}</small></div>
            {error && <DataState size="compact" error message={error} />}
            <UserSelectionPicker mode="single" users={(candidates.data ?? []).map(user => ({id: user.userId, fullName: user.fullName, code: user.userCode, avatarUrl: user.avatarUrl, secondary: user.specialty}))}
              selected={userId ? [Number(userId)] : []} onChange={ids => {setUserId(String(ids[0] ?? '')); setError(null);}}
              label={kind === 'teachers' ? 'Search teachers' : 'Search teaching assistants'}
              placeholder={kind === 'teachers' ? 'Search teachers by name or code...' : 'Search teaching assistants by name or code...'}
              loading={candidates.loading} error={candidates.error} onRetry={() => setRetry(value => value + 1)} disabled={saving}
              emptyMessage={kind === 'teachers' ? 'No active teachers available to assign to this class.' : 'No active teaching assistants available to assign to this class.'} />
          </div>
          <div className="modal-footer bg-light">
            <button type="button" className="btn btn-outline-secondary" disabled={saving} onClick={() => setKind(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || candidates.loading || !!candidates.error || !userId}>{saving ? "Saving..." : "Save Assignment"}</button>
          </div>
        </form>
      </ModalSurface></div>
    </div>}
  </>;
}
