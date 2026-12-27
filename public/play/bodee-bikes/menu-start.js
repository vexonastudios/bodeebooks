// The menu can paint before the rider mesh finishes loading. Keep the most
// recent choice until the current page's module has installed its handlers.
export function holdMenu(menu, loading) {
 let pending;
 function choose(event) {
   const button=event.target.closest('.rideChoices button,#soloKit,#aKit,#bKit');
   if(!button||button.disabled)return;
   event.preventDefault();
   event.stopImmediatePropagation();
   pending?.removeAttribute('aria-busy');
   pending=button;
   pending.setAttribute('aria-busy','true');
 }
 const options={capture:true};
 menu.addEventListener('click',choose,options);
 return loading.then(()=>{
   menu.removeEventListener('click',choose,options);
   pending?.removeAttribute('aria-busy');
   if(pending?.getClientRects().length&&!pending.disabled)pending.click();
 },()=>{
   menu.removeEventListener('click',choose,options);
   pending?.removeAttribute('aria-busy');
   const notice=menu.createElement('p');
   notice.setAttribute('role','alert');
   notice.className='kitLoadError';
   notice.textContent='Couldn’t load your bike. Refresh to try again.';
   menu.body.append(notice);
 });
}

if(typeof document!=='undefined'){
 const entry=document.querySelector('script[data-entry]')?.dataset.entry;
 // import() reuses the exact same module, including its asynchronous load.
 if(entry)holdMenu(document,import('./'+entry));
}
