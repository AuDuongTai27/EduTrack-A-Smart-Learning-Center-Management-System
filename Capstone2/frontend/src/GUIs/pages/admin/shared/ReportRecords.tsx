import { useState, type ReactNode } from 'react';
import type { ReportCategory, ReportData } from '../../../../api/reportsApi';
import { reportDateLabel, reportLabel, reportStudentName } from '../../../../BLL/services/reportPresentation';
import Pagination from '../../../components/Common/Pagination';
import TableToolbar from '../../../components/Common/TableToolbar';
import DotStatusBadge from '../../../components/Common/DotStatusBadge';
import InitialsAvatar from '../../../components/Common/InitialsAvatar';
import { DataState } from '../../../components/Common/DataState';
import ModalSurface from '../../../components/Common/ModalSurface';
import ModalIcon from '../../../components/Common/ModalIcon';
import { formatVND } from '../../../utils/formatCurrency';

const titles:Record<ReportCategory,string>={tuition:'Tuition Records',revenue:'Payment Transactions',students:'Student Details',classes:'Class Details'};
function ReportCell({value,type,label,category}:{value:string|number|null;type:string;label:string;category:ReportCategory}) {
  if(value == null || value === '') return <>—</>;
  if(type === 'currency') return <>{formatVND(Number(value))}</>;
  if(type === 'date' || type === 'datetime') return <>{reportDateLabel(String(value),type === 'datetime')}</>;
  if(type === 'status') return <DotStatusBadge status={reportLabel(String(value))} account={category === 'students'} />;
  if(label === 'Payment Method') return <>{reportLabel(String(value))}</>;
  if(label === 'Student') {const name=reportStudentName(String(value));return <span className="report-student"><InitialsAvatar name={name} /><strong>{name}</strong></span>;}
  return <>{value}</>;
}
export function ReportLoading({title='Loading report…'}:{title?:string}) {return <div className="card border-0 p-4 text-center" role="status" aria-live="polite"><span className="spinner-border spinner-border-sm text-success mx-auto mb-2" />{title}</div>;}

export default function ReportRecords({category,data,scope,loading,error,retry,controls,filters,title}:{category:ReportCategory;data:ReportData|null;scope:string;loading:boolean;error:string|null;retry:()=>void;controls?:ReactNode;filters?:ReactNode;title?:string}) {
  const [pagination,setPagination]=useState({scope,page:1});
  // Same ten-row management page size used by Students, Classes, Users and Tuition.
  const size=10;
  const [detail,setDetail]=useState<{scope:string;row:ReportData['rows'][number]}|null>(null);
  const page = pagination.scope === scope ? pagination.page : 1;
  const safePage=Math.min(page,Math.max(1,Math.ceil((data?.rows.length ?? 0)/size)));
  const visible=data?.rows.slice((safePage-1)*size,safePage*size) ?? [];
  const columns=data?.columns.map((column,index)=>({...column,index})).filter(column=>category !== 'tuition' || column.label !== 'Invoice Reference') ?? [];
  const activeDetail=detail?.scope === scope ? detail.row : null;
  return <>
    <section className="card user-list-card report-details" data-record-category={category}>
      <div className="report-section-header"><h5>{title ?? titles[category]}</h5>{controls}</div>
      {filters && <div className="financial-record-filters report-filters">{filters}</div>}
      {loading ? <ReportLoading title={`Loading ${category === 'revenue' ? 'payment transactions' : 'report records'}…`} /> : error ? <DataState context="reports" error title={`${titles[category]} unavailable`} message={error} onRetry={retry} /> : data && <>
        <TableToolbar totalItems={data.rows.length} totalLabel="Total records" />
        {data.rows.length ? <div className="table-responsive"><table className="table user-table table-hover align-middle mb-0"><thead className="table-light"><tr><th>No.</th>{columns.map(column=><th key={column.label} className={column.type === 'currency' ? 'text-end' : ''}>{column.label}</th>)}{category === 'tuition' && <th>Action</th>}</tr></thead>
          <tbody>{visible.map((row,index)=><tr key={row.id}><td>{(safePage-1)*size+index+1}</td>{columns.map(column=>{const value=row.cells[column.index];return <td key={column.label} data-column={column.label} className={`${['currency','number','date','datetime','status'].includes(column.type) ? 'text-nowrap' : ''}${column.type === 'currency' ? ' text-end report-amount' : ''}`}><span className="report-cell" title={typeof value === 'string' && column.label !== 'Student' ? value : undefined}><ReportCell value={value} type={column.type} label={column.label} category={category} /></span></td>;})}{category === 'tuition' && <td><button className="btn btn-sm btn-outline-primary" onClick={()=>setDetail({scope,row})}><i className="bi bi-eye me-1" aria-hidden="true" />Details</button></td>}</tr>)}</tbody>
        </table></div> : <DataState context="reports" title="No matching records" description="Try changing the report filters." />}
        <Pagination currentPage={safePage} totalItems={data.rows.length} entriesPerPage={size} itemLabel="records" onPageChange={next=>setPagination({scope,page:next})} />
      </>}
    </section>
    {activeDetail && data && <div className="modal show d-block" tabIndex={-1}><div className="modal-dialog modal-dialog-centered"><ModalSurface className="modal-content"><div className="modal-header"><h5 className="modal-title"><ModalIcon name="tuition" />Tuition Record Details</h5><button className="btn-close" onClick={()=>setDetail(null)} aria-label="Close" /></div><div className="modal-body"><dl>{data.columns.map((column,index)=><div key={column.label} className="mb-2"><dt>{column.label}</dt><dd><ReportCell value={activeDetail.cells[index]} type={column.type} label={column.label} category={category} /></dd></div>)}</dl></div><div className="modal-footer"><button className="btn btn-secondary" onClick={()=>setDetail(null)}>Close</button></div></ModalSurface></div></div>}
  </>;
}
