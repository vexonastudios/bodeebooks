// World coordinates use metres. A positive lane is on the rider's left.
// The host and the client import the same immutable course layouts.
const obstacle=(type,s,x,w,l=1,extra={})=>({type,s,x,w,l,...extra});
const speed=(s,x)=>obstacle('boost',s,x,2.65,7);
const beam=(s,x=0,w=12)=>obstacle('beam',s,x,w);
const ramp=(s,x,w,rise=1.45,extra={})=>obstacle('ramp',s,x,w,8,{rise,...extra});
const sludge=(s,x,w)=>obstacle('mud',s,x,w,13);
const ore=(s,phase,rate)=>obstacle('cart',s,0,2.52,2.35,{phase,amp:4.2,rate});
const rockfall=(s,phase,rate)=>obstacle('boulder',s,0,2.16,2.16,{phase,amp:4.72,rate});
// A sluice is a moving opening, measured between the two door edges.
const sluice=(s,phase,rate,w=4.7)=>obstacle('sluice',s,0,w,.84,{phase,amp:3.1,rate});
const fork=s=>[obstacle('detour',s,-4.1,3.8,16),obstacle('beam',s,1.9,8.2,1,{fork:true})];
// Travel across a suspended safety net or keep to the continuous side deck.
// A successful jump keeps speed, a short landing sinks into the mesh.
function vault(s,side,length=11,precision=false){
 const x=side*2.15,w=7.7;
 return [ramp(s,precision?side*3.1:x,precision?4.8:w,1.75,{vault:true,precision}),obstacle('net',s+length/2,x,w,length),
   obstacle('detour',s+length/2,-side*3.85,4.3,length+8)];
}
function stage(id,title,grade,info,accent,background,points,checkpoints,hazards){
 const lines=points.map(([s,x,y])=>({s,x,y}));
 return {id,theme:id,title,grade,info,accent,background,lines,checkpoints,half:6,length:lines.at(-1).s,
   wild:true,hazards:hazards.sort((a,b)=>a.s-b.s)};
}
export const wildCup=[
 stage('canyon','Coyote Canyon','Hard','Dodge rolling boulders. Launch off the trestle or take the green side lane.','#ffb75a','#64301f',[
   [0,0,7],[40,0,8],[76,-13,9],[113,-22,8],[148,4,4],[187,26,2],[226,7,.5],[263,-20,1],
   [299,-27,4],[335,1,7],[368,19,6],[404,5,2],[440,0,1]
 ],[105,206,315,406],[
   speed(26,2.7),rockfall(48,.7,1.18),sludge(68,-2.35,5.4),ramp(86,2,5.1),beam(94,1.85,7.2),
   obstacle('rock',129,2,4.3),rockfall(151,1.4,1.4),speed(169,-3.3),...vault(188,-1),
   rockfall(232,4.9,1.48),sludge(254,2.1,6.2),rockfall(275,.34,1.7),...fork(295),
   speed(327,2.9),obstacle('rock',348,-.65,4.5),rockfall(372,2.8,1.6),beam(392),
   speed(417,-1.7),ramp(434,0,7,1.8,{finale:true})
 ]),
 stage('crane','Crane Alley','Expert','Jump between rooftops. Follow the striped ramps or use the narrow green walkways. Watch for moving freight.','#ffe869','#334366',[
   [0,0,18],[42,0,19],[80,12,19],[118,24,21],[150,10,24],[187,-16,25],[222,-18,25],
   [258,8,20],[296,23,16],[333,8,17],[369,-17,18],[410,-23,21],[452,0,22],[476,4,22]
 ],[92,191,275,366,441],[
   obstacle('cones',28,1,4.9),speed(41,-2.9),...vault(63,1,12),
   ore(108,1.6,1.34),beam(128),speed(146,2.8),...vault(164,-1,13,true),
   obstacle('gate',208,0,4.8,1,{amp:3.3,rate:1.9,phase:2}),...fork(230),
   ramp(249,2.65,5.4,1.7),beam(257,1.65,8.7),ore(286,2.8,1.58),speed(304,-2.5),
   ...vault(325,1,14,true),ore(354,1.7,1.8),beam(381),...vault(410,-1,12,true),
   obstacle('cones',445,2,4.1),ramp(468,-1,7,2,{finale:true})
 ]),
 stage('reef','Reef Rush','Expert','Find the moving opening between the lit posts. Aim where it will be when you arrive. Hop the low orange bars.','#58fff3','#07385c',[
   [0,0,3],[37,0,1],[78,-18,-3],[111,-23,-5],[154,6,-7],[188,24,-7],[221,10,-3],[259,-17,-1],
   [291,-28,2],[331,-4,4],[370,23,3],[411,11,0],[448,-10,2],[465,-13,4]
 ],[89,180,270,365,435],[
   speed(26,2.6),sluice(48,.6,1.08,5.4),beam(71),sluice(102,.3,1.36),sluice(129,2.8,1.36),
   speed(146,-3),ramp(164,1.7,6.7),beam(172,1.4,8.4),
   obstacle('gate',199,0,4.5,1,{amp:3.3,rate:1.7,phase:4}),sluice(222,.4,1.38,4.45),...fork(249),
   sluice(282,1.42,1.43),speed(297,2.8),sluice(315,1.6,1.51,4.4),beam(338),sluice(355,2.7,1.54,4.4),
   ...vault(386,1,11,true),sluice(421,1.6,1.65,4.2),speed(443,-2.6),ramp(458,0,8,1.75,{finale:true})
 ]),
 stage('magma','Magma Mine','Extreme','Thread the ore carts and chain two jumps over the furnace. Take the side decks if you lose speed.','#ff7659','#521d33',[
   [0,0,8],[39,0,10],[78,20,11],[115,26,8],[155,-2,4],[188,-19,3],[222,-9,1],[258,20,-2],
   [294,25,-2],[333,3,2],[374,-23,5],[412,-14,7],[450,16,6],[489,23,4],[522,8,4]
 ],[91,189,275,361,450],[
   speed(24,-2.6),ore(41,.8,1.36),...vault(65,-1,12),rockfall(106,1.28,1.5),beam(126),
   ore(147,2.1,1.53),...fork(172),speed(197,2.5),...vault(218,1,12,true),...vault(253,-1,13,true),
   sluice(294,2,1.5),ore(317,2.9,1.56),rockfall(342,0,1.62),speed(369,-2.8),
   ...vault(390,1,13,true),ore(426,3.5,1.8),beam(445),sluice(468,2.5,1.62,4.3),
   speed(490,2.5),ramp(514,0,6.5,2.12,{finale:true})
 ])
];

// Continuous longitudinal sag, including the return to the far deck.
export function netY(h,s){
 const t=(s-h.s)/h.l+.5;
 return t<=0||t>=1?0:-1.32*Math.sin(Math.PI*t)**2;
}
