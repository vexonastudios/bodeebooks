import * as T from './vendor/three.module.min.js';
import {contactShadow,placeBikeShadow} from './race-art.js';
import {suitColors,riderHead} from './bmx-rider.js';
import {makeBike} from './bmx-model.js';
import {helmets,faces,skinTones,haircuts,hairTones,trait,setTrait,isGirl,setGirl,colors,parts,names,prints,kits,applyKit,tint,repaint,goals,styled,printOf,plateOf,setPrint,setPlate} from './garage.js';
import {finds} from './district.js';
import {bikes,raceBikes} from './bikes.js';
import {fabric,jerseySample} from './fabric.js';

const hex=c=>'#'+c.toString(16).padStart(6,'0');
let room,renderer;
export const dressing=()=>!!room?.open;
export const closeWorkshop=()=>room?.close();

// Use the gameplay rig. Only redraw when the model, angle or size changes.
function preview(stage){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,16);
 const keyLight=new T.DirectionalLight(0xffefd9,2.35),rim=new T.DirectionalLight(0xb5eaff,2.45);
 const fill=new T.HemisphereLight(0xf3fbff,0xffe5dc,1.68);
 keyLight.position.set(-4,5,4);rim.position.set(3,3,-4);
 scene.add(keyLight,rim,fill);
 renderer??=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.outputColorSpace=T.SRGBColorSpace;
 const shadow=contactShadow();
 placeBikeShadow(shadow,{x:0,y:0,z:0},-.03,0,0);
 scene.add(shadow);
 const canvas=renderer.domElement;stage.append(canvas);
 let bike,angle=-.65,zoom=true,frame=0,last,portrait=false,activeTab='Outfits';
 const centre=new T.Vector3(),samples=new Map();
 function sample(palette,expression=false){
   const {shell,helmet,jersey,trim,face,hair,hairTone,skinTone}=palette;
   const key=[expression,shell,helmet,jersey,trim,face,hair,hairTone,skinTone,palette.girl].join();
   if(samples.has(key)){
     const cached=samples.get(key);
     if(!cached.isConnected)return cached;
     const copy=cached.cloneNode();copy.getContext('2d').drawImage(cached,0,0);return copy;
   }
   const tile=document.createElement('canvas');
   tile.width=expression?116:216;tile.height=expression?92:152;
   const w=expression?.134:.272,h=w*tile.height/tile.width;
   const bust=new T.Scene(),lens=new T.OrthographicCamera(-w,w,h,-h,.1,4);
   bust.add(keyLight.clone(),rim.clone(),fill.clone());
   const model=riderHead(bust,{...palette,studio:true});
   if(expression){lens.position.set(-.08,-.05,1);lens.lookAt(0,-.05,0)}
   else{lens.position.set(-1.25,.29,.99);lens.lookAt(0,.009,0)}
   renderer.setSize(tile.width,tile.height,false);
   renderer.render(bust,lens);tile.getContext('2d').drawImage(canvas,0,0);
   model.dispose();
   if(samples.size>=18)samples.delete(samples.keys().next().value);
   samples.set(key,tile);
   draw();return tile;
 }
 function paint(){
   frame=0;
   const w=stage.clientWidth,h=stage.clientHeight;
   if(!bike||!w||!h)return;
   // Supersample the on-demand fitting room even on a 1× desktop screen.
   const scale=Math.min(2,960/Math.max(w,h));
   const width=Math.round(w*scale),height=Math.round(h*scale);
   if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
   const closeUp=Math.max(.207,.28*h/w);
   const size=zoom&&portrait?closeUp:zoom?Math.max(.63,.65*h/w):Math.max(1.02+bike.rise*.54,1.15*h/w);
   camera.left=-size*w/h;camera.right=-camera.left;
   camera.top=size;camera.bottom=-size;camera.updateProjectionMatrix();
   if(zoom&&portrait){
     bike.body.getObjectByName('helmet').getWorldPosition(centre);
     centre.y-=.009;
   }else centre.set(0,zoom?1.28+bike.rise:.87+bike.rise*.5,zoom?.12:0);
   camera.position.set(5*Math.sin(angle),zoom&&portrait?.18:1.24,-5*Math.cos(angle)).add(centre);
   camera.lookAt(centre);
   renderer.render(scene,camera);
 }
 function draw(){frame||=requestAnimationFrame(paint)}
 const resize=new ResizeObserver(draw);resize.observe(stage);
 canvas.onpointerdown=e=>{last=e.clientX;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId))return;
   angle+=(e.clientX-last)*.017;last=e.clientX;draw();
 };
 return {
   sample,
   showRider(){
     zoom=true;portrait=false;angle=1.07;draw();
   },
   focus(tab){
     const next=tab==='Helmets'||tab==='Face';
     if(next&&(tab!==activeTab||!portrait)){zoom=true;angle=tab==='Face'?Math.PI+.12:Math.PI+.69}
     if(!next&&portrait){zoom=true;angle=-.65}
     if(tab==='Bike'||tab==='Colors')zoom=false;
     if(tab==='Bike'&&tab!==activeTab)angle=1.16;
     if((tab==='Outfits'||tab==='Prints')&&tab!==activeTab)zoom=true;
     activeTab=tab;portrait=next;draw();return zoom;
   },
   set(palette){
     bike?.dispose();bike=makeBike(scene,{...palette,studio:true});
     bike.model({x:0,y:0,z:0,a:0,airSpin:0,roll:0,pitch:0,crank:1.2,wheel:0,steer:.06,speed:0,stand:.54});
     draw();
   },
   turn(by){angle+=by;draw()},
   zoom(){zoom=!zoom;draw();return zoom},
   dispose(){
     resize.disconnect();cancelAnimationFrame(frame);bike?.dispose();
     if(stage.contains(canvas)){canvas.onpointerdown=canvas.onpointermove=null;canvas.remove()}
     shadow.material.dispose();renderer.renderLists.dispose();
   }
 };
}
const template=`
 <div class="kitTop">
  <div><small>RÍO CYCLES &nbsp; / &nbsp; GARAGE</small><h2 id="kitTitle">Rider studio</h2></div>
  <button data-act="cancel" aria-label="Close without saving">✕</button>
 </div>
 <div class="kitGrid">
  <div class="kitLeft">
   <div class="kitStand">
    <div class="kitScene" aria-label="Drag to rotate your rider"></div>
    <strong class="kitNumber"></strong>
    <div class="kitCamera"><button data-act="left" aria-label="Rotate left">↶</button>
    <button data-act="zoom">Full bike</button><button data-act="right" aria-label="Rotate right">↷</button></div>
   </div>
   <div class="kitRank"><button data-act="passport">Passport</button><b id="level"></b><progress id="meter" aria-label="Progress to next color"></progress><span id="reward"></span></div>
  </div>
  <div class="kitRight">
   <div class="kitTabs" aria-label="Customize"></div>
   <div class="kitEdit"></div>
   <div class="kitTools"><button data-act="shuffle">Surprise me</button><button data-act="undo">Undo</button><button data-act="reset">Reset</button></div>
   <div class="kitStatus" aria-live="polite"></div>
  </div>
 </div>
 <div class="kitBottom"><div class="kitStorage"></div><button id="equip"></button></div>`;

export function workshop(book,base,current,save,managed,{racing=false,lobby=false,tab:startTab='Outfits'}={}){
 if(dressing())return;
 const el=room=document.createElement('dialog');
 el.className='kitRoom';el.setAttribute('aria-labelledby','kitTitle');
 el.innerHTML=template;document.body.append(el);
 const find=s=>el.querySelector(s),act=id=>find('[data-act="'+id+'"]');
 const edit=find('.kitEdit'),view=preview(find('.kitScene')),undo=[];
 const initial=book.favorites;
 const lineup=lobby?raceBikes:bikes;
 let bike=current,look=book.look,favorites=initial,tab='Outfits',part=2;
 const next=colors.find(c=>c[2]>book.xp);
 find('#level').textContent='Level '+(1+colors.filter(c=>c[2]&&c[2]<=book.xp).length)+' · '+book.xp+' XP';
 find('#meter').max=next?.[2]??350;find('#meter').value=book.xp;
 find('#reward').textContent=next?(next[2]-book.xp)+' XP to '+next[0]:'All colors unlocked';
 const storage=find('.kitStorage');
 function syncStatus(){
   const text=book.status||(!book.persistent?'This session only':managed?'Your family profile · This device':'Saved on this device');
   if(storage.textContent!==text)storage.textContent=text;
 }
 syncStatus();
 const refresh=managed?setInterval(syncStatus,600):null;
 find('#equip').textContent=racing?'Save outfit':lobby?'Save choices':'Save & ride';
 const status=message=>find('.kitStatus').textContent=message;
 function button(parent,label,selected,click){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.setAttribute('aria-pressed',selected);b.onclick=click;parent.append(b);
   return b;
 }
 function row(cls,heading){
   if(heading){const h=document.createElement('h3');h.textContent=heading;edit.append(h)}
   const div=document.createElement('div');div.className=cls;edit.append(div);return div;
 }
 function change(nextLook,message,nextBike=bike,refresh=true,designs=favorites){
   if(nextLook!==look||nextBike!==bike||designs!==favorites){
     undo.push({look,bike,favorites});if(undo.length>24)undo.shift();
     look=nextLook;bike=nextBike;favorites=designs;update(refresh);
   }
   status(message);
 }
 function tile(parent,name,n,base,trim,selected,fn){
   const b=button(parent,name,selected,fn),cv=document.createElement('canvas');
   if(tab==='Outfits')jerseySample(cv,n,hex(base),hex(trim));
   else{
     cv.width=192;cv.height=108;
     fabric(cv.getContext('2d'),n,hex(base),hex(trim),0,0,192,108);
   }
   b.prepend(cv);
 }
 function chooseTab(name,index){
   tab=name;part=index??(tab==='Bike'?0:2);
   act('zoom').textContent=view.focus(index==null?tab:'Helmets')?'Full bike':'Zoom in';
   act('passport').setAttribute('aria-pressed',tab==='Passport');
   drawEditor();status(tab==='Bike'&&!racing?lineup[bike].hint:'');edit.scrollTop=0;
   find('#kitTitle').textContent=tab==='Bike'&&!racing?(lobby?'Race + Free Ride':'Choose bike'):'Rider studio';
 }
 function drawEditor(){
   const focus=edit.contains(document.activeElement)?[...edit.querySelectorAll('button')].indexOf(document.activeElement):-1;
   edit.replaceChildren();
   const palette=styled(base(bike),look);
   Object.assign(palette,suitColors(palette));
   for(const b of find('.kitTabs').children)b.setAttribute('aria-pressed',b.textContent===tab);
   if(tab==='Outfits'||tab==='Face'){
     const choose=row('kitFeatures kitRider');
     const label=document.createElement('strong');label.textContent='Rider';choose.append(label);
     for(const girl of [false,true])button(choose,girl?'Girl':'Boy',isGirl(look)===girl,()=>{
       view.showRider();act('zoom').textContent='Full bike';
       change(setGirl(look,girl),girl?'Ponytail · Choose a hair color in Face':'Boy rider');
     });
   }
   if(tab==='Outfits'){
     const list=row('kitCards kitTeams','Team kits');
     for(const kit of kits){
       const [name,n,j,,accent]=kit;
       tile(list,name,n,colors[j][1],colors[accent][1],applyKit(look,kit)===look,()=>change(applyKit(look,kit),name+' · Mix it up in Colors'));
     }
     const plate=row('kitPlate','Race number');
     const number=document.createElement('input');number.type='text';number.inputMode='numeric';number.maxLength=2;
     number.placeholder=base(bike).number||'07';number.setAttribute('aria-label','Race number');
     number.value=plateOf(look)||'';
     const adjust=d=>change(setPlate(look,((plateOf(look)||Number(base(bike).number)||7)+d+98)%99+1),'Race number changed');
     button(plate,'−',false,()=>adjust(-1)).setAttribute('aria-label','Previous number');
     plate.append(number);
     button(plate,'+',false,()=>adjust(1)).setAttribute('aria-label','Next number');
     const team=button(plate,'Team number',!plateOf(look),()=>change(setPlate(look,0),'Original number'));
     number.oninput=()=>{
       number.value=number.value.replace(/\D/g,'').slice(0,2);
       change(setPlate(look,Number(number.value)),'Race number · 01–99',bike,false);
       team.setAttribute('aria-pressed',!plateOf(look));
     };
   }else if(tab==='Prints'){
     const list=row('kitCards','Jersey & sleeve print');
     prints.forEach((name,n)=>tile(list,name,n,palette.jersey,palette.trim,printOf(look)===n,()=>change(setPrint(look,n),name+' · Choose the accent in Colors')));
   }else if(tab==='Locker'){
     const list=row('kitLocker','My designs');
     favorites.forEach((saved,i)=>{
       const line=document.createElement('div'),label='Kit '+(i+1);
       list.append(line);
       if(saved==null){
         const slot=document.createElement('span');slot.textContent=label+' · Empty';line.append(slot);
       }else{
         const kit=styled(base(bike),saved);
         tile(line,label+' · #'+kit.number,printOf(saved),kit.jersey,suitColors(kit).trim,look===saved,
           ()=>change(saved,label+' selected'));
         const icon=view.sample(kit);icon.className='kitIcon';
         line.firstChild.prepend(icon);
       }
       const keep=button(line,saved==null?'Keep current':saved===look?'In use':'Replace',false,()=>{
         const copy=favorites.slice();copy[i]=look;
         change(look,label+' updated · Save below to keep it',bike,true,copy);
       });
       keep.setAttribute('aria-label',keep.textContent+' · '+label);keep.disabled=saved===look;
     });
     const hint=document.createElement('p');
     hint.textContent='Tap a kit to try it on. Use Keep current or Replace, then save below. Undo brings your last design back.';
     list.append(hint);
   }else if(tab==='Helmets'){
     const grid=row('kitHelmets','Choose a helmet');
     helmets.forEach((name,i)=>{
       const b=button(grid,name,trait(look,'shell')===i,()=>change(setTrait(look,'shell',i),
         i?name+' · Try the Face tab':name+' · Face hidden behind goggles'));
       b.prepend(view.sample({...palette,shell:i}));
     });
     const paint=row('kitPaint');
     for(const i of [3,4]){
       const b=button(paint,i===3?'Helmet color':'Accent color',false,()=>{
         chooseTab('Colors',i);
       });
       const chip=document.createElement('i');chip.style.background=hex(palette[parts[i]]);b.prepend(chip);
     }
   }else if(tab==='Face'){
     if(!palette.shell){
       const message=row('kitCovered');
       message.textContent=palette.girl?'Choose a face or skin tone to switch to Park Star.':'Choosing a feature switches Full face to Park Star so you can see it.';
       button(message,'Choose helmet',false,()=>chooseTab('Helmets'));
     }
     const options=(label,key,items,swatches=false)=>{
       const group=row(swatches?'kitColors':'kitFeatures',label);
       const current=trait(look,key);
       items.forEach((item,i)=>{
         const name=swatches?item[0]:item;
         const b=button(group,swatches?'':name,current===i,()=>{
           const next=setTrait(look,key,i);
           const pony=palette.girl&&key.startsWith('hair');
           const keep=palette.shell||pony;
           if(pony){view.showRider();act('zoom').textContent='Full bike'}
           else act('zoom').textContent=view.focus('Face')?'Full bike':'Zoom in';
           change(keep?next:setTrait(next,'shell',1),keep?name:'Park Star fitted to show your face');
         });
         b.setAttribute('aria-label',label+' · '+name);b.title=name;
         if(key==='face')b.prepend(view.sample({...palette,shell:palette.shell||1,face:i},true));
         if(swatches)b.style.backgroundColor=hex(item[1]);
       });
     };
     options('Face','face',faces);
     options('Skin tone','skinTone',skinTones,true);
     options('Hair','hair',haircuts);
     options('Hair color','hairTone',hairTones,true);
   }else if(tab==='Passport'){
     const list=row('kitBadges','Rider passport · +25 XP each');
     if(managed){
       for(const [id,n] of Object.entries(book.snapshot().records)){
         const b=document.createElement('div');
         const score=id==='street'||id==='jam';
         const name=id==='street'?'Street Ride':id==='jam'?'Trick Jam':goals[id].slice(7);
         b.textContent=name+' best · '+(score?n.toLocaleString()+' pts':(n/1000).toFixed(2)+' s');
         b.className='earned';list.append(b);
       }
     }
     for(const [id,name] of [...Object.entries(goals),...finds.map((f,i)=>['star'+i,f.name])]){
       const b=document.createElement('div'),done=book.has(id);
       b.textContent=(done?'✓  ':'○  ')+name;b.classList.toggle('earned',done);list.append(b);
     }
   }else{
     if(tab==='Bike'&&!racing){
       const stats=row('kitStats');
       for(const [label,key] of [['Speed','max'],['Start','drive'],['Turn','agility'],['Coast','drag'],['Brake','brakes'],['Hop','hop']]){
         const values=lineup.map(spec=>spec[key]),min=Math.min(...values),max=Math.max(...values);
         const rating=(values[bike]-min)/(max-min);
         const points=1+Math.round(4*(key==='drag'?1-rating:rating));
         const stat=document.createElement('span'),meter=document.createElement('i');
         stat.textContent=label;stat.setAttribute('role','img');
         stat.setAttribute('aria-label',label+' '+points+' out of 5');
         meter.style.setProperty('--rating',points*20+'%');
         stat.append(meter);stats.append(stat);
       }
       const frames=row('kitParts kitFrames');
       frames.setAttribute('role','group');frames.setAttribute('aria-label','Bike model');
       lineup.forEach((spec,i)=>{
         const b=button(frames,spec.name,i===bike,()=>change(look,spec.hint,i));
         b.style.setProperty('--paint',hex(spec.bike));b.title=spec.hint;
       });
     }
     const models=tab==='Bike'&&!racing;
     const choices=row('kitParts',models?'':tab==='Bike'?'Bike paint':'Gear colors');
     for(const i of tab==='Bike'?[0,1]:[2,4,3,5,6,7]){
       const b=button(choices,names[i],i===part,()=>{part=i;
         act('zoom').textContent=view.focus(i===3?'Helmets':tab)?'Full bike':'Zoom in';
         drawEditor();status('Choose a color for '+names[i].toLowerCase());
       });
       const chip=document.createElement('i');chip.style.background=hex(palette[parts[i]]??({gloves:0x141f26,shoes:0x101a29,rim:0x394454}[parts[i]]));
       b.prepend(chip);
     }
     const paint=colors[tint(look,part)][0];
     if(models){
       const finish=document.createElement('span');finish.textContent=paint;
       choices.append(finish);
     }
     const list=row('kitColors',models?'':names[part]+' · '+paint);
     for(const n of [0,1,2,3,8,9,10,11,12,13,14,15,4,5,6,7]){
       const [name,col,xp]=colors[n],locked=xp>book.xp;
       const label=names[part]+' · '+name+(locked?' · '+xp+' XP':'');
       const b=button(list,locked?'◆':n?'':'↺',n===tint(look,part),()=>{
         if(locked)status(name+' unlocks at '+xp+' XP');
         else change(repaint(look,part,n),label);
       });
       b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-disabled',locked);
       b.style.backgroundColor=n?hex(col):'#294952';
     }
   }
   if(focus>=0)edit.querySelectorAll('button')[focus]?.focus({preventScroll:true});
 }
 function update(refresh=true){
   const palette=styled(base(bike),look);
   view.set(palette);find('.kitNumber').textContent='#'+(palette.number||'07');
   act('undo').disabled=!undo.length;if(refresh)drawEditor();
 }
 for(const name of ['Outfits','Prints','Colors','Helmets','Face','Bike','Locker']){
   button(find('.kitTabs'),name,tab===name,()=>chooseTab(name));
 }
 act('passport').onclick=()=>chooseTab('Passport');
 act('shuffle').onclick=()=>{
   const available=colors.map((c,i)=>i).filter(i=>i&&colors[i][2]<=book.xp);
   const random=list=>list[Math.floor(Math.random()*list.length)];
   const primary=random(available),accent=random(available.filter(n=>n!==primary));
   change(applyKit(look,['',random([1,2,3,4,5,6,7]),primary,accent,accent,random([8,9,14,13]),accent,random([primary,9,8])]),'New combination · Undo to go back');
 };
 act('undo').onclick=()=>{if(undo.length){({bike,look,favorites}=undo.pop());update();status('Undone')}};
 act('reset').onclick=()=>change(0,'Original outfit, number and helmet',current);
 act('left').onclick=()=>view.turn(-Math.PI/4);act('right').onclick=()=>view.turn(Math.PI/4);
 act('zoom').onclick=()=>act('zoom').textContent=view.zoom()?'Full bike':'Zoom in';
 act('cancel').onclick=()=>el.close();
 find('#equip').onclick=()=>{save(bike,look,favorites===initial?undefined:favorites);el.close()};
 el.onclose=()=>{clearInterval(refresh);view.dispose();el.remove();if(room===el)room=null};
 el.showModal();update(false);chooseTab(startTab);
 if(startTab==='Outfits')status('Drag to turn your rider');
}
