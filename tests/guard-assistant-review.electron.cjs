/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS Electron development fixture. */
'use strict';
const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
if(app.isPackaged)throw Error('Development fixture only');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'bg-assistant-review-')));
const root=path.resolve(__dirname,'..'),cloud=process.argv.find(v=>v.startsWith('--cloud='))?.slice(8);
if(!cloud)throw Error('Pass the cloud source checkout');
const {assistantShell}=require(path.join(cloud,'shared/adminWorkspaceTemplate'));
const shell=assistantShell(fs.readFileSync(path.join(cloud,'reference/lan/renderer/admin.html'),'utf8'));
const calls=[];let loseReply=true,saves=0,locks=0,driving=0,dailyLimits=0,loseLockReply=true;const receipts=new Map();
const {createCloudParentAssistant}=require(path.join(cloud,'services/commercial-api/cloudParentAssistant'));
const principal={householdId:'synthetic-family',userId:'synthetic-parent'};
const assistant=createCloudParentAssistant({cloudFamilyService:{overview:async()=>({serverTime:'2026-10-04T17:00:00Z',rules:{revision:1,subjects:[{id:'33333333-3333-4333-8333-333333333333',kind:'website',url:'https://games.bodeebooks.com/'},{id:'44444444-4444-4444-8444-444444444444',url:'app://drivers-education',accessTier:'school',assignments:[{studentId:'11111111-1111-4111-8111-111111111111',dailyGoalMinutes:15,dailyPlan:{placement:'school',limitMinutes:30}}]}],schedule:{timeZone:'America/Chicago'}},students:[{id:'11111111-1111-4111-8111-111111111111',name:'Mia'},{id:'22222222-2222-4222-8222-222222222222',name:'Zoe'}]}),assistantActions:{setDriverDailyLimit:async()=>{dailyLimits++;return {changedCount:1,targetLabel:'Mia',minutes:60};},lockGames:async(_who,body)=>{if(receipts.has(body.requestId))return{...receipts.get(body.requestId),replayed:true,changedCount:0};locks++;const result={studentCount:2,changedCount:2};receipts.set(body.requestId,result);return result;},addDriverTime:async(_who,body)=>{driving++;assert.equal(body.studentId,'11111111-1111-4111-8111-111111111111');return {changedCount:1,studentCount:1};}},games:{addTime:async(_who,body)=>{if(receipts.has(body.requestId))return{...receipts.get(body.requestId),replayed:true,changedCount:0};saves++;const result={studentCount:body.studentId==='all'?2:1,changedCount:1};receipts.set(body.requestId,result);return result;}}}});
const html='<html><head><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/assistant.css"><link rel="stylesheet" href="/cloud-assistant.css"></head><body><div id="admin-dashboard"><div id="tab-overview"></div><div id="tab-students"></div><div id="tab-family-games"></div><div id="tab-daily-plan"><h1>Daily plan</h1><select id="fixture-child"><option>Zoe</option></select><input type="search" oninput="window.filtered=this.value"><input id="fixture-draft" value="unsaved plan"></div><div id="tab-coloring-studio"><h1>Coloring Studio</h1></div></div>'+shell+'<script src="/lucide.min.js"></script><script type="module">import {setupCloudAssistant} from "/cloud-assistant.js";setupCloudAssistant({endpoint:"/bridge",navigate:tab=>window.navigation=tab,onChange:feature=>window.changed=feature});window.ready=true;</script></body></html>';
const videoFiles=[],videoRequests=[];
const server=http.createServer(async(req,res)=>{
 if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(html);return;}
 if(/^\/guard-guides\/[a-z-]+\.mp4\?v=[a-f\d]{12}$/.test(req.url)){
   const file=path.basename(req.url.split('?')[0]);
   videoFiles.push(file);
   res.setHeader('Content-Type','video/mp4');
   res.end(videoFiles.length===2?'wrong clip':fs.readFileSync(path.join(root,'public/guard-guides',file)));return;
 }
 if(req.url==='/guard/report/api/'&&req.method==='POST'){
   let text='';for await(const chunk of req)text+=chunk;
   videoRequests.push(JSON.parse(text));
   res.setHeader('Content-Type','application/json');
   if(videoRequests.length===1){res.writeHead(503);res.end('{}');return;}
   res.end(JSON.stringify({report:{reference:'SAMPLE-42'}}));return;
 }
 if(req.url==='/bridge'){try{let text='';for await(const chunk of req)text+=chunk;const body=JSON.parse(text);calls.push(body);let result;
 if(body.action==='assistant-welcome')result=await assistant.welcome(principal);
 else if(body.action==='assistant-settings-catalog')result={students:[{id:'sample-child',name:'Mia'}],fields:[{id:'math',label:'Math Coach access',scope:'child',type:'boolean'}],manual:[]};
 else if(body.action==='assistant-ask')result=await assistant.ask(principal,body);
 else if(body.action==='assistant-game-time-approve'){result=await assistant.approveGameTime(principal,body);if(loseReply){loseReply=false;throw Error('Synthetic lost reply; retry confirmation');}}
 else if(body.action==='assistant-settings-approve'){result=await assistant.approveSettings(principal,body);if(loseLockReply){loseLockReply=false;throw Error('Synthetic lost lock reply');}}
 else throw Error('Unexpected fixture request');res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));
 }catch(error){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:error.message}));}return;}
 const name=req.url.split('?')[0].slice(1);if(['base.css','assistant.css','cloud-assistant.css','cloud-assistant.js','cloud-assistant-dictation.js','cloud-assistant-reply.js','cloud-guide-catalog.js','cloud-video-guides.js','lucide.min.js'].includes(name)){res.setHeader('Content-Type',name.endsWith('.css')?'text/css':'text/javascript');res.end(fs.readFileSync(path.join(root,'public/guard-admin',name)));return;}res.writeHead(404);res.end();
});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 await app.whenReady();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 session.defaultSession.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!details.url.startsWith(origin)}));
 const win=new BrowserWindow({show:false,width:1200,height:920,webPreferences:{offscreen:true,sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}}),js=text=>win.webContents.executeJavaScript(text,true);
 const wait=async text=>{for(let i=0;i<100;i++){if(await js(text))return;await delay(30);}throw Error('Timed out '+text);};
 await win.loadURL(origin);await wait('window.ready===true');await js('document.getElementById("parent-assistant-launcher").click()');await wait('document.getElementById("parent-assistant-thread").textContent.includes("What would you like help with?")');
 const settingsForm='.assistant-settings-form';
 for(const width of [1200,390]){
   win.setSize(width,844);await delay(120);
   assert.equal(await js('document.querySelector(".cloud-assistant-content").firstElementChild.id'),'parent-assistant-thread');
   assert.equal(await js('document.querySelector(".cloud-assistant-help").open'),false);
   assert.equal(await js('!!document.querySelector(".assistant-settings-form")?.checkVisibility()'),false);
 }
 assert.equal(calls.filter(c=>c.action==='assistant-settings-catalog').length,0);
 await js('document.querySelector(".cloud-assistant-help summary").click();document.querySelector(".assistant-settings-catalog summary").click()');
 await wait('!!document.querySelector("'+settingsForm+'")');
 assert.equal(await js('document.querySelector(".assistant-settings-form select").value'),'');
 assert.equal(await js('document.querySelector(".assistant-settings-form button").disabled'),true);
 await js('document.getElementById("parent-assistant-close").click();document.getElementById("parent-assistant-launcher").click()');
 assert.equal(await js('document.querySelector(".cloud-assistant-help").open || document.querySelector(".assistant-settings-catalog").open'),false);
 assert.equal(calls.filter(c=>c.action==='assistant-settings-catalog').length,1);
 fs.mkdirSync(path.join(root,'.tmp/assistant-review'),{recursive:true});
 await delay(150);fs.writeFileSync(path.join(root,'.tmp/assistant-review/ask-first-phone.png'),(await win.webContents.capturePage()).toPNG());
 // Exercise real composer controls with deterministic speech events, never a live microphone.
 const beforeSpeech=calls.length;
 await js(`
   window.mic=document.querySelector('#parent-assistant-mic');
   window.draft=document.querySelector('#parent-assistant-input');
   window.sendQuestion=document.querySelector('#parent-assistant-send');
   void Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:class {
     start(){window.sessionVoice=this; this.onstart();}
     speak(words){this.onresult({results:[[{transcript:words}]]});}
     stop(){this.stopped=true;}
     abort(){this.aborted=true;this.onend();}
   }});
 `);
 for(const width of [1200,320,390]) {
   win.setSize(width,844);await delay(80);
   await js('mic.click();sessionVoice.speak("Give Mia");sessionVoice.speak("Give Mia 20 extra minutes of game time")');
   const state=await js(`({
     overflow:draft.form.scrollWidth>draft.form.clientWidth+1 || document.querySelector('.cloud-assistant-composer').scrollWidth>draft.form.clientWidth+1,
     icons:[...mic.querySelectorAll("svg")].filter(icon=>icon.checkVisibility()).length,
     tap:[mic,sendQuestion].every(b=>b.offsetWidth>=44 && b.offsetHeight>=44),
     label:mic.getAttribute("aria-label"), value:draft.value, disabled:sendQuestion.disabled
   })`);
   assert.deepEqual(state,{overflow:false,icons:1,tap:true,label:'Stop dictation',value:'Give Mia 20 extra minutes of game time',disabled:true});
   await js('draft.form.requestSubmit()');
   assert.equal(calls.length,beforeSpeech);
   if(width!==390) {
     await js('document.querySelector(".assistant-dictation button").click()');
     assert.ok(await js('sessionVoice.aborted && !draft.value && !sendQuestion.disabled'));
   }
 }
 await delay(100);fs.writeFileSync(path.join(root,'.tmp/assistant-review/ask-voice-phone.png'),(await win.webContents.capturePage()).toPNG());
 await js('mic.click();sessionVoice.onend()');
 assert.ok(await js('sessionVoice.stopped && !draft.readOnly && !sendQuestion.disabled && mic.getAttribute("aria-label")==="Dictate a question"'));
 assert.equal(calls.length,beforeSpeech);
 await js('sendQuestion.click()');await wait('document.querySelector(".assistant-confirmation")!==null');assert.equal(saves,0);
 for(const width of [1200,390,320]){win.setSize(width,920);await delay(70);const geometry=await js('({overflow:document.querySelector(".cloud-assistant-content").scrollWidth>document.querySelector(".cloud-assistant-content").clientWidth+1,heights:[...document.querySelectorAll(".assistant-confirmation button")].map(b=>b.getBoundingClientRect().height)})');assert.equal(geometry.overflow,false,'overflow '+width);assert.ok(geometry.heights.every(h=>h>=44));}
 await js('document.querySelector(".assistant-confirmation button").click();document.querySelector(".assistant-confirmation button").click()');await wait('document.querySelector(".assistant-confirmation").textContent.includes("Retry confirmation")');assert.equal(saves,1);assert.equal(calls.filter(c=>c.action==='assistant-game-time-approve').length,1);
 const id=calls.at(-1).requestId;await js('document.getElementById("parent-assistant-input").value="yes";document.getElementById("parent-assistant-form").requestSubmit()');await wait('document.querySelector(".assistant-confirmation").textContent.includes("already saved")');assert.equal(saves,1);assert.equal(calls.at(-1).requestId,id);assert.equal(calls.at(-1).studentId,'11111111-1111-4111-8111-111111111111');
 fs.mkdirSync(path.join(root,'.tmp/assistant-review'),{recursive:true});await delay(250);fs.writeFileSync(path.join(root,'.tmp/assistant-review/phone.png'),(await win.webContents.capturePage()).toPNG());
 await js('document.getElementById("parent-assistant-input").value="Add 30 minutes of game time for everyone";document.getElementById("parent-assistant-form").requestSubmit()');await wait('document.querySelectorAll(".assistant-confirmation").length===2');await js('document.getElementById("parent-assistant-close").click()');assert.equal(await js('[...document.querySelectorAll(".assistant-confirmation button")].every(b=>b.disabled)'),true);assert.equal(saves,1);
 await js('document.getElementById("parent-assistant-launcher").click();document.getElementById("parent-assistant-input").value="Lock family games and booty book games for everyone";document.getElementById("parent-assistant-form").requestSubmit()');
 await wait('document.querySelectorAll(".assistant-confirmation").length===3');assert.equal(locks,0);
 assert.equal(await js('[...document.querySelectorAll(".assistant-confirmation button")].some(b=>b.textContent==="Lock both game areas for everyone")'),true);
 for(const width of [1200,390,320]){win.setSize(width,920);await delay(70);const g=await js('({overflow:document.querySelector(".cloud-assistant-content").scrollWidth>document.querySelector(".cloud-assistant-content").clientWidth+1,heights:[...document.querySelectorAll(".assistant-confirmation:last-child button")].map(b=>b.getBoundingClientRect().height)})');assert.equal(g.overflow,false);assert.ok(g.heights.every(h=>h>=44));}
 win.setSize(390,844);await js('document.querySelectorAll(".assistant-confirmation")[2].scrollIntoView({block:"end"})');await delay(200);fs.writeFileSync(path.join(root,'.tmp/assistant-review/game-lock-phone.png'),(await win.webContents.capturePage()).toPNG());
 await js('document.querySelectorAll(".assistant-confirmation")[2].querySelector("button").click();document.querySelectorAll(".assistant-confirmation")[2].querySelector("button").click()');await wait('document.querySelectorAll(".assistant-confirmation")[2].textContent.includes("Retry confirmation")');assert.equal(locks,1);
 const lockId=calls.at(-1).requestId;await js('document.querySelectorAll(".assistant-confirmation")[2].querySelector("button").click()');await wait('document.querySelectorAll(".assistant-confirmation")[2].textContent.includes("already saved")');assert.equal(locks,1);assert.equal(calls.at(-1).requestId,lockId);
 assert.equal(calls.filter(c=>c.action==='assistant-settings-approve').length,2);
 await js('document.getElementById("parent-assistant-input").value="Add 15 minutes to Driver’s Education for Mia";document.getElementById("parent-assistant-form").requestSubmit()');
 await wait('document.querySelectorAll(".assistant-confirmation").length===4');
 assert.equal(await js('document.querySelectorAll(".assistant-confirmation")[3].querySelector("button").textContent.includes("Driver’s Education")'),true);
 assert.equal(driving,0);await js('document.querySelectorAll(".assistant-confirmation")[3].querySelector("button").click()');
 await wait('document.querySelectorAll(".assistant-confirmation")[3].textContent.includes("Added 15 extra minutes")');assert.equal(driving,1);
 const ask=async prompt=>{await js('document.getElementById("parent-assistant-input").value='+JSON.stringify(prompt)+';document.getElementById("parent-assistant-form").requestSubmit()');await wait('!document.getElementById("parent-assistant-send").disabled');};
 await ask("Increase Mia's driver's education limit to 1 hour per day");
 assert.equal(dailyLimits,0);
 assert.match(await js('document.querySelector("#parent-assistant-thread").lastElementChild.textContent'),/from 30 to 60 minutes per day/);
 for(const width of [1200,390,320]){win.setSize(width,844);await delay(70);assert.equal(await js('document.querySelector(".cloud-assistant-content").scrollWidth>document.querySelector(".cloud-assistant-content").clientWidth+1'),false);}
 assert.equal(await js('document.querySelector("#parent-assistant-thread").lastElementChild.querySelector(".assistant-confirmation button").textContent'),'Set Mia’s daily limit to 60 minutes');
 win.setSize(390,844);await js('document.querySelector("#parent-assistant-thread").lastElementChild.scrollIntoView({block:"start"})');await delay(150);fs.writeFileSync(path.join(root,'.tmp/assistant-review/daily-limit-phone.png'),(await win.webContents.capturePage()).toPNG());
 await js('document.querySelector("#parent-assistant-thread").lastElementChild.querySelector(".assistant-confirmation button").click()');
 await wait('document.querySelector("#parent-assistant-thread").lastElementChild.textContent.includes("daily limit is 60 minutes per day")');assert.equal(dailyLimits,1);assert.equal(driving,1);assert.equal(await js('window.changed'),'school');
 const mutations=calls.filter(c=>c.action.endsWith('-approve')).length;
 for(const width of [1200,390,320]){
  win.setSize(width,844);await delay(100);
  await ask('Restrict Learning Videos during school');
  assert.equal(calls.at(-1).surface,width===1200?'desktop':'mobile');
  const reply=await js('document.querySelector("#parent-assistant-thread").lastElementChild.textContent');
  assert.match(reply,width===1200?/Daily plan in the sidebar/:/Controls → Daily plan near the top/);
  const overflow=await js('document.querySelector(".cloud-assistant-content").scrollWidth>document.querySelector(".cloud-assistant-content").clientWidth+1');assert.equal(overflow,false,'guide overflow '+width);
 }
 await ask('On mobile I did not see that setting');
 assert.equal(calls.at(-1).topicId,'workflow-learning-video-access');
 await js('document.querySelector("#parent-assistant-thread").lastElementChild.querySelector(".assistant-message-actions button").click()');await wait('window.filtered==="Learning Videos"');
 assert.equal(await js('window.navigation'),'daily-plan');assert.equal(await js('document.activeElement.type'),'search');
 assert.equal(await js('document.getElementById("fixture-child").value'),'Zoe');assert.equal(await js('document.getElementById("fixture-draft").value'),'unsaved plan');
 await js('document.getElementById("parent-assistant-launcher").click()');await ask('Why can’t my child create coloring pages?');
 assert.match(await js('document.querySelector("#parent-assistant-thread").lastElementChild.textContent'),/Ideas to approve/);
 win.setSize(390,844);await delay(200);fs.writeFileSync(path.join(root,'.tmp/assistant-review/guide-phone.png'),(await win.webContents.capturePage()).toPNG());
 await ask('Which settings can you change?');
 await js('document.querySelector("#parent-assistant-thread .assistant-message:last-child .assistant-message-actions button").click()');
 await wait('!!document.querySelector(".assistant-settings-form")?.checkVisibility()');
 assert.equal(await js('document.querySelector(".cloud-assistant-help").open'),true);
 await js('document.querySelector(".assistant-settings-form select").value="sample-child";document.querySelector(".assistant-settings-form select").dispatchEvent(new Event("change"));');
 assert.equal(await js('document.querySelector(".assistant-settings-form button").disabled'),true);
 await js('document.querySelectorAll(".assistant-settings-form select")[1].value="math";document.querySelectorAll(".assistant-settings-form select")[1].dispatchEvent(new Event("change"));');
 assert.equal(await js('document.querySelector(".assistant-settings-form button").disabled'),false);
 await js('document.querySelector(".cloud-assistant-reset").click()');await wait('document.querySelector("#parent-assistant-thread").textContent.includes("What would you like help with?")');
 assert.equal(await js('document.querySelector(".cloud-assistant-help").open'),false);
 await ask('Open Report a bug');assert.equal(await js('document.querySelector("#parent-assistant-thread").lastElementChild.querySelector("a").getAttribute("href")'),'/guard/report/');
 assert.equal(calls.filter(c=>c.action.endsWith('-approve')).length,mutations,'navigation/guidance did not save settings');
 // Help must not trigger an approval, copy private chat into a report, or fetch videos up front.
 assert.deepEqual(videoFiles,[]);
 assert.equal(await js('document.getElementById("assistant-guide-counts").checked'),true);
 await js('document.querySelector(".cloud-assistant-help").open=true;document.getElementById("assistant-guide-counts").click()');
 await ask('How do I print a worksheet?');
 assert.equal(calls.at(-1).skipGuideCount,true);
 assert.equal(await js('localStorage.getItem("guard.skipVideoTopicCounts")'),'yes');
 await js('document.getElementById("assistant-guide-counts").click();document.querySelector(".cloud-assistant-help").open=false');
 await ask('How do I add game time for one child?');
 assert.equal(calls.at(-1).skipGuideCount,false);
 await wait('document.querySelector("#parent-assistant-thread").lastElementChild.querySelector(".guide-match")');
 win.setSize(390,844);await delay(150);
 const snap=async name=>fs.writeFileSync(path.join(root,'.tmp/assistant-review/',name+'.png'),(await win.webContents.capturePage()).toPNG());
 const guideText=await js('document.querySelector("#parent-assistant-thread").lastElementChild.innerText');
 assert.doesNotMatch(guideText,/Add children and school/);
 assert.match(guideText,/Family Game Room/);
 await snap('guide-match');
 const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
 await js('document.querySelector("#parent-assistant-input").value="private draft"');
 await click('.guide-match');
 await wait('document.querySelector(".cloud-guide-panel video")?.currentTime > 0');
 await snap('guide-player');
 assert.deepEqual(videoFiles,['extra-games-time.mp4']);
 assert.equal(await js('document.querySelectorAll(".guide-body li").length'),4);
 await js('document.querySelector(".cloud-guide-panel").requestClose()');
 await wait('document.querySelectorAll(".guide-choice").length>=37');
 await snap('guide-library');
 assert.equal(await js('!!document.querySelector(".cloud-guide-panel video")'),false);
 for(const width of [1200,320,390]){
   win.setSize(width,844);await delay(110);
   assert.equal(await js('[...document.querySelectorAll(".guide-choice,.guide-body,.cloud-guide-panel")].every(el=>el.scrollWidth<=el.clientWidth+1)'),true);
 }
 const search=term=>js('(()=>{const field=document.querySelector(".guide-search");field.value='+JSON.stringify(term)+';field.dispatchEvent(new Event("input"));return [...document.querySelectorAll(".guide-choice:not([hidden]) span")].map(n=>n.textContent)})()');
 const filterTopic=name=>js('(()=>{const group=document.querySelector("select.guide-search");group.value='+JSON.stringify(name)+';group.dispatchEvent(new Event("change"));return document.querySelectorAll(".guide-choice:not([hidden])").length})()');
 // The topic filter includes relevant Extra time and Quick Unlock guides.
 await filterTopic('Videos');
 assert.deepEqual((await search('')).sort(), [
   'Add a video for one child','Share a saved video','Import several videos at once',
   'Set family video hours','Set a daily video limit','Give more video time today'
 ].sort());
 await filterTopic('Music');
 assert.deepEqual((await search('')).sort(), [
   'Add a song for one child','Share a saved song','Import several songs at once',
   'Set family music hours','Set a daily music limit','Give more music time today','Unlock music until tonight'
 ].sort());
 assert.deepEqual(await search('share saved'),['Share a saved song']);
 assert.equal(await filterTopic(''),3);
 assert.deepEqual(await search('chores'),['Turn on Chores & Routines','Assign a recurring chore','Approve a completed chore','Send a chore back with a note']);
 assert.deepEqual(await search('missing-topic'),[]);
 assert.equal(await js('!!document.querySelector(".guide-library p[role=status]:not([hidden])")'),true);
 assert.deepEqual(await search('download code'),['Get the Windows download code']);
 assert.equal(videoFiles.length,1);
 await click('.guide-choice:not([hidden])');
 await wait('document.querySelector(".guide-retry")?.hidden===false');
 assert.equal(await js('document.querySelector(".guide-body video").hasAttribute("src")'),false);
 await click('.guide-retry');
 await wait('document.querySelector(".guide-body video")?.currentTime > 0');
 assert.equal(videoFiles.at(-1),'download-code.mp4');
 for(const file of ['approve-computer.mp4','assign-computer.mp4']){
   await click('.guide-next');
   await wait('document.querySelector(".guide-body video")?.currentTime > 0');
   assert.equal(videoFiles.at(-1),file);
 }
 assert.equal(await js('!!document.querySelector(".guide-next")'),false);
 await click('.guide-back');
 assert.equal(await js('document.querySelector(".guide-search").value'),'download code');
 await click('.guide-close');
 await wait('!document.querySelector(".cloud-guide-panel video")');
 assert.equal(await js('document.querySelector("#parent-assistant-input").value'),'private draft');
 await ask('How do I set up a weekly chore?');
 await wait('document.querySelector("#parent-assistant-thread").lastElementChild.querySelector(".guide-match")?.textContent.includes("Assign a recurring chore")');
 await click('#parent-assistant-thread > :last-child .guide-match');
 await wait('document.querySelector(".guide-body video")?.currentTime > 0');
 assert.equal(videoFiles.at(-1),'add-chore.mp4');
 await click('.guide-close');
 await ask('How do I print a worksheet?');
 await click('#parent-assistant-thread > :last-child .guide-more');
 assert.equal(await js('document.querySelector(".guide-search").value'),'');
 await click('.guide-library summary');
 assert.equal(await js('document.querySelector(".guide-request textarea").value'),'');
 assert.deepEqual(videoRequests,[]);
 await js('document.querySelector(".guide-request textarea").value="Show how to print a worksheet";document.querySelector(".guide-request button").click();document.querySelector(".guide-request button").click()');
 await wait('document.querySelector(".guide-request").innerText.includes("Retry here")');
 assert.equal(videoRequests.length,1);
 await click('.guide-request button');
 await wait('document.querySelector(".guide-request").innerText.includes("SAMPLE-42")');
 assert.equal(videoRequests.length,2);assert.deepEqual(videoRequests[1],videoRequests[0]);
 assert.deepEqual(videoRequests[0],{action:'submit',id:videoRequests[1].id,area:'parent-dashboard',description:'Video guide request\nShow how to print a worksheet',studentIds:[],photos:[],occurredAt:null,includeSetup:false,inputKind:'typed'});
 await click('.guide-close');
 assert.equal(calls.filter(c=>c.action.endsWith('-approve')).length,mutations);
 console.log('Video guides passed including playback, invalid clip fallback, request retry, privacy, layouts and draft retention.');
 console.log('Assistant passed: action reviews/retries, mobile/desktop guidance, topic follow-ups, read-only Daily plan search, preserved child/draft, fixed support link and 1200/390/320 layouts');win.destroy();server.close();app.exit(0);
}
run().catch(error=>{console.error(error);server.close();app.exit(1);});
