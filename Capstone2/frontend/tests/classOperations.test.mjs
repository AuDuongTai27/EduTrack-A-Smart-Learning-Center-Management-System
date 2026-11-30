import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
const url = source => 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const auth=url('export const getAuthHeaders=()=>({Authorization:"Bearer fixture"});');
const errorSource=ts.transpileModule(fs.readFileSync('src/api/apiError.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
let source=ts.transpileModule(fs.readFileSync('src/api/classOperationsApi.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
source=source.replaceAll('import.meta.env.VITE_API_URL','undefined').replaceAll("'./authApi'",JSON.stringify(auth)).replaceAll("'./apiError'",JSON.stringify(url(errorSource)));
const {classOperationsApi: api}=await import(url(source));
const original=globalThis.fetch;after(()=>{globalThis.fetch=original;});
test('bulk enrollment sends one class-oriented request and verifies every selected result',async()=>{
  let calls=0;globalThis.fetch=async(path,options)=>{calls++;assert.equal(path,'/api/classes/41/enrollments/bulk');assert.deepEqual(JSON.parse(options.body),{studentIds:[1,2]});return Response.json({classId:41,newlyEnrolledStudentIds:[1],alreadyEnrolledStudentIds:[2],totalConfirmed:2});};
  assert.equal((await api.enroll(41,[1,2])).totalConfirmed,2);assert.equal(calls,1);
});
test('malformed or incomplete successful bulk responses cannot become success',async()=>{
  for(const result of [{classId:41,newlyEnrolledStudentIds:[1],alreadyEnrolledStudentIds:[],totalConfirmed:1},{classId:99,newlyEnrolledStudentIds:[1,2],alreadyEnrolledStudentIds:[],totalConfirmed:2},{classId:41,newlyEnrolledStudentIds:[1],alreadyEnrolledStudentIds:[1],totalConfirmed:2}]){globalThis.fetch=async()=>Response.json(result);await assert.rejects(api.enroll(41,[1,2]),/confirm/);}
});
test('business rejection remains actionable and is never retried automatically',async()=>{let calls=0;globalThis.fetch=async()=>{calls++;return Response.json({code:'student_inactive',message:'Student #2 is inactive.'},{status:409});};await assert.rejects(api.enroll(41,[1,2]),/Student #2 is inactive/);assert.equal(calls,1);});
test('candidate failures and malformed records remain distinct from an empty success',async()=>{globalThis.fetch=async()=>Response.json([]);assert.deepEqual(await api.candidates(41),[]);globalThis.fetch=async()=>Response.json({});await assert.rejects(api.candidates(41),/Invalid/);globalThis.fetch=async()=>Response.json({message:'Denied'},{status:403});await assert.rejects(api.candidates(41),/403/);});
test('lifecycle requires confirmed class identity and resulting target status',async()=>{globalThis.fetch=async()=>Response.json({classId:41,status:'upcoming'});await assert.rejects(api.transition(41,'upcoming','active'),/confirm/);globalThis.fetch=async()=>Response.json({classId:41,status:'active'});assert.equal((await api.transition(41,'upcoming','active')).status,'active');});
test('network uncertainty stays a failure and never invents enrollment results',async()=>{globalThis.fetch=async()=>{throw new Error('Network response lost');};await assert.rejects(api.enroll(41,[1]),/lost/);});
