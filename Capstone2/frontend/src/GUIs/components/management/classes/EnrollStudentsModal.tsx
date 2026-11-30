import UserSelectionPicker from '../../Common/UserSelectionPicker';
import { useRef, useState } from 'react';
import type { ClassDto } from '../../../../BLL/models/ClassDto';
import { classOperationsApi } from '../../../../api/classOperationsApi';
import { classManagementApi } from '../../../../api/classManagementApi';
import { classGradeLabel } from '../../../../BLL/services/classManagementService';
import { useReadQuery } from '../../../hooks/useReadQuery';
import ModalSurface from '../../Common/ModalSurface';
import ModalIcon from '../../Common/ModalIcon';
import { DataState } from '../../Common/DataState';

export default function EnrollStudentsModal({ item, onClose, onSaved }: { item: ClassDto; onClose: () => void; onSaved: (message: string) => void }) {
  const candidates = useReadQuery(() => classOperationsApi.candidates(item.classId), String(item.classId));
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [uncertain, setUncertain] = useState(false);
  const pending = useRef(false);
  const reconcile = async () => {
    if (pending.current) return;
    pending.current = true; setBusy(true);
    try {
      const rows = await classManagementApi.getRelation('students', item.classId, true);
      if (selected.every(id => rows.some(row => row.studentId === id && row.status === 'active'))) {
        onSaved('Enrollment confirmed from saved records.');
      } else {
        const refreshed = await classOperationsApi.candidates(item.classId);
        candidates.setData(refreshed);
        setSelected(selected.filter(id => !rows.some(row => row.studentId === id && row.status === 'active') && refreshed.some(row => row.studentId === id && row.eligible)));
        setUncertain(false); setError('Saved enrollment records have been checked. Confirmed and ineligible students were removed from the selection. Review the remaining selection before submitting again.');
      }
    } catch (cause) { setError(`Enrollment outcome remains unconfirmed. ${cause instanceof Error ? cause.message : 'Please try checking saved records again.'}`); }
    finally { pending.current = false; setBusy(false); }
  };
  const submit = async () => {
    if (pending.current || uncertain || !selected.length || selected.length > 100) return;
    pending.current = true; setBusy(true); setError(null);
    try {
      const result = await classOperationsApi.enroll(item.classId, selected);
      onSaved(`${result.newlyEnrolledStudentIds.length} students enrolled; ${result.alreadyEnrolledStudentIds.length} already enrolled. Enrollment confirmed.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Enrollment could not be confirmed.');
      // A rejected/failed response may follow a committed transaction. Read before resubmitting.
      setUncertain(true);
    } finally { pending.current = false; setBusy(false); }
  };
  return <div className="modal show d-block edu-modal-overlay user-selection-modal" role="dialog" aria-modal="true" aria-labelledby="enroll-students-title"><div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"><ModalSurface className="modal-content">
    <div className="modal-header"><ModalIcon name="student" /><h2 className="modal-title h5" id="enroll-students-title">Enroll Students</h2><button type="button" className="btn-close" aria-label="Close" disabled={busy} onClick={onClose} /></div>
    <div className="modal-body">
      <div className="usp-class-summary"><strong>{item.className}</strong><small>#CLS{item.classId} · {classGradeLabel(item)} · {item.subjectName}</small></div>
      {error && <DataState size="compact" error message={error} />}
      {uncertain && <button className="btn btn-outline-primary mb-3" disabled={busy} onClick={() => void reconcile()}>Check Saved Enrollments</button>}
      <UserSelectionPicker mode="multiple" users={(candidates.data ?? []).map(row => ({id: row.studentId, fullName: row.fullName, code: row.studentCode, secondary: row.gradeName || 'Grade not set', disabled: !row.eligible, reason: row.reason}))}
        selected={selected} onChange={setSelected} label="Search students" placeholder="Search students by name or code..."
        loading={candidates.loading} error={candidates.error} onRetry={candidates.reload} disabled={busy || uncertain} maxSelected={100}
        emptyMessage="No student candidates were returned." />
    </div><div className="modal-footer"><button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={busy || uncertain || !selected.length || candidates.loading || !!candidates.error} onClick={() => void submit()}>{busy ? 'Confirming…' : 'Enroll Students'}</button></div>
  </ModalSurface></div></div>;
}
