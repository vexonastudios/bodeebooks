// Parts use the same metre coordinates and rigid batches as the BMX.
// All tyres roll on the same 320 mm radius. Vary section, rim depth and
// tread instead of scaling the axle, collision probes or drivetrain.
const ink=0x15202c,rubber=0x24262b,chrome=0xdbe5e4,cream=0xffefc6,leather=0x994e29,gold=0xedaf45;
const tau=Math.PI*2;
export function wheelSet(g,front,style,draw){
 const {turned,box,wire,spindle,paint,rim,custom={}}=draw;
 const road=style==='road',fat=style==='fat',trail=style==='trail',mag=style==='wheelie';
 const kind=custom.wheels||(!road?mag?3:1:front?2:5),tire=custom.tires||0;
 const accent=custom.accent?custom.ink:paint;
 const width=[road?.018:fat?.062:trail?.043:!style?.032:.036,.024,.038,.036,fat?.062:.042,.034][tire];
 const bead=[road?.289:fat?.212:trail?.244:!style?.258:.266,.279,.25,.258,fat?.212:.242,.265][tire];
 const inner=bead-(custom.wheels?[0,.029,.052,.041,.05,.032][kind]:road?.081:fat?.049:.033);
 const side=[style==='cruiser'?cream:mag?0xe7a944:trail?0x876043:0x34343c,0x252932,0xfff6db,0xd98a40,0x393940,ink][tire];
 const stripe=tire===5?(custom.accent?accent:0xffd33e):side;
 const section=[[.56,bead-.006,ink],[.91,bead+.004,side],[.97,bead+(.32-bead)*.25,stripe],
   [1,bead+(.32-bead)*.44,stripe],[1,bead+(.32-bead)*.52,side],
   [.92,bead+(.32-bead)*.63,rubber],[.59,.314,rubber]].map(([x,y,c])=>[x*width,y,c]);
 if(tire||style)turned(g,[...section.map(([x,r,c])=>[-x,r,c]),[0,.32,0x36373c],...section.reverse()]);
 const edge=width*.65;
 const lip=[[edge,bead,chrome],[edge,bead-.006,rim],[edge*.92,inner+.006,rim],[edge*.66,inner,ink]];
 turned(g,[...lip.map(([x,r,c])=>[-x,r,c]),...lip.reverse()]);
 if(tire===4||!tire&&(fat||trail)){
   // Alternating chevrons leave an uninterrupted centre contact strip.
   for(let i=0;i<36;i++)for(const s of [-1,1]){
     const a=(i+(s>0?.38:0))*tau/36;
     const knob=box(s*width*.49,.304*Math.cos(a),.304*Math.sin(a),width*.94,.016,fat?.033:.024,0x10161d,g);
     knob.rotation.set(a,-s*.43,-s*.19);
   }
 }
 if(fat||trail){
   // Vented brake rotor and caliper-side carrier.
   turned(g,[[-.055,.071,ink],[-.055,.093,chrome],[-.052,.093,chrome],[-.052,.071,ink]],24);
   for(let i=0;i<6;i++){
     const a=i*tau/6;
     box(-.053,.051*Math.cos(a),.051*Math.sin(a),.006,.069,.014,ink,g).rotation.x=a;
   }
 }
 if(kind===5){
   // Lenticular rear disc with three contrasting sections by the valve.
   const face=custom.wheels?rim:0x26303c;
   turned(g,[[-.029,.021,ink],[-.011,inner+.004,face],[.011,inner+.004,face],[.029,.021,ink]],36);
   for(let i=0;i<3;i++){
     const a=i*tau/3;
     for(const s of [-1,1]){
       const r=inner*.57;
       const slash=box(s*.021,r*Math.cos(a),r*Math.sin(a),.006,inner*.74,.025,i?accent:cream,g);
       slash.rotation.set(a,0,s*.018/inner);
     }
   }
 }else if(kind!==1){
   const count=kind===2?3:kind===4?10:5;
   for(let i=0;i<count;i++){
     const a=i*tau/count,r=inner*.56;
     const rake=kind===4?.41:kind===3?0:.16;
     const blade=box(0,r*Math.cos(a),r*Math.sin(a),.024,inner,kind===2?.059:kind===4?.023:.039,custom.wheels||mag?rim:ink,g);
     blade.rotation.x=a+rake;
     box(0,r*Math.cos(a),r*Math.sin(a),.027,inner*.72,kind===4?.006:.011,accent,g).rotation.x=a+rake;
   }
   if(kind===4)turned(g,[[-.019,.039,ink],[-.019,.076,rim],[.019,.076,rim],[.019,.039,ink]],24);
 }else{
   const laced=custom.wheels===1,count=laced?12:14;
   for(const s of [-1,1])for(let i=0;i<count;i++){
     const a=(i+(s>0?.5:0))*tau/count,b=a+(i%2?1:-1)*(laced?1.42:.81);
     wire(g,[s*.036,.031*Math.cos(b),.031*Math.sin(b)],
       [s*edge*.55,(inner+.006)*Math.cos(a),(inner+.006)*Math.sin(a)],laced?.0046:.003,(laced||custom.accent)&&i%2?accent:trail?ink:chrome);
   }
 }
 for(const s of [-1,1]){
   for(let i=0;i<(fat?18:3);i++){
     const a=i*tau/(fat?18:3),r=(inner+bead)/2;
     const mark=box(s*edge,r*Math.cos(a),r*Math.sin(a),.003,fat?.023:.009,fat?.027:.052,fat?ink:i?cream:paint,g);
     mark.rotation.x=a;
   }
   spindle(g,0,0,s*.026,s*.033,.043,mag?gold:rim);
 }
}

// Alternative main triangles. The seat, bottom bracket and steerer are
// still the live animation anchors, including during a whip or barspin.
export function frameSet(style,bb,seat,head,low,draw){
 const {tube,sweep,band,spindle,box,paint,rim,frame}=draw;
 const road=style==='road',trail=style==='trail',fat=style==='fat';
 tube(bb,seat,road?.018:.024,paint);
 if(style==='cruiser'){
   sweep(frame,[bb,[0,.38,.237],[0,.447,.338],low],.03,paint);
   sweep(frame,[[0,.49,-.082],[0,.472,.151],[0,.528,.294],head],.018,paint);
   // Enclosed cream chain guard and saddle springs.
   box(.082,.397,-.293,.014,.060,.62,cream,frame).rotation.x=-.086;
   box(.091,.404,-.293,.005,.009,.46,paint,frame).rotation.x=-.086;
   for(const x of [-.046,.046]){
     tube([x,.705,-.324],[x,.79,-.324],.014,ink);
     for(let j=0;j<4;j++)spindle(frame,.719+j*.012,-.324,x-.018,x+.018,.005,chrome);
     tube([0,.725,-.235],[x,.706,-.324],.009,chrome);
   }
 }else if(style==='wheelie'){
   // Twin split rails and a rear hoop supporting the banana seat.
   tube(bb,low,.025,paint);
   for(const s of [-1,1]){
     sweep(frame,[[s*.055,.56,-.36],[s*.027,.62,-.206],[s*.024,.708,.095],[s*.018,.73,.456]],.014,paint);
     sweep(frame,[[s*.079,.32,-.61],[s*.076,.59,-.562],[s*.079,.864,-.53],[s*.055,.953,-.515],[0,.96,-.51]],.012,chrome);
     tube([s*.063,.831,-.52],[s*.078,.84,-.534],.017,gold);
   }
   box(0,.899,-.516,.132,.092,.032,ink,frame).rotation.x=.15;
   box(0,.899,-.536,.10,.016,.009,paint,frame).rotation.x=.15;
   band(bb,low,.28,.65,.026,cream);
 }else{
   const top=road?.016:fat?.037:.027,down=road?.026:fat?.048:.042;
   tube(bb,low,down,paint);tube(seat,head,top,paint);
   band(bb,low,.1,.65,down+.001,ink);
   band(seat,head,.09,.25,top+.001,ink);
   for(let i=0;i<3;i++)band(bb,low,.4+i*.074,.439+i*.074,down+.002,i===1?cream:paint);
   if(trail){
     const a=[0,.541,-.119],b=[0,.65,.221];
     tube(b,[0,.749,.269],.017,paint);tube(a,b,.023,ink);
     band(a,b,.56,.93,.024,chrome);
     for(let i=0;i<8;i++)band(a,b,.09+i*.056,.124+i*.056,.036,gold);
     for(const [,y,z] of [a,b])spindle(frame,y,z,-.041,.041,.027,ink);
   }else if(fat){
     // A zippered frame bag slung beneath the oversized top tube.
     box(0,.614,.114,.086,.146,.328,ink,frame).rotation.x=-.18;
     for(const s of [-1,1])box(s*.044,.646,.11,.004,.009,.266,rim,frame).rotation.x=-.18;
     for(const [y,z] of [[.668,.009],[.711,.23]])box(0,y,z,.092,.126,.025,0x343c42,frame).rotation.x=-.18;
   }else{
     // Slender aero bottle with a short pull spout.
     const a=[0,.389,.032],b=[0,.585,.121];
     tube(a,b,.033,cream);band(a,b,.22,.72,.034,paint);
     band(a,b,.95,1.04,.032,ink);band(a,b,1.04,1.10,.014,ink);
   }
 }
}

// Contact coordinates in fork space. Both the handlebar geometry and the
// articulated rider use these positions, so the hands follow a spinning bar.
export const gripsByStyle={
 bmx:[.303,.222,-.047],
 road:[.236,.156,.007],trail:[.346,.18,-.016],cruiser:[.309,.241,-.098],
 fat:[.329,.193,-.031],wheelie:[.297,.288,-.077]
};
export function barSet(style,draw){
 const {paint,tube,box,sweep,spindle,fork,custom}=draw;
 const [x,y,z]=gripsByStyle[style];
 const road=style==='road',beach=style==='cruiser',high=style==='wheelie',bmx=style==='bmx';
 const finish=beach||high?chrome:ink,wrap=custom?.accent?custom.ink:beach?leather:high?0x49204d:ink;
 // Faceplate, headset cap and corner fasteners.
 const clampY=high||bmx?.07:.145;
 tube([0,.01,0],[0,clampY,-.023],.03,finish,fork);
 box(0,clampY,-.023,.092,.055,.078,ink,fork);
 box(0,clampY+.029,-.023,.082,.007,.063,paint,fork);
 for(const s of [-1,1]){
   for(const d of [-1,1])tube([s*.03,clampY+.031,-.023+d*.019],[s*.03,clampY+.035,-.023+d*.019],.006,chrome,fork);
   const start=[0,clampY,-.023];
   const points=bmx?[start,[.091,.07,-.023],[.148,.118,-.022],[.18,.21,-.034]]:
     high?[start,[.111,.07,-.023],[.151,.108,-.022],[.185,.26,-.052]]:
     beach?[start,[.09,.156,.012],[.166,.207,.024],[.195,.235,-.021]]:
     [start,[.105,clampY,-.023],[x-.109,y-.011,z+.012]];
   points.push([x-.07,y,z+.012],[x+.074,y,z-.013]);
   sweep(fork,points.map(([u,v,w])=>[s*u,v,w]),.016,finish);
   const at=d=>[s*(x+d),y,z-d*.17];
   const stripe=(a,b,r,c)=>tube(at(a),at(b),r,c,fork);
   stripe(-.073,.073,.026,wrap);
   for(let i=0;i<14;i++)stripe(-.07+i*.01,-.067+i*.01,.027,custom?.accent?ink:beach?0xb56936:0x35424d);
   for(const d of [-.073,.068])stripe(d,d+.007,.028,paint);
   stripe(-.083,-.073,.029,chrome);
   const lever=[s*(x-.07),y+.006,z+.056];
   tube(at(-.071),lever,.013,ink,fork);
   sweep(fork,[lever,[s*x,y+.008,z+.065],[s*(x+.052),y+.006,z+.045]],.008,chrome,6);
   sweep(fork,[lever,[s*.145,.101,.154],[s*.055,.044,.161],[s*.05,-.205,.06]],.004,ink,16);
   if(road){
     const drops=[at(.07),[s*(x+.075),y-.02,z+.053],[s*(x+.072),y-.093,z+.058],
       [s*(x+.071),y-.143,z-.009],[s*(x+.07),y-.154,z-.102]];
     sweep(fork,drops,.019,wrap,16);
     tube(drops[3],drops[4],.021,paint,fork);
     tube(drops[4],[s*(x+.07),y-.154,z-.111],.022,cream,fork);
   }
 }
 if(high)spindle(fork,.196,-.038,-.173,.173,.012,paint);
 if(bmx){
   spindle(fork,.163,-.029,-.168,.168,.012,chrome);
   spindle(fork,.163,-.029,-.112,.112,.025,paint);
   for(const s of [-1,1])spindle(fork,.163,-.029,s*.087,s*.105,.026,wrap);
 }
 const bellX=high?.13:.104;
 tube([bellX,clampY,-.02],[bellX,clampY+.053,-.02],.012,ink,fork);
 tube([bellX,clampY+.035,-.02],[bellX,clampY+.061,-.02],.029,gold,fork);
 tube([bellX,clampY+.061,-.02],[bellX,clampY+.068,-.02],.018,gold,fork);
}

export function basket({box,tube,fork,paint}){
 // Wood slats, painted steel rails and leather ties. The basket and
 // stays steer with the fork and clear the tyre through the full turn.
 for(const s of [-1,1]){
   tube([s*.075,-.406,.161],[s*.135,-.108,.292],.007,chrome,fork);
   tube([s*.059,.1,-.016],[s*.077,.064,.138],.013,leather,fork);
   for(let i=0;i<7;i++){
     box(s*.165,-.023,.129+i*.032,.012,.171,.026,i%2?0xc37a3c:0xf4b865,fork);
     box(i*.046-.138,-.023,.226+s*.111,.04,.171,.012,i%2?0xe5a051:0xf4b865,fork);
   }
   for(const y of [-.104,.029,.063]){
     box(0,y,.226+s*.121,.37,.014,.013,y>0?leather:paint,fork);
     box(s*.178,y,.226,.015,.014,.247,y>0?leather:paint,fork);
   }
 }
 box(0,-.106,.226,.332,.012,.228,leather,fork);
}

export function forkSet(style,lower,draw){
 const {tube,sweep,box,fork,frame,paint}=draw;
 const beach=style==='cruiser',trail=style==='trail',fat=style==='fat';
 for(const s of [-1,1]){
   const leg=[s*(fat?.087:.07),-.47,.17];
   const crown=[s*(fat?.083:.067),-.15,.029];
   if(trail){
     const shoulder=[s*.07,-.165,.098],seal=[s*.07,-.303,.098];
     tube(crown,shoulder,.025,ink,fork);
     tube(shoulder,[s*.07,-.365,.098],.016,gold,fork);
     sweep(lower,[leg,[s*.07,-.43,.107],seal],.027,ink);
     tube(seal,[s*.07,-.328,.098],.031,paint,lower);
     tube(seal,[s*.07,-.291,.098],.029,rubber,lower);
     box(s*.07,-.373,.07,.023,.063,.008,paint,lower);
   }else{
     const r=fat?.028:beach?.014:.018;
     const bend=[leg[0],-.356,beach?.067:.122];
     sweep(fork,[leg,bend,crown,[s*.036,-.148,.029]],r,beach?chrome:paint);
     tube([leg[0],-.353,bend[2]],[leg[0],-.326,bend[2]-.013],r+.002,ink,fork);
   }
 }
 if(fat||trail)tube([-.089,-.15,.029],[.089,-.15,.029],.024,ink,fork);
 if(beach){
   for(const front of [false,true]){
     const g=front?fork:frame,y=front?-.47:.32,z=front?.17:-.61;
     const arc=(x,r)=>Array.from({length:16},(_,i)=>{
       const a=(i/15*2.46-1.46)*(front?1:-1);
       return [x,y+r*Math.cos(a),z+r*Math.sin(a)];
     });
     sweep(g,arc(0,.368),.037,paint,22);
     sweep(g,arc(0,.403),.006,cream,22);
     for(const s of [-1,1])tube([s*.054,y,z],arc(s*.028,.37)[1],.006,chrome,g);
   }
 }
}
