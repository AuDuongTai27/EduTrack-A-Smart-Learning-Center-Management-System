import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Production frontend with synthetic, intercepted API responses. No live database.
const root = process.cwd(), dist = path.join(root, 'dist');
const output = path.resolve(root, '../../tmp/kan109/class-enrollment-browser'); fs.mkdirSync(output, {recursive:true});
const iconAssets = path.resolve(root, '../../tmp/kan109');
async function baselineIconAsset(file, url) {
  const cached = path.join(iconAssets, file);
  if (fs.existsSync(cached)) return fs.readFileSync(cached);
  const result = await fetch(url);
  assert.ok(result.ok, 'Baseline Bootstrap Icons asset available');
  const data = Buffer.from(await result.arrayBuffer()); fs.writeFileSync(cached, data); return data;
}
const iconCss = await baselineIconAsset('bootstrap-icons-baseline.css', 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css');
const iconFont = await baselineIconAsset('bootstrap-icons-baseline.woff2', 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/fonts/bootstrap-icons.woff2');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'edutrack-status-chrome-'));
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server = http.createServer((req,res) => {
  const requested = path.resolve(dist, '.' + decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if (!requested.startsWith(dist + path.sep) && requested !== dist) {res.writeHead(403).end();return;}
  const file = fs.existsSync(requested) && fs.statSync(requested).isFile() ? requested : path.join(dist,'index.html');
  res.writeHead(200, {'Content-Type':mime[path.extname(file)]??'application/octet-stream'});res.end(fs.readFileSync(file));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let chrome, socket, session, sequence=0, mode='ready', actorRole='center_manager';
const pending=new Map(), held=[], writes=[], errors=[], groups=[];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function send(method,params={},target=session) {return new Promise((resolve,reject)=>{
  const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);
  pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params,...(target?{sessionId:target}:{})}));
});}
async function evaluate(expression) {const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;}
async function until(expression,label) {const end=Date.now()+15000;while(Date.now()<end){if(await evaluate(`Boolean(${expression})`))return;await delay(25);}throw Error('Timed out '+label);}
const account=(userId,userCode,fullName,status,roles)=>({userId,userCode,fullName,status,roles,gradeId:7,gradeName:'Grade 7',email:'',phone:'090'+String(userId).padStart(7,'0'),createdAt:'2026-09-01T00:00:00Z'});
let users=[];
let roster=[];
const enroll=(scId,studentId,classId,status)=>({scId,studentId,classId,status,className:'Mathematics '+classId,studentName:studentId===5?'Jamie Nguyen':'Casey Tran',studentCode:studentId===5?'STU005':'STU006',enrolledDate:'2026-09-01',droppedAt:null,dropReason:null});
function reset() {users=[account(1,'MGR001','Morgan Center','active',['center_manager']),account(2,'TEA002','Taylor Nguyen','active',['teacher']),account(3,'TEA003','Alex Tran','inactive',['teacher']),account(4,'TEA004','Jordan Le','locked',['teacher']),account(5,'STU005','Jamie Nguyen','active',['student']),account(6,'STU006','Casey Tran','inactive',['student']),account(7,'STU007','Riley Le','locked',['student']),account(21,'PAR021','Parker Nguyen','active',['parent']),account(22,'PAR022','Quinn Tran','inactive',['parent']),account(23,'PAR023','Robin Le','locked',['parent']),account(8,'STU008','Mixed Role','active',['student','teacher'])];mode='ready';}
const history=[{logId:2,previousStatus:'locked',newStatus:'active',reason:'Identity verified with the account owner.',changedBy:1,actorName:'Morgan Center',actorCode:'MGR001',changedAt:'2026-12-01T03:00:00Z'}, {logId:1,previousStatus:'active',newStatus:'locked',reason:'Temporary security review requested by the center.',changedBy:1,actorName:'Morgan Center',actorCode:'MGR001',changedAt:'2026-11-30T08:45:00Z'}];
async function paused(event) {
  const url=new URL(event.request.url), endpoint=url.pathname;
  const fulfill=(body,code=200,type='application/json')=>send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:code,responseHeaders:[{name:'Content-Type',value:type},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(Buffer.isBuffer(body)?body:typeof body==='string'?body:JSON.stringify(body)).toString('base64')},event.sessionId);
  if (url.origin===origin && endpoint.startsWith('/api/')) {
    if(event.request.method==='PATCH' && endpoint.endsWith('/drop')) {
      const body=JSON.parse(event.request.postData);writes.push({endpoint,body});
      if(mode==='reject')return fulfill({message:'This enrollment can no longer be dropped.'},409);
      const done=()=>{roster=roster.map(e=>e.scId===51?{...e,status:'dropped',dropReason:body.reason,droppedAt:'2026-12-01T00:00:00Z'}:e);return fulfill(roster.filter(e=>e.studentId===5));};
      if(mode==='drop-hold'){held.push(done);return;}return done();
    }
    if(endpoint==='/api/classes/10')return fulfill({classId:10,className:'Mathematics 10',subjectId:1,subjectName:'Mathematics',gradeId:7,gradeName:'Grade 7',status:'active',startDate:'2026-09-01',endDate:'2027-12-31',tuitionFee:1000000});
    if(endpoint==='/api/studentclasses')return fulfill(roster);
    if(event.request.method==='PATCH' && endpoint.endsWith('/status')) {
      const body=JSON.parse(event.request.postData);writes.push({endpoint,body});
      if(mode==='blocked')return fulfill({code:'operational_relationships',message:'Resolve effective enrollments or teaching responsibilities before deactivating this account.',blockers:[{classId:10,className:'Grade 7 Mathematics â€” Upcoming',responsibility:endpoint.includes('/5/')?'Student enrollment':'Teacher assignment',workflow:endpoint.includes('/5/')?'enrollments':'classes'}]},409);
      if(mode==='failure')return fulfill({message:'Unable to save status. Please try again.'},503);
      const done=()=>{const user=users.find(u=>u.userId===Number(endpoint.split('/')[3]));user.status=body.targetStatus;return fulfill({success:true,status:user.status,logId:12,changedAt:'2026-12-01T03:00:00Z'});};
      if(mode==='hold') {held.push(done);return;}
      return done();
    }
    if(endpoint.endsWith('/status-history')) {
      if(mode==='history-error')return fulfill({message:'History temporarily unavailable. Please try again.'},503);
      const done=()=>fulfill({items:mode==='empty'?[]:history,total:mode==='empty'?0:22,page:Number(url.searchParams.get('page')),pageSize:20});
      if(mode==='history-hold'){held.push(done);return;}
      return done();
    }
    if(endpoint==='/api/users'||endpoint==='/api/user-selection')return fulfill(users);
    if(/^\/api\/users\/\d+$/.test(endpoint))return fulfill(users.find(u=>u.userId===Number(endpoint.split('/')[3])));
    if(endpoint==='/api/parentstudents')return fulfill([]);
    if(endpoint==='/api/grades')return fulfill([{gradeId:7,gradeName:'Grade 7',status:'active'}]);
    if(endpoint==='/api/subjects')return fulfill([{subjectId:1,subjectName:'Mathematics',subjectCode:'MATH',status:'active'}]);
    if(endpoint==='/api/classes')return fulfill([{classId:10,className:'Grade 7 Mathematics',gradeId:7,status:'upcoming'}]);
    if(endpoint==='/api/auth/me')return fulfill({success:true,user:{...users[0],roles:[actorRole],primaryRole:actorRole}});
    if(endpoint.includes('unread'))return fulfill({unreadCount:0,count:0});
    if(endpoint.includes('notifications'))return fulfill({items:[],total:0,unreadCount:0,page:1,pageSize:20});
    return fulfill([]);
  }
  if(url.origin===origin)return send('Fetch.continueRequest',{requestId:event.requestId},event.sessionId);
  if(endpoint.endsWith('bootstrap-icons.min.css'))return fulfill(iconCss,200,'text/css');
  if(endpoint.endsWith('bootstrap-icons.woff2'))return fulfill(iconFont,200,'font/woff2');
  if(endpoint.endsWith('bootstrap.min.css'))return fulfill(fs.readFileSync(path.join(root,'src/assets/css/bootstrap.min.css'),'utf8'),200,'text/css');
  if(endpoint.endsWith('bootstrap-icons.css'))return fulfill(fs.readFileSync(path.join(root,'src/assets/css/bootstrap-icons.css'),'utf8'),200,'text/css');
  return fulfill('',200,'text/plain');
}
try {
  const ws=await new Promise((resolve,reject)=>{chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});const timer=setTimeout(()=>reject(Error('Chrome startup timed out')),10000);chrome.on('error',reject);chrome.stderr.on('data',chunk=>{const match=chunk.toString().match(/DevTools listening on (ws:\/\/\S+)/);if(match){clearTimeout(timer);resolve(match[1]);}});});
  socket=new WebSocket(ws);await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  socket.addEventListener('message',event=>{const message=JSON.parse(event.data);if(message.id){const task=pending.get(message.id);if(task){clearTimeout(task.timer);pending.delete(message.id);if(message.error)task.reject(Error(JSON.stringify(message.error)));else task.resolve(message.result);}}else if(message.method==='Fetch.requestPaused')paused({...message.params,sessionId:message.sessionId}).catch(error=>errors.push(error.message));else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);});
  const target=await send('Target.createTarget',{url:'about:blank'},null);({sessionId:session}=await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},null));
  await send('Page.enable');await send('Runtime.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});

  const button=async text=>evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)}).click()`);
  async function search(value){await evaluate(`(()=>{const i=document.querySelector('[aria-label="Search enrolled students"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(value)});i.dispatchEvent(new Event('input',{bubbles:true}));})()`);}
  async function dropMenu(){await evaluate("document.querySelector('button[aria-label=\"More Actions for Jamie Nguyen\"]').click()");await until("document.querySelector('[role=menu]')",'more menu');await button('Drop Enrollment');await until("document.querySelector('.modal textarea')",'drop modal');}
  async function enterReason(value){await evaluate(`(()=>{const t=document.querySelector('.modal textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,${JSON.stringify(value)});t.dispatchEvent(new Event('input',{bubbles:true}));})()`);}
  async function shot(name){const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));}
  for(const role of ['center-manager','admin-staff']) {
    actorRole=role.replaceAll('-','_');
    reset();roster=[enroll(51,5,10,'active'),enroll(52,6,10,'dropped'),enroll(53,5,20,'active')];users.find(u=>u.userId===5).status='locked';
    await send('Page.navigate',{url:origin+'/'});await until("document.readyState==='complete'",'root');
    await evaluate(`localStorage.setItem('edutrack_auth_token','fixture');localStorage.setItem('edutrack_auth_user',JSON.stringify({userId:1,fullName:'Morgan Center',status:'active',roles:[${JSON.stringify(role.replaceAll('-','_'))}],primaryRole:${JSON.stringify(role.replaceAll('-','_'))}}));`);
    await send('Page.navigate',{url:origin+'/'+role+'/classes/10'});await until("document.querySelector('#class-tab-Students')",'class loaded');await evaluate("document.querySelector('#class-tab-Students').click()");await until("document.querySelector('.cd-table tbody tr')",'roster');
    assert.deepEqual(await evaluate("[...document.querySelectorAll('.cd-table th')].map(n=>n.textContent)"),['Student','Status','Join Date','Actions']);
    assert.equal(await evaluate("document.querySelector('.cd-panel-heading .cd-panel-note')!==null"),false,'redundant count removed');
    assert.equal(await evaluate("document.querySelectorAll('.cd-table .account-more-button').length"),1,'only active enrollment offers drop');
    await search('STU005');assert.equal(await evaluate("document.querySelectorAll('.cd-table tbody tr').length"),1,'hidden code still searchable');await search('');await shot(role+'-roster');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await delay(400);
    await evaluate("document.querySelector('.cd-table .account-more-button').scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})");await delay(100);
    await dropMenu();await shot(role+'-drop-mobile');
    assert.equal(await evaluate("(()=>{const r=document.querySelector('.modal-content').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()"),true,'mobile drop modal fits');
    await button('Cancel');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await delay(400);
    await dropMenu();assert.equal(await evaluate("document.querySelector('.modal').textContent.includes('Mathematics 10')"),true);await shot(role+'-drop');
    mode='reject';await button('Drop Enrollment');await until("document.querySelector('.modal [role=alert]')",'business rejection');assert.equal(roster[0].status,'active');await enterReason('Confirmed individual withdrawal.');
    mode='drop-hold';const before=writes.length;await evaluate("const f=document.querySelector('.modal form');f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));");await until("document.querySelector('.modal button[type=submit]').disabled",'pending');await delay(100);assert.equal(writes.length,before+1);assert.equal(await evaluate("document.querySelector('.modal textarea').value"),'Confirmed individual withdrawal.');
    await held.shift()();await until("!document.querySelector('.modal')",'drop confirmed');await until("document.querySelector('.cd-table').textContent.includes('dropped')||document.querySelector('.cd-table').textContent.includes('Dropped')",'roster refreshed');
    assert.equal(await evaluate("document.querySelectorAll('.cd-table tbody tr').length"),2,'history retained');assert.equal(await evaluate("document.querySelectorAll('.cd-table .account-more-button').length"),0,'ended enrollment has no drop action');assert.equal(await evaluate("document.querySelector('#class-tab-Students .cd-tab-count').textContent"),'0','active count refreshed');
    assert.equal(roster.find(e=>e.scId===53).status,'active');assert.equal(users.find(u=>u.userId===5).status,'locked');await shot(role+'-dropped-history');
    await evaluate("document.querySelector('.cd-table button[title=\"View Student\"]').click()");await until("document.querySelector('.modal')?.textContent.includes('Jamie Nguyen')",'existing student detail workflow');await shot(role+'-student-details');
    groups.push(role+' enrollment drop success/rejection/duplicate/history/account preservation/profile/code search');console.log('PASS '+groups.at(-1));
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({groups,writes,errors},null,2));
} finally {
  if(socket?.readyState===1){await send('Browser.close',{},null).catch(()=>{});socket.close();}chrome?.kill();for(const task of pending.values())clearTimeout(task.timer);
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
