/* eslint-disable @typescript-eslint/no-require-imports -- Isolated synthetic fixture. */
const assert=require('node:assert/strict');
const path=require('node:path');
module.exports=function demo(cloud){
const child='student-demo';
const sample={
  schoolActivities:[],
  students:[{id:child,name:'Mia',grade:'5'},{id:'student-two',name:'Noah',grade:'3'},{id:'student-three',name:'Ben',grade:'2'}],
  devices:[{id:'10000000-0000-4000-8000-000000000001',student_id:child,computer_name:'Study laptop',app_version:'1.2.385',revision:1,acknowledged_revision:1,locked:false,last_seen_at:new Date().toISOString(),recovery_configured:true}],
  rules:{revision:1,schedule:{enabled:false,timeZone:'America/Chicago',days:[1,2,3,4,5],start:'08:00',end:'15:00',termStart:null,termEnd:null,breaks:[],exceptions:[]},subjects:[]},
  activity:[],activityDate:new Date().toISOString().slice(0,10),monitoring:{date:new Date().toISOString().slice(0,10),games:[{studentId:child,seconds:3600}]}
};

const principal={householdId:'synthetic-family',userId:'synthetic-parent'};
const calls=[], rows=[], groups=[];
const {createCloudParentAssistant}=require(path.join(cloud,'services/commercial-api/cloudParentAssistant'));
const assistant=createCloudParentAssistant({cloudFamilyService:{
  overview:async()=>sample,
  games:{addTime:async(_who,input)=>{
    assert.equal(input.studentId,'all');assert.equal(input.minutes,30);
    return {studentCount:3,changedCount:3};
  }},
}});
const members=sample.students.slice(0,2).map(s=>({studentId:s.id,name:s.name}));
async function bridge(input) {
  const {action}=input;
  if(action==='get-setup')return {};
  if(action==='list-files')return {files:[]};
  if(action==='coloring-pending')return {pending:[]};
  if(action==='media'&&input.path==='/api/music/requests-count'&&input.method==='GET')return {body:{count:0}};
  if(action==='chores'&&input.operation==='list')return {chores:[],assignments:[]};
  if(action==='push-ticket')return {enabled:false};
  if(action==='list-message-groups')return {groups,peerMessagingEnabled:true};
  if(action==='list-family-messages')return {messages:rows,childrenCanPost:false};
  if(action==='list-messages')return {messages:rows,studentId:input.studentId};
  if(action==='list-group-messages')return {messages:rows,group:groups[0]};
  if(action==='assistant-welcome')return assistant.welcome(principal);
  if(action==='assistant-ask')return assistant.ask(principal,input);
  if(action==='create-message-group'){
    assert.deepEqual(input.studentIds.map(String).sort(),members.map(m=>m.studentId).sort());
    groups.push({id:input.id,members,kind:'parent'});return {group:groups[0]};
  }
  calls.push(input);
  if(action==='assistant-game-time-approve')return assistant.approveGameTime(principal,input);
  if(action==='send-message'||action==='send-shared-message'){
    assert.equal(input.body,'Lunch is ready!');
    const recipients=input.recipients?.map(p=>p.studentId);
    if(action==='send-message')assert.equal(input.studentId,child);
    else if(!input.groupId)assert.deepEqual(recipients.sort(),sample.students.map(s=>s.id).sort());
    else {assert.equal(input.groupId,groups[0].id);assert.deepEqual(recipients.sort(),members.map(m=>m.studentId).sort());}
    const id=input.familyThreadId||input.id;
    rows.push({id,sender:'parent',body:input.body,createdAt:new Date().toISOString()});
    return {id,saved:true,studentId:input.studentId,recipients};
  }
  if(action==='game-add-time'){
    assert.ok(input.requestId);assert.equal(input.minutes,30);assert.equal(input.studentId,child);
    return {saved:true,minutes:30,studentCount:1,date:sample.activityDate};
  }
  if(action==='computer-command'){
    assert.equal(input.studentId,child);assert.equal(input.kind,'game-unlock');assert.equal(input.unlocked,true);
    const date=sample.activityDate;
    const quickUnlock={date,subjectIds:['fcb07b39-9a02-4ef6-90a2-d09303b8e0a1'],gamesPlanRevision:1};
    sample.students[0].quick_unlock=quickUnlock;
    return {quickUnlock,gameUnlock:{date,studentId:child,unlocked:true}};
  }
  if(action==='media'){
    assert.equal(input.body.student_id,child);
    if(input.body.operation==='override')sample.monitoring.media=[{studentId:child,kind:'music',seconds:0,unlocked:true}];
    return {status:200,body:{success:true,unlocked:input.body.unlocked}};
  }
  throw Error('Unexpected demo action: '+action);
}
function verify(recipe){
  assert.deepEqual(calls.map(c=>c.action),[recipe.action]);
  if(recipe.action==='send-shared-message')assert.equal(Boolean(calls[0].groupId),recipe.id==='message-group');
  if(recipe.action==='media'){
    assert.equal(calls[0].path,'/api/'+(recipe.kind==='audiobook'?'audiobooks':recipe.kind)+'/quick-control');
    const body=calls[0].body;
    if(recipe.id==='unlock-music'){assert.equal(body.operation,'override');assert.equal(body.unlocked,true);}
    else {assert.equal(body.operation,'extra-time');assert.equal(body.minutes,30);}
  }
}
return {sample,bridge,verify};
};
