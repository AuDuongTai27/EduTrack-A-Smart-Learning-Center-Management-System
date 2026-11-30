import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
for(const role of ['Teacher','TeachingAssistant'])test(role+' grading handler serializes submits and reports uncertain transport results',async()=>{
 const source=fs.readFileSync('src/GUIs/components/teacher/'+role+'/assignment/StudentSubmissionsTable.tsx','utf8');
 const body=source.slice(source.indexOf('  const handleSaveGrade ='),source.indexOf('  const filteredSubmissions'));
 const js=ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
 let release,calls=0,message='';const dal={gradeSubmission:()=>{calls++;return new Promise((_,reject)=>release=reject);}};
 const handler=new Function('teachingDAL','setGradeError', 'const gradePending={current:false},selectedSub={submissionId:1},gradeScore=8,gradeFeedback="",assignmentId=1,DEFAULT_TEACHER_ID=1,DEFAULT_TA_ID=1,onSubmissionGraded=null;const setSubmittingGrade=()=>{},setGradeSuccess=()=>{},setSelectedSub=()=>{};'+js+';return handleSaveGrade;')(dal,m=>message=m);
 const first=handler({preventDefault(){}});await handler({preventDefault(){}});assert.equal(calls,1);release(new TypeError('Failed to fetch'));await first;assert.match(message,/outcome could not be confirmed/);assert.match(message,/Refresh/);assert.doesNotMatch(message,/successfully|Failed to grade/);const confirmed=handler({preventDefault(){}});release(Object.assign(new Error('Grade rejected'),{status:422}));await confirmed;assert.equal(message,'Grade rejected');
});

for(const role of ['Teacher','TeachingAssistant'])test(role+' evaluation handler serializes submits and preserves uncertain outcome guidance',async()=>{
 const source=fs.readFileSync('src/GUIs/components/teacher/'+role+'/learningProgress/CreateEvaluationModal.tsx','utf8');const body=source.slice(source.indexOf('  const handleSubmit ='),source.indexOf('  return ('));const js=ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
 let reject,calls=0,message='';const submit=()=>{calls++;return new Promise((_,r)=>reject=r)};
 const fn=new Function('onSubmit','setContentError','const mutationLock={current:false},submitting=false,classId=1,studentId=1,content="Feedback",suggestions="",evaluationType="attitude",rating="good",evaluatorName="Teacher",evaluatorRole="Teacher",typeLabels={},ratingLabels={};const setSubmitting=()=>{},setContent=()=>{},setSuggestions=()=>{},onClose=()=>{};'+js+';return handleSubmit;')(submit,m=>message=m);
 const pending=fn({preventDefault(){}});await fn({preventDefault(){}});assert.equal(calls,1);reject(new TypeError('Failed to fetch'));await pending;assert.match(message,/outcome could not be confirmed/);assert.match(message,/refresh/);assert.doesNotMatch(message,/was not saved/);const confirmed=fn({preventDefault(){}});reject(Object.assign(new Error('Evaluation rejected'),{status:422}));await confirmed;assert.equal(message,'Evaluation rejected');
});
