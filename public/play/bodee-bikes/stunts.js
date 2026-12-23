// Flight is simulated at the same fixed step as the wheels. Tricks never
// supply lift, extend a jump or change the rider's direction of travel.
export const tricks={
  back:{name:'Backflip',duration:.82,points:400,flip:1},
  front:{name:'Frontflip',duration:.86,points:450,flip:-1},
  bars:{name:'Barspin',duration:.46,points:200},
  hands:{name:'No-hander',duration:.50,points:225}
};
export function clearStunts(s){
  s.queued='';s.move='';s.followUp='';s.moveTime=0;s.doneMoves=[];s.movePoints=0;s.stuntHit=false;
}
export function chooseTrick(s,id){
  if(!Object.hasOwn(tricks,id)||s.done||s.crash>0)return;
  const spec=tricks[id];
  if(!s.air){
    s.queued=s.queued===id?'':id;
    s.trick=s.queued?spec.name+(spec.flip?' · Hit a ramp':' · Hop or hit a ramp'):'Trick cancelled';
    return;
  }
  if(!s.doneMoves||s.move===id||s.doneMoves.includes(id))return;
  // Use the launch velocity, not jump height above sea level. Ordinary
  // hops have enough time to let go and catch the bars, but not to flip.
  if(spec.flip&&!s.fromRamp){s.trick='Use a ramp for flips';return;}
  const g=s.gravity, seconds=(s.vy+Math.sqrt(s.vy*s.vy+2*g*Math.max(0,s.y-s.landingHeight)))/g;
  const remaining=s.move?tricks[s.move].duration-s.moveTime:0;
  if(seconds<spec.duration+remaining){s.trick='Too late · Try earlier';return;}
  if(s.move){
    s.followUp=id;
    s.trick=tricks[s.move].name+' → '+spec.name;
    return;
  }
  s.move=id;s.moveTime=0;
  s.trick=[...s.doneMoves,id].map(k=>tricks[k].name).join(' + ');
}
export function launchTricks(s,gravity,rampLanding=null){
  const queued=s.queued;
  clearStunts(s);
  s.gravity=gravity;s.fromRamp=rampLanding!==null;s.landingHeight=rampLanding??s.y;
  if(queued)chooseTrick(s,queued);
}
export function advanceTricks(s,d){
  if(!s.move)return;
  s.moveTime+=d;
  const m=tricks[s.move];
  if(s.moveTime>=m.duration){
    s.movePoints+=m.points;
    s.doneMoves.push(s.move);s.move='';s.moveTime=0;
    if(s.followUp){const next=s.followUp;s.followUp='';chooseTrick(s,next);}
  }
}
export function trickPose(s){
  const m=tricks[s.move];
  const u=m?Math.min(1,s.moveTime/m.duration):0;
  // Ease into rotation, keep momentum through the apex, then open up.
  const progress=u-Math.sin(2*Math.PI*u)*.11;
  const extension=Math.sin(Math.PI*u)**2;
  return {
    flip:m?.flip?m.flip*progress*Math.PI*2:0,
    barTurn:s.move==='bars'?progress*Math.PI*2:0,
    release:s.move==='bars'?Math.min(1,extension*3):0,
    noHands:s.move==='hands'?extension:0,
    curl:m?.flip?extension:0
  };
}
export function landTricks(s,spins){
  const names=(s.doneMoves??[]).map(id=>tricks[id].name);
  if(spins)names.push(spins*360+'° spin');
  const result={failed:!!s.move||s.stuntHit,label:names.join(' + '),
    bonus:(s.movePoints??0)+Math.max(0,names.length-1)*100};
  clearStunts(s);
  return result;
}
