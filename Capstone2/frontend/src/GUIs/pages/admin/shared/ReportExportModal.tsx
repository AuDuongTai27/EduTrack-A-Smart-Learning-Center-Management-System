import { useRef, useState } from 'react';
import { downloadReport, type ReportCategory, type ReportFilters } from '../../../../api/reportsApi';
import ModalSurface from '../../../components/Common/ModalSurface';
import ModalIcon from '../../../components/Common/ModalIcon';

export interface ReportExportChoice { category:ReportCategory;label:string;filters:ReportFilters;ready:boolean;unavailable?:string;periodLabel?:string }
export default function ReportExportModal({choices,initialCategory,onClose,onSuccess}:{choices:ReportExportChoice[];initialCategory:ReportCategory;onClose:()=>void;onSuccess:()=>void}) {
  const [category,setCategory] = useState(initialCategory);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState('');
  const lock = useRef(false);
  const choice = choices.find(item => item.category === category);
  async function confirm() {
    if (lock.current || !choice?.ready) return;
    lock.current=true;setPending(true);setError('');
    try {await downloadReport(choice.category,choice.filters);onSuccess();onClose();}
    catch(cause) {setError(cause instanceof Error ? cause.message : 'Unable to download the report.');}
    finally {lock.current=false;setPending(false);}
  }
  return <div className="modal show d-block" tabIndex={-1}><div className="modal-dialog modal-dialog-centered"><ModalSurface className="modal-content">
    <div className="modal-header"><h5 className="modal-title"><ModalIcon name="download" />Export Report</h5><button className="btn-close" disabled={pending} onClick={onClose} aria-label="Close" /></div>
    <div className="modal-body"><dl className="report-export-details"><dt>Report</dt><dd>{choices.length > 1 ? <select className="form-select" aria-label="Report to export" value={category} disabled={pending} onChange={event => {setCategory(event.target.value as ReportCategory);setError('');}}>{choices.map(item => <option key={item.category} value={item.category}>{item.label}</option>)}</select> : choice?.label}</dd><dt>Format</dt><dd>Excel (.xlsx)</dd><dt>Scope</dt><dd>Current filters</dd>{choice?.periodLabel && <><dt>Period</dt><dd>{choice.periodLabel}</dd></>}</dl>
      {!choice?.ready && <div className="alert alert-warning" role="status">{choice?.unavailable || 'This report is loading. Please wait before downloading.'}</div>}
      {error && <div className="alert alert-danger mb-0" role="alert">{error}</div>}
    </div>
    <div className="modal-footer"><button className="btn btn-outline-secondary" disabled={pending} onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={pending || !choice?.ready} onClick={() => void confirm()}>{pending ? 'Downloading…' : 'Confirm Download'}</button></div>
  </ModalSurface></div></div>;
}
