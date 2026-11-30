import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Every API is intercepted. This suite never contacts a Backend or database.
const output = path.resolve('../../tmp/kan120/dashboard-notifications/' + (process.env.KAN120_BEFORE ? 'before' : 'after'));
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
  if (p.includes('/notifications/inbox/snapshot')) return { identity: { ...actor, email: null, avatarUrl: null }, serverNowUtc: new Date().toISOString(), inbox: mode === 'data' ? [{notificationId:92,title:'Confirmed inbox notification',content:'Confirmed inbox content',type:'system',isRead:true,createdAt:'2026-11-28T01:00:00Z',readAt:'2026-11-28T02:00:00Z'}] : [], trash: [], unreadCount: 0 };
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

  const roles=['center-manager','admin-staff','teacher','teaching-assistant','student','parent'];
  const blocked=()=>evaluate("!!document.querySelector('.page-content .et-state-page,.main-wrapper .et-state-page')");
  const root="document.querySelector('.page-content,.main-wrapper')";
  for(const role of roles){
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await setActor(role,1001);failures=new Set(['*feature']);await visit('/'+role+'/dashboard','data');
    await geometry(role+' dashboard complete','page');await shot(role+'-dashboard-complete-1440');
    if(!before){
      const t=await evaluate(root+'.innerText');assert.match(t,/Couldn't load your dashboard/);assert.match(t,/Your dashboard data is temporarily unavailable. Please try again./);
      assert.doesNotMatch(t,/Welcome|Active Students|Active Classes|Monthly Tuition|Current Classes/);
      assert.equal(await evaluate(root+".querySelectorAll('.dashboard-kpi,.dashboard-welcome,.teaching-dashboard-panels').length"),0);
      await button('Try Again');await delay(400);await geometry(role+' failed dashboard retry','page');
      // First recover a meaningful primary source while other reads still fail.
      failures=new Set(role==='center-manager'?['/api/classes','/api/tuitioninvoices','/api/payments','/api/approvalrequests','/api/notifications/inbox/snapshot']:role==='admin-staff'?['/api/tuitioninvoices','/api/payments','/api/classsessions','/api/teacherclasses','/api/approvalrequests','/api/notifications/inbox/snapshot']:['/api/notifications/inbox/snapshot','/api/learning/student/1001/notifications']);
      responseDelay=200;const start=reads.length;
      await evaluate("(()=>{const b=document.querySelector('.et-state-page button');b.click();b.click()})()");
      await until("!document.querySelector('.page-content .et-state-page,.main-wrapper .et-state-page')",role+' primary recovery');await delay(500);responseDelay=0;
      assert.equal(reads.slice(start).filter(p=>p==='/api/users').length,role.includes('manager')||role==='admin-staff'?1:0,'duplicate recovery protected');
      assert.equal(reads.slice(start).includes('/api/centersettings'),false,'no shell retry');
      if(!['center-manager','admin-staff'].includes(role)){
        const primary=role==='parent'?'/api/learning/parent/1001/children-overview':role==='student'?'/api/learning/student/1001/dashboard':'/api/teaching/dashboard';
        // Parent recovery also restores the child-scoped bell, whose existing
        // relationship guard independently revalidates children before its inbox.
        assert.equal(reads.slice(start).filter(p=>p===primary).length,role==='parent'?2:1,'primary retry plus required child revalidation '+role);
      }
      await shot(role+'-dashboard-partial-1440');
      if(role==='center-manager'||role==='admin-staff'){
        assert.match(await text(),/Welcome back/);assert.match(await text(),/Some information couldn't be loaded/);
        failures.clear();const second=reads.length;
        for(let i=0;i<5;i++){const clicked=await evaluate("(()=>{const b=[...document.querySelectorAll('.page-content [data-state=error] button')].find(b=>!b.disabled);if(b)b.click();return !!b})()");if(!clicked)break;await delay(350);}
        await until("!document.querySelector('.page-content [data-state=error]')",'complete recovery');
        assert.equal(reads.slice(second).includes('/api/users'),false,'preserve recovered students');
      }
      failures.clear();await visit('/'+role+'/dashboard','empty');assert.equal(await blocked(),false,'successful empty is usable '+role);await shot(role+'-dashboard-empty-1440');
      failures=new Set(['/api/centersettings']);await visit('/'+role+'/dashboard','data');assert.equal(await blocked(),false,'optional shell cannot block '+role);
      failures=new Set(['/api/notifications/inbox/snapshot','/api/learning/student/1001/notifications']);await visit('/'+role+'/dashboard','data');assert.equal(await blocked(),false,'independent notification cannot block '+role);
      if(['teacher','teaching-assistant'].includes(role)){
        assert.match(await evaluate("document.querySelector('.ntf-teaching-dashboard').innerText"),/Couldn't load notifications/);
        assert.doesNotMatch(await evaluate("document.querySelector('.ntf-teaching-dashboard').innerText"),/Couldn't load your dashboard/);
      }
      await shot(role+'-dashboard-independent-failure-1440');
      failures=new Set(['*feature']);await visit('/'+role+'/dashboard','data');failures.clear();await button('Try Again');await until("!document.querySelector('.page-content .et-state-page,.main-wrapper .et-state-page')",'complete recovery '+role);await delay(350);
      // Bundled teaching/learner reads recover their primary snapshot; an already
      // failed independent inbox retains its own recovery contract.
      for(let i=0;i<4;i++){const clicked=await evaluate("(()=>{const b=[...document.querySelectorAll('.page-content [data-state=error] button,.main-content [data-state=error] button')].find(b=>!b.disabled);if(b)b.click();return !!b})()");if(!clicked)break;await delay(350);}
      assert.equal(await evaluate(root+".querySelectorAll('[data-state=error]').length"),0);
      results.push(role+' complete/partial/empty/independent/complete recovery');
    }
  }
  for(const role of ['center-manager','admin-staff']){
    await setActor(role,1001);failures=new Set(['/api/notifications/inbox/snapshot']);const initial=reads.length;await visit('/'+role+'/notifications','data');await geometry(role+' inbox failure','page');await shot(role+'-inbox-failure-1440');
    if(!before){assert.equal(reads.slice(initial).includes('/api/management/notifications/sent'),false);assert.equal(await evaluate("document.querySelectorAll('.ntf-tabs [role=tab]').length"),2);assert.equal(await evaluate("!!document.querySelector('.ntf-toolbar,.ntf-layout')"),false);assert.ok((await text()).includes('Inbox (— unread)'));}
    await button('Sent');await until("document.body.innerText.includes('Confirmed sent notification')",'alternate sent');await shot(role+'-alternate-success-1440');
    if(!before){await button('Inbox (— unread)');await geometry(role+' inbox return','page');await button('Try Again');await geometry(role+' failed inbox retry','page');failures.clear();await button('Try Again');await until("!!document.querySelector('.ntf-toolbar')",'inbox recovery');await shot(role+'-inbox-recovered-1440');}
    failures=new Set(['/api/management/notifications/sent']);await visit('/'+role+'/notifications','data');await button('Sent');await geometry(role+' sent failure','page');await shot(role+'-sent-failure-1440');
    if(!before){assert.match(await text(),/Your sent notifications couldn't be loaded/);await button('Inbox (0 unread)');assert.equal(await blocked(),false);assert.match(await text(),/Confirmed inbox notification/);await shot(role+'-inbox-success-1440');await button('Sent');await geometry(role+' sent return','page');const start=reads.length;failures.clear();responseDelay=200;await evaluate("(()=>{const b=document.querySelector('.et-state-page button');b.click();b.click()})()");await until("document.body.innerText.includes('Confirmed sent notification')",'sent recovery');responseDelay=0;assert.equal(reads.slice(start).filter(p=>p==='/api/management/notifications/sent').length,1);assert.equal(reads.slice(start).includes('/api/notifications/inbox/snapshot'),false);await shot(role+'-sent-recovered-1440');}
    failures=new Set(['/api/management/notifications/sent','/api/notifications/inbox/snapshot']);await visit('/'+role+'/notifications','data');await button('Sent');await geometry(role+' both fail sent','page');if(!before){await button('Inbox (— unread)');await geometry(role+' both fail inbox','page');}
    if(!before){failures.clear();await visit('/'+role+'/notifications','empty');assert.equal(await blocked(),false);await button('Sent');await until("!!document.querySelector('.ntf-layout [data-state=empty]')",'confirmed empty sent');results.push(role+' mailbox independence/recovery/empty');}
  }
  if(!before){
    for(const width of [1920,1440,1280,768,390,360])for(const [role,page] of [['center-manager','dashboard'],['admin-staff','dashboard'],['center-manager','notifications'],['admin-staff','notifications'],['teacher','dashboard'],['student','dashboard']]){
      await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await setActor(role,1001);failures=new Set(['*feature']);await visit('/'+role+'/'+page,'data');await geometry(role+' '+page+' '+width,'page');if(width<=390)await shot(role+'-'+page+'-'+width);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:440,deviceScaleFactor:1,mobile:false});await setActor('center-manager',1001);failures=new Set(['*feature']);await visit('/center-manager/notifications','data');
    await evaluate("document.querySelector('.et-state-page button').scrollIntoView({block:'center',behavior:'instant'})");
    await until("(()=>{const r=document.querySelector('.et-state-page button').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()",'short window reachable');await shot('notifications-short-360');
    await evaluate("document.querySelector('.et-state-page button').focus()");assert.notEqual(await evaluate("getComputedStyle(document.activeElement).outlineStyle"),'none');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});assert.equal(await evaluate("getComputedStyle(document.querySelector('.et-state-float')).animationName"),'none');results.push('short window/focus/reduced motion');
  }
  assert.deepEqual(exceptions,[]);assert.deepEqual(interceptionErrors,[]);assert.deepEqual(writes,[]);
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({before,results,metrics,routeMatrix,reads,exceptions,interceptionErrors,consoleErrors,writes},null,2));console.log('PASS consistency '+(before?'before':'after')+' '+results.length+' focused checks, '+routeMatrix.length+' route declarations');
} catch(error){fs.writeFileSync(path.join(output,'failure.json'),JSON.stringify({message:error.message,results,exceptions,interceptionErrors,writes},null,2));throw error;}
finally {if(socket?.readyState===1){await send('Browser.close',{},null).catch(()=>{});socket.close();}browser?.kill();for(const p of pending.values())clearTimeout(p.timer);server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
