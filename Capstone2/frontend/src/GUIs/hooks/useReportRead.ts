import { useEffect, useState } from 'react';
import { readReport, readTuitionOverdue, type ReportCategory, type ReportData, type ReportFilters, type TuitionOverdueSummary } from '../../api/reportsApi';

/** Independent, abortable report reads. A new scope never exposes the previous scope's data. */
export function useReportRead(category: ReportCategory, filters: ReportFilters, enabled = true) {
  const serialized = JSON.stringify(filters);
  const [revision,setRevision] = useState(0);
  const scope = `${category}:${serialized}:${revision}`;
  const [result,setResult] = useState<{scope:string;data:ReportData | null;error:string | null;options:ReportData['options']}>({scope:'',data:null,error:null,options:{}});
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      readReport(category,JSON.parse(serialized) as ReportFilters,controller.signal).then(data => {
        if (!controller.signal.aborted) setResult({scope,data,error:null,options:data.options});
      }).catch(cause => {
        if (!controller.signal.aborted) setResult(previous=>({scope,data:null,error:cause instanceof Error ? cause.message : 'Unable to load this report.',options:previous.options}));
      });
    },180);
    return () => { controller.abort(); window.clearTimeout(timer); };
  },[category,serialized,scope,enabled]);
  const current = enabled && result.scope === scope;
  return {data:current ? result.data : null,error:current ? result.error : null,options:enabled ? result.options : {},loading:enabled && !current,reload:() => setRevision(value => value+1)};
}

/** Debt scope deliberately contains only class; month/year and detail filters cannot affect it. */
export function useOverdueRead(classId:string,enabled=true) {
  const [revision,setRevision]=useState(0);
  const scope=`${classId}:${revision}`;
  const [result,setResult]=useState<{scope:string;data:TuitionOverdueSummary|null;error:string|null}>({scope:'',data:null,error:null});
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    readTuitionOverdue(classId,controller.signal).then(data=>{if(!controller.signal.aborted)setResult({scope,data,error:null});})
      .catch(cause=>{if(!controller.signal.aborted)setResult({scope,data:null,error:cause instanceof Error?cause.message:'Total Overdue could not be loaded.'});});
    return()=>controller.abort();
  },[classId,scope,enabled]);
  const current=enabled&&result.scope===scope;
  return {data:current?result.data:null,error:current?result.error:null,loading:enabled&&!current,reload:()=>setRevision(value=>value+1)};
}
