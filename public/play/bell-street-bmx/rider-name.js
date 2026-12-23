// The host and local modes use the same rules. A nickname identifies a
// rider in a room. Best times and ghosts still belong to this browser.
export const fieldName=v=>typeof v==='string'?v.trim().replace(/ +/g,' ').normalize('NFC'):'';
export function nickname(value){
 const name=fieldName(value);
 return name.length>=1&&name.length<=18&&/^[\p{L}\p{M}\p{N} _'-]+$/u.test(name)?name:null;
}

const key=slot=>slot===2?'curbline-second-racer-name':'curbline-racer-name';
export function savedName(slot=1){
 try{return nickname(sessionStorage.getItem(key(slot)))||''}catch{return ''}
}
export function rememberName(value,slot=1){
 const name=nickname(value)||'';
 try{
   if(name)sessionStorage.setItem(key(slot),name);
   else sessionStorage.removeItem(key(slot));
 }catch{}
 return name;
}
export function bindName(input,slot=1){
 input.value=savedName(slot);
 function update(){
   const name=nickname(input.value);
   const invalid=fieldName(input.value)&&!name;
   input.setCustomValidity(invalid?'Use up to 18 letters, numbers, spaces, apostrophes, dashes or underscores.':'');
   rememberName(name,slot);
 }
 input.addEventListener('input',update);
 input.addEventListener('change',()=>{
   if(input.reportValidity())input.value=fieldName(input.value);
 });
 // A restored page can contain an old nickname after visiting a lobby.
 addEventListener('pageshow',e=>{if(e.persisted){input.value=savedName(slot);input.setCustomValidity('')}});
 return ()=>nickname(input.value)||'';
}
