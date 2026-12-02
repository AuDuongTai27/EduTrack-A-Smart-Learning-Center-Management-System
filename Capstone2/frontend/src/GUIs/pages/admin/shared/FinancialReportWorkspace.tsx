import { useState } from 'react';
import type { ReportData, ReportFilters } from '../../../../api/reportsApi';
import { currentFinancialPeriod, financialOverview, financialReportScopes, financialTuitionChart } from '../../../../BLL/services/financialReportPresentation';
import { reportChartModels, reportLabel, reportMonths, type ReportChartModel } from '../../../../BLL/services/reportPresentation';
import { useOverdueRead, useReportRead } from '../../../hooks/useReportRead';
import { DataState } from '../../../components/Common/DataState';
import ReportCharts from './ReportCharts';
import ReportKpis from './ReportKpis';
import ReportRecords, { ReportLoading } from './ReportRecords';
import ReportExportModal from './ReportExportModal';

type ReadState=ReturnType<typeof useReportRead>;
function ChartRead({query,title,model}:{query:ReadState;title:string;model:(data:ReportData)=>ReportChartModel}) {
  if(query.loading) return <div className="financial-chart-state"><h5>{title}</h5><ReportLoading title={`Loading ${title.toLowerCase()}…`} /></div>;
  if(query.error) return <div className="financial-chart-state"><DataState size="compact" context="reports" error title={`${title} unavailable`} message={query.error} onRetry={query.reload} /></div>;
  return query.data ? <ReportCharts model={model(query.data)} empty={query.data.rows.length === 0} /> : null;
}
export default function FinancialReportWorkspace({manager,active,exportOpen,onCloseExport}:{manager:boolean;active:boolean;exportOpen:boolean;onCloseExport:()=>void}) {
  const [period,setPeriod]=useState(currentFinancialPeriod);
  const [classId,setClassId]=useState('');
  const [invoiceFilters,setInvoiceFilters]=useState<ReportFilters>({});
  const [paymentFilters,setPaymentFilters]=useState<ReportFilters>({});
  const [recordType,setRecordType]=useState<'tuition'|'revenue'>('tuition');
  const [success,setSuccess]=useState('');
  const scopes=financialReportScopes(manager,period,classId,invoiceFilters,paymentFilters);
  const tuition=useReportRead('tuition',scopes?.tuition ?? {},active && !!scopes);
  const revenue=useReportRead('revenue',scopes?.revenue ?? {},active && !!scopes?.revenue);
  const annual=useReportRead('revenue',scopes?.annual ?? {},active && !!scopes?.annual);
  const overdue=useOverdueRead(classId,active);
  if(!active) return null;
  const records=manager && recordType === 'revenue' ? revenue : tuition;
  const category=manager ? recordType : 'tuition';
  const recordFilters=category === 'tuition' ? invoiceFilters : paymentFilters;
  const changeRecordFilter=(key:string,value:string)=>{const set=category === 'tuition' ? setInvoiceFilters : setPaymentFilters;set(previous=>({...previous,[key]:value}));setSuccess('');};
  const classOptions=[...new Map([...(tuition.options.classId ?? []),...(revenue.options.classId ?? [])].map(option=>[option.value,option])).values()];
  const years=tuition.options.year ?? [];
  const ready=(query:ReadState)=>!!scopes && !!query.data && !query.loading && !query.error;
  return <div className="financial-workspace">
    {success && <div className="alert alert-success" role="status">{success}</div>}
    <div className="card border-0 shadow-sm p-3 mb-3"><div className="report-filters">
      <label className="report-filter"><span>Reporting Month</span><select className="form-select" value={period.month} onChange={event=>{setPeriod(previous=>({...previous,month:event.target.value}));setSuccess('');}}>{reportMonths.map((label,index)=><option key={label} value={String(index+1)}>{label}</option>)}</select></label>
      <label className="report-filter"><span>Reporting Year</span><input className="form-control" aria-label="Reporting Year" type="number" min="1900" max="9998" list="financial-report-years" value={period.year} onChange={event=>{setPeriod(previous=>({...previous,year:event.target.value}));setSuccess('');}} /><datalist id="financial-report-years">{years.map(year=><option key={year.value} value={year.value} />)}</datalist></label>
      <label className="report-filter"><span>Class</span><select className="form-select" value={classId} onChange={event=>{setClassId(event.target.value);setSuccess('');}}><option value="">All Classes</option>{classOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    </div>{!scopes && <p className="financial-period-note mb-0" role="alert">Choose a valid month and year to load financial reports.</p>}
      {(invoiceFilters.status || invoiceFilters.searchTerm?.trim() || manager && (paymentFilters.paymentMethod || paymentFilters.searchTerm?.trim())) && <p className="visually-hidden" aria-label="Active financial filters">
        {(invoiceFilters.status || invoiceFilters.searchTerm?.trim()) && <span>Invoices: {invoiceFilters.status ? reportLabel(invoiceFilters.status) : 'All statuses'}{invoiceFilters.searchTerm?.trim() && <> · Search: “{invoiceFilters.searchTerm.trim()}”</>} </span>}
        {manager && (paymentFilters.paymentMethod || paymentFilters.searchTerm?.trim()) && <span>Receipts: {paymentFilters.paymentMethod ? reportLabel(paymentFilters.paymentMethod) : 'All methods'}{paymentFilters.searchTerm?.trim() && <> · Search: “{paymentFilters.searchTerm.trim()}”</>}</span>}
      </p>}
    </div>
    <ReportKpis category="tuition" metrics={financialOverview(manager,tuition.data,revenue.data,overdue.data?.totalOverdue ?? null)} />
    {(tuition.loading || manager && revenue.loading) && <p className="text-muted small" role="status">{tuition.loading && 'Loading billing-period tuition… '}{manager && revenue.loading && 'Loading monthly receipts…'}</p>}
    {tuition.error && <DataState size="compact" error title="Billing-period tuition unavailable" message={tuition.error} onRetry={tuition.reload} />}
    {manager && revenue.error && <DataState size="compact" error title="Monthly receipts unavailable" message={revenue.error} onRetry={revenue.reload} />}
    {overdue.loading && <p className="text-muted small" role="status">Loading Total Overdue…</p>}
    {overdue.error && <DataState size="compact" error title="Total Overdue unavailable" message={overdue.error} onRetry={overdue.reload} />}
    <div className={`report-charts financial-charts${manager ? ' financial-charts-manager' : ''}`}>
      <ChartRead query={tuition} title="Tuition Collection" model={financialTuitionChart} />
      {manager && <><ChartRead query={annual} title="Revenue Trend" model={data=>({...reportChartModels('revenue',data)[0],title:'Revenue Trend',note:`Yearly trend. Revenue above covers ${scopes?.label ?? 'the selected month'} only.`})} />
        <ChartRead query={revenue} title="Payment Methods" model={data=>({...reportChartModels('revenue',data)[1],title:'Payment Methods',note:`Payments received in ${scopes?.label ?? 'the selected month'}.`})} /></>}
    </div>
    <ReportRecords key={category} category={category} data={records.data} loading={records.loading} error={records.error} retry={records.reload} scope={JSON.stringify(category === 'tuition' ? scopes?.tuition : scopes?.revenue)} title={category === 'tuition' ? 'Invoices' : 'Payments'}
      controls={manager && <label className="financial-record-selector"><span className="visually-hidden">Record Type</span><select className="form-select" aria-label="Record Type" value={recordType} onChange={event=>setRecordType(event.target.value as 'tuition'|'revenue')}><option value="tuition">Invoices</option><option value="revenue">Payments</option></select></label>}
      filters={<><label className="report-filter report-search"><span>Search</span><span className="report-search-control"><i className="bi bi-search" aria-hidden="true" /><input className="form-control" type="search" placeholder={category === 'tuition' ? 'Search invoices...' : 'Search payments...'} value={recordFilters.searchTerm ?? ''} onChange={event=>changeRecordFilter('searchTerm',event.target.value)} /></span></label>
        <label className="report-filter"><span>{category === 'tuition' ? 'Invoice Status' : 'Payment Method'}</span><select className="form-select" value={category === 'tuition' ? invoiceFilters.status ?? '' : paymentFilters.paymentMethod ?? ''} onChange={event=>changeRecordFilter(category === 'tuition' ? 'status' : 'paymentMethod',event.target.value)}><option value="">{category === 'tuition' ? 'All Statuses' : 'All Payment Methods'}</option>{(records.options[category === 'tuition' ? 'status' : 'paymentMethod'] ?? []).map(option=><option key={option.value} value={option.value}>{reportLabel(option.label)}</option>)}</select></label>
        </>} />
    {exportOpen && <ReportExportModal initialCategory={category} onClose={onCloseExport} onSuccess={()=>setSuccess('Excel report download started successfully.')} choices={[
      {category:'tuition',label:'Tuition Report',filters:scopes?.tuition ?? {},periodLabel:scopes ? `${scopes.label} · Billing period` : undefined,ready:ready(tuition),unavailable:tuition.error ? 'Tuition report is unavailable. Retry the tuition read before exporting.' : !scopes ? 'Choose a valid reporting period before exporting.' : undefined},
      ...(manager ? [{category:'revenue' as const,label:'Revenue Report',filters:scopes?.revenue ?? {},periodLabel:scopes ? `${scopes.label} · Payments received` : undefined,ready:ready(revenue),unavailable:revenue.error ? 'Revenue report is unavailable. Retry the receipts read before exporting.' : !scopes ? 'Choose a valid reporting period before exporting.' : undefined}] : []),
    ]} />}
  </div>;
}
