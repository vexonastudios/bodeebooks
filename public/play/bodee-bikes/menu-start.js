// The menu can paint before the rider mesh finishes loading. Keep the most
// recent choice until the current page's module has installed its handlers.
export function holdMenu(menu, loading) {
 let pending;
 function choose(event) {
   const button=event.target.closest('.rideChoices button,#intro .garageBar button,#soloKit,#aKit,#bKit');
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

// Render navigation with the page, before the much larger 3D scene is ready.
// Keep every icon decorative so the text is also the accessible button name.
const icons={
 helmet:'<path fill="currentColor" stroke="none" d="M3 17C3 8 8 4 15 4c5 0 9 2 11 6l5 1-1 3-13-1-3 4 6 2 6-2 3 6-6 4L6 23Z"/><path stroke="var(--tile)" d="m7 14 4-5m1 4 4-5m1 14 6 2"/>',
 bike:'<circle cx="7" cy="21" r="5.5"/><circle cx="25" cy="21" r="5.5"/><path d="m7 21 6-10 4 10H7m5-8 10-1-5 9m8 0-5-15h-4M9 10h6"/>',
 downhill:'<path d="m2 25 10-18 6 11 4-6 8 13H2Zm6-10 4 2 3-3m6-6h8M26 5l3 3-3 3"/>',
 cup:'<path d="M8 5h16v6c0 13-16 13-16 0Zm8 16v6m-6 0h12M8 8H3v2q0 6 6 6m15-8h5v2q0 6-6 6"/><path fill="currentColor" stroke="none" d="m16 7 1.4 3 3.4.5-2.4 2.3.6 3.4-3-1.6-3 1.6.6-3.4-2.4-2.3 3.4-.5Z"/>',
 route:'<path d="M4 26h14c7 0 7-7 0-7h-6c-7 0-7-8 0-8h2m14-2c0 4-5 9-5 9s-5-5-5-9a5 5 0 1 1 10 0Z"/><circle cx="23" cy="9" r="1"/>',
 flag:'<path d="M6 28V5h20v14H6"/><path fill="currentColor" stroke="none" d="M6 5h7v7H6zm7 7h6v7h-6zm6-7h7v7h-7z"/>',
 city:'<path d="M2 26h28M4 26V12h8m0 14V5h10v21m0-11h6v11M8 17v3m8-10h2m-2 5h2m-2 5h2"/>',
 ramp:'<path d="M3 26h18V13Q15 25 3 26Zm3-10q9-1 15-12m-6 0h6v6m4 8h4v8h-4"/>',
 river:'<path d="M3 13Q16 1 29 13M3 17Q16 5 29 17M6 12v5m20-5v5M3 21q3 3 6 0t7 0 7 0 6 0M3 26q3 3 6 0t7 0 7 0 6 0"/>',
 roof:'<path d="M3 27V16h9v11m8 0V13h9v14M5 10q8-9 18-3m-2-4 3 5-6 1M7 21h1m16-3h1m-1 5h1"/>',
 family:'<circle cx="11" cy="11" r="5"/><circle cx="23" cy="12" r="4"/><path d="M2 26a9 9 0 0 1 18 0Zm19-7q8-1 9 7h-6"/>',
 split:'<rect x="3" y="6" width="26" height="18" rx="3"/><path d="M16 6v18M12 28h8M8 15h3m-1.5-1.5v3m12-1.5h.2m3.3-2h.2"/>'
};
export function addChoiceIcons(root){
 for(const button of root.querySelectorAll('[data-icon]')){
   const art=icons[button.dataset.icon];
   if(!art||button.querySelector('.choiceIcon'))continue;
   button.insertAdjacentHTML('afterbegin','<svg class="choiceIcon" aria-hidden="true" focusable="false" viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>');
 }
}

if(typeof document!=='undefined'){
 addChoiceIcons(document);
 const entry=document.querySelector('script[data-entry]')?.dataset.entry;
 // import() reuses the exact same module, including its asynchronous load.
 if(entry)holdMenu(document,import('./'+entry));
}
