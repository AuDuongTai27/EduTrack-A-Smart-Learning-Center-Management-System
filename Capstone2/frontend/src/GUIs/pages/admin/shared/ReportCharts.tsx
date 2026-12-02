import { useEffect, useId, useRef, useState } from 'react';
import { reportChartPercentages, type ReportChartModel } from '../../../../BLL/services/reportPresentation';
import { formatVND } from '../../../utils/formatCurrency';

const compact = new Intl.NumberFormat('en', {notation:'compact',maximumFractionDigits:1});
function money(value: number, currency: boolean) { return currency ? formatVND(value) : value.toLocaleString('en'); }

/** Responsive SVG charts: no global script, external runtime or additional package. */
export default function ReportCharts({ model, empty }: { model: ReportChartModel; empty: boolean }) {
  const titleId = useId();
  const infoId = useId();
  const tooltipId = useId();
  const container = useRef<HTMLElement>(null);
  const [chartWidth, setChartWidth] = useState(600);
  useEffect(() => {
    const observer = new ResizeObserver(entries => setChartWidth(Math.max(280,entries[0].contentRect.width)));
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const [hovered, setHovered] = useState<number | null>(null);
  const { points, currency } = model;
  const total = points.reduce((sum,p) => sum+p.value,0);
  const isDonut = model.kind === 'donut' && points.every(p => p.value >= 0);
  const maxValue = Math.max(...points.map(p => p.value),1);
  const minValue = Math.min(...points.map(p => p.value),0);
  const rawStep = (maxValue-minValue)/4;
  const base = 10**Math.floor(Math.log10(rawStep));
  const step = Math.max(currency ? 0 : 1,Math.ceil(rawStep/base)*base);
  const upper = Math.ceil(maxValue/step)*step;
  const lower = Math.floor(minValue/step)*step;
  const width = Math.max(chartWidth,points.length > 12 ? points.length*46+95 : 0), height = 252, left = currency ? 62 : 40, right = 14, top = 16, bottom = 64;
  const plotHeight = height-top-bottom;
  const y = (value: number) => top+(upper-value)/(upper-lower)*plotHeight;
  const slot = (width-left-right)/Math.max(1,points.length);
  const monthAxis = points.every(point => /^[A-Z][a-z]{2} \d{4}$/.test(point.label));
  const years = new Set(points.map(point=>point.label.slice(-4)));
  const shortMonths = monthAxis && years.size === 1 && (model.title === 'Revenue Trend' || model.title.includes(points[0]?.label.slice(-4) ?? ''));
  const labelStride = monthAxis ? Math.max(1,Math.ceil(points.length*(shortMonths ? 24 : 36)/(width-left-right))) : 1;
  const selected = hovered == null ? null : points[hovered];
  const percentages = currency ? reportChartPercentages(points) : points.map(()=>null);
  const percentage = (value:number) => `${value.toLocaleString('en',{maximumFractionDigits:1})}%`;
  const circumference = 2*Math.PI*72;
  const horizontalLeft=Math.min(230,Math.max(115,chartWidth*.36));
  const horizontalWidth=Math.max(70,chartWidth-horizontalLeft-40);
  const horizontalMax=Math.max(1,...points.map(point=>point.value));
  const horizontalStep=Math.max(1,Math.ceil(horizontalMax/4));
  const horizontalUpper=Math.ceil(horizontalMax/horizontalStep)*horizontalStep;
  return <section ref={container} className="card user-list-card report-chart" aria-labelledby={titleId}>
    <div className="report-section-header"><h5 id={titleId}>{model.title}</h5><div className="report-chart-meta">{currency && <span>VND</span>}{model.note && <span className="report-chart-info"><button type="button" aria-label={`About ${model.title}`} aria-describedby={infoId}><i className="bi bi-info-circle" aria-hidden="true" /></button><span id={infoId} role="tooltip" className="report-info-tooltip">{model.note}</span></span>}</div></div>
    {empty || !points.length || isDonut && total === 0 ? <div className="report-chart-empty"><i className="bi bi-bar-chart" aria-hidden="true" /><span>No matching data to chart.</span></div> : <>
      <div className={model.kind === 'horizontal' ? 'report-horizontal-layout' : isDonut ? 'report-donut-layout' : 'report-column-layout'}>
        {model.kind === 'horizontal' ? <div className="report-horizontal-scroll"><svg className="report-horizontal" viewBox={`0 0 ${chartWidth} ${points.length*44+32}`} style={{height:points.length*44+32}} role="img" aria-label={`${model.title}: ${points.map(point=>`${point.label}, ${point.value}`).join('; ')}`}>
          {Array.from({length:horizontalUpper/horizontalStep+1},(_,index)=>index*horizontalStep).map(value=><g key={value}><line x1={horizontalLeft+value/horizontalUpper*horizontalWidth} x2={horizontalLeft+value/horizontalUpper*horizontalWidth} y1="25" y2={points.length*44+28} stroke="#e3ebe6" strokeDasharray="3 4" /><text x={horizontalLeft+value/horizontalUpper*horizontalWidth} y="15" textAnchor="middle" className="report-axis-label">{value}</text></g>)}
          {points.map((point,index)=>{const center=48+index*44,bar=point.value/horizontalUpper*horizontalWidth,limit=Math.max(10,Math.floor((horizontalLeft-14)/7));return <g key={point.id ?? point.label} data-point-id={point.id} className="report-chart-point" tabIndex={0} onMouseEnter={()=>setHovered(index)} onMouseLeave={()=>setHovered(null)} onFocus={()=>setHovered(index)} onBlur={()=>setHovered(null)} aria-label={`${point.label}: ${point.value}`} aria-describedby={hovered === index ? tooltipId : undefined}>
            <rect x="0" y={center-20} width={chartWidth} height="40" fill="transparent" />
            <text x="0" y={center+4} className="report-axis-label">{point.label.length>limit ? `${point.label.slice(0,limit-1)}…` : point.label}</text>
            <rect x={horizontalLeft} y={center-9} width={bar} height="18" rx="4" fill={point.color} opacity={hovered==null||hovered===index?1:.65} />
            <rect className="report-focus-ring" x={horizontalLeft-4} y={center-13} width={Math.max(6,bar)+8} height="26" rx="6" />
            <text x={chartWidth-2} y={center+4} textAnchor="end" className="report-horizontal-count">{point.value}</text>
          </g>;})}
        </svg></div> : isDonut ? <svg className="report-donut" viewBox="20 20 200 200" role="img" aria-label={`${model.title}: ${points.map(p => `${p.label}, ${money(p.value,currency)}`).join('; ')}`}>
          <circle cx="120" cy="120" r="72" fill="none" stroke="#eef4f0" strokeWidth="32" />
          {points.map((point,index) => { const length=point.value/total*circumference; const offset=points.slice(0,index).reduce((sum,item) => sum+item.value,0)/total*circumference;
            return <circle className="report-chart-point report-donut-segment" key={point.label} cx="120" cy="120" r="72" fill="none" stroke={point.color} strokeWidth={hovered === index ? 35 : 32} strokeDasharray={`${length} ${circumference-length}`} strokeDashoffset={-offset} transform="rotate(-90 120 120)" tabIndex={point.value > 0 ? 0 : -1} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} aria-describedby={hovered === index ? tooltipId : undefined} aria-label={`${point.label}: ${money(point.value,currency)}`} />;
          })}
          <text x="120" y="113" textAnchor="middle" className="report-donut-caption">Total</text>
          <text x="120" y="140" textAnchor="middle" className="report-donut-value">{currency ? compact.format(total) : total.toLocaleString('en')}</text>
          {currency && <text x="120" y="161" textAnchor="middle" className="report-donut-caption">VND</text>}
        </svg> : <div className="report-plot-scroll"><svg viewBox={`0 0 ${width} ${height}`} style={{minWidth:points.length > 12 ? `${points.length*46}px` : undefined}} className="report-columns" role="img" aria-label={`${model.title}: ${points.map(p => `${p.label}, ${money(p.value,currency)}`).join('; ')}`}>
          {Array.from({length:Math.round((upper-lower)/step)+1},(_,i) => lower+i*step).map(value => <g key={value}><line x1={left} x2={width-right} y1={y(value)} y2={y(value)} stroke="#e3ebe6" strokeDasharray="3 4" /><text x={left-10} y={y(value)+4} textAnchor="end" className="report-axis-label">{currency ? compact.format(value) : Number.isInteger(value) ? value : ''}</text></g>)}
          <line x1={left} x2={width-right} y1={y(0)} y2={y(0)} stroke="#b9ccc0" />
          {points.map((point,index) => {const x=left+slot*(index+.5);const barWidth=Math.min(slot*.48,64);const zero=y(0);const valueY=y(point.value);const label=shortMonths ? point.label.slice(0,3) : point.label.length > 22 ? `${point.label.slice(0,20)}…` : point.label;
            return <g className="report-chart-point" key={point.label} tabIndex={0} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} aria-describedby={hovered === index ? tooltipId : undefined} aria-label={`${point.label}: ${money(point.value,currency)}`}>
              <rect x={x-slot/2} y={top} width={slot} height={plotHeight} fill="transparent" />
              <rect x={x-barWidth/2} y={Math.min(zero,valueY)} width={barWidth} height={Math.max(point.value === 0 ? 0 : 2,Math.abs(zero-valueY))} rx="5" fill={point.color} opacity={hovered == null || hovered === index ? 1 : .65} />
              <rect className="report-focus-ring" x={x-barWidth/2-4} y={Math.min(zero,valueY)-4} width={barWidth+8} height={Math.max(6,Math.abs(zero-valueY))+8} rx="7" />
              {(index === 0 || index === points.length-1 || index%labelStride === 0 && index < points.length-labelStride) && <text x={x} y={height-37} textAnchor="middle" className={`report-axis-label${shortMonths ? ' report-month-label' : ''}`}>{label.includes(' ') && (label.length > 14 || /^[A-Z][a-z]{2} \d{4}$/.test(label)) ? <>{label.slice(0,label.lastIndexOf(' '))}<tspan x={x} dy="16">{label.slice(label.lastIndexOf(' ')+1)}</tspan></> : label}</text>}
            </g>;
          })}
        </svg></div>}
        {isDonut && <ul className="report-chart-legend">{points.map((point,index) => <li key={point.label} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)}><span className="report-legend-dot" style={{backgroundColor:point.color}} /><span>{point.label}</span><strong>{money(point.value,currency)}{percentages[index] != null && <small className="report-chart-percentage">{percentage(percentages[index]!)}</small>}</strong></li>)}</ul>}
      </div>
      {selected && <div id={tooltipId} role="tooltip" className="report-chart-tooltip"><span className="report-legend-dot" style={{backgroundColor:selected.color}} /><span>{selected.label}</span><strong>{money(selected.value,currency)}</strong>{isDonut && percentages[hovered!] != null && <span>{percentage(percentages[hovered!]!)}</span>}</div>}
    </>}
  </section>;
}
