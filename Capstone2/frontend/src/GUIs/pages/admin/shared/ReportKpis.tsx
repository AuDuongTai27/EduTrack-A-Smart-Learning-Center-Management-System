import type { ReportCategory } from '../../../../api/reportsApi';
import type { DisplayReportMetric } from '../../../../BLL/services/financialReportPresentation';
import ManagementDashboardKpi from '../../../components/admin/ManagementDashboardKpi';
import { useId } from 'react';

const classIcons:Record<string,string>={'Total Classes':'bi-collection','Upcoming Classes':'bi-calendar-event','Active Classes':'bi-book','Inactive Classes':'bi-pause-circle','Completed Classes':'bi-check-circle'};
function KpiInfo({label,caption}:{label:string;caption:string}) {
  const id=useId();
  return <span className="report-kpi-info"><button type="button" aria-label={`About ${label}`} aria-describedby={id}><i className="bi bi-info-circle" aria-hidden="true" /></button><span className="report-info-tooltip" role="tooltip" id={id}>{caption}</span></span>;
}

function presentation(category: ReportCategory, label: string) {
  const tone = /Overdue|Locked/.test(label) ? 'danger' : /Outstanding|Balance|Upcoming/.test(label) ? 'warning' : /Inactive/.test(label) ? 'muted' : /Collected|Active|Completed|Cash|Revenue/.test(label) ? 'success' : 'primary';
  const kind = category === 'students' ? 'student' : category === 'classes' ? 'class' : /Overdue/.test(label) ? 'overdue' : /Outstanding|Balance/.test(label) ? 'outstanding' : label === 'Total Transactions' || /Tuition Due/.test(label) ? 'approval' : 'collected';
  return {tone,kind} as const;
}
export default function ReportKpis({category,metrics}:{category:ReportCategory;metrics:DisplayReportMetric[]}) {
  return <div className={`report-metrics${category === 'classes' ? ' report-metrics-five' : ''}`}>
    {metrics.map(metric => {const view=presentation(category,metric.label);return <div className="report-kpi" data-tone={view.tone} data-metric={metric.label} key={metric.label}>
      <ManagementDashboardKpi kind={view.kind} title={metric.label} value={metric.value} currency={metric.currency ? 'VND' : undefined} iconName={category === 'classes' ? classIcons[metric.label] : undefined} />
      {metric.caption && <KpiInfo label={metric.label} caption={metric.caption} />}
    </div>;})}
  </div>;
}
