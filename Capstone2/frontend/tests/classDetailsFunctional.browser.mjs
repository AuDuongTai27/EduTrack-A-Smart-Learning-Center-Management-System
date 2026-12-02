import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Every API is intercepted. This suite never contacts a Backend or database.
const output=path.resolve(process.env.CLASS_DETAIL_ARTIFACT_ROOT || '../../tmp/kan108/implementation/browser');
fs.mkdirSync(output, { recursive: true });
const dist = path.resolve(process.env.CLASS_DETAIL_DIST_ROOT || 'dist');
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2' };
const server = http.createServer((req, res) => {
  const requested = path.resolve(dist, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!requested.startsWith(dist + path.sep)) return res.writeHead(403).end();
  const file = fs.existsSync(requested) && fs.statSync(requested).isFile() ? requested : path.join(dist, 'index.html');
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser, socket, session, sequence = 0, actor, mode = 'empty', actionMode = '', scriptId;
let failures = new Set(), responseDelay = 0, failureStatus = 502; const reads = [];
const pending = new Map(), results = [], writes = [], exceptions = [], interceptionErrors = [], consoleErrors = [];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function send(method, params = {}, target = session) {
  return new Promise((resolve, reject) => {
    const id = ++sequence, timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout: ' + method)); }, 20000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, ...(target ? { sessionId: target } : {}) }));
  });
}
async function evaluate(expression) {
  const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  return response.result.value;
}
async function until(expression, label) {
  const end = Date.now() + 12000;
  while (Date.now() < end) { if (await evaluate('Boolean(' + expression + ')')) return; await delay(40); }
  throw Error('Timeout: ' + label + '\n' + await evaluate('document.body.innerText'));
}
let classStatus='active', protectedReferences=false, enrolled=[], batchRejected=false, lostResponse=false, refreshFails=false;
let savedName='English 8 · Evening', assignedTeacher=false, endedTeacher=false, writeFailure=false;
let scheduleResponse = 'success', addedSessions = [], nextSessionId = 200;
const scheduledSession = (sessionDate, input) => ({sessionId:nextSessionId++,classId:41,className:'API Class 41',subjectId:1,subjectName:'Science',sessionDate,startTime:input.startTime+':00',endTime:input.endTime+':00',room:input.room,status:'scheduled',hasAttendance:false,teachers:[],teachingAssistants:[]});
const classItem=()=>({classId:41,className:savedName,gradeId:8,gradeName:'Grade 8',subjectId:1,subjectName:'English',subjectCode:'ENG',room:'Room A204',tuitionFee:1500000,startDate:'2026-11-01',endDate:'2027-05-31',status:classStatus});
const teacher=()=>({teacherClassId:11,teacherId:703,teacherName:'Olivia Nguyen',teacherCode:'TCH003',classId:41,assignedAt:'2026-11-01',status:endedTeacher?'inactive':'active'});
const assistant=()=>({taClassId:12,taId:704,taName:'Minh Tran',taCode:'TA004',classId:41,assignedAt:'2026-11-01',status:'active'});
const text = () => evaluate('document.body.innerText');
const profile = () => ({ userId: actor.userId, userCode: 'REAL' + actor.userId, fullName: actor.fullName, role: actor.primaryRole, roleTitle: actor.primaryRole, email: '', phone: '', dateOfBirth: '', address: '', specialty: '', activeClassesCount: 0, totalStudentsCount: 0 });
const cls = () => ({ classId: 41, className: 'API Class 41', subjectId: 1, subjectName: 'Science', status: 'active', studentCount: 0, totalLessons: 0, attendedLessons: 0, myRoleInClass: actor.primaryRole, teacherName: '', taName: '' });
const assignment = () => ({ assignmentId: 51, classId: 41, title: 'API Assignment 51', className: 'API Class 41', dueDate: '2026-12-01T12:00:00Z', maxScore: 10, description: '', submission: actionMode === 'has-submission' ? { submissionId: 71, assignmentId: 51, studentId: actor.userId, fileName: 'persisted.pdf', fileUrl: '/uploads/persisted.pdf', submittedAt: '2026-11-27T03:00:00Z' } : null });
const child = id => ({ id, code: 'CHILD' + id, name: 'API Child ' + id, avatar: 'CH', grade: '', school: '', dob: '', phone: '', classesCount: 1, attendanceRate: 0, averageScore: 0, unpaidAmount: 0, classes: [{ id: 41, name: 'API Class 41', subject: 'Science', subjectClass: '', badge: 'Science', teacher: '', teacherInitials: 'TC', schedule: '', room: '', attendedLessons: 0, totalLessons: 0, notes: '' }] });
function fixture(url) {
  const p = url.pathname;
  if(p==='/api/classes/41/editing-eligibility')return {canReclassify:!protectedReferences,reason:protectedReferences?'Subject and grade cannot be changed because this class already has related academic or management records.':null};
  if(p==='/api/classes/41/enrollment-candidates')return mode==='large'?Array.from({length:250},(_,i)=>({studentId:1000+i,studentCode:'ST'+(1000+i),fullName:i===0?'Nguy\u1ec5n \u0110\u0103ng':'Student '+i,gradeName:'Grade 8',eligible:true})):mode==='no-candidates'?[]:[801,802,805,806].map((id,index)=>({studentId:id,studentCode:'ST'+id,fullName:['An Nguyen','Bao Tran','Linh Pham','Inactive Student'][index],gradeName:'Grade 8',eligible:id!==806&&!enrolled.includes(id),reason:id===806?'Inactive student':enrolled.includes(id)?'Already enrolled':null}));
  if(p==='/api/classes/41')return classItem();
  if(p==='/api/classes')return [classItem()];
  if(p==='/api/grades')return [{gradeId:8,gradeName:'Grade 8',status:mode==='inactive-references'?'inactive':'active'},{gradeId:9,gradeName:'Inactive Grade',status:'inactive'}];
  if(p==='/api/teacherclasses')return ['empty','no-teacher'].includes(mode)?[]:[teacher(),...(assignedTeacher?[{...teacher(),teacherClassId:13,teacherId:705,teacherName:'Linh Pham',teacherCode:'TCH005',status:'active'}]:[])];
  if(p==='/api/taclasses')return mode==='empty'?[]:[assistant()];
  if(p==='/api/studentclasses')return enrolled.length?enrolled.map(id=>({scId:id,studentId:id,studentCode:'ST'+id,studentName:id===805?'Linh Pham':'An Nguyen',classId:41,status:'active',enrolledDate:'2026-11-29'})):mode==='empty'?[]:[{scId:21,studentId:801,studentCode:'ST801',studentName:'An Nguyen',classId:41,status:'active',enrolledDate:'2026-11-02'}, {scId:22,studentId:802,studentCode:'ST802',studentName:'Bao Tran',classId:41,status:'active',enrolledDate:'2026-11-03'}, {scId:23,studentId:803,studentCode:'ST803',studentName:'Chi Le',classId:41,status:'dropped',enrolledDate:'2026-11-03'}, {scId:24,studentId:804,studentName:'Other Class Student',studentCode:'ST804',classId:99,status:'active'}];
  if(p==='/api/classschedules')return ['empty','no-schedule'].includes(mode)?[]:[{scheduleId:31,classId:41,dayOfWeek:'Monday',startTime:'18:00:00',endTime:'19:30:00',room:'Room A204'}, {scheduleId:32,classId:41,dayOfWeek:'Wednesday',startTime:'18:00:00',endTime:'19:30:00',room:'Room A204'}];
  if(p==='/api/classsessions')return mode==='empty'?[]:[{sessionId:91,classId:41,sessionDate:'2026-12-01',startTime:'18:00:00',endTime:'19:30:00',room:'Room A204',status:'scheduled'}, {sessionId:92,classId:41,sessionDate:'2026-12-03',startTime:'18:00:00',endTime:'19:30:00',room:'Room A204',status:'scheduled'}, {sessionId:93,classId:41,sessionDate:'2026-11-20',startTime:'18:00:00',endTime:'19:30:00',room:'Room A204',status:'completed'}];
  if(p==='/api/users')return [actor,{userId:703,userCode:'TCH003',fullName:'Olivia Nguyen',roles:['teacher'],status:'active'}, {userId:704,userCode:'TA004',fullName:'Minh Tran',roles:['teaching_assistant'],status:'active'}, {avatarUrl:'/uploads/fixture-teacher-profile.png',userId:705,userCode:'TCH005',fullName:'Linh Pham',roles:['teacher'],status:'active'}, {avatarUrl:'/uploads/fixture-assistant-profile.png',userId:706,userCode:'TA006',fullName:'Trang Vu',roles:['teaching_assistant'],status:'active'}];
  if(p==='/api/schedule/management/capabilities')return {canManageTemplates:mode!=='readonly',canCreateSessions:mode!=='readonly',classes:mode==='ineligible'?[]:[{...classItem(),teachers:[],teachingAssistants:[]}],earliestEffectiveFrom:'2026-11-30'};
  if(p==='/api/schedule/management/templates')return [{scheduleId:31,classId:41,dayOfWeek:'Monday',startTime:'18:00:00',endTime:'19:30:00',room:'Room A204',hasSessions:true,version:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',versions:[{scheduleVersionId:301,effectiveFrom:'2026-11-02',effectiveTo:null,dayOfWeek:'Monday',startTime:'18:00:00',endTime:'19:30:00',room:'Room A204'}]}];
  if (p === '/api/schedule/classes') return mode === 'empty' ? [] : [{classId:41,className:'API Class 41',startDate:'2026-01-01',endDate:'2027-12-31',status:'active'}];
  if (p === '/api/schedule/management/capabilities') return {canManageTemplates:true,canCreateSessions:true,classes:mode==='empty'?[]:[{classId:41,className:'API Class 41',startDate:'2026-01-01',endDate:'2027-12-31',status:'active'}],earliestEffectiveFrom:'2026-11-30'};
  if (p === '/api/schedule/sessions') return mode === 'empty' ? [] : [{sessionId:91,classId:41,className:'API Class 41',subjectId:1,subjectName:'Science',sessionDate:url.searchParams.get('from'),startTime:'18:00:00',endTime:'20:00:00',room:'R1',status:'scheduled',hasAttendance:false,teachers:[],teachingAssistants:[]},...addedSessions.filter(s=>s.sessionDate>=url.searchParams.get('from')&&s.sessionDate<url.searchParams.get('toExclusive'))];
  if (p === '/api/management/notifications/sent') return mode === 'empty' ? [] : [{notificationId:91,title:'Confirmed sent notification',content:'Confirmed API content',type:'system',isRead:true,createdAt:'2026-11-28T01:00:00Z',recipientCount:1}];
  if (p === '/api/users') return mode === 'empty' ? [] : [actor,{...actor,userId:801,userCode:'FIXTURE801',fullName:'Fixture Student',roles:['student'],primaryRole:'student'}];
  if (/^\/api\/users\/\d+$/.test(p)) return actor;
  if (/^\/api\/classes\/\d+$/.test(p)) return {...cls(),gradeId:1,gradeName:'Grade 1',tuitionFee:1000,startDate:'2026-01-01'};
  if (p === '/api/classes') return mode === 'empty' ? [] : [{...cls(),gradeId:1,gradeName:'Grade 1',tuitionFee:1000,startDate:'2026-01-01',studentCount:1}];
  if (p === '/api/grades') return mode === 'empty' ? [] : [{gradeId:1,gradeName:'Grade 1',classCount:1,totalClasses:1,studentCount:1}];
  if (p === '/api/subjects/1') return {subjectId:1,subjectName:'Science',subjectCode:'SCI',status:'active'};
  if (p === '/api/subjects') return [{subjectId:1,subjectName:'Science',subjectCode:'SCI',status:mode==='inactive-references'?'inactive':'active'},{subjectId:2,subjectName:'Inactive Subject',subjectCode:'OFF',status:'inactive'}];
  if (p === '/api/tuitioninvoices') return mode === 'empty' ? [] : [{invoiceId:71,studentId:801,studentName:'Fixture Student',studentCode:'FIXTURE801',classId:41,className:'API Class 41',amountDue:1000,periodMonth:11,periodYear:2026,dueDate:'2026-12-31',status:'unpaid'}];
  if (p === '/api/auth/me') return { success: true, user: actor };
  if (p === '/api/user-selection') return [actor];
  if (p === '/api/centersettings') return [];
  if (p.includes('/notifications/inbox/snapshot')) return { identity: { ...actor, email: null, avatarUrl: null }, serverNowUtc: new Date().toISOString(), inbox: [], trash: [], unreadCount: 0 };
  if (p.endsWith('/children-overview')) return { success: true, data: mode === 'empty' ? [] : [child(801), child(802)] };
  if (p.includes('/learning/feedback/')) return { success: true, data: [] };
  if (p.includes('/learning/') && p.endsWith('/dashboard')) return { success: true, data: { studentId: actor.userId, studentCode: actor.userCode, fullName: actor.fullName, enrolledClassesCount: mode === 'data' ? 1 : 0, pendingAssignmentsCount: 0, classes: mode === 'data' ? [cls()] : [] } };
  if (p.endsWith('/teaching/dashboard')) return { success: true, data: { profile: profile(), kpis: { activeAssignments: 0, activeClasses: 0, totalStudents: 0, pendingAttendance: 0 }, todayClasses: [], notifications: [] } };
  if (p.includes('/learning/') && /\/classes\/41$/.test(p)) return { success: true, data: { ...cls(), materials: [], assignments: [], sessions: [], attendedLessons: 0, totalLessons: 0, latestTeacherNote: '' } };
  if (p.includes('/learning/') && /\/assignment\/51$/.test(p)) return { success: true, data: assignment() };
  if (p.endsWith('/profile') || /\/teaching\/profile\/\d+$/.test(p)) return { success: true, data: profile() };
  if (p.includes('/learning/') && p.endsWith('/progress')) return { success: true, data: { studentId: actor.userId, studentName: actor.fullName, currentClasses: [], overallAttendanceRate: 0, totalSessionsCount: 0, attendedSessionsCount: 0 } };
  if (p.includes('/tuition/')) return { success: true, data: { studentId: 801, studentName: 'API Child 801', totalUnpaidAmount: 0, unpaidInvoices: [], paymentHistory: [], period: 'Current term', dueDate: '' } };
  if (p.endsWith('/my-classes')) return { success: true, data: mode === 'empty' ? [] : [cls()] };
  if (p.endsWith('/progress-detail')) return { success: true, data: { studentId: 801, studentCode: 'CHILD801', fullName: 'API Child 801', className: 'API Class 41', subjectName: 'Science', presentDays: 0, absentDays: 0, totalDays: 0, attendancePercentage: 0, assignments: [], evaluations: [] } };
  if (p.endsWith('/attendance/sheet')) return { success: true, data: { ...cls(), students: [], currentSession: null, availableSessions: [], stats: { totalStudents: 0, presentCount: 0, absentCount: 0, lateCount: 0, excusedCount: 0, attendanceRate: 0 } } };
  if (/\/teaching\/assignments\/51$/.test(p)) return { success: true, data: assignment() };
  if (p.startsWith('/api/teaching/') || p.startsWith('/api/learning/')) return { success: true, data: [] };
  return [];
}
async function paused(event) {
  const url = new URL(event.request.url), p = url.pathname, method = event.request.method;
  const fulfill = (body, status = 200, type = 'application/json') => send('Fetch.fulfillRequest', { requestId: event.requestId, responseCode: status, responseHeaders: [{ name: 'content-type', value: type }], body: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)).toString('base64') }, event.sessionId);
  if (url.origin !== origin) {
    if (p.endsWith('/bootstrap.min.css')) return fulfill(fs.readFileSync('src/assets/css/bootstrap.min.css', 'utf8'), 200, 'text/css');
    return send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'BlockedByClient' }, event.sessionId);
  }
  if (!p.startsWith('/api/') && !p.startsWith('/uploads/')) return send('Fetch.continueRequest', { requestId: event.requestId }, event.sessionId);
  if (method === 'GET') { reads.push(p); if (responseDelay) await delay(responseDelay); if (failures.has('*feature') && !['/api/auth/me','/api/user-selection','/api/centersettings'].includes(p) || failures.has(p) || failures.has('*learning') && (p.startsWith('/api/learning/') || p.startsWith('/api/teaching/'))) return fulfill({message:'HTTP Error '+failureStatus+': Controlled failure http://internal.example/private'},failureStatus); }
  if (method !== 'GET') {
    writes.push({ path: p, method, body: event.request.postData });
    if(method==='POST'&&p.startsWith('/api/schedule/management/')) {
      const input=JSON.parse(event.request.postData);
      await delay(100);
      if(scheduleResponse==='reject')return fulfill({message:'Room is already booked for this session.'},409);
      if(p.endsWith('/sessions/direct')) {
        const row=scheduledSession(input.sessionDate,input);addedSessions.push(row);return fulfill(row);
      }
      if(p.endsWith('/recurring')) {
        const conflicts=scheduleResponse==='mixed'?input.weekMondays.slice(0,1):scheduleResponse==='all-conflicts'?input.weekMondays:[];
        const rows=conflicts.map(weekMonday=>({weekMonday,sessionDate:weekMonday,startTime:input.startTime,endTime:input.endTime,reason:'Teacher is already assigned to another class.'}));
        const valid=input.weekMondays.filter(week=>!conflicts.includes(week));
        if(conflicts.length&&!input.skipConflicts)return fulfill({requiresConfirmation:true,createdCount:0,skippedCount:0,validCount:valid.length,conflicts:rows});
        addedSessions.push(...valid.map(week=>scheduledSession(week,input)));
        return fulfill({requiresConfirmation:false,createdCount:valid.length,skippedCount:conflicts.length,validCount:valid.length,conflicts:rows});
      }
      throw Error('Unexpected schedule write: '+p);
    }
    if(p.endsWith('/enrollments/bulk')){if(batchRejected)return fulfill({message:'Student #805 is no longer eligible. No students were enrolled.'},409);const selected=JSON.parse(event.request.postData).studentIds;enrolled=[...new Set([...enrolled,...selected])];if(refreshFails)failures.add('/api/studentclasses');if(lostResponse){lostResponse=false;return send('Fetch.failRequest',{requestId:event.requestId,errorReason:'ConnectionFailed'},event.sessionId);}return fulfill({classId:41,newlyEnrolledStudentIds:selected,alreadyEnrolledStudentIds:[],totalConfirmed:selected.length});}
    if(p.endsWith('/status-transitions')){if(batchRejected)return fulfill({message:'Class status has changed. Reload the class before confirming.'},409);classStatus=JSON.parse(event.request.postData).targetStatus;return fulfill(classItem());}
    if(writeFailure)return fulfill({message:'Controlled save failure'},500);
    if(method==='PUT'&&p==='/api/classes/41'){const body=JSON.parse(event.request.postData);savedName=body.className;return fulfill({...classItem(),...body,gradeName:'Grade 8',subjectName:'English',subjectCode:'ENG'});}
    if(method==='POST'&&p==='/api/classes/41/assistants')return fulfill({taClassId:14,taId:706,taName:'Trang Vu',taCode:'TA006',classId:41,status:'active'});
    if(method==='POST'&&p==='/api/classes/41/teachers'){assignedTeacher=true;return fulfill({...teacher(),teacherClassId:13,teacherId:705,teacherName:'Linh Pham',teacherCode:'TCH005',status:'active'});}
    if(method==='PATCH'&&p==='/api/classes/41/teachers/11/deactivate'){endedTeacher=true;return fulfill(teacher());}
    if (actionMode === 'writes-ok') {
      if (p.endsWith('/upload')) return fulfill({ success: true, fileUrl: '/uploads/confirmed.pdf', fileName: 'homework.pdf' });
      if (p.endsWith('/submissions')) return fulfill({ success: true, data: { submissionId: 72, assignmentId: 51, studentId: actor.userId, fileName: 'homework.pdf', fileUrl: '/uploads/confirmed.pdf', submittedAt: new Date().toISOString() } });
      if (p.endsWith('/evaluations')) return fulfill({ success: true, data: { ...JSON.parse(event.request.postData), id: 73, createdAt: '27/11/2026' } });
      if (method === 'DELETE') return fulfill({ success: true });
    }
    if (actionMode === 'upload-ok-submit-fail' && p.endsWith('/upload')) return fulfill({ success: true, fileUrl: '/uploads/confirmed.pdf', fileName: 'homework.pdf' });
    return fulfill({ success: false, message: 'Controlled write failure' }, 500);
  }
  if (mode.startsWith('management-') && /^\/api\/(users|classes|subjects|grades)(\/|$)/.test(p)) {
    const failure = mode.slice('management-'.length);
    if (failure === 'network') return send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'ConnectionFailed' }, event.sessionId);
    return fulfill({ message: 'Controlled failure (HTTP ' + failure + ')' }, Number(failure));
  }
  if (mode === 'partial' && p.includes('/notifications/inbox/snapshot')) return fulfill({ message: 'Controlled section failure (HTTP 500)' }, 500);
  if (mode === 'account-failure' && (p.endsWith('/user-selection') || p.endsWith('/center-settings') || p.endsWith('/my-classes'))) return fulfill({ success: false }, 500);
  if (mode !== 'partial' && mode !== 'account-failure' && mode !== 'data' && mode !== 'empty' && (p.startsWith('/api/teaching/') || p.startsWith('/api/learning/'))) {
    if (mode === 'network') return send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'ConnectionFailed' }, event.sessionId);
    return fulfill({ success: false }, Number(mode));
  }
  return fulfill(fixture(url));
}
async function setActor(role, id) {
  actor = { userId: id, userCode: 'REAL' + id, fullName: 'Current ' + role + ' ' + id, primaryRole: role.replaceAll('-', '_'), roles: [role.replaceAll('-', '_')], status: 'active', redirectPath: '/' + role + '/dashboard' };
  if (scriptId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId });
  const source = `localStorage.clear();localStorage.setItem('edutrack_auth_token','fixture-token');localStorage.setItem('edutrack_auth_user',${JSON.stringify(JSON.stringify(actor))});window.confirm=()=>true;`;
  ({ identifier: scriptId } = await send('Page.addScriptToEvaluateOnNewDocument', { source }));
}
async function visit(route, nextMode = 'data') {
  mode = nextMode;
  const before = exceptions.length;
  await send('Page.navigate', { url: origin + route });
  await until(`location.pathname === ${JSON.stringify(route.split('?')[0])} && document.querySelector('.app-container, .main-wrapper, .admin-layout, .sidebar, main') && document.body.innerText.length > 50`, route);
  await delay(170);
  const body = await text();
  assert.doesNotMatch(body, /\[MOCK\]|Lê Văn An|STU001|Hoang Quoc Viet|Hoàng Quốc Việt|Au Duong Tai|Âu Dương Tài|Room 201|Aug 11, 2026|Individual evaluation recorded/i, route);
  assert.equal(exceptions.length, before, route + ' runtime exceptions: ' + exceptions.slice(before).join('\n'));
  return body;
}
async function button(label) {
  const expression = `Array.from(document.querySelectorAll('button')).findLast(b => (b.getAttribute('aria-label') || b.textContent.trim()).replace(/ \u2304$/, '') === ${JSON.stringify(label)})`;
  assert.ok(await evaluate('Boolean(' + expression + ')'), 'Button: ' + label);
  await evaluate(expression + '.click()');
}
try {
  const ws = await new Promise((resolve, reject) => {
    browser = spawn(process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + path.join(output, 'profile-' + Date.now()), 'about:blank'], { windowsHide: true, stdio: ['ignore','ignore','pipe'] });
    const timer = setTimeout(() => reject(Error('Chrome startup timeout')), 10000);
    browser.on('error', reject);
    browser.stderr.on('data', chunk => { const match = chunk.toString().match(/DevTools listening on (ws:\/\/\S+)/); if (match) { clearTimeout(timer); resolve(match[1]); } });
  });
  socket = new WebSocket(ws); await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  socket.addEventListener('message', event => {
    const m = JSON.parse(event.data);
    if (m.id) { const task = pending.get(m.id); if (task) { clearTimeout(task.timer); pending.delete(m.id); if (m.error) task.reject(Error(JSON.stringify(m.error))); else task.resolve(m.result); } }
    else if (m.method === 'Fetch.requestPaused') paused({ ...m.params, sessionId: m.sessionId }).catch(error => interceptionErrors.push(event.request?.url + ': ' + error.message));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map(arg => arg.value ?? arg.description ?? '').join(' '));
    else if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  });
  const target = await send('Target.createTarget', { url: 'about:blank' }, null);
  ({ sessionId: session } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, null));
  await send('Page.enable'); await send('Runtime.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });


  async function shot(name) {
    await delay(300);
    const {cssContentSize}=await send('Page.getLayoutMetrics');
    const result = await send('Page.captureScreenshot', { format: 'png',captureBeyondViewport:true,clip:{x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1} });
    fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(result.data, 'base64'));
  }


  async function selectTab(name){await evaluate("Array.from(document.querySelectorAll('[role=tab]')).find(b=>b.textContent.trim().startsWith("+JSON.stringify(name)+")).click()");await delay(150);}
  async function input(selector,value){await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");}

  async function verifyManageSessions(role) {
    addedSessions=[];scheduleResponse='success';
    await button('Manage Sessions');await until("document.querySelector('#singleRoom')",'single/makeup form');
    assert.equal(await evaluate("document.querySelector('#singleRoom').value"),'Room A204');
    const sessionDate=await evaluate("['#singleSessionDate-year','#singleSessionDate-month','#singleSessionDate'].map(s=>document.querySelector(s).value).join('-')");
    await input('#singleRoom','Verified Makeup Room');
    await input('#singleEndTime','18');
    const invalidWrites=writes.length;
    await button('Create Session');await until("document.body.innerText.includes('start time is before the end time')",'single time validation');
    assert.equal(writes.length,invalidWrites);
    await input('#singleEndTime','20');scheduleResponse='reject';
    await button('Create Session');await until("document.body.innerText.includes('Room is already booked')",'single conflict rejection');
    assert.equal(addedSessions.length,0);
    assert.equal(await evaluate("document.querySelector('#singleRoom').value"),'Verified Makeup Room');
    assert.deepEqual(JSON.parse(writes.at(-1).body),{classId:41,sessionDate,startTime:'18:00',endTime:'20:00',room:'Verified Makeup Room'});
    scheduleResponse='success';const singleWrites=writes.length,readCount=reads.length;
    // Dispatch separate browser input events, allowing React to paint the busy state
    // between user clicks rather than invoking two submits in one JavaScript task.
    const createPoint=await evaluate("(()=>{const r=[...document.querySelectorAll('.modal button')].find(b=>b.textContent.trim()==='Create Session').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
    for(const clickCount of [1,2]) {
      await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount,...createPoint});
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount,...createPoint});
    }
    await until("!document.querySelector('.modal')&&document.body.innerText.includes('Added session on')",'confirmed single/makeup session');
    assert.equal(writes.length,singleWrites+1,'busy single submission cannot duplicate');
    assert.equal(addedSessions.length,1);
    await until("document.body.innerText.includes('Verified Makeup Room')",'confirmed session reread in calendar');
    assert.ok(reads.slice(readCount).includes('/api/schedule/sessions'));

    async function recurringForm() {
      await button('Manage Sessions');await button('Recurring Schedule');await until("document.querySelector('#recWeeksToggle')",'recurring form');
      const before=writes.length;await button('Create Recurring Schedule');
      await until("document.body.innerText.includes('Please select at least one study week')",'required study weeks');assert.equal(writes.length,before);
      await button('Select study weeks...');
      await evaluate("[...document.querySelectorAll('.modal input[type=checkbox]')].filter(e=>!e.disabled).slice(1,3).forEach(e=>e.click())");
      await evaluate("document.querySelector('#recWeeksToggle').click()");
      assert.equal(await evaluate("document.querySelector('#recWeeksToggle').textContent.trim()"),'2 weeks selected');
      await input('#recRoom','Verified Recurring Room');
    }
    await recurringForm();const recurringWrites=writes.length;
    await button('Create Recurring Schedule');await until("!document.querySelector('.modal')&&document.body.innerText.includes('Created 2 Monday session(s)')",'confirmed recurring sessions');
    assert.equal(writes.length,recurringWrites+1);assert.equal(addedSessions.length,3);
    const recurringInput=JSON.parse(writes.at(-1).body);
    assert.deepEqual({...recurringInput,weekMondays:[]},{classId:41,dayOfWeek:'Monday',startTime:'18:00',endTime:'20:00',room:'Verified Recurring Room',weekMondays:[],skipConflicts:false});
    assert.equal(recurringInput.weekMondays.length,2);
    for(const week of recurringInput.weekMondays)assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(week)&&new Date(week+'T00:00:00Z').getUTCDay()===1&&week>='2026-11-01'&&week<='2027-05-31');
    await until("document.body.innerText.includes('Verified Recurring Room')",'recurring calendar refresh');

    await recurringForm();scheduleResponse='mixed';const beforeConflict=addedSessions.length;
    await button('Create Recurring Schedule');await until("document.body.innerText.includes('Schedule Conflicts Detected')",'recurring conflict review');
    assert.equal(addedSessions.length,beforeConflict,'conflict review persists nothing');
    assert.match(await text(),/Teacher is already assigned to another class/);
    await button('Back to Edit');assert.equal(await evaluate("document.querySelector('#recRoom').value"),'Verified Recurring Room');
    assert.equal(await evaluate("document.querySelector('#recWeeksToggle').textContent.trim()"),'2 weeks selected');
    await button('Create Recurring Schedule');await until("document.body.innerText.includes('Schedule Conflicts Detected')",'conflicts rechecked');
    const skipWrites=writes.length;
    await button('Create Valid Sessions Only (1) & Skip 1 Conflict(s)');
    await until("!document.querySelector('.modal')&&document.body.innerText.includes('1 conflicting session(s) skipped')",'explicit valid-only confirmation');
    assert.equal(writes.length,skipWrites+1);assert.equal(addedSessions.length,beforeConflict+1);
    assert.deepEqual(JSON.parse(writes.at(-1).body),{...recurringInput,skipConflicts:true});

    await recurringForm();scheduleResponse='all-conflicts';
    await button('Create Recurring Schedule');await until("document.body.innerText.includes('Schedule Conflicts Detected')",'all-conflict review');
    const allWrites=writes.length,allRows=addedSessions.length;
    assert.equal(await evaluate("[...document.querySelectorAll('.modal button')].find(b=>b.textContent.includes('Create Valid Sessions Only')).disabled"),true);
    await button('Create Valid Sessions Only (0) & Skip 2 Conflict(s)');assert.equal(writes.length,allWrites);assert.equal(addedSessions.length,allRows);
    await button('Back to Edit');await button('Cancel');assert.equal(await evaluate("!!document.querySelector('.modal')"),false);
    scheduleResponse='success';
    await shot(role+'-manage-sessions-confirmed');
    results.push(role+' single/makeup validation, conflict/retry, confirmed refresh, recurring weeks, conflict review/back/edit/skip and all-conflict guard');
  }

  // Shared selection and final presentation acceptance, entirely isolated fixtures.
  await setActor('center-manager',1001); classStatus='active';
  await visit('/center-manager/classes/41','data'); await selectTab('Teaching Staff');
  for(const title of ['Assign Teacher','Assign Teaching Assistant']) {
    await button(title); await until("document.querySelector('.usp-row input')", title);
    await evaluate("document.querySelector('.usp-search').focus()");assert.equal(await evaluate("getComputedStyle(document.querySelector('.usp-search')).outlineStyle"),'none');assert.notEqual(await evaluate("getComputedStyle(document.querySelector('.usp-search')).boxShadow"),'none');
    assert.equal(await evaluate("document.querySelector('.usp-row input').type"),'radio');
    assert.equal(await evaluate("Array.from(document.querySelectorAll('.modal button')).find(b=>b.textContent==='Save Assignment').disabled"),true);
    await shot(title==='Assign Teacher'?'assign-teacher':'assign-teaching-assistant');
    await evaluate("document.querySelector('.usp-row').click()");
    assert.equal(await evaluate("document.querySelectorAll('.usp-row input:checked').length"),1);
    await shot(title==='Assign Teacher'?'teacher-single-selected':'assistant-single-selected');
    await input('.usp-search','zzzz');assert.equal(await evaluate("document.querySelectorAll('.usp-row').length"),0);
    await input('.usp-search','');assert.equal(await evaluate("document.querySelectorAll('.usp-row input:checked').length"),1);
    await button('Cancel');
  }
  await button('Assign Teaching Assistant');await until("document.querySelector('.usp-row input')",'TA save');await evaluate("document.querySelector('.usp-row input').click()");const staffWrites=writes.length;await evaluate("(()=>{const b=Array.from(document.querySelectorAll('.modal button')).find(b=>b.textContent==='Save Assignment');b.click();b.click();})()");await until("!document.querySelector('.modal')",'confirmed TA assignment');assert.equal(writes.length,staffWrites+1);assert.deepEqual(JSON.parse(writes.at(-1).body),{userId:706});
  for(const [status,titles] of [['upcoming',['Activate Class']],['active',['Suspend Class','Complete Class']],['inactive',['Reactivate Class']]]) {
    classStatus=status;await visit('/center-manager/classes/41','data');
    for(const title of titles) {
      await button('Manage Status');await until("document.querySelector('[role=menu]')",'status menu');await shot(status+'-manage-status');
      await button(title);await until("document.querySelector('.modal')",'status dialog');
      assert.equal(await evaluate("!!document.querySelector('[role=menu]')"),false);
      assert.doesNotMatch(await evaluate("document.querySelector('.modal').textContent"),/active.*→|billing decision|ungraded submissions|status history/i);
      await shot(title.toLowerCase().replaceAll(' ','-')+'-confirmation');await button('Cancel');
      assert.equal(await evaluate("document.activeElement.textContent.includes('Manage Status')"),true,'restored status trigger');
    }
  }
  classStatus='active';await visit('/center-manager/classes/41','data');
  await button('Manage Status');await evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");assert.equal(await evaluate("!!document.querySelector('[role=menu]')"),false);
  await button('Manage Status');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});assert.equal(await evaluate("!!document.querySelector('[role=menu]')"),false);
  await button('Manage Status');await selectTab('Teaching Staff');assert.equal(await evaluate("!!document.querySelector('[role=menu]')"),false);
  for(const title of ['Edit Class','Assign Teacher','Assign Teaching Assistant']) {await button('Manage Status');await button(title);await until("document.querySelector('.modal')",'other dialog');assert.equal(await evaluate("!!document.querySelector('[role=menu]')"),false);await button('Cancel');}
  await button('Manage Status');await evaluate("document.querySelector('.cd-lifecycle > button').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))");await until("document.activeElement.getAttribute('role')==='menuitem'",'keyboard menu');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await selectTab('Students');await button('Manage Status');await button('Enroll Students');await until("document.querySelector('.usp-row')",'enroll list');assert.equal(await evaluate("!!document.querySelector('[role=menu]')"),false);
  await evaluate("document.querySelector('.usp-row').click()");await input('.usp-search','ST802');await evaluate("document.querySelector('.usp-row').click()");await input('.usp-search','');assert.equal(await evaluate("document.querySelectorAll('.usp-row input:checked').length"),2);await shot('students-multiple-selected');
  await evaluate("document.querySelector('.usp-row.is-disabled').click()");assert.equal(await evaluate("document.querySelectorAll('.usp-row input:checked').length"),2);await shot('disabled-student');
  await evaluate("document.querySelector('.usp-search').focus()");await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.equal(await evaluate("document.activeElement.matches('.usp-row input')"),true);assert.equal(await evaluate("getComputedStyle(document.activeElement.closest('.usp-row')).outlineStyle"),'solid');await shot('keyboard-focused-student');
  const beforeKeyboard=await evaluate("document.querySelectorAll('.usp-row input:checked').length");await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});assert.equal(await evaluate("document.querySelectorAll('.usp-row input:checked').length"),beforeKeyboard-1);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});assert.equal(await evaluate("document.querySelectorAll('.usp-row input:checked').length"),beforeKeyboard);await button('Cancel');
  await visit('/center-manager/classes/41','large');await selectTab('Students');await button('Enroll Students');await until("document.querySelectorAll('.usp-row').length===250",'large candidates');
  await input('.usp-search','nguyen dang');assert.equal(await evaluate("document.querySelectorAll('.usp-row').length"),1);await input('.usp-search','Nguyễn Đăng');assert.equal(await evaluate("document.querySelectorAll('.usp-row').length"),1);await evaluate("document.querySelector('.usp-row').click()");await input('.usp-search','ST1249');assert.equal(await evaluate("document.querySelectorAll('.usp-row').length"),1);await input('.usp-search','');assert.equal(await evaluate("document.querySelectorAll('.usp-row input:checked').length"),1);
  assert.equal(await evaluate("document.querySelector('.usp-results').scrollHeight>document.querySelector('.usp-results').clientHeight"),true);await shot('large-scrollable-list');await evaluate("document.querySelector('.usp-results').scrollTop=10000");await shot('large-list-scrolled');await button('Cancel');results.push('shared picker modes, search persistence, Vietnamese names, disabled rows, keyboard, large list, status menus and confirmations');
  for(const role of ['center-manager','admin-staff']){
    await setActor(role,1001);classStatus='active';enrolled=[];failures.clear();await visit('/'+role+'/classes/41','data');
    for(const rosterMode of ['empty','data']) {
      await visit('/'+role+'/classes/41',rosterMode);
      assert.equal(await evaluate("Array.from(document.querySelectorAll('.cd-tab-content button')).some(b=>b.textContent.includes('Enroll Students'))"),false,'Overview is navigation only');
      const roster="Array.from(document.querySelectorAll('.cd-panel')).find(p=>p.querySelector('h2')?.textContent==='Enrolled Students')";
      await shot(role+'-polish-overview-'+rosterMode);
      await evaluate(roster+".querySelector('.cd-panel-heading button').click()");
      assert.equal(await evaluate("document.querySelector('[role=tab][aria-selected=true]').id"),'class-tab-Students');
      assert.equal(await evaluate("location.pathname"),'/'+role+'/classes/41');
      assert.equal(await evaluate("!!document.querySelector('.modal')"),false);
      assert.equal(await evaluate("Array.from(document.querySelectorAll('.cd-tab-content button')).some(b=>b.textContent.includes('Enroll Students'))"),true);
    }
    await visit('/'+role+'/classes/41','data');await selectTab('Students');
    const searchBefore=await evaluate("(()=>{const r=document.querySelector('.cd-search').getBoundingClientRect();return {width:r.width,height:r.height}})()");
    const searchPoint=await evaluate("(()=>{const r=document.querySelector('.cd-search input').getBoundingClientRect();return {x:r.x+20,y:r.y+r.height/2}})()");
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...searchPoint});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...searchPoint});
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.cd-search input')).outlineStyle"),'none');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.cd-search input')).boxShadow"),'none');
    assert.notEqual(await evaluate("getComputedStyle(document.querySelector('.cd-search')).boxShadow"),'none');
    await shot(role+'-polish-search-mouse');
    await evaluate("Array.from(document.querySelectorAll('.cd-tab-content button')).find(b=>b.textContent.includes('Enroll Students')).focus()");
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    assert.equal(await evaluate("document.activeElement.matches('.cd-search input:focus-visible')"),true);
    assert.equal(await evaluate("getComputedStyle(document.activeElement).outlineStyle"),'none');
    assert.deepEqual(await evaluate("(()=>{const r=document.querySelector('.cd-search').getBoundingClientRect();return {width:r.width,height:r.height}})()"),searchBefore,'focus causes no size shift');
    assert.equal(await evaluate("!!document.querySelector('.cd-search [data-modal-icon=search]')"),true);
    assert.equal(await evaluate("document.querySelector('.cd-roster-toolbar').textContent.trim()"),'','no duplicate total count');
    assert.equal(await evaluate("document.querySelector('#class-tab-Students .cd-tab-count').textContent"),'2');
    assert.equal(await evaluate("document.querySelectorAll('.cd-table tbody tr').length"),3,'enrollment history remains present');
    assert.deepEqual(await evaluate("[...document.querySelectorAll('.cd-table th')].map(n=>n.textContent)"),['Student','Status','Join Date','Actions']);
    await shot(role+'-polish-search-keyboard');
    for(const opened of [false,true]) {
      if(opened)await button('Manage Status');
      const geometry=await evaluate("(()=>{const b=document.querySelector('.cd-lifecycle > button'),s=b.querySelector('svg'),r=b.getBoundingClientRect(),i=s.getBoundingClientRect();return {delta:Math.abs((r.top+r.height/2)-(i.top+i.height/2)),width:i.width,height:i.height,shrink:getComputedStyle(s.parentElement).flexShrink};})()");
      assert.ok(geometry.delta<=1,'chevron vertically centered');assert.equal(geometry.width,16);assert.equal(geometry.height,16);assert.equal(geometry.shrink,'0');await shot(role+'-polish-status-'+(opened?'open':'closed'));
    }
    await button('Manage Status');await selectTab('Overview');
    for(const name of ['Overview','Teaching Staff','Students','Schedule']){await selectTab(name);await shot(role+'-'+name.toLowerCase());assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);}
    for(const tab of ['Overview','Teaching Staff','Students']) {
      await selectTab(tab);
      const avatars=await evaluate("Array.from(document.querySelectorAll('.cd-tab-content .initials-avatar')).map(e=>({text:e.textContent,bg:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color,width:getComputedStyle(e).width,radius:getComputedStyle(e).borderRadius}))");
      assert.ok(avatars.length>0,tab+' uses shared avatars');for(const avatar of avatars){assert.equal(avatar.bg,'rgb(234, 248, 241)');assert.equal(avatar.color,'rgb(5, 100, 60)');assert.equal(avatar.radius,'50%');assert.equal(avatar.width,tab==='Students'?'30px':'38px');}
      assert.equal(await evaluate("document.querySelectorAll('.cd-tab-content img').length"),0);await shot(role+'-initials-'+tab.toLowerCase());
    }
    await selectTab('Teaching Staff');
    for(const [title,expected] of [['Assign Teacher','LP'],['Assign Teaching Assistant','TV']]){
      await button(title);await until("document.querySelector('.usp-row .initials-avatar')",'initials picker');assert.equal(await evaluate("document.querySelector('.usp-row .initials-avatar').textContent"),expected);assert.equal(await evaluate("document.querySelectorAll('.user-selection-picker img').length"),0);assert.equal(await evaluate("getComputedStyle(document.querySelector('.usp-row .initials-avatar')).width"),'38px');await shot(role+'-initials-'+title.toLowerCase().replaceAll(' ','-'));await button('Cancel');
    }
    assert.equal(await evaluate("document.querySelectorAll('.class-detail .cd-eyebrow').length"),0);
    await button('Edit Class');await until("document.querySelector('#class-className')",'editor');await until("document.querySelector('#class-subjectId')?.options.length>1",'catalogues');assert.equal(await evaluate("!!document.querySelector('select#class-status')"),false);assert.equal(await evaluate("Array.from(document.querySelector('#class-subjectId').options).some(o=>o.value==='2')||Array.from(document.querySelector('#class-gradeId').options).some(o=>o.value==='9')"),false);await shot(role+'-edit-active-references');await button('Cancel');
    protectedReferences=true;await button('Edit Class');await until("document.querySelector('#class-subjectId[aria-readonly=true]')",'protected references');await shot(role+'-protected-references');assert.equal(await evaluate("document.querySelector('#class-subjectId').getAttribute('title')"),'Locked because this class has existing records.');assert.equal(await evaluate("document.querySelector('#class-reference-lock-hint').classList.contains('visually-hidden')"),true);await button('Cancel');protectedReferences=false;
    for(const status of ['upcoming','active','inactive','completed']){classStatus=status;await visit('/'+role+'/classes/41','data');if(status!=='completed')await evaluate("document.querySelector('.cd-lifecycle > button').click()");else assert.equal(await evaluate("!!document.querySelector('.cd-lifecycle')"),false);await shot(role+'-'+status+'-actions');}
    classStatus='upcoming';
    for (const blockedMode of ['empty','no-teacher','no-schedule']) {
      await visit('/'+role+'/classes/41',blockedMode);await button('Manage Status');
      assert.equal(await evaluate("document.querySelector('[role=menuitem][aria-label=\"Activate Class\"]').disabled"),true,blockedMode+' blocks activation');
      const beforeBlocked=writes.length;await button('Activate Class');
      assert.equal(await evaluate("!!document.querySelector('.modal')"),false);
      assert.equal(writes.length,beforeBlocked);
    }
    await visit('/'+role+'/classes/41','data');await evaluate("document.querySelector('.cd-lifecycle > button').click()");await button('Activate Class');await shot(role+'-lifecycle-confirmation');const beforeWrites=writes.length;await evaluate("Array.from(document.querySelectorAll('.modal button')).find(b=>b.textContent==='Activate Class').click()");await until("!document.querySelector('.modal')&&document.querySelector('.cd-chips').innerText.toLowerCase().includes('active')",'lifecycle confirmed');assert.equal(writes.length,beforeWrites+1);
    await visit('/'+role+'/classes/41','empty');await selectTab('Students');await shot(role+'-students-empty');await button('Enroll Students');await until("document.querySelector('.usp-row')",'candidate list');await shot(role+'-enroll-modal');assert.equal(await evaluate("document.querySelector('.modal').contains(document.activeElement)"),true,'modal owns focus');await evaluate("document.querySelector('.modal .btn-close').focus()");await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});assert.equal(await evaluate("document.querySelector('.modal').contains(document.activeElement)"),true,'Shift+Tab remains in modal');
    await input('.usp-search','Linh');assert.equal(await evaluate("document.querySelectorAll('.usp-row').length"),1);await input('.usp-search','ST801');assert.equal(await evaluate("document.querySelectorAll('.usp-row').length"),1);await input('.usp-search','zz-no-match');assert.match(await text(),/No matching users/);await input('.usp-search','');
    await evaluate("document.querySelector('[aria-label=\"Select An Nguyen\"]').click();document.querySelector('[aria-label=\"Select Bao Tran\"]').click()");await shot(role+'-multiple-selected');assert.match(await text(),/2 selected/);assert.equal(await evaluate("document.querySelector('[aria-label=\"Select Inactive Student\"]').disabled"),true);
    batchRejected=true;await button('Enroll Students');await until("document.body.innerText.includes('No students were enrolled')",'atomic rejection');await shot(role+'-enrollment-error');assert.equal(enrolled.length,0);await button('Check Saved Enrollments');await until("!document.body.innerText.includes('Check Saved Enrollments')",'reconciled rejection');batchRejected=false;
    const count=writes.length;await evaluate("(()=>{const b=Array.from(document.querySelectorAll('.modal button')).find(b=>b.textContent==='Enroll Students');b.click();b.click();})()");await until("!document.querySelector('.modal')",'enrollment confirmed');assert.equal(writes.length,count+1,'no concurrent duplicate submissions');await until("document.querySelectorAll('.cd-table tbody tr').length===2",'refreshed roster');await shot(role+'-enrollment-confirmed');assert.equal(await evaluate('location.pathname'),'/'+role+'/classes/41');
    await selectTab('Overview');assert.equal(await evaluate("document.querySelector('#class-tab-Students .cd-tab-count').textContent"),'2');assert.equal(await evaluate("Array.from(document.querySelectorAll('.cd-tab-content button')).some(b=>b.textContent.includes('Enroll Students'))"),false);await selectTab('Students');await button('Enroll Students');await until("document.querySelector('.usp-row')",'modal from Students tab');await evaluate("document.querySelector('[aria-label=\"Select Linh Pham\"]').click()");lostResponse=true;await button('Enroll Students');await until("document.body.innerText.includes('Check Saved Enrollments')",'uncertain outcome');await button('Check Saved Enrollments');await until("!document.querySelector('.modal')",'lost response reconciled');
    await selectTab('Schedule');assert.equal(await evaluate("!!document.querySelector('.cd-panel-heading a[href$=\"/schedule?classId=41\"]')"),true);assert.equal(await evaluate("Array.from(document.querySelectorAll('.cd-tab-content button')).some(b=>/Create Sessions|Set Weekly/.test(b.textContent))"),false);
    mode='data';await evaluate("document.querySelector('.cd-panel-heading a').click()");await until("document.body.innerText.includes('Back to Class Details')",'preselected schedule');await shot(role+'-schedule-preselected');await verifyManageSessions(role);assert.equal(await evaluate("document.querySelector('a[href$=\"/classes/41\"]').textContent"),'Back to Class Details');await evaluate("document.querySelector('a[href$=\"/classes/41\"]').click()");await until("location.pathname === "+JSON.stringify('/'+role+'/classes/41'),'return to Class Details');await visit('/'+role+'/schedule?classId=41','data');await until("document.body.innerText.includes('Back to Class List')",'direct schedule class list link');await button('Back to Class List');await until("document.querySelector('[aria-label=\"Select class to view schedule\"]')",'normal class list');await evaluate('history.back()');await until("document.body.innerText.includes('Back to Class List')",'history selected class');
    await visit('/'+role+'/schedule?classId=bad','data');assert.match(await text(),/invalid, unavailable or ineligible/);await shot(role+'-invalid-class-query');await button('Choose Class');
    failures=new Set(['/api/schedule/management/capabilities']);await visit('/'+role+'/schedule?classId=41','data');assert.equal(await evaluate("document.querySelectorAll('.et-state-page').length"),1);failures.clear();

    classStatus='upcoming';await visit('/'+role+'/classes/41','data');await evaluate("document.querySelector('.cd-lifecycle > button').click()");await button('Activate Class');batchRejected=true;await evaluate("Array.from(document.querySelectorAll('.modal button')).find(b=>b.textContent==='Activate Class').click()");await until("document.body.innerText.includes('Class status has changed')",'stale transition feedback');await shot(role+'-lifecycle-rejection');await button('Reload Class');batchRejected=false;classStatus='active';
    await visit('/'+role+'/classes/41','inactive-references');await button('Edit Class');await until("document.querySelector('#class-gradeId')?.textContent.includes('inactive')",'historical inactive references');assert.match(await evaluate("document.querySelector('#class-subjectId').textContent"),/inactive/);await shot(role+'-inactive-references');await button('Cancel');
    enrolled=[];await visit('/'+role+'/classes/41','empty');await selectTab('Students');responseDelay=1000;await button('Enroll Students');await until("document.body.innerText.includes('Loading users')",'candidate loading');await shot(role+'-candidate-loading');responseDelay=0;await until("document.querySelector('.usp-row')",'candidate load');await delay(1200);await button('Cancel');
    failures=new Set(['/api/classes/41/enrollment-candidates']);await button('Enroll Students');await until("document.querySelector('.modal [data-state=error]')",'candidate error');await shot(role+'-candidate-error');failures.clear();await button('Retry');await until("document.querySelector('.usp-row')",'candidate retry');await button('Cancel');
    await visit('/'+role+'/classes/41','no-candidates');await selectTab('Students');await button('Enroll Students');await until("document.body.innerText.includes('No users available')",'candidate empty');await shot(role+'-no-candidates');await button('Cancel');
    await visit('/'+role+'/classes/41','empty');await selectTab('Students');await button('Enroll Students');await until("document.querySelector('.usp-row')",'roster refresh setup');await evaluate("document.querySelector('[aria-label=\"Select An Nguyen\"]').click()");refreshFails=true;await button('Enroll Students');await until("!document.querySelector('.modal')&&document.querySelector('.cd-tab-content [data-state=error]')",'confirmed success and failed roster refresh');assert.match(await text(),/Enrollment confirmed/);await shot(role+'-confirmed-with-refresh-failure');refreshFails=false;failures.clear();await button('Retry');await until("document.querySelector('.cd-table tbody')",'read-only roster retry');
    results.push(role+' tabs/references/lifecycle/enrollment atomic rejection, confirmed recovery, uncertainty, schedule context and history');
  }
  await setActor('center-manager',1001);classStatus='active';enrolled=[];
  for(const width of [1920,1440,1280,768,390,360]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:width<=390?844:1000,deviceScaleFactor:1,mobile:false});await visit('/center-manager/classes/41','data');for(const tab of ['Overview','Teaching Staff','Students','Schedule']){await selectTab(tab);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true,tab+' '+width);}
    await button('Manage Status');await until("document.querySelector('[role=menu]')",'responsive status menu');assert.equal(await evaluate("(()=>{const m=document.querySelector('[role=menu]'),r=m.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&m.contains(document.elementFromPoint(r.left+20,r.bottom-12));})()"),true,'menu stays visible and unclipped');await shot('manage-status-'+width);await button('Manage Status');
    await selectTab('Teaching Staff');for(const title of ['Assign Teacher','Assign Teaching Assistant']){await button(title);await until("document.querySelector('.usp-row input')",'responsive staff');assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);assert.equal(await evaluate("document.querySelector('.modal-footer').getBoundingClientRect().bottom <= innerHeight"),true);await shot(title.toLowerCase().replaceAll(' ','-')+'-'+width);await button('Cancel');}
    await selectTab('Students');await button('Enroll Students');await until("document.querySelector('.usp-row')",'mobile enrollment');assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);await shot('enrollment-'+width);await button('Cancel');await visit('/center-manager/schedule?classId=41','data');await until("document.body.innerText.includes('Back to Class List')",'responsive selected schedule');await shot('schedule-'+width);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true,'selected schedule '+width+' overflow');results.push('responsive tabs, enrollment and selected schedule '+width);
  }
  failures=new Set(['/api/studentclasses']);await visit('/center-manager/classes/41','data');assert.equal(await evaluate("document.querySelector('#class-tab-Students .cd-tab-count')"),null);failures.clear();
  failures=new Set(['/api/classes/41']);await visit('/center-manager/classes/41','data');assert.equal(await evaluate("document.querySelectorAll('.et-state-page').length"),1);failures.clear();
  assert.deepEqual(exceptions,[]);assert.deepEqual(interceptionErrors,[]);
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({results,reads,writes,exceptions,interceptionErrors,consoleErrors},null,2));console.log('PASS functional browser '+results.length+' groups');
}catch(error){const shot=await send('Page.captureScreenshot',{format:'png'}).catch(()=>null);if(shot)fs.writeFileSync(path.join(output,'failure.png'),Buffer.from(shot.data,'base64'));fs.writeFileSync(path.join(output,'failure.json'),JSON.stringify({message:error.message,results,exceptions,interceptionErrors,writes},null,2));throw error;}
finally{if(socket?.readyState===1){await send('Browser.close',{},null).catch(()=>{});socket.close();}browser?.kill();for(const p of pending.values())clearTimeout(p.timer);server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
