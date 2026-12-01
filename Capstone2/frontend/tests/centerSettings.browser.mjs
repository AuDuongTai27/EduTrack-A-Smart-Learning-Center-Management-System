import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';

// Production frontend; every API is an intercepted synthetic fixture. No live DB.
const output=path.resolve('../../tmp/kan125/browser');fs.mkdirSync(output,{recursive:true});
const dist=path.resolve('dist'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const iconCache=path.join(output,'bootstrap-icons-1.13.1.woff2');
if(!fs.existsSync(iconCache)) {
  const response=await fetch('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/fonts/bootstrap-icons.woff2');
  assert.ok(response.ok,'Existing application icon font is available');fs.writeFileSync(iconCache,Buffer.from(await response.arrayBuffer()));
}
const server=http.createServer((req,res)=>{
  const requested=path.resolve(dist,'.'+new URL(req.url,'http://localhost').pathname);
  if(!requested.startsWith(dist+path.sep))return res.writeHead(403).end();
  const file=fs.existsSync(requested)&&fs.statSync(requested).isFile()?requested:path.join(dist,'index.html');
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
let browser,socket,session,sequence=0,scriptId,role='center_manager',readMode='ready',saveMode='ready',publicMode='ready';
const livePublicReads=[];
const buttonStates={};
let heldPublic=false,releasePublic;
const pending=new Map(),writes=[],reads=[],exceptions=[],interceptionErrors=[],groups=[];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let settings=[['center_name','Synthetic Learning Center'],['center_hotline','0123456789'],['center_email','office@example.com'],['center_address','12 Synthetic Street'],['tuition_due_day','10']].map(([settingKey,settingValue],index)=>({settingId:index+1,settingKey,settingValue}));
function send(method,params={},target=session){return new Promise((resolve,reject)=>{
  const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);pending.set(id,{resolve,reject,timer});
  socket.send(JSON.stringify({id,method,params,...(target?{sessionId:target}:{})}));
});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
async function until(expression,label){const end=Date.now()+12000;while(Date.now()<end){if(await evaluate('Boolean('+expression+')'))return;await delay(40);}throw Error('Timeout '+label+'\n'+await evaluate('document.body.innerText'));}
async function shot(name){await evaluate('document.fonts.ready.then(()=>true)');const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));}
const actor=()=>({userId:7101,userCode:'FIXTURE_CM',fullName:'Synthetic Manager',primaryRole:role,roles:[role],status:'active',redirectPath:role==='center_manager'?'/center-manager/dashboard':'/admin-staff/dashboard'});
async function paused(event){
  const url=new URL(event.request.url),p=url.pathname;
  const fulfill=(data,status=200,type='application/json')=>send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:status,responseHeaders:[{name:'content-type',value:type}],body:Buffer.from(typeof data==='string'?data:JSON.stringify(data)).toString('base64')},event.sessionId);
  if(url.origin!==origin){
    if(p.endsWith('/bootstrap.min.css'))return fulfill(fs.readFileSync('src/assets/css/bootstrap.min.css','utf8'),200,'text/css');
    if(p.endsWith('/bootstrap-icons.min.css'))return fulfill(fs.readFileSync('src/assets/css/bootstrap-icons.css','utf8').replaceAll('./fonts/', 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/fonts/'),200,'text/css');
    if(p.endsWith('.woff2'))return send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:200,responseHeaders:[{name:'content-type',value:'font/woff2'},{name:'access-control-allow-origin',value:'*'}],body:fs.readFileSync(iconCache).toString('base64')},event.sessionId);
    return send('Fetch.failRequest',{requestId:event.requestId,errorReason:'BlockedByClient'},event.sessionId);
  }
  if(!p.startsWith('/api/'))return send('Fetch.continueRequest',{requestId:event.requestId},event.sessionId);
  if(event.request.method==='PUT'){
    assert.equal(p,'/api/centersettings/bulk');const body=JSON.parse(event.request.postData);writes.push(body);
    await delay(150);
    if(saveMode==='reject')return fulfill({message:'The settings could not be saved. Please try again.'},409);
    if(saveMode==='malformed')return fulfill([]);
    const saved=body.settings.map(change=>{const row={...settings.find(s=>s.settingKey===change.settingKey),settingValue:change.settingValue.trim(),updatedBy:7101};settings=settings.map(s=>s.settingKey===row.settingKey?row:s);return row;});
    return fulfill(saved);
  }
  reads.push(p);
  if(p==='/api/auth/me')return fulfill({success:true,user:actor()});
  if(p==='/api/user-selection')return fulfill([actor()]);
  if(p==='/api/centersettings') {
    if(['late-failure','late-success'].includes(publicMode)&&!heldPublic) {
      heldPublic=true;const outcome=publicMode;
      await new Promise(resolve=>{releasePublic=resolve;});
      return outcome==='late-failure'?fulfill({message:'An earlier center information request failed'},503):fulfill([{settingId:1,settingKey:'center_name',settingValue:'Earlier Center Name'}]);
    }
    if(publicMode==='failure')return fulfill({message:'Controlled public center information failure'},503);
    if(publicMode==='live') {
      const response=await fetch('http://localhost:5036/api/centersettings');const data=await response.json();
      livePublicReads.push({status:response.status,data});return fulfill(data,response.status);
    }
    return fulfill(settings.filter(s=>s.settingKey==='center_name').map(({settingId,settingKey,settingValue})=>({settingId,settingKey,settingValue})));
  }
  if(p==='/api/centersettings/management'){
    await delay(150);
    if(readMode==='failure')return fulfill({message:'Controlled settings read failure'},500);
    if(readMode==='missing')return fulfill([]);
    if(readMode==='quarterly')return fulfill([...settings,{settingId:9,settingKey:'tuition_cycle',settingValue:'Quarterly'}]);
    return fulfill(settings);
  }
  if(p.includes('/notifications/inbox/snapshot'))return fulfill({identity:actor(),serverNowUtc:new Date().toISOString(),inbox:[],trash:[],unreadCount:0});
  return fulfill([]);
}
async function setActor(nextRole){role=nextRole;if(scriptId)await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:scriptId});
  ({identifier:scriptId}=await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.clear();localStorage.setItem('edutrack_auth_token','fixture');localStorage.setItem('edutrack_auth_user',${JSON.stringify(JSON.stringify(actor()))});`}));
}
async function visit(route){await evaluate('window.__settingsLeaving=true');await send('Page.navigate',{url:origin+route});await until(`!window.__settingsLeaving&&location.pathname===${JSON.stringify(route)}&&document.body.innerText.length>60`,'route '+route);}
async function input(id,value){await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});Object.getOwnPropertyDescriptor(e instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);}
async function due(day){await evaluate(`(()=>{const e=document.getElementById('tuition_due_day');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${JSON.stringify(day)});e.dispatchEvent(new Event('change',{bubbles:true}));})()`);}
const section=kind=>`.et-settings-card[aria-labelledby="${kind}-title"]`;
async function save(kind){await evaluate(`document.querySelector(${JSON.stringify(section(kind)+' button[type=submit]')}).click()`);}
async function disabled(kind){return evaluate(`document.querySelector(${JSON.stringify(section(kind)+' button[type=submit]')}).disabled`);}
try{
  const ws=await new Promise((resolve,reject)=>{
    browser=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+path.join(output,'profile-'+Date.now()),'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
    const timer=setTimeout(()=>reject(Error('Chrome startup timeout')),10000);browser.on('error',reject);browser.stderr.on('data',chunk=>{const match=chunk.toString().match(/DevTools listening on (ws:\/\/\S+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
  });
  socket=new WebSocket(ws);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
  socket.addEventListener('message',async event=>{const m=JSON.parse(event.data);if(m.id){const call=pending.get(m.id);if(call){clearTimeout(call.timer);pending.delete(m.id);if(m.error)call.reject(Error(JSON.stringify(m.error)));else call.resolve(m.result);}}
    else if(m.method==='Fetch.requestPaused')await paused(m.params).catch(error=>interceptionErrors.push(error.message));
    else if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  });
  const {targetId}=await send('Target.createTarget',{url:'about:blank'},null);({sessionId:session}=await send('Target.attachToTarget',{targetId,flatten:true},null));
  await send('Page.enable');await send('Runtime.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});await setActor('center_manager');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
  readMode='failure';await visit('/center-manager/settings');await until("document.querySelector('.et-state-page')",'read error');
  assert.equal(await evaluate("document.querySelectorAll('.et-settings-card').length"),0);
  readMode='ready';await evaluate("document.querySelector('.et-state-page button').click()");await until("document.querySelector('#center_name')",'read retry');
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.et-settings h2')].map(h=>h.textContent.trim())"),['Center Information','Tuition Settings']);
  assert.equal(await evaluate("document.querySelectorAll('.et-settings [role=tab],.settings-tabs').length"),0);
  assert.equal(await evaluate("document.querySelector('#center_email').placeholder"),'Enter email address');
  assert.equal(await evaluate("[...document.querySelectorAll('.et-settings-fields input')].length"),4);
  assert.doesNotMatch(await evaluate("document.querySelector('.et-settings').innerText"),/Academic|Quarterly|Operating Grades|Default Class Status|Notifications & Alerts|Center Logo|database|Backend|automatic/i);
  assert.equal(await evaluate("document.querySelector('#billing-cycle').tagName"),'SPAN');assert.equal(await evaluate("document.querySelector('#billing-cycle').textContent"),'Monthly');
  assert.deepEqual(await evaluate("[...document.querySelector('#tuition_due_day').options].slice(1).map(o=>o.value)"),Array.from({length:31},(_,i)=>String(i+1)));
  assert.deepEqual(await evaluate("[...document.querySelector('#tuition_due_day').options].slice(1).map(o=>o.textContent)"),Array.from({length:31},(_,i)=>'Day '+(i+1)));
  assert.equal(await disabled('information'),true);assert.equal(await disabled('tuition'),true);
  await delay(200); // Measure settled colors after the shared button transition.
  buttonStates.disabled=await evaluate("(()=>{const s=getComputedStyle(document.querySelector('[aria-labelledby=information-title] button[type=submit]'));return{background:s.backgroundColor,color:s.color,opacity:s.opacity}})()");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('[aria-labelledby=information-title] button[type=submit]')).fontWeight"),'600','standard semibold primary button typography');
  assert.equal(buttonStates.disabled.opacity,'1','disabled button uses muted colors rather than fading the whole control');
  await shot('settings-desktop');groups.push('two sections, fixed Monthly, 31 days, read error/retry and unchanged drafts');

  await input('center_name',' ');assert.equal(await disabled('information'),true);assert.equal(await evaluate("document.querySelector('#center_name').getAttribute('aria-invalid')"),'true');
  await input('center_name','  Updated Learning Center  ');await input('center_email','invalid');assert.equal(await disabled('information'),true);
  await input('center_email','updated@example.com');await due('31');assert.equal(await disabled('information'),false);assert.equal(await disabled('tuition'),false);
  const beforeTuition=writes.length;await save('tuition');await until("document.querySelector('[aria-labelledby=tuition-title] .et-settings-success')",'tuition confirmed');
  assert.equal(writes.length,beforeTuition+1);assert.deepEqual(writes.at(-1),{settings:[{settingKey:'tuition_due_day',settingValue:'31'}]});
  assert.equal(await evaluate("document.querySelector('#center_name').value"),'  Updated Learning Center  ');
  assert.equal(settings.find(s=>s.settingKey==='center_name').settingValue,'Synthetic Learning Center');assert.equal(await disabled('information'),false);
  await due('21');saveMode='reject';const failedWrites=writes.length;await save('information');await until("document.querySelector('[aria-labelledby=information-title] [data-state]')",'save rejection');
  assert.equal(writes.length,failedWrites+1);assert.equal(await evaluate("document.querySelector('#center_email').value"),'updated@example.com');assert.equal(await evaluate("document.querySelector('#tuition_due_day').value"),'21');
  assert.equal(await evaluate("!!document.querySelector('[aria-labelledby=information-title] .et-settings-success')"),false);
  saveMode='malformed';await save('information');await until("document.body.innerText.includes('server did not confirm')",'malformed save rejected');
  assert.equal(await disabled('information'),false);assert.equal(settings.find(s=>s.settingKey==='center_name').settingValue,'Synthetic Learning Center');
  saveMode='ready';const beforeSave=writes.length;
  await delay(200);
  const buttonColor=await evaluate("getComputedStyle(document.querySelector('[aria-labelledby=information-title] button[type=submit]')).backgroundColor");
  buttonStates.enabled=buttonColor;assert.notEqual(buttonColor,buttonStates.disabled.background,'enabled and disabled states have distinct backgrounds');
  const point=await evaluate("(()=>{const r=document.querySelector('[aria-labelledby=information-title] button[type=submit]').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await delay(200);
  buttonStates.hover=await evaluate("getComputedStyle(document.querySelector('[aria-labelledby=information-title] button[type=submit]')).backgroundColor");
  assert.ok(Number(buttonStates.hover.match(/\d+/g)[1])<Number(buttonColor.match(/\d+/g)[1]),'enabled green hover darkens');
  await evaluate("(()=>{const b=document.querySelector('[aria-labelledby=information-title] button[type=submit]');b.click();b.click()})()");
  assert.equal(await evaluate("document.querySelector('[aria-labelledby=information-title] button[type=submit]').disabled"),true);
  assert.equal(await evaluate("!!document.querySelector('[aria-labelledby=information-title] button .spinner-border')"),true);
  assert.equal(await evaluate("document.querySelector('#tuition_due_day').disabled"),false,'other draft stays editable while saving');
  await until("document.querySelector('[aria-labelledby=information-title] .et-settings-success')",'information confirmed');
  assert.equal(writes.length,beforeSave+1,'duplicate submit guard');assert.deepEqual(writes.at(-1).settings.map(s=>s.settingKey),['center_name','center_hotline','center_email','center_address']);
  assert.equal(await evaluate("document.querySelector('#center_name').value"),'Updated Learning Center');assert.equal(await evaluate("document.querySelector('#tuition_due_day').value"),'21');
  assert.equal(settings.find(s=>s.settingKey==='tuition_due_day').settingValue,'31');assert.equal(await disabled('information'),true);assert.equal(await disabled('tuition'),false);
  await until("document.querySelector('.sidebar')?.innerText.includes('Updated Learning Center')",'shared layout name refresh');
  groups.push('independent saves, validation, failed-input retention, unconfirmed response rejection, duplicate guard and canonical response/layout refresh');

  for(const width of [1440,390]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
    await delay(350); // Existing sidebar/main-area responsive transitions.
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);
    const positions=await evaluate("(()=>{const ids=['center_name','center_hotline','center_email','center_address'];return ids.map(id=>{const r=document.querySelector('#'+id).getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})})()");
    assert.ok(positions.every(p=>Math.abs(p.height-positions[0].height)<1),'all Center Information fields have matching heights');
    if(width===1440){assert.ok(Math.abs(positions[0].y-positions[1].y)<1);assert.ok(Math.abs(positions[2].y-positions[3].y)<1);assert.equal(positions[0].x,positions[2].x);assert.equal(positions[1].x,positions[3].x);}
    else for(let i=1;i<positions.length;i++)assert.ok(positions[i].y>positions[i-1].y,'mobile fields stack');
    assert.equal(await evaluate("(()=>{const e=document.querySelector('.page-content'),p=e.getBoundingClientRect(),s=getComputedStyle(e),c=document.querySelector('.et-settings-card').getBoundingClientRect();return Math.abs(p.x+parseFloat(s.paddingLeft)-c.x)<2&&Math.abs(p.right-parseFloat(s.paddingRight)-c.right)<2})()"),true,'cards use management content width');
    await evaluate("document.querySelector('#center_name').focus()");await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    assert.equal(await evaluate("document.activeElement.id"),'center_hotline');
    assert.notEqual(await evaluate("getComputedStyle(document.activeElement).outlineStyle"),'none');
    await shot('settings-keyboard-'+width);
    await evaluate('document.activeElement.blur()');
    await delay(200);
    await shot('settings-'+width);
  }
  groups.push('desktop/mobile stacking, no overflow, keyboard order and visible focus');
  await setActor('admin_staff');await visit('/admin-staff/notifications');await until("document.querySelector('.sidebar')?.innerText.includes('Updated Learning Center')",'Admin Staff center name');
  assert.equal(reads.includes('/api/centersettings'),true);
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});await delay(350);
  for(const outcome of ['late-failure','late-success']) {
    await setActor('center_manager');publicMode=outcome;heldPublic=false;releasePublic=undefined;
    await visit('/center-manager/settings');
    const deadline=Date.now()+10000;while(!releasePublic&&Date.now()<deadline)await delay(30);
    assert.ok(releasePublic,'earlier public read is held');
    await until("document.querySelector('#center_name')",'editor reads independently of sidebar');
    await evaluate("window.dispatchEvent(new Event('edutrack:center-settings-updated'))");
    await until("document.querySelector('.sidebar .center-name')?.textContent==='Updated Learning Center'",'newer shared read confirmed');
    releasePublic();await delay(250);
    assert.equal(await evaluate("!!document.querySelector('.sidebar [data-state]')"),false,'older failed request must not replace confirmed center information');
    assert.equal(await evaluate("document.querySelector('.sidebar .center-name')?.textContent"),'Updated Learning Center','older response must not replace confirmed center name');
  }
  groups.push('overlapping shared reads ignore stale errors and stale names after a newer confirmed response');
  for(const [actorRole,route] of [['center_manager','/center-manager/settings'],['admin_staff','/admin-staff/notifications']]) {
    await setActor(actorRole);publicMode='failure';await visit(route);await until("document.querySelector('.sidebar [data-state]')",'genuine sidebar read failure');
    if(actorRole==='center_manager')await until("document.querySelector('#center_name')",'editor remains independently available');
    publicMode='ready';await evaluate("document.querySelector('.sidebar [data-state] button').click()");await until("document.querySelector('.sidebar')?.innerText.includes('Updated Learning Center')",'sidebar retry recovery');
    if(process.env.SETTINGS_VERIFY_LIVE_PUBLIC==='1') {
      publicMode='live';const previousReads=livePublicReads.length;await visit(route);
      const deadline=Date.now()+10000;while(livePublicReads.length===previousReads&&Date.now()<deadline)await delay(30);
      assert.ok(livePublicReads.length>previousReads,'live public response captured');
      const actualName=livePublicReads.at(-1).data.find(s=>s.settingKey==='center_name').settingValue;
      await until("document.querySelector('.sidebar .center-name')?.textContent.trim()==="+JSON.stringify(actualName)+"&&!document.querySelector('.sidebar [data-state]')",'live public endpoint sidebar');
      assert.equal(await evaluate("(()=>{const e=document.querySelector('.sidebar .center-name'),r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&r.left>=0&&r.right<=innerWidth})()"),true,'live configured name is visible in desktop sidebar');
      await shot('sidebar-'+actorRole+'-live');
    }
  }
  publicMode='ready';groups.push('CM/AD sidebar failures remain visible, retry recovers, editor read is independent; optional live public endpoint integration');
  await setActor('center_manager');await visit('/center-manager/settings');await until("document.querySelector('#center_name')",'long-text editor');
  const longName='A long configured center name '.repeat(8),longAddress='A long address with building and district details '.repeat(10);
  await input('center_name',longName);await input('center_address',longAddress);
  assert.equal(await evaluate("document.querySelector('#center_name').value"),longName);
  assert.equal(await evaluate("document.querySelector('#center_name').title"),longName);
  assert.equal(await evaluate("document.querySelector('#center_address').value"),longAddress);
  assert.equal(await evaluate("document.querySelector('#center_address').tagName"),'INPUT');
  assert.equal(await evaluate("document.querySelector('#center_address').title"),longAddress);
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true,'long input values do not widen the form');
  await setActor('center_manager');readMode='missing';await visit('/center-manager/settings');await until("document.querySelector('#center_name')",'missing settings');
  assert.equal(await evaluate("document.querySelector('#center_name').value"),'');assert.equal(await evaluate("document.querySelector('#tuition_due_day').value"),'');assert.equal(await disabled('information'),true);assert.equal(await disabled('tuition'),true);
  readMode='quarterly';await visit('/center-manager/settings');await until("document.body.innerText.includes('Stored billing cycle is Quarterly')",'legacy cycle reported');await due('30');assert.equal(await disabled('tuition'),true);assert.equal(settings.some(s=>s.settingKey==='tuition_cycle'),false,'no automatic reconciliation');
  groups.push('public management-layout compatibility, missing values and unsupported cycle report without writes');
  assert.deepEqual(exceptions,[]);assert.deepEqual(interceptionErrors,[]);
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({groups,writes,reads,buttonStates,livePublicReads,exceptions,interceptionErrors},null,2));console.log('PASS Settings browser '+groups.length+' groups');
}catch(error){await shot('failure').catch(()=>{});throw error;}
finally{if(socket?.readyState===1){await send('Browser.close',{},null).catch(()=>{});socket.close();}browser?.kill();for(const call of pending.values())clearTimeout(call.timer);server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
