// Flight is simulated at the same fixed step as the wheels. Tricks never
// supply lift, extend a jump or change the rider's direction of travel.
export const tricks={
  back:{name:'Backflip',duration:.82,points:400,flip:1},
  front:{name:'Frontflip',duration:.86,points:450,flip:-1},
  bars:{name:'Barspin',duration:.46,points:200},
  hands:{name:'No-hander',duration:.50,points:225},
  whip:{name:'Tailwhip',duration:.76,points:425,ramp:true},
  superman:{name:'Superman',duration:.78,points:375,ramp:true},
  feet:{name:'No-footer',duration:.48,points:225},
  table:{name:'Tabletop',duration:.56,points:275}
};
export const parkAir=s=>s.elapsed===undefined&&s.z>=114&&s.z<=194&&Math.abs(s.x)<=40;
export const chainTime=3.25;
export function dropLine(s){
  s.chain=0;s.linkTime=0;s.balance=0;s.lastLink='';
}
// Score only completed moves. A plain air pays base points but does not
// renew the timer. The extra bonus rewards connecting separate features.
export function awardLine(s,title,points,moves,kind){
  let factor=1;
  if(parkAir(s)&&moves){
    s.chain=Math.min(13,(s.linkTime>0?s.chain:0)+moves);
    factor=1+(s.chain-1)*.25;
    s.linkTime=chainTime;
    s.lastLink=kind;
    s.linkCount=(s.linkCount||0)+1;
    s.longest=Math.max(s.longest||0,s.chain);
  }
  const earned=Math.round(points*factor);
  s.score+=earned;
  s.trick=title+(factor>1?'  ×'+factor:'')+'  +'+earned;
}
export function clearStunts(s){
  s.queued='';s.move='';s.followUp='';s.plan=[];s.moveTime=0;s.doneMoves=[];s.movePoints=0;s.stuntHit=false;
}
function airLeft(s){
  const g=s.gravity;
  const flat=(s.vy+Math.sqrt(s.vy*s.vy+2*g*Math.max(0,s.y-s.landingHeight)))/g;
  return Math.min(flat,(s.endAir??Infinity)-(s.timeAir||0));
}
export function chooseTrick(s,id){
  if(!Object.hasOwn(tricks,id)||s.done||s.crash>0)return;
  const spec=tricks[id];
  if(!s.air){
    if(parkAir(s)){
      const queue=s.plan??=[];
      const at=queue.indexOf(id);
      if(at>=0)queue.splice(at,1);
      else if(queue.length<3)queue.push(id);
      else {s.trick='Three moves queued · Tap one to remove';return;}
      s.queued=queue[0]||'';
      s.trick=queue.length?queue.map(k=>tricks[k].name).join(' → '):'Trick cancelled';
      return;
    }
    s.plan=[];
    s.queued=s.queued===id?'':id;
    s.trick=s.queued?spec.name+(spec.flip?' · Hit a ramp':' · Hop or hit a ramp'):'Trick cancelled';
    return;
  }
  if(!s.doneMoves||s.move===id||s.doneMoves.includes(id))return;
  // Use the launch velocity, not jump height above sea level. Ordinary
  // hops have enough time to let go and catch the bars, but not to flip.
  if((spec.flip||spec.ramp)&&!s.fromRamp){s.trick='Use a ramp for '+spec.name;return;}
  if(parkAir(s)&&s.speed<3){s.trick='Pedal for more speed';return;}
  const seconds=airLeft(s);
  const remaining=(s.move?tricks[s.move].duration-s.moveTime:0)
    +(s.followUp&&s.followUp!==id?tricks[s.followUp].duration:0);
  if(seconds<spec.duration+remaining){s.trick='Too late · Try earlier';return;}
  if(s.move){
    if(parkAir(s)&&s.followUp&&s.followUp!==id){
      if(!s.plan.length){
        s.plan.push(id);
        s.trick=[s.move,s.followUp,id].map(k=>tricks[k].name).join(' → ');
      }
      return;
    }
    s.followUp=id;
    s.trick=tricks[s.move].name+' → '+spec.name;
    return;
  }
  s.move=id;s.moveTime=0;
  s.trick=[...s.doneMoves,id].map(k=>tricks[k].name).join(' + ');
}
export function launchTricks(s,gravity,rampLanding=null){
  const queued=s.queued,extra=(s.plan||[]).slice(1);
  clearStunts(s);
  s.gravity=gravity;s.fromRamp=rampLanding!==null;s.landingHeight=rampLanding??s.y;
  if(queued)chooseTrick(s,queued);
  if(s.move&&extra.length){
    // Never stretch the flight to fit an ambitious sequence.
    const available=airLeft(s);
    let used=tricks[s.move].duration;
    for(const k of extra){
      const m=tricks[k];
      used+=m.duration+1/120;
      if((m.ramp||m.flip)&&!s.fromRamp||used>available){s.trick='Short air · '+(s.followUp?'2 moves':'1 move');break;}
      if(!s.followUp)s.followUp=k;else s.plan.push(k);
    }
  }
}
export function advanceTricks(s,d){
  if(!s.move)return;
  s.moveTime+=d;
  const m=tricks[s.move];
  if(s.moveTime>=m.duration){
    s.movePoints+=m.points;
    s.doneMoves.push(s.move);s.move='';s.moveTime=0;
    if(s.followUp){const next=s.followUp;s.followUp='';chooseTrick(s,next);if(s.move&&s.plan.length)s.followUp=s.plan.shift();}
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
    whip:s.move==='whip'?progress*Math.PI*2:0,
    kickOut:s.move==='whip'?Math.min(1,3.6*extension):0,
    superman:s.move==='superman'?extension:0,
    feet:s.move==='feet'?extension:0,
    tabletop:s.move==='table'?extension:0,
    curl:m?.flip?Math.min(1,extension*1.43):0
  };
}
export function landTricks(s,spins){
  const names=(s.doneMoves??[]).map(id=>tricks[id].name);
  if(spins)names.push(spins*360+'° spin');
  const result={count:names.length,ids:[...(s.doneMoves||[])],failed:!!s.move||s.stuntHit,label:names.join(' + '),
    bonus:(s.movePoints??0)+Math.max(0,names.length-1)*100};
  clearStunts(s);
  return result;
}
