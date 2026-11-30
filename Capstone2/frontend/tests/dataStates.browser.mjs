import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Every API is intercepted. This suite never contacts a Backend or database.
const output = path.resolve(process.env.KAN120_ARTIFACT_ROOT || '../../tmp/kan120/browser');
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
  for (const [role, file] of [['center-manager','centerManager'], ['admin-staff','adminStaff'], ['teacher','teacher'], ['teaching-assistant','teachingAssistant'], ['student','student'], ['parent','parent']]) {
    await setActor(role, 900);
    const routes = fs.readFileSync('src/routes/' + file + '.routes.tsx', 'utf8');
    const paths = [...routes.matchAll(/path:\s*["']([^"']+)["']/g)].map(m => m[1]).filter(p => !p.startsWith('/') && p !== '*' && p !== 'progress' && p !== 'learning-progress');
    for (const p of paths) {
      const route = '/' + role + '/' + p.replaceAll(':classId','41').replaceAll(':studentId','801').replaceAll(':assignmentId','51').replace(/:id/g, p.includes('assignment') ? '51' : '41');
      await visit(route);
      results.push(role + ' ' + p + ' route smoke');
    }
    console.log('PASS route smoke: ' + role + ' (' + paths.length + ' declarations)');
  }
  for (const [role, paths] of [['center-manager',['classes','students','subjects','user-accounts']],['admin-staff',['classes','students']]]) {
    await setActor(role, 1001);
    for (const route of paths) {
      for (const [failure, kind] of [['500','error'],['network','network'],['401','unauthorized'],['403','forbidden']]) {
        await visit('/'+role+'/'+route, 'management-'+failure); await state(kind);
      }
      await visit('/'+role+'/'+route,'management-500'); await state('error');
      mode='data'; await button('Try Again'); await until("!document.querySelector('.page-content [data-state=error]:not(.et-state-compact)')",'management primary recovery');
      // A pending sibling read can recover between two CDP evaluations.
      await evaluate("document.querySelector('.page-content .et-state-compact[data-state=error] button')?.click()");
      await until("!document.querySelector('.page-content [data-state=error]')",'independent reference recovery');
      results.push(role+'/'+route+' semantic states and retry');
    }
    console.log('PASS management recovery: '+role);
  }
  for (const role of ['teacher','teaching-assistant','student','parent']) {
    await setActor(role, 1001);
    const routes = role === 'parent' ? ['dashboard','profile','tuition','feedback'] : role === 'student' ? ['dashboard','classes','profile','classes/41','assignments/51','feedback'] : ['dashboard','classes','profile','classes/41','classes/41/assignment/51','classes/41/attendance','classes/41/student/801','request'];
    for (const route of routes) {
      for (const [failure, kind] of [['500','error'],['network','network'],['401','unauthorized'],['403','forbidden']]) {
        await visit('/' + role + '/' + route, failure); await state(kind);
        assert.equal(await evaluate("!!document.querySelector('[data-state=" + kind + "] button')"), true);
        if (kind === 'forbidden') assert.doesNotMatch(await evaluate("document.querySelector('[data-state=forbidden]').textContent"), /Try Again/);
      }
      await visit('/' + role + '/' + route, '500'); await state('error');
      mode = 'data'; await button('Try Again');
      await until("!document.querySelector('.main-wrapper [data-state=error]:not(.et-state-compact), .main-area [data-state=error]:not(.et-state-compact)')", 'successful main-content retry');
      if (role === 'parent' && ['profile', 'feedback'].includes(route)) {
        assert.equal(await evaluate("!!document.querySelector('.parent-sidebar-academy .et-state-compact[data-state=error]')"), true, 'independent child-selector failure remains until its own retry');
      }
      results.push(role + '/' + route + ' 500/network/401/403/retry');
    }
    console.log('PASS semantic states and recovery: ' + role);
  }
  await setActor('teacher', 1001);
  await visit('/teacher/classes','account-failure'); await state('error');
  assert.doesNotMatch(await text(), /No account selected|session has expired|Sign in required/i);
  assert.match(await text(), /Current teacher/);
  await shot('teacher-account-and-api-failure-desktop');
  await visit('/teacher/classes','500'); await state('error'); await shot('full-page-500-desktop');
  const first = await evaluate("getComputedStyle(document.querySelector('.et-state-float')).transform");
  await delay(220);
  const second = await evaluate("getComputedStyle(document.querySelector('.et-state-float')).transform");
  assert.notEqual(first, second, 'illustration floats');
  await evaluate("document.querySelector('.et-state-action').focus()");
  assert.equal(await evaluate("document.activeElement.matches('.et-state-action')"),true);
  await visit('/teacher/dashboard','partial'); await state('error');
  assert.match(await text(), /Today|Active Classes/i); await shot('section-error-desktop');
  mode = 'data'; await button('Try Again'); await until("!document.querySelector('[data-state=error]')", 'section retry');
  await visit('/teacher/classes','401'); await state('unauthorized'); await shot('401-desktop');
  await button('Sign In'); await until("location.pathname === '/' && !localStorage.getItem('edutrack_auth_token')", 'sign in clears invalid session');
  await setActor('teacher',1001); await visit('/teacher/classes','403'); await state('forbidden'); await shot('403-desktop');
  mode='data'; await button('Back to Dashboard'); await until("location.pathname === '/teacher/dashboard'", '403 recovery');
  await visit('/teacher/unknown-page'); await state('not-found'); await shot('404-authenticated-desktop');
  await button('Go to Dashboard'); await until("location.pathname === '/teacher/dashboard'", '404 dashboard recovery');
  await setActor('student',1002); await visit('/student/classes','empty'); await state('empty'); await shot('student-empty-desktop');
  assert.equal(await evaluate("document.querySelector('[data-state=empty] button')"),null);
  await setActor('parent',1003); await visit('/parent/dashboard','empty'); assert.match(await text(), /not linked/i); await shot('parent-unlinked-desktop');
  // Preserve route guards: missing sessions redirect home; wrong roles return to their workspace.
  if (scriptId) { await send('Page.removeScriptToEvaluateOnNewDocument', {identifier:scriptId}); scriptId=null; }
  ({identifier:scriptId}=await send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.clear()'}));
  await send('Page.navigate',{url:origin+'/teacher/classes'}); await until("location.pathname === '/'",'missing-session guard');
  await visit('/missing-public-page'); await state('not-found'); await shot('404-public-desktop');
  assert.match(await text(), /Go Home/);
  for (const width of [1920,1440,1280,768,390,360]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await visit('/missing-public-page'); await state('not-found');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),true,'public 404 fits '+width);
    if(width<=390)await shot('404-public-'+width);
    await setActor('teacher',1001); await visit('/teacher/classes','500'); await state('error');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),true,'teacher error fits '+width);
    if(width===390)await shot('teacher-500-mobile');
    await setActor('student',1002); await visit('/student/classes','empty'); await state('empty');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),true,'student empty fits '+width);
    if(width===390)await shot('student-empty-mobile');
    if(scriptId)await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:scriptId});
    ({identifier:scriptId}=await send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.clear()'}));
    results.push('responsive '+width+' public404 / teacher500 / studentEmpty');
  }
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await visit('/missing-public-page'); await state('not-found');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.et-state-float')).animationName"),'none');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.et-state')).animationName"),'none');
  await shot('reduced-motion-static');
  await setActor('student',1002); await send('Page.navigate',{url:origin+'/teacher/classes'});
  await until("location.pathname === '/student/dashboard'",'wrong-role guard');
  assert.equal(await evaluate("document.querySelector('.teacher-scope') === null"), true, 'wrong-role workspace never renders');
  assert.deepEqual(exceptions,[]); assert.deepEqual(interceptionErrors,[]); assert.deepEqual(writes,[]);
  results.push('account lookup independent of session; partial failure; animation; reduced motion; route guards; navigation');
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({results,exceptions,interceptionErrors,consoleErrors,writes,fixtureOnly:true},null,2));
  console.log('PASS '+results.length+' scenario groups. API fixtures only. '+output);
} catch (error) {
  fs.writeFileSync(path.join(output, 'failure.json'), JSON.stringify({ message: error.message, results, writes, exceptions, interceptionErrors }, null, 2));
  throw error;
} finally {
  if (socket?.readyState === 1) { await send('Browser.close', {}, null).catch(() => {}); socket.close(); }
  browser?.kill(); for (const p of pending.values()) clearTimeout(p.timer);
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
