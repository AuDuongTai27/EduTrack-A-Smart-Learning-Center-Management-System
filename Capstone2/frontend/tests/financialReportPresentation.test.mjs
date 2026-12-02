import assert from 'node:assert/strict';
import test from 'node:test';
import {currentFinancialPeriod,financialOverview,financialReportScopes,financialTuitionChart} from '../src/BLL/services/financialReportPresentation.ts';

const period={month:'12',year:'2026'};
const report=values=>({metrics:Object.entries(values).map(([label,value])=>({label,value,currency:true}))});
const tuition=report({'Total Tuition Due':100,Collected:40,Outstanding:60,Overdue:10});
const revenue=report({'Total Revenue':235,'Total Transactions':3,Cash:0,'Electronic Payments':220});

test('financial default period uses Vietnam month and year at UTC midnight/month/year boundaries',()=>{
  assert.deepEqual(currentFinancialPeriod(new Date('2026-11-30T16:59:59Z')),{month:'11',year:'2026'});
  assert.deepEqual(currentFinancialPeriod(new Date('2026-11-30T17:00:00Z')),period);
  assert.deepEqual(currentFinancialPeriod(new Date('2026-12-31T17:00:00Z')),{month:'1',year:'2027'});
});
test('shared calendar period maps to stored invoice period and existing inclusive Vietnam payment-date parameters',()=>{
  const scopes=financialReportScopes(true,period,'2',{status:'partially_paid',searchTerm:'Invoice'},{paymentMethod:'momo',searchTerm:'Receipt'});
  assert.deepEqual(scopes.tuition,{month:'12',year:'2026',classId:'2',status:'partially_paid',searchTerm:'Invoice'});
  assert.deepEqual(scopes.revenue,{classId:'2',paymentMethod:'momo',searchTerm:'Receipt',startDate:'2026-12-01',endDate:'2026-12-31'});
  assert.deepEqual(scopes.annual,{classId:'2',paymentMethod:'momo',searchTerm:'Receipt',startDate:'2026-01-01',endDate:'2026-12-31'});
});
test('February date scope handles leap years without changing backend exclusive-end timestamp semantics',()=>{
  assert.equal(financialReportScopes(true,{month:'2',year:'2028'},'',{},{}).revenue.endDate,'2028-02-29');
  assert.equal(financialReportScopes(true,{month:'2',year:'2026'},'',{},{}).revenue.endDate,'2026-02-28');
  assert.equal(financialReportScopes(true,{month:'2',year:'1900'},'',{},{}).revenue.endDate,'1900-02-28');
});
test('invoice and receipt filters cannot leak across scopes or override their shared class and period',()=>{
  const scopes=financialReportScopes(true,period,'7',{status:'paid',paymentMethod:'cash',classId:'99',month:'1'},{status:'overdue',paymentMethod:'momo',year:'1999'});
  assert.equal(scopes.tuition.classId,'7');assert.equal(scopes.tuition.month,'12');assert.ok(!('paymentMethod' in scopes.tuition));
  assert.ok(!('status' in scopes.revenue));assert.ok(!('year' in scopes.revenue));assert.equal(scopes.revenue.classId,'7');
});
test('Admin Staff financial scope contains no monthly or annual Revenue request',()=>{
  const scopes=financialReportScopes(false,period,'',{},{});
  assert.equal(scopes.revenue,null);assert.equal(scopes.annual,null);assert.equal(scopes.tuition.month,'12');
  assert.deepEqual(financialOverview(false,tuition,revenue,360).map(m=>[m.label,m.value]),[['Tuition Due',100],['Collected',40],['Outstanding',60],['Total Overdue',360]]);
});
test('manager overview retains independent approved invoice debt and actual monthly receipts',()=>{
  const before=JSON.stringify({tuition,revenue});
  const cards=financialOverview(true,tuition,revenue,360);
  assert.deepEqual(cards.map(m=>[m.label,m.value]),[['Tuition Due',100],['Revenue',235],['Outstanding',60],['Total Overdue',360]]);
  assert.notEqual(cards[2].value,100-235);assert.equal(JSON.stringify({tuition,revenue}),before);
});
test('a missing source remains unavailable and cannot replace the other source with fabricated zeroes',()=>{
  assert.deepEqual(financialOverview(true,null,revenue,360).map(m=>m.value),[null,235,null,360]);
  assert.deepEqual(financialOverview(true,tuition,null).map(m=>m.value),[100,null,60,null]);
  assert.deepEqual(financialOverview(false,null,null).map(m=>m.value),[null,null,null,null]);
});
test('collected tuition stays in the two-column visualization while overdue remains in source data',()=>{
  const before=JSON.stringify(tuition), chart=financialTuitionChart(tuition);
  assert.deepEqual(chart.points.map(p=>[p.label,p.value]),[['Collected',40],['Outstanding',60]]);
  assert.equal(tuition.metrics.find(metric=>metric.label==='Overdue').value,10);
  assert.equal(chart.kind,'column');assert.equal(JSON.stringify(tuition),before);
});
test('November invoice collection and December receipts remain separate when a payment crosses billing months',()=>{
  const november=financialReportScopes(true,{month:'11',year:'2026'},'',{},{});
  const december=financialReportScopes(true,period,'',{},{});
  assert.equal(november.tuition.month,'11');assert.equal(december.revenue.startDate,'2026-12-01');
  const novemberTuition=report({'Total Tuition Due':520,Collected:385,Outstanding:160,Overdue:60});
  assert.equal(financialTuitionChart(novemberTuition).points[0].value,385);
  assert.equal(financialOverview(true,tuition,revenue)[1].value,235);
});
test('incomplete or invalid period fields trigger no accidental default-scope request',()=>{
  for(const invalid of [{month:'',year:'2026'},{month:'13',year:'2026'},{month:'1',year:''},{month:'1',year:'20'},{month:'1',year:'9999'},{month:'1.5',year:'2026'}]) assert.equal(financialReportScopes(true,invalid,'',{},{}),null);
});
