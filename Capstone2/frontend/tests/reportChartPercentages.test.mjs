import assert from 'node:assert/strict';
import test from 'node:test';
import {reportChartPercentages} from '../src/BLL/services/reportPresentation.ts';

test('payment-method percentages describe the supplied amounts without changing them',()=>{
  const points=Object.freeze([Object.freeze({value:100}),Object.freeze({value:120}),Object.freeze({value:15})]);
  const percentages=reportChartPercentages(points);
  assert.ok(Math.abs(percentages.reduce((sum,value)=>sum+value,0)-100)<1e-10);
  assert.equal(percentages[0],100/235*100);assert.deepEqual(points.map(p=>p.value),[100,120,15]);
});
test('zero totals and invalid financial proportions never produce percentages',()=>{
  for(const values of [[0,0],[-1,2],[NaN,2],[Infinity,1],[-3,-4]])assert.deepEqual(reportChartPercentages(values.map(value=>({value}))),values.map(()=>null));
  assert.deepEqual(reportChartPercentages([]),[]);
});
test('a zero-valued method can correctly show zero percent within a valid positive total',()=>{
  assert.deepEqual(reportChartPercentages([{value:0},{value:25},{value:75}]),[0,25,75]);
});
