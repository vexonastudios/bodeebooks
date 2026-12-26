import {colors,parts,names,tint,repaint,goals,styled} from './garage.js';
import {bikes,finds} from './district.js';
const $=id=>document.getElementById(id),hex=c=>'#'+c.toString(16).padStart(6,'0');
export function workshop(book,base,current,save,managed){
 let bike=current,look=book.look;
 const frames=$('frames'),swatches=$('tints'),badgeList=$('badges'),buttons=[];
 frames.replaceChildren();swatches.replaceChildren();badgeList.replaceChildren();
 const next=colors.find(c=>c[2]>book.xp);
 const rank=1+colors.filter(c=>c[2]&&c[2]<=book.xp).length;
 $('level').textContent='Level '+rank+'   /   '+book.xp+' XP';
 $('meter').max=next?.[2]??350;$('meter').value=book.xp;
 $('reward').textContent=next?(next[2]-book.xp)+' XP to unlock '+next[0]:'All colors unlocked!';
 $('savedWhere').textContent=!book.persistent?'Storage unavailable. This ride only.':managed?'Saved for your family profile on this device.':'Saved in this browser on this device.';
 const preview=document.querySelector('.showroom svg');
 function render(){
   const palette=styled(base(bike),look);
   parts.forEach(key=>preview.style.setProperty('--'+key,hex(palette[key]??0xaebec0)));
   buttons.forEach(({b,i,n})=>b.setAttribute('aria-pressed',tint(look,i)===n));
   Array.from(frames.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===bike));
 }
 bikes.forEach((spec,i)=>{
   const b=document.createElement('button');b.textContent=spec.name;
   b.onclick=()=>{bike=i;render();$('paintName').textContent=['All-round handling','Quick starts · wide turns','Extra airtime · tight turns'][i]};
   frames.append(b);
 });
 $('paintName').textContent='Choose a color for each part';
 parts.forEach((key,i)=>{
   const row=document.createElement('div');swatches.append(names[i],row);
   colors.forEach(([name,c,xp],n)=>{
     const b=document.createElement('button'),locked=xp>book.xp;
     b.title=names[i]+' · '+name+(locked?' · '+xp+' XP':'');
     b.setAttribute('aria-label',b.title);
     b.setAttribute('aria-disabled',locked);
     b.style.setProperty('--swatch',n?hex(c):'#edf6ef');
     b.textContent=locked?'◆':n?'':'↺';
     b.onclick=()=>{
       $('paintName').textContent=locked?name+' unlocks at '+xp+' XP':names[i]+' · '+name;
       if(!locked){look=repaint(look,i,n);render()}
     };
     buttons.push({b,i,n});row.append(b);
   });
 });
 for(const [id,name] of [...Object.entries(goals),...finds.map((f,i)=>['star'+i,f.name])]){
   const b=document.createElement('div'),done=book.has(id);
   b.textContent=(done?'✓  ':'○  ')+name;b.classList.toggle('earned',done);badgeList.append(b);
 }
 $('equip').onclick=()=>save(bike,look);
 render();
}
