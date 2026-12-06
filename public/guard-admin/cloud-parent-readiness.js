import { connectionState } from './cloud-workspace-model.js';

function controlsConfirmed(device) {
  return Number.isInteger(device.acknowledged_revision) && device.acknowledged_revision > 0
    && Number.isInteger(device.revision) && device.acknowledged_revision >= device.revision;
}

export function hasActivityPlan(rules,studentId) {
  return rules.subjects.some(subject => !subject.isSchoolPortal &&
    subject.assignments?.some(a => a.studentId === studentId && a.dailyPlan));
}

// Daily dashboard layout is separate from the setup checklist. One working
// computer is enough to start, even if other children will join later.
export function hasWorkingComputer(snapshot, setup) {
  const children = new Set((snapshot?.students || []).filter(child => !child.archived_at).map(child => child.id));
  const activeChildren = new Set((snapshot?.activity || []).filter(row => row.seconds > 0).map(row => row.student_id));
  return (snapshot?.devices || []).some(device => !device.revoked_at && children.has(device.student_id)
    && (['ipados','chromeos'].includes(device.platform) || device.recovery_configured === true)
    && (controlsConfirmed(device) || device.acknowledged_revision > 0 && (setup?.completed === true || activeChildren.has(device.student_id))));
}

// Setup evidence is durable. Being online or having school unpaused is a daily
// status, not a prerequisite for finishing this guide. Never infer school login.
export function familyReadiness(snapshot, setup) {
  const children = snapshot.students.filter(child => !child.archived_at);
  const now = Math.max(Date.now(), Date.parse(snapshot.serverTime) || 0);
  return children.map(child => {
    const devices = (snapshot.devices || []).filter(device => !device.revoked_at && device.student_id === child.id);
    const passwordConfirmed = device => !snapshot.parentPassword?.configured
      || Number(device.family_password_revision || 0) >= snapshot.parentPassword.revision;
    // After the guide has been finished, ordinary control changes do not restart
    // onboarding. Missing recovery or a new password still needs attention.
    const initialConfirmation = device => controlsConfirmed(device)
      || setup?.completed === true && Number(device.acknowledged_revision) > 0;
    // Keep all checks tied to one computer; do not combine partial evidence from
    // different devices to incorrectly mark a child as set up.
    const score = device => Number(device.recovery_configured === true) * 4
      + Number(passwordConfirmed(device)) * 2 + Number(initialConfirmation(device));
    // An iPad receipt cannot stand in for a Windows password or recovery check.
    const computers = devices.filter(d=>!['ipados','chromeos'].includes(d.platform));
    const device = [...(computers.length ? computers : devices)].sort((a,b) => score(b)-score(a))[0];
    const connected = !!device && connectionState(device, now) === 'Connected';
    const hasPlan = hasActivityPlan(snapshot.rules,child.id);
    const checks = [
      {id:'family-password',label:'Family parent password saved',done:snapshot.parentPassword?.configured===true,step:0,action:'Set parent password',detail:'In Family setup, save your parent password first. You use it to exit BodeeGuard on your children’s computers.'},
      {id:'activities',label:'Activity choices saved',done:hasPlan || setup?.completed === true,step:2,action:'Choose activities',detail:'Review the daily plan and save this child’s activity choices.'},
      {id:'computer',label:'Computer assigned',done:!!device,step:3,action:'Connect a computer',detail:'Install BodeeGuard, approve its pairing code, and assign this child.'},
      {id:'recovery',label:'Offline parent access ready',done:device?.recovery_configured === true,step:3,action:'Let the computer receive your password',detail:'Your parent password is already saved. Keep BodeeGuard open and connected on this child’s computer. It receives the password automatically; if asked to confirm it, enter your saved parent password there. Then tap Check again here.'},
      {id:'password',label:'Latest parent password received',done:!!device && passwordConfirmed(device),step:3,action:'Sync parent password',detail:'Your parent password is already saved. Keep BodeeGuard open and connected on this child’s computer to receive it, then tap Check again here.'},
      {id:'controls',label:'Computer setup confirmed',done:!!device && initialConfirmation(device),step:3,action:'Get computer confirmation',detail:'Open BodeeGuard on this child’s computer and keep it connected to the internet until it confirms the saved assignment and controls. Then tap Check again.'}
    ].filter(check => check.id !== 'password' || snapshot.parentPassword?.configured);
    if(['ipados','chromeos'].includes(device?.platform)){
      const kind=device.platform==='chromeos'?'Chromebook':'iPad';
      checks.splice(2);
      checks.push({id:'computer',label:kind+' assigned',done:true,step:3},
        {id:'controls',label:kind+' settings received',done:initialConfirmation(device),step:3,
          action:'Confirm '+kind+' settings',detail:'Tap Refresh in BodeeGuard on the '+kind+', then Check again here.'});
    }
    const next = checks.find(check => !check.done);
    const connectLater = !(snapshot.devices || []).some(item=>item.student_id===child.id) && checks.filter(check=>check.step<3).every(check=>check.done);
    return {child,devices,device,checks,connected,ready:!next,next,connectLater,controlsPending:!!device && !controlsConfirmed(device)};
  });
}

export function canFinishSetup(snapshot, setup) {
  const rows = familyReadiness(snapshot, setup);
  // A profile without a computer can wait. At least one child's computer must
  // have completed setup; assigned devices cannot skip required recovery checks.
  return rows.some(row=>row.ready) && rows.every(row=>row.ready || row.connectLater);
}

export function nextSetupStep(snapshot, setup) {
  const rows = familyReadiness(snapshot, setup);
  if(snapshot.parentPassword?.configured!==true)return {step:0,label:'Set your parent password'};
  if (!rows.length) return {step:0,label:'Add your children'};
  // The persisted guide uses 0, 1, 4 and 7 for the four screens. A school
  // website also creates an assignment, but does not advance the guide.
  if (!setup?.completed && Number.isInteger(setup?.step) && setup.step <= 4) {
    if (setup.step === 0) return {step:0,label:'Review your children'};
    if (setup.step === 1) return {step:1,label:'Review school websites and the first school day'};
    return {step:2,label:'Review activity choices'};
  }
  const unfinished = rows.find(row => row.next?.id === 'activities')
    || rows.find(row => row.next && !row.connectLater)
    || (setup?.completed && rows.some(row=>row.ready) ? null : rows.find(row=>row.next));
  if (unfinished) return {step:unfinished.next.step,label:unfinished.child.name + ': ' + unfinished.next.action.toLowerCase()};
  return setup?.completed ? null : {step:3,label:'Finish setup and hide this reminder'};
}
