import type { ReportCategory, ReportData } from '../../api/reportsApi.ts';

export const reportMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const paymentLabels: Record<string, string> = { bank_transfer: 'Bank Transfer', vnpay: 'VNPay', cash: 'Cash', momo: 'MoMo' };
export function reportLabel(value: string): string {
  return paymentLabels[value.trim().toLowerCase()] ?? value.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}
export function reportStudentName(value: string): string { return value.replace(/ \([^()]*\)$/, ''); }
export function reportDateLabel(value:string,time=false) {
  const [date,clock]=value.split('T');const [year,month,day]=date.split('-');
  return `${day}/${month}/${year}${time ? ` ${clock?.slice(0,5) ?? ''}` : ''}`;
}

export interface ReportChartPoint { id?:number; label: string; value: number; color: string }
export interface ReportChartModel { title: string; kind: 'column' | 'donut' | 'horizontal'; currency: boolean; points: ReportChartPoint[]; note?: string }
/** Display-only proportions: zero, negative and non-finite totals have no pie percentages. */
export function reportChartPercentages(points: {value:number}[]): (number | null)[] {
  const total=points.reduce((sum,point)=>sum+point.value,0);
  const valid=Number.isFinite(total) && total>0 && points.every(point=>Number.isFinite(point.value) && point.value>=0);
  return points.map(point=>valid ? point.value/total*100 : null);
}
const palette = ['#078444', '#438ac2', '#9674b8', '#d59b39', '#679c91', '#7b8794'];
export function reportColor(label: string, index = 0): string {
  const semantic: Record<string, string> = { active:'#078444', upcoming:'#438ac2', inactive:'#78858c', completed:'#39a176', locked:'#dc3545', collected:'#078444', outstanding:'#d59b39', overdue:'#dc5b61', cash:'#078444', bank_transfer:'#438ac2', vnpay:'#d59b39', momo:'#9674b8' };
  return semantic[label.toLowerCase()] ?? ['#679c91','#d1766b','#597a9c','#a38b62'][index % 4];
}

/** Presentation only. All financial values remain those returned by the report API. */
export function reportChartModels(category: ReportCategory, data: ReportData): ReportChartModel[] {
  if (category === 'classes') return [];
  if (category === 'tuition') return [{ title:'Tuition Collection', kind:'column', currency:true,
    points:['Collected','Outstanding','Overdue'].map(label => ({label, value:data.metrics.find(metric => metric.label === label)!.value,color:reportColor(label)})),
    note:'Overdue is included in Outstanding.' }];
  return data.charts.map((chart,index) => {
    let points = chart.points.map((point,i) => ({...point,label:category === 'revenue' && index === 1 ? reportLabel(point.label) : point.label,color:reportColor(point.label,i)}));
    if (category === 'revenue' && index === 0) {
      const dateMonth = (value?: string) => { const parts = value?.split('/'); return parts?.length === 3 ? Number(parts[2])*12+Number(parts[1])-1 : null; };
      const start = dateMonth(data.filters['Payment From']); const end = dateMonth(data.filters['Payment Through']);
      if (start != null && end != null && end >= start) {
        const actual = new Map(chart.points.map(point => [point.label,point.value]));
        points = Array.from({length:end-start+1},(_,offset) => {
          const month = start+offset, year = Math.floor(month/12), index = month%12;
          const key = `${year}-${String(index+1).padStart(2,'0')}`;
          return { label:`${reportMonths[index].slice(0,3)} ${year}`,value:actual.get(key) ?? 0,color:palette[0] };
        });
      }
    }
    return {title:category === 'revenue' && index === 0 ? 'Monthly Revenue' : chart.title,kind:category === 'revenue' && index === 1 ? 'donut' : 'column',currency:chart.currency,points};
  });
}
