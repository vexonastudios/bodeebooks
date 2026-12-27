// Original action pictograms on a 32 × 24 grid. The existing button keeps
// its label, shortcut, pressed state and all pointer capture.
const line=d=>'<path d="'+d+'"/>';
const head=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="2.4" fill="currentColor" stroke="none"/>';
const wheels='<circle cx="6" cy="18" r="4.2"/><circle cx="26" cy="18" r="4.2"/>';
const bike=wheels+line('M6 18l6-7 4 7H6m10 0 7-7 3 7m-3-7-1-3h-3M10 11h4');
const rider=head(17,4)+line('M16 7l-4 5 6 1-2 5m0-11 3 3 4-1');
const flip=right=>'<g transform="translate(0 2) scale(1 .92)">'+
  '<g transform="rotate('+(right?27:-27)+' 16 15) translate(5 6) scale(.68)">'+bike+rider+'</g></g>'+
  '<g stroke="currentColor" stroke-width="2.6"'+(right?'':' transform="translate(32 0) scale(-1 1)"')+'>'+
  line('M4 11C8 0 23 0 28 10m-6-1 6 2 1-6')+'</g>';
const drawings={
 left:line('M28 12H5m9-9-9 9 9 9'),
 right:line('M4 12h23m-9-9 9 9-9 9'),
 brake:line('M11 2h10l6 6v8l-6 6H11l-6-6V8Z')+
   '<path fill="currentColor" stroke="none" d="M10 10h12v4H10Z"/>',
 go:line('M6 4h6l2 6 9 2q3 1 3 4H6l-1-4Zm0 12h20M9 20h11m-6 0 6 3')+
   line('M22 2v6m-3-3 3 3 3-3'),
 jump:wheels+line('M6 18l6-5h9l5 5M16 17V2m-5 5 5-5 5 5'),
 spinR:line('M24 7C14 3 2 7 2 13s12 9 22 5c8-3 7-9 1-11m-5 4 5-4-2-5M16 10v6'),
 stand:bike+head(16,3)+line('M15 6l-3 4 4 3v5m-1-12 4 3 3-1M5 10V2m-3 3 3-3 3 3'),
 wheelie:'<g transform="translate(0 2) rotate(-30 7 18)">'+bike+rider+'</g>'+line('M24 22h6m-3 0v-9m-3 3 3-3 3 3'),
 back:flip(false),
 front:flip(true),
 bars:line('M2 7h6l3 5h10l3-5h6M16 12v6M9 4q7-4 14 0M4 15c2 9 22 9 24 0m-5 2 5-3 1 5'),
 hands:head(16,5)+line('M3 3l7 7 6-1 6 1 7-7M16 9v12M7 14h4l2 3h6l2-3h4M11 22l2-5m8 5-2-5'),
 whip:line('M6 9l8 5 9-2 3 5m-3-5-1-6h-4M3 16q5 8 15 4m-3-3 4 3-3 3')+
   '<circle cx="6" cy="9" r="4"/><circle cx="26" cy="17" r="4"/>',
 superman:bike+head(21,4)+line('M20 8 14 5 3 3m11 2L4 8m11-3 7 4'),
 feet:head(16,4)+line('M16 8v5M6 17l10-4 10 4M2 14l3 3m25-3-3 3M10 9h12M16 14v8m-3 0h6'),
 table:head(17,4)+line('M15 7l-4 4 6 4m-2-8 6 2 2 5M6 16l9-4 10 4-10 2Z')+
   '<ellipse cx="6" cy="16" rx="5" ry="2.5"/><ellipse cx="26" cy="16" rx="5" ry="2.5"/>'
};

// The camera, family, bell and park labels are replaced during a ride.
// A mask on the button survives textContent changes and takes no taps.
const tools={
 atlas:line('M3 5l9-3 8 3 9-3v17l-9 3-8-3-9 3Zm9-3v17m8-14v17'),
 bell:line('M5 17h22l-3-4v-3a8 8 0 0 0-16 0v3ZM13 20q3 4 6 0M16 2V1'),
 more:line('M5 5h22M5 12h22M5 19h22'),
 view:line('M3 7h6l3-4h8l3 4h6v14H3Z')+'<circle cx="16" cy="13" r="4.5"/>',
 pause:line('M11 4v16M21 4v16'),
 parkMenu:line('M9 2h14v5q0 8-7 8T9 7ZM9 5H4q0 7 6 7m13-7h5q0 7-6 7m-6 3v6m-5 0h10'),
 retryLine:line('M6 4v7h7M6 11a10 10 0 1 1 2 8'),
 leavePocket:line('M3 20q12 0 16-15m-5 2 6-5 4 7M24 20h5'),
 crewButton:head(16,6)+head(6,10)+head(26,10)+line('M9 21v-3a7 7 0 0 1 14 0v3M2 21v-2q0-4 4-4m20 0q4 0 4 4v2'),
 moreAir:line('M5 3h8v7H5Zm14 0h8v7h-8ZM5 15h8v7H5Zm14 0h8v7h-8Z')
};
export function addMenuIcons(root){
 for(const [id,art] of Object.entries(tools)){
   const button=root.querySelector('#'+id);
   if(!button)continue;
   const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 24" fill="none" stroke="black" stroke-width="'+
     (id==='pause'?5:2.6)+'" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>';
   button.style.setProperty('--tool-icon','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
   button.classList.add('rideTool');
 }
}

export function addTouchIcons(root){
 for(const button of root.querySelectorAll('[data-key],[data-stunt]')){
   const name=button.dataset.key||button.dataset.stunt;
   if(!drawings[name]||button.querySelector('.rideIcon'))continue;
   button.insertAdjacentHTML('afterbegin','<svg class="rideIcon" aria-hidden="true" focusable="false" viewBox="0 0 32 24" width="32" height="24" fill="none" stroke="currentColor" stroke-width="'+
     (name==='left'||name==='right'?3.6:2)+'" stroke-linecap="round" stroke-linejoin="round">'+drawings[name]+'</svg>');
 }
}
