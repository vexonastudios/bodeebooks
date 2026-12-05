import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
const moduleUrl = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64');
const workspace = moduleUrl(fs.readFileSync(new URL('../public/guard-admin/cloud-workspace-model.js', import.meta.url), 'utf8'));
const { familyReadiness, nextSetupStep, canFinishSetup, hasWorkingComputer } = await import(moduleUrl(fs.readFileSync(new URL('../public/guard-admin/cloud-parent-readiness.js', import.meta.url), 'utf8').replace("'./cloud-workspace-model.js'", JSON.stringify(workspace))));
function family() {
  return { parentPassword:{configured:true,revision:1},students:[{id:'child',name:'Test Child',main_school:{provider:'none'}}],
    devices:[{id:'pc',student_id:'child',revision:3,acknowledged_revision:3,recovery_configured:true,family_password_revision:1,last_seen_at:'2020-01-01T00:00:00Z',locked:true}],
    rules:{subjects:[{assignments:[{studentId:'child',dailyPlan:{placement:'school'}}]}]} };
}
test('offline and paused does not block finishing a confirmed computer',()=>{
  const rows=familyReadiness(family(),{completed:false});assert.equal(rows[0].ready,true);assert.equal(rows[0].connected,false);
  assert.equal(nextSetupStep(family(),{completed:false}).label,'Finish setup and hide this reminder');
  assert.equal(nextSetupStep(family(),{completed:true}),null);
});
test('working computer keeps the daily layout independent of unfinished setup choices', () => {
  const snapshot = family();
  snapshot.rules.subjects = [];
  snapshot.students.push({ id: 'later', name: 'Later Child' });
  assert.equal(canFinishSetup(snapshot, { completed: false }), false);
  assert.equal(hasWorkingComputer(snapshot, { completed: false }), true);
  snapshot.devices[0].revision++;
  assert.equal(hasWorkingComputer(snapshot, { completed: false }), false, 'pending first acknowledgement is not enough');
  snapshot.activity = [{ student_id: 'child', seconds: 600 }];
  assert.equal(hasWorkingComputer(snapshot, { completed: false }), true, 'normal pending changes do not displace daily controls after use');
  snapshot.devices[0].revoked_at = '2026-01-01';
  assert.equal(hasWorkingComputer(snapshot, { completed: true }), false);
});

test('pending first confirmation tells the parent what to do',()=>{
  const s=family();s.devices[0].acknowledged_revision=2;
  const row=familyReadiness(s,{completed:false})[0];assert.equal(row.ready,false);assert.equal(row.next.id,'controls');
  assert.match(row.next.detail,/Open BodeeGuard/);assert.match(nextSetupStep(s,{}).label,/get computer confirmation/);
});
test('later control changes do not restart an already finished guide',()=>{
  const s=family();s.devices[0].revision=4;
  assert.equal(nextSetupStep(s,{completed:true}),null);assert.equal(familyReadiness(s,{completed:true})[0].controlsPending,true);
});
test('missing or revoked computers remain required after completion',()=>{
  const s=family();s.devices[0].revoked_at='2026-01-01';
  assert.match(nextSetupStep(s,{completed:true}).label,/connect a computer/);
});
test('recovery missing resurfaces even for a completed family',()=>{
  const s=family();s.devices[0].recovery_configured=false;
  assert.match(nextSetupStep(s,{completed:true}).label,/let the computer receive your password/);
});
test('new parent password requires its own confirmation',()=>{
  const s=family();s.parentPassword={configured:true,revision:2};s.devices[0].family_password_revision=1;
  assert.equal(familyReadiness(s,{completed:true})[0].next.id,'password');
  s.devices[0].family_password_revision=2;assert.equal(nextSetupStep(s,{completed:true}),null);
});
test('checks cannot borrow recovery from one computer and acknowledgement from another',()=>{
  const s=family();s.devices.push({...s.devices[0],id:'second',recovery_configured:false});s.devices[0].acknowledged_revision=0;
  assert.equal(familyReadiness(s,{completed:false})[0].ready,false);
});
test('one fully configured computer is enough without forcing every spare online',()=>{
  const s=family();s.devices.unshift({...s.devices[0],id:'spare',recovery_configured:false,acknowledged_revision:0});
  assert.equal(familyReadiness(s,{completed:false})[0].device.id,'pc');assert.equal(familyReadiness(s,{completed:false})[0].ready,true);
});
test('new never-confirmed computer is not hidden by family completion',()=>{
  const s=family();s.devices[0].acknowledged_revision=0;
  assert.match(nextSetupStep(s,{completed:true}).label,/get computer confirmation/);
});
test('school sites are optional, activity choices remain required and archived profiles are excluded',()=>{
  const s=family();s.students.push({id:'old',archived_at:'2020-01-01'});s.students[0].main_school=null;
  assert.equal(familyReadiness(s,{}).length,1);assert.equal(familyReadiness(s,{})[0].ready,true);
  s.students[0].main_school={provider:'none'};s.rules.subjects=[];assert.equal(nextSetupStep(s,{}).step,2);
});
test('no children is never complete',()=>{
  const s=family();s.students=[];assert.equal(nextSetupStep(s,{completed:true}).step,0);
});

test('resume honors the saved school and activities screens and distinguishes a website from a reviewed activity plan',()=>{
  const s=family();
  s.rules.subjects[0].isSchoolPortal=true;
  assert.equal(nextSetupStep(s,{step:1}).step,1);
  assert.equal(nextSetupStep(s,{step:4}).step,2);
  assert.equal(nextSetupStep(s,{step:7}).step,2);
  assert.equal(canFinishSetup(s,{step:7}),false);
  s.rules.subjects.push({assignments:[{studentId:'child',active:false,dailyPlan:{enabled:false}}]});
  assert.equal(nextSetupStep(s,{step:4}).step,2,'resume at activities until the parent continues');
  assert.equal(nextSetupStep(s,{step:7}).step,3,'reviewing and disabling an activity counts');
  s.devices=[];s.students.push({id:'younger',name:'Younger child'});
  assert.equal(nextSetupStep(s,{step:7}).step,2,'an unfinished sibling takes priority over connecting another computer');
});

test('a prepared profile without a computer can be connected later',()=>{
 const s=family();s.students.push({id:'later',name:'Later Child',main_school:{provider:'none'}});
 s.rules.subjects[0].assignments.push({studentId:'later',dailyPlan:{placement:'school'}});
 assert.equal(canFinishSetup(s,{completed:false}),true);
 assert.equal(familyReadiness(s,{completed:false})[1].connectLater,true);
 assert.equal(nextSetupStep(s,{completed:true}),null);
});
test('connecting a deferred child resurfaces missing device checks',()=>{
 const s=family();s.students.push({id:'later',name:'Later Child',main_school:{provider:'none'}});
 s.devices.push({...s.devices[0],id:'later-pc',student_id:'later',recovery_configured:false,acknowledged_revision:0});
 assert.equal(canFinishSetup(s,{completed:true}),false);
 assert.equal(nextSetupStep(s,{completed:true}).label,'Later Child: let the computer receive your password');
});
test('a family with no configured computers cannot hide the guide',()=>{
 const s=family();s.devices=[];
 assert.equal(canFinishSetup(s,{completed:false}),false);
 assert.equal(canFinishSetup(s,{completed:true}),false);
 assert.match(nextSetupStep(s,{completed:true}).label,/connect a computer/);
});

test('missing family password points to step one even after pairing or older recovery setup',()=>{
 const s=family();s.parentPassword={configured:false,revision:0};
 assert.equal(canFinishSetup(s,{completed:true}),false);
 assert.deepEqual(nextSetupStep(s,{completed:true}),{step:0,label:'Set your parent password'});
 assert.equal(familyReadiness(s,{})[0].next.id,'family-password');
 s.students=[];assert.equal(nextSetupStep(s,{}).label,'Set your parent password');
});

test('iPad has its own checks and cannot satisfy Windows recovery for the same child',()=>{
  const snapshot=family(), pc=snapshot.devices[0];
  const pad={...pc,id:'pad',platform:'ipados',recovery_configured:false,family_password_revision:0};
  snapshot.devices=[pad];
  assert.equal(canFinishSetup(snapshot,{}),true);
  assert.equal(hasWorkingComputer(snapshot,{}),true);
  assert(!familyReadiness(snapshot,{})[0].checks.some(c=>['password','recovery'].includes(c.id)));
  pad.acknowledged_revision=0;
  assert.equal(canFinishSetup(snapshot,{completed:true}),false);
  pad.acknowledged_revision=pad.revision;
  snapshot.devices.push({...pc,recovery_configured:false});
  assert.equal(canFinishSetup(snapshot,{}),false);
  assert.equal(familyReadiness(snapshot,{})[0].next.id,'recovery');
});
