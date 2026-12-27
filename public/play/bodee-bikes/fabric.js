// Normalized fabric tile shared by the jersey atlas and swatch samples.
export function fabric(c,pattern,base,trim,x,y,w,h){
 c.save();c.translate(x,y);c.scale(w/100,h/100);
 c.beginPath();c.rect(0,0,100,100);c.clip();
 c.fillStyle=base;c.fillRect(0,0,100,100);
 const ink='#102034',light='#fff9e8';
 function shape(color,points){
   c.beginPath();c.fillStyle=color;
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.closePath();c.fill();
 }
 if(pattern===1){
   for(let j=0;j<6;j++)for(let i=0;i<6;i++)if((i+j)%2){
     c.fillStyle=j<2?trim:ink;c.fillRect(i*100/6,j*100/6,16.8,16.8);
   }
 }else if(pattern===2){
   for(let j=0;j<5;j++)shape(ink,[0,12+j*10,47-j*4,5+j*10,0,16+j*10]);
   for(let j=0;j<4;j++)shape(trim,[100,48+j*12,68-j*5,60+j*12,100,53+j*12]);
   shape(ink,[0,0,73,0,42,41,86,31,17,100,0,100]);
   shape(trim,[58,0,82,0,52,35,89,29,12,104,45,51,12,58]);
   shape(light,[51,37,90,29,48,46,28,74]);
 }else if(pattern===3){
   const sky=c.createLinearGradient(0,0,0,100);
   sky.addColorStop(0,trim);sky.addColorStop(.52,base);sky.addColorStop(1,'#62237a');
   c.fillStyle=sky;c.fillRect(0,0,100,100);
   c.fillStyle='#ffeb95';c.beginPath();c.arc(53,43,29,0,Math.PI*2);c.fill();
   for(let i=0;i<6;i++){c.fillStyle=base;c.fillRect(0,43+i*6,100,1+i*.7)}
   shape(ink,[0,45,18,63,28,52,60,82,84,57,100,68,100,100,0,100]);
   shape('#ac427c',[0,78,28,56,22,66,44,75,26,71,16,81]);
   shape('#d3586e',[60,86,84,57,97,67,85,63,81,75]);
   for(const [x,y] of [[13,26],[79,14],[88,37],[24,9]])shape(light,[x-4,y,x-.6,y-.6,x,y-5,x+.6,y-.6,x+4,y,x+.6,y+.6,x,y+5,x-.6,y+.6]);
 }else if(pattern===4){
   for(const [offset,color,size] of [[0,ink,38],[4,trim,15],[24,light,6]]){
     const d=Number(offset);
     shape(color,[0,75+d,100,-12+d,100,-12+d+size,0,75+d+size]);
   }
 }else if(pattern===5){
   for(let row=0;row<4;row++)for(let col=-1;col<4;col++){
     const points=[];
     for(let j=0;j<10;j++){
       const radius=j%2?4.4:10.8,a=j*Math.PI/5-.5*Math.PI;
       points.push(14+col*32+(row%2)*16+radius*Math.cos(a),13+row*25+radius*Math.sin(a));
     }
     shape((row+col)%3?trim:light,points);
   }
 }else if(pattern===6){
   shape(trim,[48,0,100,0,100,100,48,100]);
   for(let i=0;i<8;i++){
     const y=12*i;
     shape('#0d263633',[0,y,37,y+9,0,y+6]);shape('#0d26363d',[100,y,63,y+9,100,y+6]);
   }
   shape(ink,[42,0,57,0,53,100,46,100]);
   for(let y=0;y<100;y+=15)shape(light,[43,y,57,y+6,57,y+10,43,y+4]);
 }else if(pattern===7){
   for(let j=0;j<5;j++){
     const t=14+j*21;c.beginPath();c.moveTo(0,t);
     c.bezierCurveTo(20,t+33,72,t-42,100,t-6);
     c.lineTo(100,120);c.lineTo(0,120);c.fillStyle=[trim,light,base,trim,ink][j];c.fill();
   }
   for(let i=0;i<3;i++){
     const y=60+i*4;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(20,y+33,72,y-42,100,y-6);
     c.strokeStyle=light;c.lineWidth=1.2;c.stroke();
   }
 }else{
   shape(ink,[0,0,100,0,100,25,50,44,0,25]);
   shape(trim,[0,18,50,38,100,18,100,29,50,49,0,29]);
 }
 c.restore();
}

// Team cards show the actual print across the chest and both sleeves.
export function jerseySample(canvas,pattern,base,trim){
 canvas.width=192;canvas.height=136;
 const c=canvas.getContext('2d');
 function paint(col,path){
   c.fillStyle=col;c.fill(new Path2D(path));
 }
 const shape=new Path2D('M70 7Q96 18 122 7L156 21Q163 24 166 34L188 95 161 105 139 64 141 126 Q96 135 51 126L53 64 31 105 4 95 26 34 Q30 23 36 21Z');
 c.save();c.clip(shape);
 fabric(c,pattern,base,trim,48,4,96,120);
 const dark='#101d32',white='#fff9e9';
 for(let i=0;i<2;i++){
   c.save();if(i){c.translate(192,0);c.scale(-1,1)}
   c.save();c.clip(new Path2D('M0 0H70L49 66 44 120H0Z'));
   fabric(c,pattern,base,trim,0,0,68,110);
   paint(dark,'M0 65L48 81 43 89 0 73Z M0 83L44 97V120H0Z');
   paint(trim,'M0 72L44 88 43 93 0 77Z');c.restore();
   paint(dark,'M14 8L71 2 92 18 41 33 18 54Z M42 45L61 69 66 130H46Z');
   paint(trim,'M24 27L54 19 43 26 17 35Z M51 83L58 103 60 118H51Z');
   paint(white,'M24 34L54 25 46 30 19 38Z M52 47L75 16 69 29Z');
   paint('#00102947','M55 38L41 75 31 103 55 106Z M64 122L72 85 74 103Z');
   c.restore();
 }
 paint(dark,'M29 107L96 117 163 107 166 136H29Z');
 paint(trim,'M47 113L96 122 145 113 146 117 96 126 47 117Z');
 paint(dark,'M67 1L75 19Q96 37 117 19L125 1Z');
 paint(trim,'M65 4Q96 32 127 4L126 10Q96 39 66 10Z');
 paint(white,'M66 15Q96 40 126 15L126 18Q96 43 66 18Z');
 paint(dark,'M75 45H118L112 61H69Z');
 for(let j=0;j<3;j++){
   const x=80+j*11;paint(white,'M'+x+' 48h8l-5 10h-8Z');
 }
 c.restore();c.strokeStyle='#e1ffff80';c.lineWidth=1.8;c.stroke(shape);
}
