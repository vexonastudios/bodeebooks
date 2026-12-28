import {clamp,ease,follow} from './presentation.js';

// Each surveyed turn marks its apex, inside direction and recommended
// speed. Stations are metres down the hill, speed is in metres per second.
export function cornerAt(s,course){
 return course.turns.find(([at])=>at>=s-10&&at<s+55);
}
export function brakingDistance(v,limit){
 // Allow room to turn in after releasing the brake. The brake removes
 // about 16 m/s² on this slope, with a little more room on steep approaches.
 return 9+Math.max(0,v*v-limit*limit)/31;
}
export function cornerLoad(r,bend,dt,slide=1){
 const d=bend?bend[0]-r.s:Infinity;
 const weight=ease(13,4,d)*ease(-10,-2,d);
 const inside=bend?r.l*bend[1]:0;
 const limit=bend?bend[2]+1.2+clamp(inside*.52,-1.1,.9):30;
 // Lateral demand grows with v². Overloading the tires costs grip even
 // after the apex, so waiting until the middle to brake is expensive.
 const excess=Math.max(0,weight*(r.speed/limit)**2-1);
 const load=r.air?0:clamp(excess*1.6*slide,0,1);
 const slip=r.slide||0;
 r.slide=follow(slip,load,dt,load>slip?16:2.32);
 return weight;
}

// Evaluate the wake before moving ANY bike. A pack never grants more
// than one tow. No ghosts, empty seats, stopped bikes or separated lanes.
export function updateDraft(pack,course,dt){
 for(const r of pack){
   let tow=0,leader;
   if(r.finishTime==null&&!r.air&&!r.crash&&r.speed>11&&(r.slide||0)<.4){
     for(const lead of pack){
       const gap=lead.s-r.s;
       if(gap<1.55||gap>12||lead.air||lead.crash||lead.finishTime!=null||lead.speed<11)continue;
       const offset=Math.abs(lead.l-r.l);
       if(offset>1.35)continue;
       if(r.l*lead.l<0&&course.forks.some(f=>lead.s>=f.start&&r.s<f.end))continue;
       const strength=(1-ease(5,12,gap))*(1-ease(.48,1.35,offset));
       if(strength>tow||strength===tow&&lead.index<leader?.index){tow=strength;leader=lead}
     }
   }
   const was=r.tow||0,behind=r.leader;
   r.leader=leader?.index;
   r.tow=tow;
   r.draft=clamp((r.draft||0)+dt*(tow*1.45-.34),0,1);
   r.sling=Math.max(0,(r.sling||0)-dt);
   // The stored momentum pays off on pulling alongside, never on a
   // collision or a leader simply disappearing over the finish line.
   if(was>.16&&tow<=.16&&r.draft>.62&&!r.air&&!r.crash&&Math.abs(r.vl)>1.3&&
      pack.some(b=>b.index===behind&&!b.air&&!b.crash&&b.speed>11&&b.finishTime==null&&
        b.s>r.s&&b.s-r.s<9&&Math.abs(b.l-r.l)>1&&(r.l-b.l)*r.vl>0)){
     r.sling=.82*r.draft;r.draft=0;
   }
 }
}

export function raceCue(r){
 if(r.finishTime!=null)return '';
 if(r.slide>.45)return 'Sliding';
 if(r.sling>0)return 'Slingshot';
 if(r.tow>.16)return r.draft>.62?'Draft · Pull out':'Drafting';
 return '';
}
