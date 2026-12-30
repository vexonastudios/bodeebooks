'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Electron fixture. */
const assert = require('node:assert/strict');
module.exports = function demo({kind,id}) {
  const child='student-demo';
  const students=[{id:child,name:'Mia',grade:'5'},{id:'student-two',name:'Noah',grade:'3'}];
  const date=new Date().toISOString().slice(0,10);
  const schedule={enabled:true,timeZone:'America/Chicago',days:[1,2,3,4,5],start:'08:00',end:'15:00',termStart:null,termEnd:null,breaks:[],exceptions:[]};
  const sample={schoolActivities:[],students,devices:[],rules:{revision:1,schedule,subjects:[]},
    activity:[],activityDate:date,monitoring:{date,games:[]}};
  const balances=students.map(({id,name},i)=>({studentId:id,name,wallet:{balance:125+i*50,totalEarned:250,initialized:true,revision:1}}));
  const store={items:[],redemptions:[],balances,earnings:{timeZone:schedule.timeZone,automaticRewards:[],history:[],settings:{children:{},school:{coins:200}}}};
  const settings={max_daily_minutes:60,require_completion:true,...(kind==='music'?{max_volume:80}:{})};
  const globalSettings={[kind+'_enabled']:true,[kind+'_start_time']:'08:00',[kind+'_end_time']:'21:00'};
  const path='/api/'+(kind==='audiobook'?'audiobooks':kind);
  let writes=0;
  function media({method,path:url,body}) {
    const route=url.split('?')[0];
    if(method==='GET') {
      if(route==='/api/students')return students;
      if(route.endsWith('/requests-count'))return {count:0};
      if(route.endsWith('/settings'))return globalSettings;
      if(route.includes('/student-settings/'))return settings;
      if(route.endsWith('assignments'))return {};
      return [];
    }
    assert.ok(kind);
    if(id.endsWith('-hours')){
      assert.equal(method,'PATCH');
      assert.equal(route,path+'/settings');
      assert.deepEqual(body,{...globalSettings,[kind+'_start_time']:'14:00',[kind+'_end_time']:'18:00'});
      Object.assign(globalSettings,body);
    }else{
      assert.equal(method,'PUT');
      assert.equal(route,path+'/student-settings/'+child);
      assert.deepEqual(body,{...settings,max_daily_minutes:45});
      Object.assign(settings,body);
    }
    writes++;
    return {success:true};
  }
  function bridge(input) {
    const {action}=input;
    if(action==='media')return {status:200,body:media(input)};
    if(action==='get-setup')return {};
    if(action==='list-files')return {files:[]};
    if(action==='coloring-pending')return {pending:[]};
    if(action==='chores'&&input.operation==='list')return {chores:[],assignments:[]};
    if(action==='push-ticket')return {enabled:false};
    if(action==='list-message-groups')return {groups:[],peerMessagingEnabled:true};
    if(action==='list-family-messages')return {messages:[],childrenCanPost:false};
    if(action==='attendance-list')return {rows:[],enabled:false};
    if(action==='list-store')return store;
    if(action==='store-command'&&id==='coin-balance'){
      assert.deepEqual([input.kind,input.studentId,input.revision,input.amount,input.reason],['adjust',child,1,-5,'Duplicate bonus']);
      balances[0].wallet.balance+=input.amount;
      writes++;
      return {saved:true};
    }
    if(action==='save-subjects'&&id==='workflow-term-dates'){
      assert.deepEqual([input.revision,input.schedule.termStart,input.schedule.termEnd,input.schedule.enabled],[1,'2027-09-01','2028-05-31',true]);
      assert.deepEqual(input.schedule.days,schedule.days);
      assert.deepEqual(input.subjects,[]);
      sample.rules.schedule=input.schedule;
      writes++;
      return {saved:true,revision:++sample.rules.revision};
    }
    throw Error('Unexpected demonstration action '+action);
  }
  return {sample,bridge,verify:()=>assert.equal(writes,1),metadata:kind?()=>{throw Error('Unexpected cover')}:null};
};
