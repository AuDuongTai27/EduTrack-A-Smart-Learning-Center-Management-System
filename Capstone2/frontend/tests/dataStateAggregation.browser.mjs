import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Every API is intercepted. This suite never contacts a Backend or database.
const output = path.resolve(process.env.KAN120_ARTIFACT_ROOT || '../../tmp/kan120/aggregation', process.env.KAN120_BEFORE ? 'before' : 'after');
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
let failures = new Set(), responseDelay = 0; const reads = [];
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
  if (p === '/api/users') return [actor,{...actor,userId:801,userCode:'FIXTURE801',fullName:'Fixture Student',roles:['student'],primaryRole:'student'}];
  if (/^\/api\/users\/\d+$/.test(p)) return actor;
  if (/^\/api\/classes\/\d+$/.test(p)) return {...cls(),gradeId:1,gradeName:'Grade 1',tuitionFee:1000,startDate:'2026-01-01'};
  if (p === '/api/classes') return [{...cls(),gradeId:1,gradeName:'Grade 1',tuitionFee:1000,startDate:'2026-01-01',studentCount:1}];
  if (p === '/api/grades') return [{gradeId:1,gradeName:'Grade 1',classCount:1,studentCount:1}];
  if (p === '/api/subjects') return [{subjectId:1,subjectName:'Science',subjectCode:'SCI',status:'active'}];
  if (p === '/api/tuitioninvoices') return [{invoiceId:71,studentId:801,studentName:'Fixture Student',studentCode:'FIXTURE801',classId:41,className:'API Class 41',amountDue:1000,periodMonth:11,periodYear:2026,dueDate:'2026-12-31',status:'unpaid'}];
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
  if (method === 'GET') { reads.push(p); if (responseDelay) await delay(responseDelay); if (failures.has(p) || failures.has('*learning') && (p.startsWith('/api/learning/') || p.startsWith('/api/teaching/'))) return fulfill({message:'HTTP Error 502: Bad Gateway http://internal.example/private'},502); }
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

  const before=Boolean(process.env.KAN120_BEFORE),stats=[];
  const core=['/api/users','/api/classes','/api/tuitioninvoices','/api/payments','/api/approvalrequests','/api/notifications/inbox/snapshot'];
  const cases=[
    ['center-manager','dashboard',core,'cm-dashboard','dashboard'],['center-manager','tuition',['/api/classes','/api/tuitioninvoices','/api/payments'],'cm-tuition','page'],
    ['center-manager','approval-requests',['/api/approvalrequests'],'cm-approvals','page'],['center-manager','classes',['/api/classes','/api/subjects','/api/grades'],'cm-classes','page'],
    ['admin-staff','dashboard',[...core,'/api/users/1001','/api/classsessions','/api/teacherclasses'],'staff-dashboard','dashboard'],
    ['admin-staff','classes',['/api/classes','/api/subjects','/api/grades'],'staff-classes','page'],['admin-staff','tuition',['/api/classes','/api/tuitioninvoices','/api/payments'],'staff-tuition','page'],
    ['admin-staff','approval-requests',['/api/approvalrequests'],'staff-approvals','page'],
    ['teacher','classes',['*learning'],'teacher-classes','page'],['teaching-assistant','classes',['*learning'],'ta-classes','page'],['student','classes',['*learning'],'student-classes','page'],['parent','dashboard',['*learning'],'parent-dashboard','page'],
    ['center-manager','tuition',['/api/payments'],'partial-tuition','optional'],['center-manager','dashboard',['/api/notifications/inbox/snapshot'],'partial-dashboard','section'],['center-manager','classes',['/api/grades'],'optional-reference','optional'],['center-manager','classes/41',['/api/teacherclasses','/api/taclasses'],'staff-assignment-reference','optional'],
    ['teacher','unknown-page',[],'authenticated-404','404']
  ];
  async function inspect(label,expected){
    await delay(350);
    const m=await evaluate(`(()=>{const root=document.querySelector('.page-content,.main-wrapper')??document.body;const all=[...root.querySelectorAll('[data-state]')],failed=all.filter(e=>['error','network','unauthorized','forbidden'].includes(e.dataset.state));return{pages:failed.filter(e=>e.dataset.stateSize==='page').length,sections:failed.filter(e=>e.dataset.stateSize==='section').length,compact:failed.filter(e=>e.dataset.stateSize==='compact').length,large:failed.filter(e=>e.querySelector('.et-state-art')).length,text:root.innerText,overflow:document.documentElement.scrollWidth>innerWidth+1,table:!!root.querySelector('table'),compactHeight:Math.max(0,...failed.filter(e=>e.dataset.stateSize==='compact').map(e=>e.getBoundingClientRect().height)),kpis:[...root.querySelectorAll('.dashboard-kpi h3')].map(e=>e.textContent.replace(/VND|\s/g,''))};})()`);
    stats.push({label,expected,...m,text:undefined});
    if(before)return;
    assert.equal(m.overflow,false,label+' no horizontal overflow');assert.ok(m.compactHeight<=130,label+' compact notice height');assert.doesNotMatch(m.text,/Bad Gateway|HTTP Error|internal\.example|Invoices: HTTP|Payments: HTTP/,label+' safe copy');
    if(expected==='page'){assert.equal(m.pages,1,label+' one blocking page');assert.equal(m.large,1,label+' one primary illustration');assert.equal(m.table,false,label+' no misleading failed table');}
    if(expected==='dashboard'){assert.equal(m.pages,1);assert.equal(m.large,1);assert.equal(m.kpis.length,0);assert.doesNotMatch(m.text,/Welcome back/);assert.match(m.text,/Couldn't load your dashboard/);}
    if(expected==='section'){assert.equal(m.large,1);assert.equal(m.sections,1);assert.match(m.text,/Active Students/);}
    if(expected==='optional'){assert.equal(m.large,0);assert.ok(m.compact>=1);assert.match(m.text,/API Class 41/);}
  }
  for(const width of [1440,390]){await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
    for(const [role,route,paths,label,expected]of cases){await setActor(role,1001);failures=new Set([...paths,...(label==='cm-dashboard'?['/api/centersettings']:[])]);await visit('/'+role+'/'+route,'data');if(label==='staff-assignment-reference')await button('Subjects');await inspect(label+' '+width,expected);await shot(label+'-'+width);results.push(label+' '+width);}
    if(scriptId)await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:scriptId});({identifier:scriptId}=await send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.clear()'}));failures.clear();await visit('/missing-public-page');await shot('public-404-'+width);
  }
  if(!before){
    for(const role of ['center-manager','admin-staff']){
      await setActor(role,1001);failures=new Set(['/api/classes','/api/subjects','/api/grades']);await visit('/'+role+'/classes','data');
      const start=reads.length;failures.delete('/api/classes');await button('Try Again');await until("!document.querySelector('.et-state-page')",'class partial recovery');await inspect(role+' partial recovery','optional');
      assert.ok(!reads.slice(start).includes('/api/users'),'no unrelated read on retry');
      const partialStart=reads.length;failures.clear();await button('Retry');await until("!document.querySelector('[data-state=error]')",'reference recovery');
      assert.equal(reads.slice(partialStart).includes('/api/classes'),false,'reference retry preserves successful class list');
      failures=new Set(['/api/tuitioninvoices','/api/payments','/api/classes']);await visit('/'+role+'/tuition','data');failures.delete('/api/tuitioninvoices');await button('Try Again');await until("!document.querySelector('.et-state-page')",'invoice recovery');
      assert.match(await text(),/Fixture Student/);const financeStart=reads.length;failures.clear();await button('Retry');await delay(300);
      assert.equal(reads.slice(financeStart).includes('/api/tuitioninvoices'),false,'successful invoices are not reloaded for payment/reference recovery');
      for(let i=0;i<3&&await evaluate("!!document.querySelector('.page-content [data-state=error]')");i++){await button('Retry');await delay(250);}
      await until("!document.querySelector('.page-content [data-state=error]')",'complete tuition recovery');
    }
    for(const role of ['center-manager','admin-staff']){
      await setActor(role,1001);failures=new Set([...core,'/api/classsessions','/api/teacherclasses']);await visit('/'+role+'/dashboard','data');
      failures.delete('/api/users');const first=reads.length;await evaluate("document.querySelector('.et-state-page button, [data-dashboard-notice] button').click()");await delay(450);
      assert.match(await text(),/Dashboard data is temporarily unavailable/,'remaining dashboard failures retained');
      assert.equal(await evaluate("[...document.querySelectorAll('.dashboard-kpi')].find(e=>e.textContent.includes('Active Students'))?.querySelector('h3')?.textContent.trim()"),'1','recovered student KPI');
      failures.clear();const second=reads.length;await evaluate("document.querySelector('[data-dashboard-notice] button').click()");await until("!document.querySelector('.page-content [data-state=error]')",'complete dashboard recovery');
      assert.equal(reads.slice(second).includes('/api/users'),false,'dashboard retry does not reload recovered user list');
      assert.ok(reads.length>first,'real GET retries occurred');results.push(role+' dashboard partial/complete recovery');
    }
    await setActor('center-manager',1001);failures=new Set(['/api/classes','/api/grades','/api/subjects']);await visit('/center-manager/classes','data');
    failures.clear();responseDelay=200;const duplicateStart=reads.length;await evaluate("(()=>{const b=document.querySelector('.et-state-page button');b.click();b.click();})()");
    await delay(60);assert.equal(await evaluate("!!document.querySelector('.et-state-page[data-state=error] button:disabled')"),true,'error remains and retry disabled until real recovery');
    await until("!document.querySelector('.et-state-page')",'double-click recovery');responseDelay=0;
    for(const path of ['/api/classes','/api/grades','/api/subjects'])assert.equal(reads.slice(duplicateStart).filter(p=>p===path).length,1,'deduplicated '+path);
    for(const [role,route,,label,expected]of cases.filter(c=>c[4]!=='404')){failures.clear();await setActor(role,1001);await visit('/'+role+'/'+route,'data');await delay(200);assert.equal(await evaluate("document.querySelectorAll('.page-content [data-state=error], .main-wrapper [data-state=error]').length"),0,'success '+label);}
    for(const width of [1920,1280,768,360]){await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await setActor('center-manager',1001);failures=new Set(core);await visit('/center-manager/dashboard','data');await inspect('dashboard '+width,'dashboard');failures=new Set(['/api/classes','/api/grades']);await visit('/center-manager/classes','data');await inspect('classes '+width,'page');}
    failures.clear();await visit('/center-manager/classes','data');assert.equal(await evaluate("document.querySelectorAll('[data-state=error]').length"),0,'complete success');
  }
  assert.deepEqual(exceptions,[]);assert.deepEqual(interceptionErrors,[]);assert.deepEqual(writes,[]);
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({before,results,stats,reads,exceptions,interceptionErrors,consoleErrors,writes},null,2));console.log('PASS aggregation '+(before?'before':'after')+' '+results.length+' snapshots; '+stats.length+' assertions');
} catch (error) {
  fs.writeFileSync(path.join(output, 'failure.json'), JSON.stringify({ message: error.message, results, writes, exceptions, interceptionErrors }, null, 2));
  throw error;
} finally {
  if (socket?.readyState === 1) { await send('Browser.close', {}, null).catch(() => {}); socket.close(); }
  browser?.kill(); for (const p of pending.values()) clearTimeout(p.timer);
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
