import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Every API is intercepted. This suite never contacts a Backend or database.
const output = path.resolve('../../tmp/kan120/consistency/' + (process.env.KAN120_BEFORE ? 'before' : 'after'));
fs.mkdirSync(output, { recursive: true });
const dist = path.resolve(process.env.KAN120_DIST_ROOT || 'dist');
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
const text = () => evaluate('document.body.innerText');
const profile = () => ({ userId: actor.userId, userCode: 'REAL' + actor.userId, fullName: actor.fullName, role: actor.primaryRole, roleTitle: actor.primaryRole, email: '', phone: '', dateOfBirth: '', address: '', specialty: '', activeClassesCount: 0, totalStudentsCount: 0 });
const cls = () => ({ classId: 41, className: 'API Class 41', subjectId: 1, subjectName: 'Science', status: 'active', studentCount: 0, totalLessons: 0, attendedLessons: 0, myRoleInClass: actor.primaryRole, teacherName: '', taName: '' });
const assignment = () => ({ assignmentId: 51, classId: 41, title: 'API Assignment 51', className: 'API Class 41', dueDate: '2099-12-01T12:00:00Z', maxScore: 10, description: '', submission: actionMode === 'has-submission' ? { submissionId: 71, assignmentId: 51, studentId: actor.userId, fileName: 'persisted.pdf', fileUrl: '/uploads/persisted.pdf', submittedAt: '2026-11-27T03:00:00Z' } : null });
const child = id => ({ id, code: 'CHILD' + id, name: 'API Child ' + id, avatar: 'CH', grade: '', school: '', dob: '', phone: '', classesCount: 1, attendanceRate: 0, averageScore: 0, unpaidAmount: 0, classes: [{ id: 41, name: 'API Class 41', subject: 'Science', subjectClass: '', badge: 'Science', teacher: '', teacherInitials: 'TC', schedule: '', room: '', attendedLessons: 0, totalLessons: 0, notes: '' }] });
function fixture(url) {
  const p = url.pathname;
  if (p === '/api/schedule/classes') return mode === 'empty' ? [] : [{classId:41,className:'API Class 41',startDate:'2026-01-01',endDate:'2027-12-31',status:'active'}];
  if (p === '/api/schedule/management/capabilities') return {canManageTemplates:true,canCreateSessions:true,classes:mode==='empty'?[]:[{classId:41,className:'API Class 41',startDate:'2026-01-01',endDate:'2027-12-31',status:'active'}],earliestEffectiveFrom:'2026-11-30'};
  if (p === '/api/schedule/sessions') return mode === 'empty' ? [] : [{sessionId:91,classId:41,className:'API Class 41',subjectId:1,subjectName:'Science',sessionDate:url.searchParams.get('from'),startTime:'18:00:00',endTime:'20:00:00',room:'R1',status:'scheduled',hasAttendance:false,teachers:[],teachingAssistants:[]}];
  if (p === '/api/management/notifications/sent') return mode === 'empty' ? [] : [{notificationId:91,title:'Confirmed sent notification',content:'Confirmed API content',type:'system',isRead:true,createdAt:'2026-11-28T01:00:00Z',recipientCount:1}];
  if (p === '/api/users') return mode === 'empty' ? [] : [actor,{...actor,userId:801,userCode:'FIXTURE801',fullName:'Fixture Student',roles:['student'],primaryRole:'student'}];
  if (/^\/api\/users\/\d+$/.test(p)) return actor;
  if (/^\/api\/classes\/\d+$/.test(p)) return {...cls(),gradeId:1,gradeName:'Grade 1',tuitionFee:1000,startDate:'2026-01-01'};
  if (p === '/api/classes') return mode === 'empty' ? [] : [{...cls(),gradeId:1,gradeName:'Grade 1',tuitionFee:1000,startDate:'2026-01-01',studentCount:1}];
  if (p === '/api/grades') return mode === 'empty' ? [] : [{gradeId:1,gradeName:'Grade 1',classCount:1,totalClasses:1,studentCount:1}];
  if (p === '/api/subjects/1') return {subjectId:1,subjectName:'Science',subjectCode:'SCI',status:'active'};
  if (p === '/api/subjects') return mode === 'empty' ? [] : [{subjectId:1,subjectName:'Science',subjectCode:'SCI',status:'active'}];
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
  const expression = `Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === ${JSON.stringify(label)})`;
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
    else if (m.method === 'Fetch.requestPaused') paused({ ...m.params, sessionId: m.sessionId }).catch(error => interceptionErrors.push(error.message));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map(arg => arg.value ?? arg.description ?? '').join(' '));
    else if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  });
  const target = await send('Target.createTarget', { url: 'about:blank' }, null);
  ({ sessionId: session } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, null));
  await send('Page.enable'); await send('Runtime.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });


  async function shot(name) {
    await delay(300);
    const result = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(result.data, 'base64'));
  }
  async function state(kind) { await until("document.querySelector('[data-state=" + kind + "]')", kind + ' state'); }

  const before = Boolean(process.env.KAN120_BEFORE), metrics = [], routeMatrix = [];
  const mainRoot = "document.querySelector('.page-content,.main-wrapper') ?? document.body";
  async function geometry(label, level) {
    await delay(300);
    const m = await evaluate(`(()=>{const root=${mainRoot};const errors=[...root.querySelectorAll('[data-state=error],[data-state=network],[data-state=unauthorized],[data-state=forbidden]')];const e=errors.find(x=>x.dataset.stateSize==='page');const r=e?.getBoundingClientRect(),parent=e?.parentElement.getBoundingClientRect();const art=e?.querySelector('.et-state-art')?.getBoundingClientRect();return {pages:errors.filter(x=>x.dataset.stateSize==='page').length,large:errors.filter(x=>x.querySelector('.et-state-art')).length,sections:errors.filter(x=>x.dataset.stateSize==='section').length,compact:errors.filter(x=>x.dataset.stateSize==='compact').length,text:root.innerText,overflow:document.documentElement.scrollWidth>innerWidth+1,artWidth:art?.width,stateBackground:e&&getComputedStyle(e).backgroundColor,retryBottom:e?.querySelector('.et-state-action')?.getBoundingClientRect().bottom,rect:r&&{x:r.x,y:r.y,width:r.width,height:r.height},parent:parent&&{x:parent.x,y:parent.y,width:parent.width,height:parent.height},header:!!root.querySelector('h1,.page-title')};})()`);
    metrics.push({label,level,...m,text:undefined});if(before)return;
    assert.equal(m.overflow,false,label+' no overflow');assert.doesNotMatch(m.text,/HTTP 502|HTTP Error|Bad Gateway|internal\.example|Your mailbox could not be loaded/);
    if(level==='page'){assert.equal(m.pages,1,label+' exactly one Page State');assert.equal(m.large,1);assert.equal(m.stateBackground,'rgba(0, 0, 0, 0)');assert.equal(Math.round(m.artWidth),await evaluate('innerWidth<=480?124:150'));assert.equal(m.header,true);assert.ok(m.rect.height>=300);assert.ok(m.rect.height>=await evaluate('Math.max(300,innerHeight-'+m.rect.y+'-60)'),label+' fills the available main-content height');const x=m.rect.x+m.rect.width/2;assert.ok(Math.abs(x-(m.parent.x+m.parent.width/2))<3,'centered horizontally');const controls=await evaluate(`(()=>{const e=document.querySelector('.et-state-page');const children=[...e.children];const rects=children.map(x=>x.getBoundingClientRect());return{center:(Math.min(...rects.map(r=>r.top))+Math.max(...rects.map(r=>r.bottom)))/2,host:(e.getBoundingClientRect().top+e.getBoundingClientRect().bottom)/2};})()`);assert.ok(Math.abs(controls.center-controls.host)<10,label+' centered vertically');assert.ok(m.retryBottom<=await evaluate('innerHeight')+2,label+' reachable recovery');}
    if(level==='section'){assert.equal(m.pages,0);assert.equal(m.sections,1);assert.equal(m.large,1);}
    if(level==='compact'){assert.equal(m.large,0);assert.ok(m.compact>0);}
    results.push(label);
  }
  const scheduleFailures=['/api/schedule/sessions','/api/schedule/classes'];
  for(const width of [1440,390]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
    for(const [role,paths,label] of [['center-manager',['/api/centersettings'],'settings'],['center-manager',['/api/grades'],'grade-reference'],['center-manager',['/api/schedule/management/capabilities'],'cm-schedule'],['admin-staff',['/api/schedule/management/capabilities'],'staff-schedule'],['student',scheduleFailures,'student-schedule'],['teacher',scheduleFailures,'teacher-schedule'],['teaching-assistant',scheduleFailures,'ta-schedule'],['parent',scheduleFailures,'parent-schedule']]){
      await setActor(role,1001);failures=new Set(paths);await visit('/'+role+'/'+(label==='settings'?'settings':label==='grade-reference'?'grades':'schedule'),'data');await geometry(label+' '+width,'page');await shot(label+'-'+width);
    }
    await setActor('student',1001);failures=new Set(['*learning']);await visit('/student/tuition','data');await geometry('student-tuition '+width,'page');await shot('student-tuition-'+width);
    for(const role of ['center-manager','admin-staff']){
      await setActor(role,1001);failures=new Set(['/api/notifications/inbox/snapshot']);const notificationStart=reads.length;await visit('/'+role+'/notifications','data');await geometry(role+' mailbox partial '+width,'page');if(!before){assert.equal(await evaluate("!!document.querySelector('.ntf-toolbar')"),false);assert.doesNotMatch(await text(),/Select a notification to view/);assert.equal(reads.slice(notificationStart).includes('/api/management/notifications/sent'),false,'Sent is not fetched just to classify Inbox failure');}await shot(role+'-notifications-partial-'+width);
      await button('Sent');await delay(300);if(!before)assert.match(await text(),/Confirmed sent notification/);
      await visit('/'+role+'/notifications','data');failures.add('/api/management/notifications/sent');await button('Sent');await geometry(role+' mailbox blocked '+width,'page');await shot(role+'-notifications-blocked-'+width);
      if(!before){failures.delete('/api/management/notifications/sent');await button('Try Again');await until("!document.querySelector('.et-state-page')",'mailbox partial recovery');assert.match(await text(),/Confirmed sent notification/);failures.clear();await button('Inbox ('+'\u2014'+' unread)');await button('Try Again');await until("!document.querySelector('.ntf-page [data-state=error]')",'Inbox recovery');}
    }
    await setActor('student',1001);failures=new Set(['/api/schedule/sessions']);await visit('/student/schedule','data');await geometry('week-only '+width,'section');await shot('student-schedule-partial-'+width);
    if(!before){assert.equal(await evaluate("document.querySelector('[aria-label=\"Select week\"]').disabled"),false);const start=reads.length;failures.clear();await button('Try Again');await until("!document.querySelector('.main-wrapper [data-state=error]')",'week recovery');assert.equal(reads.slice(start).includes('/api/schedule/classes'),false);}
    failures=new Set(['/api/schedule/classes']);await visit('/student/schedule','data');await geometry('reference-only '+width,'compact');await shot('student-schedule-reference-'+width);
    if(!before){assert.equal(await evaluate("document.querySelector('[aria-label=\"Filter by Class\"]').disabled"),true);assert.doesNotMatch(await text(),/All Classes \(0\)/);assert.match(await text(),/API Class 41/);}
    await setActor('parent',1001);failures=new Set(['*learning']);await visit('/parent/dashboard','data');await shot('parent-expanded-'+width);
    if(width===1440){await evaluate("document.querySelector('#sidebar .sidebar-collapse-btn').click()");await delay(400);await shot('parent-collapsed-'+width);if(!before){for(let i=0;i<2;i++){const m=await evaluate("(()=>{const e=document.querySelector('#sidebar .et-state-collapsed'),r=e.getBoundingClientRect();return{width:r.width,height:r.height,text:e.innerText,buttons:e.querySelectorAll('button').length,label:e.getAttribute('aria-label')};})()");assert.ok(m.width>=20&&m.width<=60&&m.height<=40);assert.equal(m.text,'');assert.equal(m.buttons,0);assert.match(m.label,/Child profiles/);await evaluate("document.querySelector('#sidebar .et-state-collapsed').focus()");await until("document.querySelector('[role=tooltip]')",'keyboard tooltip');assert.match(await evaluate("document.querySelector('[role=tooltip]').textContent"),/Child profiles unavailable/);await evaluate("document.querySelector('#sidebar .sidebar-collapse-btn').click()");await delay(350);assert.equal(await evaluate("!!document.querySelector('#sidebar .et-state-compact button')"),true);await evaluate("document.querySelector('#sidebar .sidebar-collapse-btn').click()");await delay(350);}}}
    else {await evaluate("document.querySelector('.main-wrapper button[aria-label*=\"menu\" i], .main-wrapper button[aria-label*=\"sidebar\" i]')?.click()");await delay(250);if(!await evaluate("document.querySelector('#mobileSidebar').classList.contains('show')"))await evaluate("document.querySelector('.learner-topbar button, .topbar button').click()");await delay(350);await shot('parent-offcanvas-'+width);if(!before){assert.equal(await evaluate("!!document.querySelector('#mobileSidebar.show .et-state-compact button')"),true);assert.equal(await evaluate("document.querySelector('#mobileSidebar .et-state-compact').getBoundingClientRect().height<110"),true);}}
  }
  for(const [role,route,paths,label] of [['admin-staff','feedback',['*feature'],'staff-feedback'],['teacher','classes/41/assignment/new-assignment',['*learning'],'new-assignment']]){await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await setActor(role,1001);failures=new Set(paths);await visit('/'+role+'/'+route,'data');await geometry(label,'page');await shot(label+'-1440');}
  // Existing modal read flows; no create/confirm commands are invoked.
  await setActor('center-manager',1001);failures.clear();await visit('/center-manager/schedule','data');await button('View & Edit Schedule');await delay(200);failures=new Set(['/api/schedule/management/capabilities']);await button('Manage Recurring Schedule & Generate Monthly Schedule');await delay(350);await geometry('schedule configuration modal','compact');await shot('schedule-configuration-modal-1440');await button('Close');
  failures=new Set(['/api/schedule/management/templates']);await button('Manage Recurring Schedule & Generate Monthly Schedule');await delay(350);await geometry('recurring session modal','compact');await shot('schedule-template-modal-1440');await button('Close');
  failures.clear();await visit('/center-manager/classes/41','data');await button('Subjects');failures=new Set(['/api/users']);await button('Assign teacher');await delay(350);await geometry('staff account lookup modal','compact');await shot('staff-candidate-modal-1440');
  failures.clear();await visit('/center-manager/subjects','data');failures=new Set(['/api/subjects/1']);await evaluate("document.querySelector('button[title=\"View subject details\"]').click()");await delay(350);await geometry('subject detail read disclosure','compact');await shot('subject-detail-1440');if(!before){assert.match(await text(),/Showing the loaded list record/);assert.equal(await evaluate("document.querySelector('.modal').innerText.includes('\\u2014 classes')"),true,'unknown subject count is not zero');failures.clear();await button('Retry');await until("!document.querySelector('.modal [data-state=error]')",'latest detail retry');}
  if(!before){
    for(const role of ['center-manager','admin-staff']){await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await setActor(role,1001);failures.clear();await visit('/'+role+'/schedule','data');failures=new Set(scheduleFailures);await button('View & Edit Schedule');await geometry(role+' selected-class schedule failure','section');assert.match(await text(),/Back to Class List/);assert.equal(await evaluate("!!document.querySelector('#quickClassSwitch:not(:disabled)')"),true);await shot(role+'-selected-schedule-partial-1440');}
    // Each existing collapsible shell gets the same static, keyboard-accessible notice.
    for(const role of ['center-manager','admin-staff','teacher','teaching-assistant']){await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await setActor(role,1001);failures=new Set(['/api/centersettings']);await visit('/'+role+'/dashboard','data');for(let i=0;i<2;i++){await evaluate("document.querySelector('#sidebar .sidebar-collapse-btn').click()");await delay(350);const rect=await evaluate("(()=>{const e=document.querySelector('#sidebar .et-state-collapsed'),r=e.getBoundingClientRect();return {height:r.height,width:r.width,text:e.innerText};})()");assert.ok(rect.height<=40&&rect.width>=20&&rect.width<=60);assert.equal(rect.text,'');await evaluate("document.querySelector('#sidebar .et-state-collapsed').focus()");await until("document.querySelector('[role=tooltip]')",'shell tooltip');await evaluate("document.querySelector('#sidebar .sidebar-collapse-btn').click()");await delay(350);assert.equal(await evaluate("!!document.querySelector('#sidebar .et-state-compact button')"),true);}results.push(role+' collapsed shell');}
    // Confirmed empty versus unavailable reference catalogue, and short viewports.
    await setActor('student',1001);failures.clear();await visit('/student/schedule','empty');assert.match(await text(),/All Classes \(0\)/);assert.equal(await evaluate("document.querySelectorAll('.main-wrapper [data-state=error]').length"),0);
    for(const width of [1920,1280,768,360]){await send('Emulation.setDeviceMetricsOverride',{width,height:width<=390?640:900,deviceScaleFactor:1,mobile:false});await setActor('student',1001);failures=new Set(scheduleFailures);await visit('/student/schedule','data');await geometry('schedule '+width,'page');await shot('student-schedule-'+width);failures=new Set(['*learning']);await visit('/student/tuition','data');await geometry('tuition '+width,'page');}
    // A verified session/permission failure hides previously loaded mailbox content.
    for(const code of [401,403]){await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await setActor('center-manager',1001);failureStatus=502;failures=new Set(['/api/notifications/inbox/snapshot']);await visit('/center-manager/notifications','data');await button('Sent');await until("document.body.innerText.includes('Confirmed sent notification')",'independent sent');failureStatus=code;await button('Inbox ('+'\u2014'+' unread)');await button('Try Again');await until("document.querySelector('.et-state-page[data-state="+(code===401?'unauthorized':'forbidden')+"]')",'verified auth failure');assert.doesNotMatch(await text(),/Confirmed sent notification/);results.push('mailbox '+code+' identity state');}failureStatus=502;
    // Actual GET retries, without reloading confirmed references or issuing mutations.
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await setActor('student',1001);failures=new Set(scheduleFailures);await visit('/student/schedule','data');failures.delete('/api/schedule/sessions');await button('Try Again');await until("!document.querySelector('.et-state-page')",'schedule partial recovery');assert.equal(await evaluate("!!document.querySelector('.et-state-compact')"),true);const rs=reads.length;failures.clear();await button('Retry');await until("!document.querySelector('.main-wrapper [data-state=error]')",'schedule complete recovery');assert.equal(reads.slice(rs).includes('/api/schedule/sessions'),false);
    failures=new Set(['*learning']);await visit('/student/tuition','data');failures.clear();responseDelay=200;const count=reads.length;await evaluate("(()=>{const b=document.querySelector('.et-state-page button');b.click();b.click();})()");await delay(40);assert.equal(await evaluate("!!document.querySelector('.et-state-page button:disabled')"),true);await until("!document.querySelector('.et-state-page')",'tuition recovery');responseDelay=0;assert.equal(reads.slice(count).filter(p=>p.includes('/tuition/')).length,1,'tuition GET deduplicated');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});failures=new Set(scheduleFailures);await visit('/student/schedule','data');assert.equal(await evaluate("getComputedStyle(document.querySelector('.et-state-float')).animationName"),'none');await evaluate("document.querySelector('.et-state-page button').focus()");assert.equal(await evaluate("document.activeElement.matches('.et-state-page button')"),true);await send('Emulation.setEmulatedMedia',{features:[]});
    // New Assignment has a distinct load boundary; its mutation errors remain form feedback.
    await setActor('teacher',1001);failures=new Set(['*learning']);await visit('/teacher/classes/41/assignment/new-assignment','data');await geometry('new-assignment legacy migration','page');await shot('new-assignment-1440');
    // Full route-state inventory. Missing-detail/alias fixtures are explicitly reported, never silently passed.
    if(process.env.KAN120_ROUTE_MATRIX!=='0')for(const [role,file]of [['center-manager','centerManager'],['admin-staff','adminStaff'],['teacher','teacher'],['teaching-assistant','teachingAssistant'],['student','student'],['parent','parent']]){
      await setActor(role,1001);const source=fs.readFileSync('src/routes/'+file+'.routes.tsx','utf8');const paths=[...source.matchAll(/path:\s*["']([^"']+)["']/g)].map(m=>m[1]).filter(p=>!p.startsWith('/')&&p!=='*'&&p!=='progress'&&p!=='learning-progress');
      for(const p of paths){let route='/'+role+'/'+p.replaceAll(':classId','41').replaceAll(':studentId','801').replaceAll(':assignmentId','51').replace(/:id/g,p.includes('assignment')&&!p.includes('new-assignment')?'51':'41');if(p.includes('/assignment/')&&!p.includes('new-assignment'))route=route.replace('/classes/51/','/classes/41/');if(p==='class-detail')route+='?id=41';if(p==='assignment-detail')route+='?id=51';const row={role,path:p,route,scenarios:{}};
        for(const scenario of ['data','empty','essential-failure']){failures=new Set(scenario==='essential-failure'?['*feature',...(p==='settings'?['/api/centersettings']:[])]:[]);const start=reads.length;await visit(route,scenario==='essential-failure'?'data':scenario);await delay(120);const state=await evaluate(`(()=>{const root=${mainRoot};return {errors:[...root.querySelectorAll('[data-state]')].filter(e=>['error','network','unauthorized','forbidden'].includes(e.dataset.state)).map(e=>e.dataset.stateSize),legacy:[...root.querySelectorAll('.alert-danger')].map(e=>e.innerText),text:root.innerText,overflow:document.documentElement.scrollWidth>innerWidth+1};})()`);const detail=/class-detail|assignment-detail|\/:|profile/.test(p)&&!['classes','dashboard'].includes(p);if(scenario==='essential-failure'&&state.errors.includes('page'))await geometry(role+' '+p+' blocking geometry','page');row.scenarios[scenario]={...state,text:undefined,reads:[...new Set(reads.slice(start))],status:scenario==='essential-failure'?(state.errors.length?'observed scoped failure':'no exposed load failure; see source audit'):scenario==='empty'&&detail?'detail resource has no list-empty contract':state.errors.length?'unsupported fixture context; not a success claim':'observed successful rendering'};assert.equal(state.overflow,false,route+' '+scenario+' overflow');assert.equal(state.legacy.length,0,route+' no legacy blocking load alert');assert.doesNotMatch(state.text,/HTTP Error|Bad Gateway|internal\.example|HTTP 502/);}
        let optional=[];let tabName='';
        if(['center-manager','admin-staff'].includes(role)){
          if(['classes','students','user-accounts'].includes(p))optional=['/api/grades'];
          if(p==='tuition')optional=['/api/payments','/api/classes'];
          if(p==='reports')optional=['/api/payments'];
          if(p==='dashboard')optional=['/api/notifications/inbox/snapshot'];
          if(p==='classes/:id'){optional=['/api/teacherclasses','/api/taclasses'];tabName='Subjects';}
        }else{
          if(p==='schedule')optional=['/api/schedule/classes'];
          if(['teacher','teaching-assistant'].includes(role)&&p==='classes/:id')optional=['/api/teaching/classes/41/students','/api/teaching/assignments'];
          if(['student','parent'].includes(role)&&(p==='classes/:id'||p==='class-detail'))optional=['/api/learning/student/'+(role==='parent'?801:1001)+'/progress'];
          if(role==='parent'&&['profile','notifications','feedback'].includes(p))optional=['/api/learning/parent/1001/children-overview'];
          if(p==='dashboard'&&role!=='parent')optional=[role==='student'?'/api/learning/student/1001/notifications':'/api/notifications/inbox/snapshot'];
        }
        if(optional.length){failures=new Set(optional);await visit(route,'data');if(tabName)await button(tabName);await delay(150);const m=await evaluate("(()=>{const root=document.querySelector('.page-content,.main-wrapper');return{pages:root.querySelectorAll('[data-state-size=page]').length,text:root.innerText,errors:[...document.querySelectorAll('[data-state=error]')].map(e=>e.dataset.stateSize),overflow:document.documentElement.scrollWidth>innerWidth+1};})()");assert.equal(m.pages,0,route+' optional failure preserves main functionality');assert.equal(m.overflow,false);assert.doesNotMatch(m.text,/HTTP Error|Bad Gateway|internal\.example|HTTP 502/);row.scenarios.optional={status:m.errors.length?'observed scoped optional error with primary content retained':'optional unavailable indication source-audited; primary content retained',failedPaths:optional,errors:m.errors};}
        routeMatrix.push(row);
      }console.log('PASS route-state observations '+role+' '+paths.length);
    }
  }
  if(!before){
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    for(const role of ['center-manager','admin-staff','teacher','teaching-assistant','student','parent']){await setActor(role,1001);failures.clear();await visit('/'+role+'/unknown-page','data');assert.equal(await evaluate("document.querySelectorAll('[data-state=not-found][data-state-size=page]').length"),1);if(role==='teacher')await shot('authenticated-404-1440');await send('Page.navigate',{url:origin+'/'+role});await until("location.pathname==='/"+role+"/dashboard'",'index redirect');if(['teacher','teaching-assistant','student','parent'].includes(role)){const from=role==='teacher'||role==='teaching-assistant'?'learning-progress':'progress';await send('Page.navigate',{url:origin+'/'+role+'/'+from});await until("location.pathname==='/"+role+"/classes'",'progress redirect');}results.push(role+' wildcard/index/redirect');}
    if(scriptId)await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:scriptId});({identifier:scriptId}=await send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.clear()'}));await visit('/missing-public-page');assert.equal(await evaluate("!!document.querySelector('[data-state=not-found]')"),true);await shot('public-404-1440');
  }
  assert.deepEqual(exceptions,[]);assert.deepEqual(interceptionErrors,[]);assert.deepEqual(writes,[]);
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({before,results,metrics,routeMatrix,reads,exceptions,interceptionErrors,consoleErrors,writes},null,2));console.log('PASS consistency '+(before?'before':'after')+' '+results.length+' focused checks, '+routeMatrix.length+' route declarations');
} catch(error){fs.writeFileSync(path.join(output,'failure.json'),JSON.stringify({message:error.message,results,exceptions,interceptionErrors,writes},null,2));throw error;}
finally {if(socket?.readyState===1){await send('Browser.close',{},null).catch(()=>{});socket.close();}browser?.kill();for(const p of pending.values())clearTimeout(p.timer);server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
