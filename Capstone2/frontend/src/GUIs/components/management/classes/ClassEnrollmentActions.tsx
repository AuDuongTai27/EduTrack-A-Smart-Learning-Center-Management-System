import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { getAuthUser } from '../../../../api/authApi';
import { studentEnrollmentApi } from '../../../../api/studentEnrollmentApi';
import { enrollmentStatus } from '../../../../BLL/services/studentCenterEnrollmentService';
import type { ClassStudentDto, ManagementRole } from '../../../../BLL/models/ClassManagement';
import RowActionMenu from '../../Common/RowActionMenu';
import TableActionButton from '../../Common/TableActionButton';
import ModalSurface from '../../Common/ModalSurface';
import ModalIcon from '../../Common/ModalIcon';
import '../account-status.css';

export default function ClassEnrollmentActions({ student, className, role, onDropped }: { student: ClassStudentDto; className: string; role: ManagementRole; onDropped: () => Promise<void> }) {
  const navigate=useNavigate(), actor=getAuthUser();
  const [confirm,setConfirm]=useState(false),[reason,setReason]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const pending=useRef(false), status=enrollmentStatus(student.status);
  if(!actor?.roles.some(role=>role==='center_manager'||role==='admin_staff'))return null;
  const view=()=>navigate(`/${role}/students?studentId=${student.studentId}`);
  async function drop(event: React.FormEvent) {
    event.preventDefault();if(pending.current||!status.canDrop||reason.length>500)return;
    pending.current=true;setBusy(true);setError('');
    try {await studentEnrollmentApi.drop(student.studentId,student.scId,reason);await onDropped();setConfirm(false);}
    catch(cause){setError(cause instanceof Error?cause.message:'Could not confirm enrollment update. Reload the class to verify.');}
    finally{pending.current=false;setBusy(false);}
  }
  return <div className="d-flex account-row-actions">
    <TableActionButton action="View" title="View Student" onClick={view}/>
    {status.canDrop&&<RowActionMenu name={student.studentName} items={[{label:'Drop Enrollment',icon:'bi-person-dash',danger:true,onSelect:()=>{setError('');setReason('');setConfirm(true);}}]}/>}
    {confirm&&createPortal(<div className="modal show d-block account-status-overlay" tabIndex={-1}><div className="modal-dialog modal-dialog-centered modal-dialog-scrollable"><ModalSurface className="modal-content account-status-modal">
      <form onSubmit={drop}><div className="modal-header"><ModalIcon name="unlink"/><h5 className="modal-title">Drop Enrollment</h5><button type="button" className="btn-close" disabled={busy} onClick={()=>setConfirm(false)}/></div>
        <div className="modal-body"><strong>{student.studentName}</strong><p className="text-secondary mt-1">{className}</p>
          <div className="d-flex align-items-center gap-3 mb-3"><span className={`badge ${status.badge}`}>{status.label}</span><span aria-hidden="true">→</span><span className={`badge ${enrollmentStatus('dropped').badge}`}>Dropped</span></div>
          <p>This student will no longer attend this class. Existing academic and financial records will be preserved.</p>
          {error&&<div role="alert" className="alert alert-danger">{error}</div>}
          <label className="form-label" htmlFor={`drop-reason-${student.scId}`}>Drop reason (optional)</label><textarea id={`drop-reason-${student.scId}`} className="form-control" rows={3} maxLength={500} disabled={busy} value={reason} onChange={event=>setReason(event.target.value)}/>
        </div><div className="modal-footer"><button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button><button type="submit" className="btn account-status-confirm account-confirm-danger" disabled={busy||reason.length>500}>{busy?'Dropping…':'Drop Enrollment'}</button></div>
      </form></ModalSurface></div></div>,document.body)}
  </div>;
}
