import { getAuthHeaders } from './authApi';

export type ReportCategory = 'students' | 'classes' | 'tuition' | 'revenue';
export type ReportFilters = Record<string, string>;
export interface TuitionOverdueSummary { totalOverdue:number;classId:number|null;generatedAt:string;scope:string }
export interface ReportData {
  title: string; centerName: string; generatedAt: string;
  filters: Record<string, string>;
  options: Record<string, { value: string; label: string }[]>;
  columns: { label: string; type: string }[];
  metrics: { label: string; value: number; currency: boolean }[];
  charts: { title: string; currency: boolean; points: { label: string; value: number }[] }[];
  rows: { id: number; cells: (string | number | null)[] }[];
}
const base = import.meta.env.VITE_API_URL || '/api';
async function request(category: ReportCategory | 'tuition/overdue', filters: ReportFilters, exportFile: boolean, signal?: AbortSignal) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
  const response = await fetch(`${base}/reports/${category}${exportFile ? '/export' : ''}?${query}`, { headers: getAuthHeaders(), signal });
  if (!response.ok) {
    if (response.status === 401) throw new Error('Your session has expired. Please sign in again.');
    if (response.status === 403) throw new Error('You do not have permission to access this report.');
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Unable to load the report. Please try again.');
  }
  return response;
}
export async function readReport(category: ReportCategory, filters: ReportFilters, signal: AbortSignal): Promise<ReportData> {
  return (await request(category, filters, false, signal)).json();
}
export async function readTuitionOverdue(classId:string,signal:AbortSignal):Promise<TuitionOverdueSummary> {
  return (await request('tuition/overdue',{classId},false,signal)).json();
}
export async function downloadReport(category: ReportCategory, filters: ReportFilters) {
  const response = await request(category, filters, true);
  if (!response.headers.get('content-type')?.includes('spreadsheetml')) throw new Error('The server did not return an Excel workbook. Please retry.');
  const blob = await response.blob();
  const filename = response.headers.get('content-disposition')?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i)?.[1]
    || `EduTrack_${({students:'Student',classes:'Class',tuition:'Tuition',revenue:'Revenue'})[category]}_Report_${new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Ho_Chi_Minh'}).replaceAll('-', '')}.xlsx`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = decodeURIComponent(filename);
  try { document.body.appendChild(link); link.click(); }
  finally { link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
