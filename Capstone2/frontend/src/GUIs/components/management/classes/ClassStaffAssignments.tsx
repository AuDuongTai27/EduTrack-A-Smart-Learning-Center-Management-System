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
    const label = teacher ? "teacher" : "teaching assistant";
    return <div className="col-lg-6">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <h6 className="fw-bold mb-0">{teacher ? "Assigned Teachers" : "Assigned Teaching Assistants"}</h6>
        <button type="button" className="btn btn-sm btn-outline-primary" disabled={saving || query.loading || !!query.error || !query.data}
          onClick={() => {setUserId(""); setError(null); setKind(type);}}>Assign {label}</button>
      </div>
      {query.loading ? <div className="text-muted py-3" role="status">Loading assignments...</div>
        : query.error ? bothUnavailable ? <p className="text-muted py-3 mb-0">{teacher ? 'Assigned teachers are unavailable.' : 'Assigned teaching assistants are unavailable.'}</p> : <DataState size="section" error title={teacher ? "Couldn't load assigned teachers" : "Couldn't load assigned teaching assistants"} message={query.error} onRetry={onRetry ? () => onRetry(type) : undefined} />
          : !query.data?.length ? <p className="text-muted py-3 mb-0">No {label} assigned yet.</p>
            : <div className="table-responsive"><table className="table align-middle"><thead><tr><th>{teacher ? "Teacher" : "Teaching Assistant"}</th><th>Status</th><th>Actions</th></tr></thead><tbody>
              {query.data.map(assignment => {
                const identity = "teacherId" in assignment
                  ? {id: assignment.teacherClassId, userId: assignment.teacherId, name: assignment.teacherName, code: assignment.teacherCode}
                  : {id: assignment.taClassId, userId: assignment.taId, name: assignment.taName, code: assignment.taCode};
                return <tr key={identity.id}><td>{identity.name || `#${identity.userId}`}<small className="d-block text-muted">{identity.code}</small></td><td><DotStatusBadge status={assignment.status} /></td>
                  <td>{assignment.status.toLowerCase() === "active" ? <button type="button" className="btn btn-sm btn-outline-danger" disabled={saving}
                    aria-label={`Unassign ${identity.name || `#${identity.userId}`}`}
                    onClick={() => {setError(null); setStopping({kind: type, assignment});}}>Unassign</button> : <span className="text-muted">—</span>}</td></tr>;
              })}
            </tbody></table></div>}
    </div>;
  };
  return <>
    {bothUnavailable && <ReadFailureNotice failures={[{key:'teachers',error:teachers.error},{key:'assistants',error:assistants.error}]} title="Assigned staff information unavailable" description="Assigned teachers and teaching assistants couldn't be loaded." onRetry={onRetry ? keys => Promise.all(keys.filter(key => key === 'teachers' || key === 'assistants').map(key => onRetry(key as 'teachers' | 'assistants'))) : undefined} />}
    <div className="row g-4">{section("teachers", teachers)}{section("assistants", assistants)}</div>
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
    {kind && <div className="modal show d-block" role="dialog" aria-modal="true" aria-labelledby="class-staff-title" tabIndex={-1} style={{backgroundColor: "rgba(0,0,0,0.5)"}}>
      <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable"><ModalSurface className="modal-content border-0 shadow-lg">
        <div className="modal-header bg-primary text-white"><ModalIcon name="parent" />
          <h5 id="class-staff-title" className="modal-title fw-bold">Assign {kind === "teachers" ? "Teacher" : "Teaching Assistant"}</h5>
          <button type="button" className="btn-close btn-close-white" aria-label="Close" disabled={saving} onClick={() => setKind(null)} />
        </div>
        <form onSubmit={save} className="d-flex flex-column overflow-hidden">
          <div className="modal-body">
            <div className="mb-3 text-break"><strong>{item.className}</strong><div className="small text-muted">{item.subjectName || `Subject #${item.subjectId}`}</div></div>
            {error && <DataState size="compact" error message={error} />}
            {candidates.loading ? <div className="text-muted" role="status">Loading account list...</div>
              : candidates.error ? <DataState size="compact" error title="Staff accounts unavailable" message={candidates.error} onRetry={() => setRetry(value => value + 1)} retrying={candidates.loading} />
                : candidates.data?.length ? <>
                  <label htmlFor="class-staff-user" className="form-label fw-semibold">{kind === "teachers" ? "Teacher" : "Teaching Assistant"} <span className="text-danger">*</span></label>
                  <select id="class-staff-user" name="staffUserId" className="form-select" value={userId} disabled={saving} required onChange={event => {setUserId(event.target.value); setError(null);}}>
                    <option value="">Select {kind === "teachers" ? "teacher" : "teaching assistant"}</option>
                    {candidates.data.map(user => <option key={user.userId} value={user.userId}>{user.fullName} ({user.userCode}){user.specialty ? ` — ${user.specialty}` : ""}</option>)}
                  </select>
                </> : <p className="text-muted mb-0">No active {kind === "teachers" ? "teachers" : "teaching assistants"} available to assign to this class.</p>}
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
