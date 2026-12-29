// Saved and transmitted as a single integer. Keep these indices and
// multipliers stable. The zero in each slot means the model's own part.
export const options={
 wheels:['Factory','Laced','Three blade','Five star','Turbine','Disc'],
 tires:['Factory','Slick','Whitewall','Gumwall','Trail tread','Speed stripe'],
 bars:['Factory','BMX rise','Flat bar','High rise','Drops','Beach sweep'],
 decal:['Factory','Lightning','Checkers','Comets','Peaks','Speed lines']
};
export const finishes=[
 ['Cherry',0xc90d39],['Sienna',0xb34b23],['Copper',0xd9824b],['Butter',0xffe68b],
 ['Sprout',0x6ee34e],['Sea glass',0x66f3cb],['Deep sea',0x00627e],['Cobalt',0x2139bd],
 ['Sky',0x77bfff],['Lilac',0xc6acff],['Plum',0x722566],['Blush',0xffa7bf]
];
// Only starter shades are available for hardware. XP paint stays in the
// existing rider look, where its unlock is checked against earned badges.
export const accents=[
 ['Auto',0],['Chalk',0xfff5db],['Carbon',0x101925],['Sunbeam',0xffdb32],
 ['Lagoon',0x17deb7],['Pool',0x2bdbff],['Candy',0xff4185],['Mango',0xff7824],
 ['Guava',0xff5944],['Iris',0x7545ef],['Bluebonnet',0x3c87ff],['Pine',0x108363],
 ...finishes
];
const fields={wheels:[1,6],tires:[6,6],bars:[36,6],decal:[216,6],
 accent:[1296,24],framePaint:[31104,13],rimPaint:[404352,13]};
export const validDesign=n=>Number.isSafeInteger(n)&&n>=0&&n<404352*13;
export function detail(code,key){
 const [unit,limit]=fields[key];
 return Math.floor(code/unit)%limit;
}
export function customize(code,key,index){
 if(!validDesign(code)||!Object.hasOwn(fields,key)||!Number.isInteger(index)||index<0||index>=fields[key][1])return code;
 return code+(index-detail(code,key))*fields[key][0];
}
export function finishBike(palette,code){
 if(!code||!validDesign(code))return palette;
 const spec={};
 for(const key of Object.keys(fields))spec[key]=detail(code,key);
 if(spec.framePaint)palette.bike=finishes[spec.framePaint-1][1];
 if(spec.rimPaint)palette.rim=finishes[spec.rimPaint-1][1];
 const rgb=palette.bike??0x45d5ad;
 const bright=(rgb>>16)*.3+((rgb>>8)&255)*.59+(rgb&255)*.11>149;
 spec.ink=accents[spec.accent][1]||(bright?0x112032:0xfff4cf);
 palette.custom=spec;
 return palette;
}

// Art for a 100 × 24 vinyl strip. These same silhouettes are cut into
// the frame's vertex batch and drawn on the number plate and shop cards.
const motifs=[
 [],
 [[0,14,35,1,67,1,48,10,100,10,58,23,30,23,49,14]],
 Array.from({length:12},(_,i)=>{
   const x=i%4*24+(Math.floor(i/4)%2)*12,y=Math.floor(i/4)*8;
   return [x,y,x+12,y,x+12,y+8,x,y+8];
 }),
 [22,52,82].map(x=>Array.from({length:10},(_,i)=>{
   const a=i*Math.PI/5,r=i%2?5:12;
   return [x+r*Math.sin(a),12-r*Math.cos(a)];
 }).flat()),
 [[0,22,24,4,32,10,47,0,72,22,61,22,47,10,33,22,21,22,26,16,24,14,13,22],
  [60,6,68,0,100,22,83,22]],
 [[0,23,17,1,29,1,12,23],[21,23,38,1,50,1,33,23],[42,23,59,1,100,1,65,10,93,10,54,23]]
];
export const motif=id=>motifs[id]||motifs[0];
export function printMotif(ctx,id,color,x,y,w,h){
 ctx.save();ctx.translate(x,y);ctx.scale(w/100,h/24);ctx.fillStyle=color;
 for(const points of motif(id)){
   ctx.beginPath();
   for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
   ctx.closePath();ctx.fill();
 }
 ctx.restore();
}
