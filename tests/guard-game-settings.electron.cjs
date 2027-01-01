'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Isolated Electron browser fixture. */
// The served parent assets and all parent styles, using fictional children only.
const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
if(app.isPackaged)throw Error('Development fixture only');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'bg-parent-game-settings-')));
app.disableHardwareAcceleration();
const site=path.resolve(__dirname,'..');
const head=require('../app/guard/dashboard/generated/workspace.json').html.split('</head>')[0].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const featured = '<template id="family-browser-games"><section class="family-browser-games"><p class="cloud-note"></p><div class="family-browser-list">'+
 ['bodee-bikes','family-paintball-showdown','tank-battle'].map(key=>`<article data-game-key="${key}"><a href="/play/${key}"><img alt=""><span><strong>${key}</strong><small></small></span></a></article>`).join('')+'</div></section></template>';
const html=head+'<link rel="stylesheet" href="/guard-admin/parent-mobile.css"><link rel="stylesheet" href="/guard-admin/cloud-mobile.css"><link rel="stylesheet" href="/guard-admin/cloud-games.css"></head><body>'+featured+'<main style="width:100%;padding:12px"><section id="games"></section></main><script src="/guard-admin/lucide.min.js"></script><script type="module" src="/fixture.js"></script></body></html>';
const script=`import {setupCloudGames} from '/guard-admin/cloud-games-ui.js';
window.fixtureRoom={date:'2026-10-30',timeZone:'America/Chicago',matches:[],children:['Alex','Emma','Noah','Ava','Ben','Mia','Sam','Zoe'].map((name,i)=>({id:'child-'+i,name,revision:0,settings:{enabled:true,dailyMinutes:60,requireSchool:true,start:'13:00',end:'18:00',days:[4,5,6],unlockDate:null},access:{allowed:false,remainingSeconds:3600,reason:'Finish schoolwork'}}))};
const tablet=location.search==='?tablet';
Object.defineProperty(navigator,'userAgentData',{value:{platform:tablet?'Chrome OS':'Windows'}});
Object.defineProperty(navigator,'userAgent',{value:tablet?'CrOS':'Windows NT'});
window.termsCalls=[];
window.fixtureRoom.licenseDigests={'family-paintball-showdown':'a'.repeat(64),'tank-battle':'b'.repeat(64)};
window.calls=[];window.unlockCalls=[];window.holdUnlock=false;window.failUnlock=false;window.holdRoom=false;
window.games=setupCloudGames({root:document.getElementById('games'),parent:true,request:async(kind,input)=>{
 if(kind==='license'){
  window.termsCalls.push(input);
  if(input.operation==='review-all')return {agreements:Object.entries(window.fixtureRoom.licenseDigests).map(([gameKey,digest])=>({gameKey,digest,terms:'Sample terms. '.repeat(200)}))};
  if(input.operation==='accept-all'){
    if(window.failBatch){window.failBatch=false;throw Error('Interrupted');}
    for(const {gameKey,digest,studentIds} of input.approvals)for(const c of window.fixtureRoom.children)if(studentIds.includes(c.id))c.acceptedGameTerms={...c.acceptedGameTerms,[gameKey]:digest};
    return {saved:true};
  }
  if(input.operation==='review')return {gameKey:input.gameKey,terms:'Example Windows agreement. '.repeat(300),digest:window.fixtureRoom.licenseDigests[input.gameKey]};
  if(window.failTerms){window.failTerms=false;throw Error('Interrupted. Retry.');}
  for(const c of window.fixtureRoom.children) if(input.studentIds.includes(c.id)) c.acceptedGameTerms={[input.gameKey]:input.digest};
  return {saved:true};
 }
 if(kind==='unlock'){
  window.unlockCalls.push(input);
  if(window.holdUnlock){window.holdUnlock=false;await new Promise(r=>window.releaseUnlock=r);}
  if(window.failUnlock){window.failUnlock=false;throw Error('Synthetic interrupted unlock. Try again.');}
  const c=window.fixtureRoom.children.find(c=>c.id===input.studentId);c.access.quickUnlocked=input.unlocked;
  c.access.allowed=input.unlocked&&c.id!=='child-1';c.access.reason=c.id==='child-1'?'Finish Tidy desk to continue':c.access.allowed?'':'Finish schoolwork';
  return {quickUnlock:{date:window.fixtureRoom.date,subjectIds:input.unlocked?['games']:[]},gameUnlock:{...input,date:window.fixtureRoom.date}};
 }
 if(kind==='settings'){window.calls.push(input);const c=window.fixtureRoom.children.find(c=>c.id===input.studentId);c.settings=input.settings;c.revision++;
  if(input.windowsApproval)c.acceptedGameTerms={...c.acceptedGameTerms,...input.windowsApproval.digests};
  return{saved:true,revision:c.revision,approvalSaved:!!input.windowsApproval};}
 const value=structuredClone(window.fixtureRoom);
 if(kind==='room'&&window.holdRoom){window.holdRoom=false;await new Promise(r=>window.releaseRoom=r);}
 return value;
}});window.games.setActive(true);`;

const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://fixture');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html');res.end(html);return;}
 if(url.pathname==='/fixture.js'){res.setHeader('Content-Type','text/javascript');res.end(script);return;}
 if(!/^\/guard-admin\/[a-zA-Z0-9._/-]+$/.test(url.pathname)||url.pathname.includes('..')){res.writeHead(404);res.end();return;}
 const file=path.join(site,'public',url.pathname);if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(file));
});
let win;
(async()=>{
 await app.whenReady();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 session.defaultSession.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith(origin+'/')&&!details.url.startsWith('data:')}));
 win=new BrowserWindow({show:false,width:390,height:844,webPreferences:{contextIsolation:true,nodeIntegration:false}});
 const evaluate=s=>win.webContents.executeJavaScript(s);
 const wait=async s=>{for(let i=0;i<160;i++){if(await evaluate(s))return;await new Promise(r=>setTimeout(r,40));}throw Error('Timed out: '+s);};
 await win.loadURL(origin);await wait('!!document.querySelector(".cloud-game-settings-all")');
 assert.equal(await evaluate('document.querySelectorAll(".family-browser-list article").length'),3);
 assert.equal(await evaluate('document.querySelectorAll(".family-browser-list a[href*=play]").length'),1);
 assert.equal(await evaluate('document.querySelectorAll(".family-browser-list .game-windows-download").length'),2);
 assert.equal(await evaluate('document.querySelectorAll(".cloud-game-gallery [aria-label*=Paintball],.cloud-game-gallery [aria-label*=Tank]").length'),0);
 const unlock=id=>'document.querySelector('+JSON.stringify('[data-student-id="'+id+'"] .cloud-game-quick-unlock')+')';
 const feedback=id=>'document.querySelector('+JSON.stringify('[data-student-id="'+id+'"] .cloud-game-unlock-status')+')';
 await evaluate('window.holdRoom=true;void window.games.refresh()');await wait('!!window.releaseRoom');
 await evaluate('window.holdUnlock=true;'+unlock('child-0')+'.click();'+unlock('child-0')+'.click()');await wait('!!window.releaseUnlock');
 assert.equal(await evaluate('window.unlockCalls.length'),1,'double tap is suppressed');
 assert.equal(await evaluate(unlock('child-1')+'.disabled'),false,'sibling stays available');
 await evaluate(unlock('child-1')+'.click()');await wait(feedback('child-1')+'.textContent.includes("Unlocked today")');
 await evaluate('window.releaseUnlock();window.releaseRoom()');
 await wait(unlock('child-0')+'.textContent.includes("Restore")&&'+unlock('child-1')+'.textContent.includes("Restore")');
 await wait('document.querySelector("[data-student-id=child-0] .cloud-game-badge").textContent==="Available"');
 assert.equal(await evaluate('document.querySelector("[data-student-id=child-1] .cloud-game-badge").textContent'),'Locked','chores remain visible after saved override');
 assert.match(await evaluate(unlock('child-2')+'.textContent'),/Unlock today/,'other children unchanged');
 await evaluate('window.failUnlock=true;'+unlock('child-0')+'.click()');await wait(feedback('child-0')+'.textContent.includes("Try again")');
 assert.match(await evaluate(unlock('child-0')+'.textContent'),/Restore/,'failed write does not pretend to restore');
 await evaluate(unlock('child-0')+'.click()');await wait(unlock('child-0')+'.textContent.includes("Unlock today")');
 assert.equal(await evaluate('window.fixtureRoom.children[0].settings.dailyMinutes'),60,'temporary unlock leaves permanent settings alone');
 for(const width of [320,390,1200]){
  win.setContentSize(width,844);await wait('innerWidth==='+width);
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'game cards fit '+width);
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".cloud-game-quick-unlock")).every(b=>b.getBoundingClientRect().height>=44&&b.scrollWidth<=b.clientWidth+1)'),true,'unlock buttons fit '+width);
 }
 win.setContentSize(390,844);await wait('innerWidth===390');
 fs.mkdirSync(path.join(site,'out/game-settings'),{recursive:true});
 fs.writeFileSync(path.join(site,'out/game-settings/quick-unlock-mobile.png'),(await win.webContents.capturePage()).toPNG());
 // A new day must clear the old success text and restore the action label.
 await evaluate('window.fixtureRoom.date="2026-10-31";window.fixtureRoom.children.forEach(c=>{c.access.quickUnlocked=false;c.access.allowed=false});void window.games.refresh()');
 await wait(unlock('child-1')+'.textContent.includes("Unlock today")');
 assert.equal(await evaluate(feedback('child-1')+'.textContent.includes("Unlocked today")'),false,'expired success text is cleared');
 await evaluate('document.querySelector(".cloud-game-settings-all").click()');
 await wait('document.querySelector("dialog [type=submit]")?.textContent==="Save & approve" && !document.querySelector("dialog [type=submit]").disabled');
 assert.equal(await evaluate('document.querySelectorAll("dialog .game-terms-details").length'),2);
 await evaluate('document.querySelector("dialog [name=enabled]").click()');
 assert.equal(await evaluate('document.querySelector(".game-terms-notice").hidden'),true);
 await evaluate('document.querySelector("dialog [name=enabled]").click()');
 for(const [w,h] of [[390,844],[320,568],[390,440],[1200,800]]){
  win.setContentSize(w,h);await wait('innerWidth==='+w+'&&innerHeight==='+h);
  assert.equal(await evaluate('(()=>{const b=document.querySelector("dialog button[type=submit]").getBoundingClientRect();return b.width>=44&&b.height>=44&&b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth})()'),true,'Save visible in parent styles at '+w+'x'+h);
  assert.equal(await evaluate('document.querySelector("dialog").scrollWidth<=innerWidth'),true);
 }
 win.setContentSize(390,844);await wait('innerWidth===390&&innerHeight===844');
 assert.equal(await evaluate('document.querySelector(".cloud-game-choices").textContent.includes("hunting")'),true,'parents see the description before choosing');
 await evaluate('[...document.querySelectorAll(".cloud-game-choice button")].find(b=>b.getAttribute("aria-label")==="Preview Critter County Hunting").click()');
 await wait('!!document.querySelector("dialog.cloud-game-preview[open]")');
 assert.equal(await evaluate('document.querySelector("dialog.cloud-game-preview h2").textContent'),'Critter County Hunting');
 await evaluate('document.querySelector("dialog.cloud-game-preview button").click()');
 await wait('!document.querySelector("dialog.cloud-game-preview")');
 const folder=path.join(site,'out/game-settings');fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'parent-mobile.png'),(await win.webContents.capturePage()).toPNG());
 await evaluate('document.querySelector("input[name=dailyMinutes]").value="90";document.querySelector("input[name=game][value=marshland-hunt]").checked=false;document.querySelector("input[name=game][value=family-paintball-showdown]").checked=false;document.querySelector("dialog form").requestSubmit()');
 await wait('window.calls.length===8&&!document.querySelector("dialog[open]")');
 assert.equal(await evaluate('window.fixtureRoom.children.every(c=>c.settings.dailyMinutes===90)'),true);
 assert.equal(await evaluate('window.calls.every(x=>x.windowsApproval.accepted && Object.keys(x.windowsApproval.digests).join() === "tank-battle")'),true);
 assert.equal(await evaluate('document.querySelector(".game-approve-family").hidden'),true);
 assert.equal(await evaluate('window.fixtureRoom.children.every(c=>c.settings.blockedGames.includes("marshland-hunt")&&c.settings.blockedGames.includes("family-paintball-showdown"))'),true);
 assert.equal(await evaluate('document.querySelector(".cloud-game-status").textContent'),'Settings saved for all 8 children.');
 await wait('[...document.querySelectorAll("[data-student-id=child-0] button")].some(b=>b.textContent==="Access & game time"&&!b.disabled)');
 await evaluate('[...document.querySelectorAll("[data-student-id=child-0] button")].find(b=>b.textContent==="Access & game time").click()');
 await wait('!!document.querySelector("dialog[open] input[name=game]")');
 await evaluate('document.querySelector("input[name=game][value=family-paintball-showdown]").click();document.querySelector("input[name=game][value=tank-battle]").click()');
 await wait('!document.querySelector("dialog [type=submit]").disabled');
 await evaluate('document.querySelector("dialog form").requestSubmit()');
 await wait('window.calls.length===9&&!document.querySelector("dialog[open]")');
 assert.equal(await evaluate('window.fixtureRoom.children[0].settings.blockedGames.includes("family-paintball-showdown")'),false);
 assert.equal(await evaluate('window.fixtureRoom.children[1].settings.blockedGames.includes("family-paintball-showdown")'),true,'editing one child does not change a sibling');
 assert.equal(await evaluate('window.fixtureRoom.children[0].settings.blockedGames.includes("tank-battle")'),true,'Tank Battle can be hidden for one child');
 assert.equal(await evaluate('window.fixtureRoom.children[1].settings.blockedGames.includes("tank-battle")'),false);
 assert.deepEqual(await evaluate('window.calls.at(-1).windowsApproval'),{accepted:true,digests:{'family-paintball-showdown':'a'.repeat(64)}});
 win.setContentSize(390,844);
 await win.loadURL(origin+'/?tablet');
 await wait('document.querySelectorAll(".game-review-license").length===2');
 assert.equal(await evaluate('document.querySelectorAll(".family-browser-list a[href*=play]").length'),3);
 assert.equal(await evaluate('document.querySelectorAll(".family-browser-list .game-windows-download").length'),0);
 assert.equal(await evaluate('window.termsCalls.length'),0);
 await evaluate('document.querySelector(".game-review-license").click()');
 await wait('!!document.querySelector(".game-license-dialog fieldset")');
 const save='document.querySelector(".game-license-dialog footer button")';
 await evaluate('document.querySelector(".game-license-dialog fieldset input").click()');
 assert.equal(await evaluate(save+'.disabled'),true);
 await evaluate('document.querySelector(".game-license-agree input").click()');
 assert.equal(await evaluate(save+'.textContent'),'Approve for 8 children');
 assert.equal(await evaluate('document.querySelector(".game-license-dialog").scrollWidth<=document.querySelector(".game-license-dialog").clientWidth'),true);
 await evaluate('document.querySelectorAll(".game-license-dialog fieldset input")[1].click()');
 assert.equal(await evaluate(save+'.disabled'),true);
 await evaluate('window.failTerms=true;document.querySelector(".game-license-agree input").click();'+save+'.click()');
 await wait('document.querySelector(".game-license-dialog [role=status]").textContent.includes("Retry")');
 await evaluate(save+'.click();'+save+'.click()');
 await wait('document.querySelector(".game-license-dialog").textContent.includes("Windows terms approved")');
 assert.equal(await evaluate('window.termsCalls.length'),3);
 assert.deepEqual(await evaluate('window.termsCalls.at(-1)'),{operation:'accept',gameKey:'family-paintball-showdown',studentIds:Array.from({length:7},(_,i)=>'child-'+(i+1)),accepted:true,digest:'a'.repeat(64)});
 assert.equal(await evaluate('document.querySelector(".game-review-license").textContent.includes("7/8")'),true);
 console.log('Parent website Family Games passed: real styles, per-child unlock/restore, simultaneous saves, stale reads, failure/retry, retained chore block, 8-child save, phone/short-screen/desktop footer, no horizontal overflow.');
 await win.loadURL(origin+'/?family');
 await wait('!!document.querySelector(".game-approve-family:not([hidden])")');
 await evaluate('window.fixtureRoom.children[0].settings.blockedGames=["tank-battle"]; window.fixtureRoom.children[1].settings.enabled=false;window.fixtureRoom.children[2].acceptedGameTerms={"tank-battle":"b".repeat(64)};window.games.refresh()');
 await evaluate('document.querySelector(".game-approve-family").click()');
 await wait('document.querySelectorAll(".game-family-review fieldset").length===2');
 for(const [w,h] of [[320,568],[1200,800],[390,844]]){
   win.setContentSize(w,h);await wait('innerWidth==='+w+'&&innerHeight==='+h);
   assert.equal(await evaluate('(()=>{const d=document.querySelector(".game-family-review"),b=d.querySelector("footer button").getBoundingClientRect();return d.scrollWidth<=d.clientWidth && b.height>=44 && b.bottom<=innerHeight && b.top>=0})()'),true,'family review fits '+w);
 }
 fs.writeFileSync(path.join(folder,'approvals-mobile.png'),(await win.webContents.capturePage()).toPNG());
 await evaluate('document.querySelector(".game-family-review fieldset input").click()');
 assert.equal(await evaluate('document.querySelector(".game-family-review footer button").textContent'),'Approve selected');
 await evaluate('document.querySelector(".game-family-review fieldset input").click();window.failBatch=true;document.querySelector(".game-family-review footer button").click()');
 await wait('document.querySelector(".game-family-review [role=status]").textContent.includes("Retry")');
 await evaluate('const bulk=document.querySelector(".game-family-review footer button");bulk.click();bulk.click()');
 await wait('!!document.querySelector(".game-family-review .game-license-success")');
 assert.equal(await evaluate('window.termsCalls.length'),3);
 assert.deepEqual(await evaluate('window.termsCalls.at(-1).approvals.map(o=>[o.gameKey,o.studentIds]).sort()'),[
   ['family-paintball-showdown',[0,2,3,4,5,6,7].map(i=>'child-'+i)],
   ['tank-battle',[3,4,5,6,7].map(i=>'child-'+i)]
 ]);
 assert.equal(await evaluate('document.querySelector(".game-approve-family").hidden'),true);
 assert.equal(await evaluate('window.calls.length'),0);
 console.log('One-step and all-family Windows approvals passed.');
 win.destroy();server.close();app.quit();
})().catch(error=>{console.error(error);win?.destroy();server.close();app.exit(1);});
