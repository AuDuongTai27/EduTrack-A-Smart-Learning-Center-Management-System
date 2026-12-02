import { useRef, useState, type KeyboardEvent } from 'react';
import type { ReportFilters } from '../../../../api/reportsApi';
import PageHeader from '../../../components/Common/PageHeader';
import { DataState } from '../../../components/Common/DataState';
import ModalIcon from '../../../components/Common/ModalIcon';
import { reportChartModels, reportLabel } from '../../../../BLL/services/reportPresentation';
import { useReportRead } from '../../../hooks/useReportRead';
import ReportCharts from './ReportCharts';
import ReportKpis from './ReportKpis';
import ReportRecords, { ReportLoading } from './ReportRecords';
import ReportExportModal from './ReportExportModal';
import FinancialReportWorkspace from './FinancialReportWorkspace';
import '../../../../assets/css/management-class-detail.css';
import './reports-workspace.css';

type WorkspaceTab='financial'|'students'|'classes';
const names:Record<WorkspaceTab,string>={financial:'Financial',students:'Students',classes:'Classes'};
const icons:Record<WorkspaceTab,string>={financial:'bi-bar-chart-line',students:'bi-mortarboard',classes:'bi-collection'};
export default function ReportsWorkspace({manager}:{manager:boolean}) {
  const [category,setCategory]=useState<WorkspaceTab>('financial');
  const [filters,setFilters]=useState<ReportFilters>({});
  const scopes=useRef<Partial<Record<WorkspaceTab,ReportFilters>>>({});
  const [modal,setModal]=useState(false);const [success,setSuccess]=useState('');
  const reportCategory=category === 'classes' ? 'classes' : 'students';
  const query=useReportRead(reportCategory,filters,category !== 'financial');
  const tabs:WorkspaceTab[]=manager ? ['financial','students','classes'] : ['financial','students'];
  function selectReport(next:WorkspaceTab) {
    if(next === category) return;
    scopes.current[category]=filters;setCategory(next);setFilters(scopes.current[next] ?? {});setSuccess('');setModal(false);
  }
  function navigateTabs(event:KeyboardEvent<HTMLButtonElement>,index:number) {
    const target=event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length-1 : event.key === 'ArrowRight' ? (index+1)%tabs.length : event.key === 'ArrowLeft' ? (index+tabs.length-1)%tabs.length : null;
    if(target == null) return;
    event.preventDefault();selectReport(tabs[target]);document.getElementById(`report-tab-${tabs[target]}`)?.focus();
  }
  function change(key:string,value:string) {setFilters(current=>({...current,[key]:value}));setSuccess('');}
  function select(key:string,label:string,all:string) {
    return <label className="report-filter"><span>{label}</span><select className="form-select" value={filters[key] ?? ''} onChange={event=>change(key,event.target.value)}><option value="">{all}</option>{(query.options[key] ?? []).map(option=><option key={option.value} value={option.value}>{key === 'status' ? reportLabel(option.label) : option.label}</option>)}</select></label>;
  }
  return <div className="reports-workspace">
    <PageHeader title="Reports & Analytics" breadcrumbItems={[{label:manager ? 'Center Manager' : 'Admin Staff',path:manager ? '/center-manager' : '/admin-staff'},{label:'Reports'}]} action={<button className="btn btn-primary d-inline-flex align-items-center gap-2" disabled={category !== 'financial' && (query.loading || !!query.error || !query.data)} onClick={()=>{setSuccess('');setModal(true);}}><ModalIcon name="download" />Export Excel</button>} />
    <nav className="cd-tabs report-tabs" role="tablist" aria-label="Report categories">{tabs.map((tab,index)=><button key={tab} id={`report-tab-${tab}`} role="tab" aria-selected={category === tab} aria-controls="report-panel" tabIndex={category === tab ? 0 : -1} className={category === tab ? 'active' : ''} onKeyDown={event=>navigateTabs(event,index)} onClick={()=>selectReport(tab)}><i className={`bi ${icons[tab]}`} aria-hidden="true" />{names[tab]}</button>)}</nav>
    <div id="report-panel" role="tabpanel" aria-labelledby={`report-tab-${category}`}>
      <FinancialReportWorkspace manager={manager} active={category === 'financial'} exportOpen={category === 'financial' && modal} onCloseExport={()=>setModal(false)} />
      {category !== 'financial' && <>
        {success && <div className="alert alert-success" role="status">{success}</div>}
        <div className="card border-0 shadow-sm p-3 mb-3"><div className="report-filters">
          <label className="report-filter report-search"><span>Search</span><span className="report-search-control"><i className="bi bi-search" aria-hidden="true" /><input className="form-control" type="search" placeholder={`Search ${category}...`} value={filters.searchTerm ?? ''} onChange={event=>change('searchTerm',event.target.value)} /></span></label>
          {select('gradeId','Grade','All Grades')}{category === 'classes' && select('subjectId','Subject','All Subjects')}{select('status','Status','All Statuses')}
        </div></div>
        {query.loading ? <ReportLoading /> : query.error ? <DataState context="reports" error message={query.error} onRetry={query.reload} /> : query.data && <>
          <ReportKpis category={reportCategory} metrics={query.data.metrics} />
          {category === 'students' && <div className="report-charts">{reportChartModels(reportCategory,query.data).map(model=><ReportCharts key={`${category}-${model.title}`} model={model} empty={query.data!.rows.length === 0} />)}</div>}
          <ReportRecords key={category} category={reportCategory} data={query.data} scope={JSON.stringify(filters)} loading={query.loading} error={query.error} retry={query.reload} />
        </>}
        {modal && <ReportExportModal initialCategory={reportCategory} choices={[{category:reportCategory,label:category === 'students' ? 'Student Report' : 'Class Report',filters,ready:!!query.data && !query.loading && !query.error}]} onClose={()=>setModal(false)} onSuccess={()=>setSuccess('Excel report download started successfully.')} />}
      </>}
    </div>
  </div>;
}
