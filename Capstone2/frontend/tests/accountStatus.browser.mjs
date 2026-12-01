import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Production frontend with synthetic, intercepted API responses. No live database.
const root = process.cwd(), dist = path.join(root, 'dist');
const output = path.resolve(root, '../../tmp/kan109/browser'); fs.mkdirSync(output, {recursive:true});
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
function reset() {users=[account(1,'MGR001','Morgan Center','active',['center_manager']),account(2,'TEA002','Taylor Nguyen','active',['teacher']),account(3,'TEA003','Alex Tran','inactive',['teacher']),account(4,'TEA004','Jordan Le','locked',['teacher']),account(5,'STU005','Jamie Nguyen','active',['student']),account(6,'STU006','Casey Tran','inactive',['student']),account(7,'STU007','Riley Le','locked',['student']),account(21,'PAR021','Parker Nguyen','active',['parent']),account(22,'PAR022','Quinn Tran','inactive',['parent']),account(23,'PAR023','Robin Le','locked',['parent']),account(8,'STU008','Mixed Role','active',['student','teacher'])];mode='ready';}
const history=[{logId:2,previousStatus:'locked',newStatus:'active',reason:'Identity verified with the account owner.',changedBy:1,actorName:'Morgan Center',actorCode:'MGR001',changedAt:'2026-12-01T03:00:00Z'}, {logId:1,previousStatus:'active',newStatus:'locked',reason:'Temporary security review requested by the center.',changedBy:1,actorName:'Morgan Center',actorCode:'MGR001',changedAt:'2026-11-30T08:45:00Z'}];
async function paused(event) {
  const url=new URL(event.request.url), endpoint=url.pathname;
  const fulfill=(body,code=200,type='application/json')=>send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:code,responseHeaders:[{name:'Content-Type',value:type},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(Buffer.isBuffer(body)?body:typeof body==='string'?body:JSON.stringify(body)).toString('base64')},event.sessionId);
  if (url.origin===origin && endpoint.startsWith('/api/')) {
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
    if(endpoint==='/api/parentstudents'||endpoint==='/api/studentclasses')return fulfill([]);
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
async function openMenu(name) {await evaluate(`document.querySelector('button[aria-label='+${JSON.stringify(JSON.stringify('More Actions for '+name))}+']').scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"})`);await delay(100);await evaluate(`document.querySelector('button[aria-label='+${JSON.stringify(JSON.stringify('More Actions for '+name))}+']').click()`);await until("document.querySelector('[role=menu]')",'actions menu');}
async function choose(name,value) {await openMenu(name);await evaluate(`document.querySelector('[role=menuitem][data-target="${value}"]').click()`);await until("!!document.querySelector('.account-status-modal')",'status modal');assert.equal(await evaluate("!!document.querySelector('[role=menu]')"),false,'menu closes before modal');}
async function reason(value) {await evaluate(`(()=>{const field=document.querySelector('.account-status-modal textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,${JSON.stringify(value)});field.dispatchEvent(new Event('input',{bubbles:true}));})()`);}
async function click(text) {await evaluate(`(()=>{const node=[...document.querySelectorAll('.account-status-modal button')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!node)throw Error('Missing button '+${JSON.stringify(text)});node.click();})()`);}
async function close() {await evaluate("document.querySelector('.account-status-modal .btn-close').click()");await until("!document.querySelector('.account-status-modal')",'modal closed');}
async function shot(name) {const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));}
async function statusFilter(value) {await evaluate(`(()=>{const f=document.querySelector('[aria-label="Filter account status"]');f.value=${JSON.stringify(value)};f.dispatchEvent(new Event('change',{bubbles:true}));})()`);}
async function searchAccounts(value) {await evaluate(`(()=>{const f=document.querySelector('.card-header input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(f,${JSON.stringify(value)});f.dispatchEvent(new Event('input',{bubbles:true}));})()`);}
async function clearFilters() {await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Clear Filters').click()");}
async function verifyVisibility(inactive,label) {
 assert.equal(await evaluate(`document.querySelector('tbody').textContent.includes(${JSON.stringify(inactive)})`),true,'All Statuses default includes inactive');
 assert.equal(await evaluate("[...document.querySelector('[aria-label=\"Filter account status\"]').options].map(o=>o.textContent).join('|')"),'All Statuses|Active|Inactive|Locked','exactly four choices');
 assert.equal(await evaluate("[...document.querySelectorAll('button')].some(b=>b.textContent==='Clear Filters')"),false,'clear hidden in default state');
 assert.equal(await evaluate("document.querySelector('.card-header input').placeholder"),label==='users'?'Search users...':label.includes('parents')?'Search parents...':'Search students...');
 await shot(label+'-default');
 for(const query of [inactive,users.find(u=>u.fullName===inactive).userCode,users.find(u=>u.fullName===inactive).phone]) {
  await searchAccounts(query);await until(`document.querySelector('tbody').textContent.includes(${JSON.stringify(inactive)})`,'search includes inactive');
  assert.equal(await evaluate("document.querySelector('[aria-label=\"Filter account status\"] option:checked').textContent"),'All Statuses');
  await statusFilter('active');assert.equal(await evaluate(`document.querySelector('tbody').textContent.includes(${JSON.stringify(inactive)})`),false,'explicit Active overrides search');await clearFilters();
 }
 await statusFilter('All');assert.equal(await evaluate(`document.querySelector('tbody').textContent.includes(${JSON.stringify(inactive)})`),true,'explicit All includes inactive');
 await statusFilter('inactive');assert.equal(await evaluate("[...document.querySelectorAll('tbody .account-status-badge')].every(b=>b.textContent.trim()==='Inactive')"),true);
 await statusFilter('locked');assert.equal(await evaluate("[...document.querySelectorAll('tbody .account-status-badge')].every(b=>b.textContent.trim()==='Locked')"),true);
 await clearFilters();assert.equal(await evaluate("document.querySelector('[aria-label=\"Filter account status\"]').value"),'All');
 await statusFilter('All');
}
async function navigate(route,role='center_manager') {
  actorRole=role;reset();await send('Page.navigate',{url:origin+'/'});await until("document.readyState==='complete'",'root');
  await evaluate(`localStorage.setItem('edutrack_auth_token','fixture');localStorage.setItem('edutrack_auth_user',JSON.stringify({userId:1,userCode:'MGR001',fullName:'Morgan Center',status:'active',roles:[${JSON.stringify(role)}],primaryRole:${JSON.stringify(role)},redirectPath:${JSON.stringify('/'+role.replaceAll('_','-')+'/dashboard')}}));`);
  await send('Page.navigate',{url:origin+route});await until("document.querySelectorAll('.account-more-button').length>1",'account list');
  await evaluate("document.fonts.load('16px bootstrap-icons').then(()=>true)");
  assert.equal(await evaluate("document.fonts.check('16px bootstrap-icons')"),true,'original icon font loaded');
  assert.equal(await evaluate("[...document.querySelectorAll('.account-row-actions button')].every(b=>b.querySelector('i.bi')&&!b.querySelector('svg'))"),true,'quick actions and More use original icon library');
}
try {
  const ws=await new Promise((resolve,reject)=>{chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});const timer=setTimeout(()=>reject(Error('Chrome startup timed out')),10000);chrome.on('error',reject);chrome.stderr.on('data',chunk=>{const match=chunk.toString().match(/DevTools listening on (ws:\/\/\S+)/);if(match){clearTimeout(timer);resolve(match[1]);}});});
  socket=new WebSocket(ws);await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  socket.addEventListener('message',event=>{const message=JSON.parse(event.data);if(message.id){const task=pending.get(message.id);if(task){clearTimeout(task.timer);pending.delete(message.id);if(message.error)task.reject(Error(JSON.stringify(message.error)));else task.resolve(message.result);}}else if(message.method==='Fetch.requestPaused')paused({...message.params,sessionId:message.sessionId}).catch(error=>errors.push(error.message));else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);});
  const target=await send('Target.createTarget',{url:'about:blank'},null);({sessionId:session}=await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},null));
  await send('Page.enable');await send('Runtime.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  for(const [route,name,inactive,locked,label] of [['/center-manager/user-accounts','Taylor Nguyen','Alex Tran','Jordan Le','users'],['/center-manager/students','Jamie Nguyen','Casey Tran','Riley Le','students'],['/admin-staff/students','Jamie Nguyen','Casey Tran','Riley Le','admin-students']]) {
    await navigate(route,route.startsWith('/admin-staff')?'admin_staff':'center_manager');
    await verifyVisibility(inactive,label);
    assert.equal(await evaluate("[...document.querySelectorAll('.account-row-actions button')].every(b=>{const r=b.getBoundingClientRect();return r.width===32&&r.height===32})"),true,'equal compact action dimensions');
    await shot(label+'-table');
    await evaluate(`(()=>{const b=document.querySelector('button[aria-label='+${JSON.stringify(JSON.stringify('More Actions for '+name))}+']');b.focus();b.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));})()`);
    await until("document.querySelector('[role=menu]')",'pointer menu');
    assert.equal(await evaluate("document.activeElement.getAttribute('role')==='menuitem'"),false,'pointer open does not autofocus an action');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('[role=menuitem]')).backgroundColor"),'rgba(0, 0, 0, 0)','no initial focus background');
    await shot(label+'-pointer-menu');
    await evaluate("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))");
    assert.equal(await evaluate("document.activeElement.textContent"),'Deactivate Account','keyboard enters pointer-opened menu');
    await evaluate("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
    await openMenu(name);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('[role=menuitem]')].map(n=>n.textContent)"),['Deactivate Account','Lock Account','View Status History']);
    await shot(label+'-more-open');
    await evaluate("document.querySelector('[role=menu]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))");
    assert.equal(await evaluate("document.activeElement.textContent"),'Lock Account');
    await evaluate("document.querySelector('[role=menu]').dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}))");
    assert.equal(await evaluate("document.activeElement.textContent"),'Deactivate Account');
    assert.equal(await evaluate("(()=>{const r=document.querySelector('[role=menu]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"),true,'menu fits viewport');
    await evaluate("document.querySelector('[role=menu]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
    assert.equal(await evaluate("document.activeElement.title"),'More Actions','Escape restores focus');
    if(label==='users') {await openMenu('Morgan Center');assert.equal(await evaluate("document.querySelectorAll('[role=menuitem]').length"),1,'self only offers history');await evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");}
    if(label==='admin-students')assert.equal(await evaluate("!!document.querySelector('button[aria-label=\"More Actions for Mixed Role\"]')"),false,'mixed role protected');
    await shot(label+'-table');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:500,deviceScaleFactor:1,mobile:false});await delay(400);
    await openMenu(name);await shot(label+'-edge-menu');
    assert.equal(await evaluate("(()=>{const r=document.querySelector('[role=menu]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()"),true,'last-row menu flips within viewport');
    await evaluate("window.dispatchEvent(new Event('resize'))");await until("!document.querySelector('[role=menu]')",'resize dismisses');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await delay(400);
    await choose(name,'locked');assert.equal(await evaluate("document.querySelector('.account-status-modal button[type=submit]').disabled"),true);
    await reason('   ');assert.equal(await evaluate("document.querySelector('.account-status-modal button[type=submit]').disabled"),true);
    await reason('Security review requested by the center.');await shot(label+'-lock');
    mode='failure';await click('Lock Account');await until("document.querySelector('.account-status-modal [role=alert]')",'server failure');
    assert.equal(await evaluate("document.querySelector('.account-status-modal textarea').value"),'Security review requested by the center.','failure retains reason');
    mode='hold';const before=writes.length;await evaluate("const f=document.querySelector('.account-status-modal form');f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));");
    await until("document.querySelector('.account-status-modal button[type=submit]').disabled",'busy');await delay(100);
    assert.equal(writes.length,before+1,'duplicate submission prevented');assert.equal(await evaluate("!!document.querySelector('.account-status-modal')"),true,'no success before backend response');
    await held.shift()();await until("!document.querySelector('.account-status-modal')",'confirmed success');
    await choose(name,'active');assert.equal(await evaluate("document.querySelector('.account-status-modal .modal-title').textContent"),'Unlock Account');await close();
    await choose(inactive,'active');assert.equal(await evaluate("document.querySelector('.account-status-modal .modal-title').textContent"),'Reactivate Account');await reason('Returning to the center.');await shot(label+'-reactivate');await close();
    await choose(locked,'active');await reason('Identity verification completed.');await shot(label+'-unlock');await close();
    await navigate(route,actorRole);mode='blocked';await choose(name,'inactive');await reason('Departure from the center.');await click('Deactivate Account');await until("document.querySelector('.account-status-blockers')",'business blockers');
    assert.equal(await evaluate("!!document.querySelector('.account-status-modal button[type=submit]')"),false,'no force deactivate');
    assert.equal(await evaluate("document.querySelector('.account-status-modal').textContent.includes('Grade 7 Mathematics')"),true);await shot(label+'-blocked');
    if(label==='users') {
      assert.equal(await evaluate("document.querySelector('.account-status-blockers a').getAttribute('href')"),'/center-manager/classes/10');await close();
      await evaluate("[...document.querySelectorAll('table tbody tr')].find(r=>r.textContent.includes('Taylor Nguyen')).querySelector('[title=\"Edit account\"]').click()");
    } else {
      await click('Manage Enrollments');await until("document.querySelector('[data-testid=\"student-center-classes\"]')",'existing enrollment workflow');
    }
    await until("document.querySelector('.modal form')&&!document.querySelector('.account-status-modal')",'existing edit modal');
    assert.equal(await evaluate("[...document.querySelectorAll('.modal label')].some(l=>/^(Account )?Status$/.test(l.textContent.trim()))"),false,'profile editing has no account status dropdown');
    await evaluate("document.querySelector('.modal .btn-close').click()");await until("!document.querySelector('.modal')",'edit closed');
    mode='history-hold';await choose(name,'history');await until("document.querySelector('.account-status-modal').textContent.includes('Loading status history')",'history loading');await shot(label+'-history-loading');await held.shift()();await until("document.querySelector('.account-status-timeline')",'timeline');await shot(label+'-history');
    assert.equal(await evaluate("document.querySelectorAll('.account-status-timeline li').length"),2);await click('Next');await until("document.querySelector('.account-status-modal').textContent.includes('Loading status history')",'page loading');await held.shift()();await until("document.querySelector('.account-status-timeline')",'next page');assert.equal(await evaluate("document.querySelector('.account-status-modal .modal-footer').textContent.includes('Page 2')"),true);await close();
    mode='empty';await choose(name,'history');await until("document.querySelector('.account-status-modal').textContent.includes('No status changes yet')",'empty history');await shot(label+'-history-empty');await close();
    mode='history-error';await choose(name,'history');await until("document.querySelector('.account-status-modal [data-state=error]')",'history error');await shot(label+'-history-error');mode='ready';await click('Retry');await until("document.querySelector('.account-status-timeline')",'history retry');await close();
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await delay(400);await choose(name,'inactive');await reason('Departure confirmed after resolving responsibilities.');await shot(label+'-mobile');
    assert.equal(await evaluate("(()=>{const r=document.querySelector('.account-status-modal').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1})()"),true,'mobile modal fits');
    await close();await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    groups.push(label+': menu, validation, failure/retry, duplicate guard, confirmed success, blockers, history states/pagination, mobile');console.log('PASS '+groups.at(-1));
  }
  for(const role of ['center-manager','admin-staff']) {
    await navigate('/'+role+'/students',role.replaceAll('-','_'));
    await evaluate("[...document.querySelectorAll('.nav-pills button')].find(b=>b.textContent.includes('Parents')).click()");
    await until("document.querySelector('button[aria-label=\"More Actions for Parker Nguyen\"]')",'parent tab');
    await verifyVisibility('Quinn Tran',role+'-parents');
    for(const [name,labels] of [['Parker Nguyen',['Deactivate Account','Lock Account','View Status History']],['Quinn Tran',['Reactivate Account','View Status History']],['Robin Le',['Unlock Account','View Status History']]]) {
      await openMenu(name);assert.deepEqual(await evaluate("[...document.querySelectorAll('[role=menuitem]')].map(n=>n.textContent)"),labels);
      await shot(role+'-parents-'+name.split(' ')[0]+'-menu');
      await evaluate("document.querySelector('[role=menu]').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}))");
      assert.equal(await evaluate("document.activeElement.textContent"),'View Status History');
      await evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");
    }
    await openMenu('Parker Nguyen');await openMenu('Robin Le');assert.equal(await evaluate("document.querySelectorAll('[role=menu]').length"),1);
    await evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");
    await choose('Parker Nguyen','locked');await reason('Parent security review.');await shot(role+'-parents-lock');await close();
    await choose('Parker Nguyen','history');await until("document.querySelector('.account-status-timeline')",'parent history');await close();
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
    await delay(400);await openMenu('Robin Le');await shot(role+'-parents-mobile-menu');
    assert.equal(await evaluate("(()=>{const r=document.querySelector('[role=menu]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"),true);
    await evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    groups.push(role+' parent tab: all statuses, keyboard, outside dismissal, one menu, modals, mobile bounds');console.log('PASS '+groups.at(-1));
  }
  for(const role of ['center-manager','admin-staff']) {
    await navigate('/'+role+'/students',role.replaceAll('-','_'));
    await choose('Jamie Nguyen','locked');await reason('Confirm locked visibility.');await click('Lock Account');await until("!document.querySelector('.account-status-modal')",'locked confirmed');
    assert.equal(await evaluate("document.querySelector('tbody').textContent.includes('Jamie Nguyen')"),true,'locked account remains in default');
    await choose('Jamie Nguyen','active');await reason('Restore for visibility check.');await click('Unlock Account');await until("!document.querySelector('.account-status-modal')",'unlock confirmed');
    await choose('Jamie Nguyen','inactive');await reason('Confirm inactive visibility.');await click('Deactivate Account');await until("!document.querySelector('.account-status-modal')",'deactivation confirmed');
    assert.equal(await evaluate("document.querySelector('tbody').textContent.includes('Jamie Nguyen')"),true,'inactive account remains visible in All');
    await statusFilter('active');assert.equal(await evaluate("document.querySelector('tbody').textContent.includes('Jamie Nguyen')"),false,'specific Active excludes deactivated account');
    await statusFilter('inactive');assert.equal(await evaluate("document.querySelector('tbody').textContent.includes('Jamie Nguyen')"),true,'inactive account retained for explicit filter');
    groups.push(role+' All Statuses transition visibility');
  }
  await navigate('/center-manager/students');
  users.push(...Array.from({length:9},(_,i)=>account(30+i,'STU'+(30+i),'Zed Pagination '+(30+i),'active',['student'])));
  await send('Page.reload');await until("document.querySelectorAll('tbody tr').length===10",'pagination fixture');
  await statusFilter('active');
  await evaluate("[...document.querySelectorAll('nav[aria-label=Pagination] button')].find(b=>b.textContent.trim()==='Next').click()");
  await until("document.querySelector('tbody').textContent.includes('Zed Pagination 38')",'last page');
  assert.equal(await evaluate("document.querySelector('tbody td').textContent.trim()"),'11');
  await choose('Zed Pagination 38','inactive');await reason('Confirm final-page clamp.');await click('Deactivate Account');await until("!document.querySelector('.account-status-modal')",'last row deactivated');
  assert.equal(await evaluate("document.querySelectorAll('tbody tr').length"),10,'shrinking result clamps to populated page');
  assert.equal(await evaluate("document.querySelector('tbody td').textContent.trim()"),'1','row numbering follows clamped page');
  assert.equal(await evaluate("document.querySelector('.user-table-footer').textContent.includes('Showing 1 to 10 of 10 students')"),true,'filtered pagination total');
  assert.equal(await evaluate("[...document.querySelectorAll('.nav-pills button')].find(b=>b.textContent.includes('Students')).querySelector('.badge').textContent"),'10','filtered tab count');
  groups.push('last-page deactivation clamps pagination, row numbers and filtered counts');
  assert.deepEqual(errors,[],'No uncaught browser or interception exceptions');
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({groups,writes,errors},null,2));console.log('ARTIFACTS '+output);
} finally {
  if(socket?.readyState===1){await send('Browser.close',{},null).catch(()=>{});socket.close();}chrome?.kill();for(const task of pending.values())clearTimeout(task.timer);
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
