import assert from 'node:assert/strict';
import test from 'node:test';
import { reportChartModels, reportColor, reportLabel, reportStudentName } from '../src/BLL/services/reportPresentation.ts';

function freeze(value) { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
const report = overrides => freeze({filters:{},metrics:[],charts:[],rows:[],...overrides});

test('tuition comparison preserves approved amounts, including overpayment and overdue subset', () => {
  const data=report({metrics:[{label:'Collected',value:125},{label:'Outstanding',value:40},{label:'Overdue',value:15},{label:'Total Tuition Due',value:140}]});
  const before=JSON.stringify(data), chart=reportChartModels('tuition',data)[0];
  assert.equal(chart.kind,'column');
  assert.deepEqual(chart.points.map(p=>[p.label,p.value]),[['Collected',125],['Outstanding',40],['Overdue',15]]);
  assert.match(chart.note,/included in Outstanding/);
  assert.equal(JSON.stringify(data),before);
});

test('successful full-year revenue scope confirms zero months without altering financial data', () => {
  const data=report({filters:{'Payment From':'01/01/2026','Payment Through':'31/12/2026'},charts:[{title:'Revenue by Month',currency:true,points:[{label:'2026-12',value:235}]},{title:'Revenue by Payment Method',currency:true,points:[{label:'bank_transfer',value:100},{label:'momo',value:120},{label:'legacy_method',value:15}]}]});
  const before=JSON.stringify(data), charts=reportChartModels('revenue',data);
  assert.equal(charts[0].points.length,12);
  assert.deepEqual(charts[0].points.map(p=>p.value),[0,0,0,0,0,0,0,0,0,0,0,235]);
  assert.equal(charts[0].points[0].label,'Jan 2026');assert.equal(charts[0].points[11].label,'Dec 2026');
  assert.equal(charts[1].kind,'donut');assert.deepEqual(charts[1].points.map(p=>p.label),['Bank Transfer','MoMo','Legacy Method']);
  assert.equal(charts[1].points.reduce((sum,p)=>sum+p.value,0),235);
  assert.equal(JSON.stringify(data),before);
});

test('custom range monthly display stays chronological across Vietnam year boundaries', () => {
  const data=report({filters:{'Payment From':'15/11/2026','Payment Through':'10/01/2027'},charts:[{title:'Revenue by Month',currency:true,points:[{label:'2027-01',value:20},{label:'2026-11',value:10}]}]});
  assert.deepEqual(reportChartModels('revenue',data)[0].points.map(p=>[p.label,p.value]),[['Nov 2026',10],['Dec 2026',0],['Jan 2027',20]]);
});

test('missing scope never invents a zero-month timeline', () => {
  const data=report({charts:[{title:'Revenue by Month',currency:true,points:[]}]});
  assert.deepEqual(reportChartModels('revenue',data)[0].points,[]);
});

test('student grades retain actual persisted names and Unassigned', () => {
  const data=report({charts:[{title:'Students by Grade',currency:false,points:[{label:'Historical 9A',value:3},{label:'Unassigned',value:1}]}]});
  assert.deepEqual(reportChartModels('students',data)[0].points.map(p=>[p.label,p.value]),[['Historical 9A',3],['Unassigned',1]]);
});

test('Classes produces no chart and preserves existing counts and status statistics', () => {
  const data=report({columns:[{label:'Class'},{label:'Students'}],rows:[{id:11,cells:['Same name',2]},{id:12,cells:['Same name',0]},{id:13,cells:['Legacy class',1]}],metrics:[{label:'Active Classes',value:2},{label:'Inactive Classes',value:1}],charts:[{title:'Class Status Distribution',currency:false,points:[{label:'active',value:2},{label:'inactive',value:1}]}]});
  const before=JSON.stringify(data);
  assert.deepEqual(reportChartModels('classes',data),[]);
  assert.equal(reportColor('active'),'#078444');assert.equal(reportColor('inactive'),'#78858c');
  assert.equal(JSON.stringify(data),before);
});

test('Classes chart removal leaves complete larger-result counts available for tables and exports',()=>{
  const rows=Array.from({length:25},(_,index)=>({id:index+1,cells:[`Class ${index+1}`,index%3]}));
  const data=report({columns:[{label:'Class'},{label:'Students'}],rows});
  assert.deepEqual(reportChartModels('classes',data),[]);
  assert.equal(data.rows.length,25);assert.equal(data.rows[24].id,25);assert.equal(data.rows[0].cells[1],0);
});

test('display labels leave names, export text and raw filter values untouched', () => {
  assert.deepEqual(['cash','bank_transfer','vnpay','momo'].map(reportLabel),['Cash','Bank Transfer','VNPay','MoMo']);
  const raw='Nguyen (Summer) An (STU-12)';assert.equal(reportStudentName(raw),'Nguyen (Summer) An');assert.equal(raw,'Nguyen (Summer) An (STU-12)');
  assert.equal(reportStudentName('Unknown student'),'Unknown student');
  assert.equal(reportStudentName('=SUM(1,2) (FIX10)'),'=SUM(1,2)');
});
