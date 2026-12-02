import type { ReportData, ReportFilters } from '../../api/reportsApi.ts';
import { reportColor, reportMonths, type ReportChartModel } from './reportPresentation.ts';

export interface FinancialPeriod { month: string; year: string }
export interface DisplayReportMetric { label: string; value: number | null; currency: boolean; caption?: string }
export function currentFinancialPeriod(now = new Date()): FinancialPeriod {
  const parts = new Intl.DateTimeFormat('en', {timeZone:'Asia/Ho_Chi_Minh',month:'numeric',year:'numeric'}).formatToParts(now);
  return {month:parts.find(part => part.type === 'month')!.value,year:parts.find(part => part.type === 'year')!.value};
}

/** Map one calendar selection onto the existing, distinct API parameter contracts. */
export function financialReportScopes(manager: boolean, period: FinancialPeriod, classId: string, invoices: ReportFilters, payments: ReportFilters) {
  const month = Number(period.month), year = Number(period.year);
  if (!/^\d{1,2}$/.test(period.month) || !/^\d{4}$/.test(period.year) || month < 1 || month > 12 || year < 1900 || year > 9998) return null;
  const lastDay = new Date(Date.UTC(year,month,0)).getUTCDate();
  const prefix = `${year}-${String(month).padStart(2,'0')}`;
  // Explicit allowlists prevent invoice status/search from leaking into payment queries.
  const tuition: ReportFilters = {month:String(month),year:String(year),classId,status:invoices.status ?? '',searchTerm:invoices.searchTerm ?? ''};
  const receiptFilters = {classId,paymentMethod:payments.paymentMethod ?? '',searchTerm:payments.searchTerm ?? ''};
  return {
    tuition,
    revenue:manager ? {...receiptFilters,startDate:`${prefix}-01`,endDate:`${prefix}-${lastDay}`} : null,
    annual:manager ? {...receiptFilters,startDate:`${year}-01-01`,endDate:`${year}-12-31`} : null,
    label:`${reportMonths[month-1]} ${year}`,
  };
}
function metric(data: ReportData | null, label: string): number | null { return data?.metrics.find(item => item.label === label)?.value ?? null; }

/** Display approved metric values independently; never subtract receipts from billed tuition. */
export function financialOverview(manager: boolean, tuition: ReportData | null, revenue: ReportData | null, totalOverdue:number|null = null): DisplayReportMetric[] {
  return [
    {label:'Tuition Due',value:metric(tuition,'Total Tuition Due'),currency:true,caption:'Stored invoice amounts in the selected billing period.'},
    manager ? {label:'Revenue',value:metric(revenue,'Total Revenue'),currency:true,caption:'Payments received in the selected month; can include older invoices. Do not add to Collected.'}
      : {label:'Collected',value:metric(tuition,'Collected'),currency:true,caption:'Collected toward selected invoices'},
    {label:'Outstanding',value:metric(tuition,'Outstanding'),currency:true,caption:manager ? 'Remaining balances of selected billing-period invoices; not Tuition Due minus Revenue.' : 'Remaining balances of selected billing-period invoices.'},
    {label:'Total Overdue',value:totalOverdue,currency:true,caption:'Unpaid balances past their due date as of today in Vietnam, across all billing periods and years. Class filter applies; detail filters and pending adjustments do not.'},
  ];
}
export function financialTuitionChart(data: ReportData): ReportChartModel {
  return {title:'Tuition Collection',kind:'column',currency:true,
    points:[{label:'Collected',value:metric(data,'Collected')!,color:reportColor('collected')},{label:'Outstanding',value:metric(data,'Outstanding')!,color:reportColor('outstanding')}],
    note:'Billing-period invoices; collection can include payments received in other months.'};
}
