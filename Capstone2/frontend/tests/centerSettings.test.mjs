import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {createServer} from 'vite';
import {CENTER_INFORMATION_KEYS, TUITION_SETTING_KEYS, settingsDraft, settingsChanges, settingsErrors, settingsDirty} from '../src/BLL/services/centerSettingsService.ts';

const rows = [{settingId:1,settingKey:'center_name',settingValue:'Real Center'},{settingId:2,settingKey:'tuition_due_day',settingValue:'10'}];
test('missing settings remain blank and information/tuition drafts contain only their own keys', () => {
  const information=settingsDraft(rows,CENTER_INFORMATION_KEYS),tuition=settingsDraft(rows,TUITION_SETTING_KEYS);
  assert.deepEqual(information,{center_name:'Real Center',center_hotline:'',center_email:'',center_address:''});
  assert.deepEqual(tuition,{tuition_due_day:'10'});
  assert.deepEqual(settingsDraft([],TUITION_SETTING_KEYS),{tuition_due_day:''});
  assert.equal(settingsDirty(information,{...information}),false);
  assert.equal(settingsDirty({...information,center_name:' Changed '},information),true);
  assert.deepEqual(settingsChanges(tuition),[{settingKey:'tuition_due_day',settingValue:'10'}]);
});
test('name, optional email and value limits are validated without inventing values', () => {
  assert.ok(settingsErrors({center_name:'  '}).center_name);
  for(const center_email of ['bad','x@','x@y','two@@example.com','a b@example.com'])assert.ok(settingsErrors({center_email}).center_email);
  for(const center_email of ['','  ','real@example.com'])assert.deepEqual(settingsErrors({center_email}),{});
  assert.ok(settingsErrors({center_address:'x'.repeat(1001)}).center_address);
  assert.deepEqual(settingsChanges({center_name:'  Actual Name  '}),[{settingKey:'center_name',settingValue:'Actual Name'}]);
});
test('all 31 due days are supported; blank, fractional, signed and out-of-range values are invalid', () => {
  for(let day=1;day<=31;day++)assert.deepEqual(settingsErrors({tuition_due_day:String(day)}),{});
  for(const value of ['','0','32','-1','+1','1.5','1e1','abc'])assert.ok(settingsErrors({tuition_due_day:value}).tuition_due_day);
});

const vite=await createServer({configFile:false,server:{middlewareMode:true,watch:null,ws:false},appType:'custom'});
const {centerSettingApi:api}=await vite.ssrLoadModule('/src/api/centerSettingApi.ts');
const original=globalThis.fetch;
after(async()=>{globalThis.fetch=original;await vite.close();});
test('management read uses the protected endpoint and save submits only this section without updater identity',async()=>{
  let request;
  globalThis.fetch=async(url,init)=>{request={url,init};return Response.json(rows);};
  assert.deepEqual(await api.getManagement(),rows);assert.equal(request.url,'/api/centersettings/management');
  globalThis.fetch=async(url,init)=>{request={url,init};return Response.json([rows[0]]);};
  assert.deepEqual(await api.updateBulk([{settingKey:'center_name',settingValue:'Real Center'}]),[rows[0]]);
  assert.deepEqual(JSON.parse(request.init.body),{settings:[{settingKey:'center_name',settingValue:'Real Center'}]});
});
test('failed, malformed, duplicate, incomplete or wrong-key responses cannot become confirmed save success',async()=>{
  const input=[{settingKey:'center_name',settingValue:'Real Center'}];
  for(const response of [[],[rows[1]],[rows[0],rows[0]],{success:true},[{...rows[0],settingId:0}],[{...rows[0],settingValue:undefined}]]) {
    globalThis.fetch=async()=>Response.json(response);await assert.rejects(api.updateBulk(input),/settings|confirm/i);
  }
  globalThis.fetch=async()=>Response.json({message:'Only Center Manager may save.'},{status:403});
  await assert.rejects(api.updateBulk(input),/Only Center Manager/);
  globalThis.fetch=async()=>{throw Error('Connection lost');};await assert.rejects(api.updateBulk(input),/Connection lost/);
});
