/* eslint-disable @typescript-eslint/no-require-imports -- Offline multi-site fixture. */
// Point BODEE_HUB_SOURCE and BODEE_FIT_SOURCE at the two static checkouts.
// No external network, real parent credentials or live billing.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const esbuild = require(process.env.ESBUILD_PATH || 'esbuild');
const hub = 'https://games.bodeebooks.com';
const fit = 'https://fit.bodeebooks.com';
const books = 'https://www.bodeebooks.com';
const sources = new Map([[hub, process.env.BODEE_HUB_SOURCE], [fit, process.env.BODEE_FIT_SOURCE]]);

async function bundle() {
  const { outputFiles } = await esbuild.build({
    write:false, bundle:true, outdir:'out', jsx:'automatic', minify:true,
    define:{'process.env.NODE_ENV':'"production"'},
    stdin:{ resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from "react-dom/client";
      import Navbar from "./components/Navbar";
      import FamilyWelcome from "./app/FamilyWelcome";import FamilyGameProfile from "./app/play/FamilyGameProfile";import SiteCounts from "./components/SiteCounts";
      import FamilyAccount from "./app/family/FamilyAccount";
      import ParentPin from "./app/family/ParentPin";
      const q = new URLSearchParams(location.search);
      createRoot(document.getElementById("app")).render(
        <><SiteCounts/>{location.pathname==="/dashboard/" ? <><ParentPin guard/><iframe style={{width:"100%",height:"80vh"}} title="BodeeGuard Parent Dashboard" src="/guard/dashboard/workspace/" /></> :
        location.pathname==="/account/" ? <><ParentPin account/><form data-confirm-parent="" onSubmit={e=>{e.preventDefault();document.title="Confirmed"}}><button>Remove computer</button></form></> :
        location.pathname.startsWith("/play/") ? <FamilyGameProfile publicFamily={true} game={location.pathname.split("/")[2]}/> : location.pathname === "/" ? <><Navbar familyEnabled={!q.has("disabled")} />
          {!q.has("disabled") && <FamilyWelcome><p>Guest sign-up</p></FamilyWelcome>}</> :
        <FamilyAccount review={q.get("review")==="1"} pairing={true} from={q.get("from")} practice={q.get("practice")==="1"} changePlayer={q.get('switch')==='1'} tutor={q.get('tutor')==='1'} />}</>
      );
    ` },
    plugins:[{name:'fixture',setup(build) {
      build.onResolve({filter:/^next\/(link|navigation)$/}, args=>({path:args.path,namespace:"nav"}));
      build.onLoad({filter:/.*/,namespace:"nav"},()=>({loader:"tsx",resolveDir:process.cwd(),contents:
        'export const usePathname = () => location.pathname; export default function Link(props){return <a {...props}/>;}' }));
      build.onResolve({filter:/^@clerk\/nextjs(\/errors)?$/},()=>({path:'auth',namespace:'mock'}));
      build.onLoad({filter:/.*/,namespace:'mock'},()=>({loader:'tsx',resolveDir:process.cwd(),contents:`
        export const useReverification = callback => callback;
        export const isClerkAPIResponseError=()=>false;export const useSignIn=()=>({signIn:{},fetchStatus:"idle"});export const UserButton=()=>null;
        export const useAuth = () => ({isLoaded:true,isSignedIn:sessionStorage.parent==='yes',sessionId:'fixture'});
        export const useClerk = () => ({user:{primaryEmailAddress:{emailAddress:'current@example.test'}},signOut:async done => {delete sessionStorage.parent; done();}});
        export const SignIn = ({withSignUp,forceRedirectUrl}) => withSignUp &&
          <button onClick={()=>{sessionStorage.parent='yes';location.replace(forceRedirectUrl);}}>Fixture Google</button>;
      `}));
    }}],
  });
  const css = fs.readFileSync('app/globals.css','utf8') + outputFiles.find(f=>f.path.endsWith('.css')).text;
  return {js:outputFiles.find(f=>f.path.endsWith('.js')).text, html:'<!doctype html><meta name="referrer" content="same-origin"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    css + '</style><main id="app"></main><script src="/fixture.js"></script>'};
}
const fixture = bundle();
for (const engine of process.env.FAMILY_CHROME === '1' ? [chromium] : [chromium, webkit]) {
  test(engine.name() + ' parent setup, timed play and switching BodeeFit siblings', async t => {
    for (const dir of sources.values()) assert.ok(dir && fs.existsSync(path.join(dir,'index.html')), 'Provide the two static source paths');
    const {js,html} = await fixture;
    const browser = await engine.launch(process.env.FAMILY_CHROME === '1' ? {channel:'chrome'} : {});
    t.after(()=>browser.close());
    const context = await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:740}});
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const profiles = [], calls = [], errors = [], steps = [];
    const games = [{key:'math-ascent',name:'Math Ascent',seconds:75,week:31,sessions:2,best:520,unit:'points'}];
    const switching = {canSetPin:true,pin:false};
    let player = null, freeOnly = false;
    const options = {pairing:true,sync:false,revision:0,plan:'free',updates:false,notice:'test-notice'};
    let approved = false, connected = false, differentFamily = false;
    const pick = child => { player = {name:child.name,key:child.id.repeat(32),remainingSeconds:300,allowed:true,progress:true,orchardOutfit:child.id==='a'}; };
    page.on('pageerror', error=>errors.push(error.message));
    await context.route('**/*', async route=>{
      const request = route.request();
      const {origin,pathname} = new URL(request.url());
      if (origin === books && pathname==='/api/analytics/') {
        const event=request.postDataJSON();
        if (event.kind==="onboarding") {
          assert.deepEqual(Object.keys(event).sort(),["day","kind","step"]);
          assert.equal(request.headers().referer,undefined);
          assert.equal(request.headers().cookie,undefined);
          steps.push(event.step);
        }
        return route.fulfill({status:204});
      }
      if (origin === books && pathname.startsWith('/play/')) return route.fulfill({contentType:'text/html',body:'<p>Game profile</p>'});
      if (origin === books && ['/', '/family/'].includes(pathname)) return route.fulfill({contentType:'text/html', body:html});
      if (origin === books && pathname === '/fixture.js') return route.fulfill({contentType:'application/javascript',body:js});
      if (origin === 'https://math.bodeebooks.com' && pathname === '/bodeeguard/launch') {
        if (request.method()==='POST' && request.postData()==='ticket=one-time')
          return route.fulfill({contentType:'text/html',body:'<p>Math Tutor opened</p>'});
      }
      if (origin === books && pathname === '/api/family-game-profile/') {
        const caller = request.headers().origin;
        if (![books,hub,fit].includes(caller)) return route.abort();
        const headers = {'access-control-allow-origin':caller,'access-control-allow-credentials':'true',
          'access-control-allow-methods':'POST','access-control-allow-headers':'content-type'};
        if (request.method()==='OPTIONS') return route.fulfill({status:204,headers});
        const body = request.postDataJSON();
        calls.push({caller,...body});
        const send = json=>route.fulfill({headers,json});
        if (differentFamily && body.action==='player')
          return route.fulfill({status:403,headers,json:{code:'different_family'}});
        if (body.action==='device-link') {
          if (body.operation==='request') return send({code:'010203',expiresAt:new Date(Date.now()+300000)});
          assert.ok(approved && body.confirmation==='300221');
          connected=true;
          pick(profiles[0]);
          return send({paired:true});
        }
        if (body.action==='player') return send({player});
        if (body.action==='progress') {
          if (!player || player.key!==body.playerKey || !options.sync) return send({enabled:false});
          if (body.summary) return send({enabled:true,version:options.revision,games:player.name==='Alex'?games:[]});
          const entries = body.area==='fit' ? [{item:'stamp',amount:155,savedAt:'2026-12-14T10:00:00Z'}]
            : [{item:'harvest',amount:4},{item:'fence-discipline-allstar-1',amount:640}];
          return send({enabled:true,version:options.revision,entries:player.name==='Alex'?entries:[]});
        }
        if (body.action==='tutor-plan') return send(freeOnly ? {} : player ? {manage:true,active:true} : {cents:1234,questions:100});
        if (body.action==='tutor-launch' || body.action==='math-practice') return send({ticket:'one-time'});
        if (body.action==='start') {
          const remainingSeconds = Math.min(45,player.remainingSeconds);
          if (remainingSeconds === 2) {
            player.allowed=false;
            player.remainingSeconds=0;
          }
          return send({id:'fixture-receipt',remainingSeconds});
        }
        if (body.action==='finish') return send({finished:true});
        if (body.action==='family') {
          if (body.operation==='add') {
            profiles.push({id:profiles.length?'b':'a',name:body.name,dailyMinutes:body.dailyMinutes,usedSeconds:0,revision:1});
            if(body.sync) {assert.equal(body.syncRevision,0);options.sync=true;options.revision++;}
          }
          if (body.operation==='minutes') profiles.find(c=>c.id===body.studentId).dailyMinutes=body.dailyMinutes;
          if (body.operation==='updates') {
            assert.equal(body.notice,options.notice);
            options.updates=body.enabled;
          }
          if (body.operation==='sync') { options.sync=body.enabled; options.revision++; }
          if (body.operation==='approve-device') {
            assert.equal(body.code,'010203');
            assert.equal(body.studentId,profiles[0].id);
            approved=true;
            return send({confirmation:'300221',expiresAt:new Date(Date.now()+300000)});
          }
          return send({differentFamily,connectedHere:!!player&&!differentFamily,profiles:profiles.map(p=>({...p,devices:connected && p.id==='a'?[{id:"browser-test",expiresAt:null}]:[],...(options.sync && p.name==='Alex'?{games}:{}),week:{gameSeconds:91,sessions:2,
            ...(options.sync?{workouts:2,peSeconds:330,listeningSeconds:81}:{})}})),timeZone:'America/Chicago',switching,options});
        }
        if (body.action==='pair' || body.action==='switch-player') {
          if (body.pin==='0123') switching.pin = true;
          pick(profiles.find(c=>c.id===body.studentId));
          return send({});
        }
        if (body.action==='status') return send({profile:player,switching});
        if (body.action==='switch-unlock' && body.value==='0123') return send({token:'temporary',profiles:[profiles[1]]});
      }
      if (sources.has(origin)) {
        const file = pathname==='/' ? '/index.html' : pathname;
        if (/^\/[\w/-]+\.(?:html|js|css|mjs)$/.test(file)) {
          const local = path.join(sources.get(origin),file);
          if (fs.existsSync(local)) return route.fulfill({path:local});
        }
      }
      return route.abort();
    });
    const click = name => page.getByRole('button',{name,exact:true}).click();
    const add = async name => {
      await page.locator('input[name=name]').fill(name);
      await click('Add child');
      await page.getByText('Choose '+name,{exact:true}).waitFor();
    };
    await page.goto(hub+'/');
    await page.locator('#familyLink').click();
    assert.equal(await page.getByLabel("Family plan and extras").count(),0);
    await click('Fixture Google');
    await page.getByText('Current plan · Free').waitFor();
    await page.getByText('No in-game purchases').waitFor();
    await page.getByText('Subscribe for $12.34/month').waitFor();
    await page.getByText("1 of 3 complete").waitFor();
    await page.getByRole("link",{name:"Add your first child"}).click();
    const sync=page.getByRole('checkbox',{name:/Save progress across devices/});
    assert.equal(await sync.isChecked(),false);
    await sync.check();
    await page.locator('input[name=name]').fill('Alex');
    await page.locator('input[name=minutes]').fill('12');
    await click('Add child');
    await page.getByText("2 of 3 complete").waitFor();
    await page.getByRole("heading",{name:"Your family’s week"}).waitFor();
    await click("Continue setup");
    assert.equal(profiles[0].dailyMinutes,12);
    assert.equal(options.sync,true);
    await page.locator('[name=pin]').waitFor();
    await click('Connect another device');
    await page.getByLabel('Device code').waitFor();
    assert.equal(await page.locator('input[name=pin]').count(),0);
    assert.equal(calls.some(c=>c.action==="pair"),false);
    await page.getByText(/Connect a device ·/).click();
    const updates = page.getByRole('checkbox',{name:/Send updates/});
    assert.equal(await updates.isChecked(),false);
    await updates.click();
    await page.getByText('Subscribed to parent updates.').waitFor();
    assert.equal(await updates.isChecked(),true);
    await updates.click();
    await page.getByText('Unsubscribed from parent updates.').waitFor();
    await page.getByText('Sync is on for all children.').waitFor();
    await page.getByText('2 · 5m 30s').waitFor();
    await page.getByText('Progress by game (1)').click();
    await page.getByText('Best 520 points').waitFor();
    await page.getByText(/list below starts when you turn on sync/).waitFor();
    await page.getByText('31s in the last 7 days · 1m 15s total · 2 sessions').waitFor();
    assert.equal(await updates.isChecked(),false);
    const second=await context.newPage();
    second.setDefaultTimeout(7000);
    await second.goto(books+'/family/?from=fit');
    await second.getByText(/Connecting a child.*Get a device code/).click();
    await second.getByRole('button',{name:'Get a device code'}).click();
    const code=await second.getByLabel('Device code').innerText();
    assert.equal(code,'010203');
    await page.getByText(/Connect a device ·/).click();
    await page.getByLabel('Device code').fill(code);
    await click('Approve for Alex');
    const confirmation=await page.getByLabel('Parent confirmation').innerText();
    assert.equal(confirmation,'300221');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await click("Check connection");
    await page.getByText(/No connected browser yet/).waitFor();
    assert.equal(await page.getByLabel('Parent confirmation').innerText(),confirmation);
    await second.getByLabel('Confirmation from parent').fill(confirmation);
    await second.getByRole('button',{name:'Connect this browser'}).click();
    await second.getByText('PE for Alex').waitFor({state:'attached'});
    await second.locator('#family-history').getByText('Across connected devices · 1 recent workouts').waitFor({state:'attached'});
    await second.close();
    await click("Check connection");
    await page.getByText(/Setup complete · 1 connected browser/).waitFor();
    assert.equal(await page.getByLabel("Setup checklist").count(),0);
    const expected=["entry_open","entry_chosen","signin_start","signin_done","profiles_loaded",
      "setup_open","child_submit","child_saved","entry_open","entry_chosen","code_request","code_shown",
      "device_submit","device_approved","approved_other","code_submit","code_connected"];
    assert.deepEqual(steps.slice().sort(),expected.sort());
    player=null;
    await click('Done');
    await click('Edit limit');
    await page.locator('input[name=minutes]').fill('5');
    await click('Save limit');
    await page.getByText(/5 min daily/).waitFor();
    await click('+ Add a player');
    await add('Sam');
    await click('Choose Alex');
    await page.locator('select').selectOption('set');
    await page.locator('[name=pin]').fill('0123');
    await page.locator('[name=repeat]').fill('0123');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await click('Sign out and open Game Hub');
    await page.getByText('Alex · 5 min left today').waitFor();
    await page.getByText('My game progress').click();
    await page.locator('#familyScores').getByText('Best 520 points').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    for (const [seconds, label] of [[86,'1m 26s'], [300,'5 min']]) {
      player.remainingSeconds = seconds;
      await context.addCookies([{name:'__Secure-bb-game-update',value:String(seconds),domain:'.bodeebooks.com',path:'/',secure:true}]);
      await page.getByText('Alex · '+label+' left today').waitFor();
    }
    assert.equal(await page.locator('#card-bodee-bikes .paintball-play').getAttribute('href'),books+'/play/family-bikes/');
    assert.equal(calls.some(c=>c.action==='start'),false);
    await page.goto(hub+'/runner.html');
    await page.locator('#mapProgressText').filter({hasText:'4/15 fields cleared'}).waitFor({state:'attached'});
    await click('Wear Orchard outfit');
    assert.equal(await page.locator('#orchardOutfit').getAttribute('aria-pressed'),'true');
    await page.goto(hub+'/baseball.html');
    await page.locator('#bestRecord').filter({hasText:'640'}).waitFor({state:'attached'});
    player.remainingSeconds=2;
    await page.goto(hub+'/connect4.html');
    await page.waitForFunction(()=>!document.documentElement.inert && window.BodeeFamily?.profile?.name==='Alex');
    assert.equal(calls.find(c=>c.action==='start').playerKey,'a'.repeat(32));
    assert.equal(await page.evaluate(()=>window.ProfileManager.getKey('score')),'bbg_family_'+'a'.repeat(32)+'_score');
    // Expiry should return to the hub. Opening a different title should be
    // refused before the next start, and PE must remain available.
    await page.getByText('Alex · 0 min left today').waitFor();
    await page.goto(hub+'/math-ascent.html');
    await page.getByText('Alex · 0 min left today').waitFor();
    assert.equal(calls.filter(c=>c.action==='start').length,3);
    await page.goto(fit+'/');
    await page.getByText('PE for Alex').waitFor({state:'attached'});
    await page.locator('#family-switch').click();
    assert.equal(await page.getByText('Use Sam’s profile').count(),0);
    await page.locator('#switch-secret').fill('0123');
    await click('Choose player');
    await click('Use Sam’s profile');
    await page.getByText('PE for Sam').waitFor({state:'attached'});
    await page.locator('#family-history').getByText('Across connected devices · 0 recent workouts').waitFor({state:'attached'});
    assert.ok(calls.filter(c=>c.caller===fit).every(c=>c.action==='player' || (c.action==='progress' && c.area==='fit')));
    assert.deepEqual(calls.filter(c=>c.action==='start').map(c=>c.title),['runner','baseball','connect4']);
    await page.locator('#family-account').click();
    await click('Fixture Google');
    await click('Choose Sam');
    assert.ok(await page.getByRole('radio',{name:'BodeeFit'}).isChecked());
    await page.getByRole('radio',{name:'Math Tutor'}).check();
    await click('Sign out and open Math Tutor');
    await click('Open Math Tutor');
    await page.getByText('Math Tutor opened').waitFor();
    freeOnly = true;
    options.plan = "guard";
    await context.addCookies([{name:'__Host-bodee-private', value:'1',url:books+'/',secure:true}]);
    await page.goto(books+'/');
    await page.getByText('Welcome back, Sam!').waitFor();
    await page.getByText('5 minutes of game time left today.').waitFor();
    await page.reload();
    await page.getByText('Welcome back, Sam!').waitFor();
    assert.equal(await page.getByText('Guest sign-up').count(),0);
    assert.equal(await page.getByRole('link',{name:'My fitness'}).getAttribute('href'),fit+'/');
    assert.equal(await page.getByRole('link',{name:'Continue playing'}).getAttribute('href'),hub+'/');
    assert.equal(await page.getByRole('link',{name:'My audiobooks'}).getAttribute('href'),'/books/');
    await page.getByRole('link',{name:'Switch player'}).click();
    await page.locator('#switch-secret').waitFor();
    assert.equal(await page.getByText('Use Sam’s profile').count(),0);
    await page.goto(books+'/?disabled');
    await page.getByRole('navigation',{name:'Main navigation'}).waitFor();
    const account = page.getByRole('link',{name:'Family account'});
    assert.equal(await account.count(),0);
    await page.goto(books+'/');
    for (const width of [1280,1181,946,800,390,320]) {
      await page.setViewportSize({width,height:740});
      await account.waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), 'Navigation fits '+width);
    }
    await click('Open menu');
    await page.getByRole('link',{name:'Family games'}).waitFor();
    await click('Close menu');
    await account.click();
    await page.getByRole('link',{name:/Back to BodeeBooks/}).waitFor();
    await click('Fixture Google');
    await click('Choose Alex');
    assert.equal(await page.getByRole('radio',{name:'Math Tutor'}).count(),0);
    await page.getByText("Current plan · BodeeGuard").waitFor();
    assert.equal(await page.getByRole("button",{name:/Subscribe for/}).count(),0);
    assert.equal(await page.getByRole("link",{name:"Manage BodeeGuard"}).getAttribute("href"),"/guard/account/");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole('radio',{name:'BodeeFit'}).check();
    await click('Sign out and open BodeeFit');
    await page.getByText('PE for Alex').waitFor({state:'attached'});
    for (const [game,name] of [['family-paintball','Family Paintball'],['tank-battle','Tank Battle'],['family-bikes','Bodee Bikes']]) {
      await page.goto(books+'/family/?from='+game);
      const path = '/play/'+game+'/?profiles=1';
      assert.equal(await page.getByRole('link',{name:'← Back to '+name}).getAttribute('href'),path);
      await click('Fixture Google');
      await click('Choose Sam');
      assert.equal(await page.getByRole('radio',{name}).count(),0);
      await click('Continue to '+name);
      await page.waitForURL(books+path);
      assert.equal(await page.evaluate(()=>sessionStorage.parent),undefined);
    }
    await page.goto(books+'/family/?from=math');
    await click('Fixture Google');
    await click('Choose Alex');
    await click('Sign out and open Long division');
    await click('Start practice');
    await page.getByText('Math Tutor opened').waitFor();
    assert.equal(calls.filter(c=>c.action==='math-practice').length,1);
    await page.goto(books+'/family/?from=//outside.invalid');
    await click('Fixture Google');
    await click('Choose Sam');
    await click('Sign out and open Game Hub');
    await page.waitForURL(hub+'/');
    await page.getByText('Sam · 5 min left today').waitFor();
    await page.reload();
    await page.getByText('Sam · 5 min left today').waitFor();
    // Change the adult in another tab while the child remains paired.
    const pe = await context.newPage();
    await pe.goto(fit+'/');
    await pe.getByText('PE for Sam').waitFor();
    differentFamily = true;
    await pe.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await pe.getByText('This browser is connected to another family').waitFor();
    assert.equal(await pe.locator('.home-grid').isVisible(),false);
    assert.equal(await pe.locator('#family-switch').isVisible(),false);
    assert.equal(await pe.getByText('PE for Sam').count(),0);
    await page.bringToFront();
    await page.goto(hub+'/connect4.html');
    await page.getByText('This browser is connected to another family').waitFor();
    assert.equal(await page.locator('#familyResults').isVisible(),false);
    assert.doesNotMatch(await page.locator('#welcomeName').innerText(),/Sam/);
    await page.getByRole('link',{name:/Review connection/}).click();
    await click('Fixture Google');
    await page.getByRole('button',{name:'Switch parent account'}).waitFor();
    assert.equal(await page.locator('[data-pick]').count(),0);
    assert.equal(await page.getByRole('button',{name:'Disconnect this browser',exact:true}).count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await click('Switch parent account');
    differentFamily = false;
    await click('Fixture Google');
    await page.getByRole('button',{name:'Disconnect this browser'}).waitFor();
    await page.getByRole('link',{name:'Keep connected'}).click();
    await page.getByRole('button',{name:'Choose Sam'}).waitFor();
    await pe.bringToFront();
    await pe.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await pe.getByText('PE for Sam').waitFor();
    await pe.close();
    await page.goto(hub+'/');
    await page.getByText('Sam · 5 min left today').waitFor();
    assert.equal(calls.filter(c=>c.action==='start').length,3);
    assert.equal(calls.filter(c=>c.action==='tutor-plan' && c.operation!=='read').length,0);
    assert.equal(steps.filter(s=>s==="child_saved").length,1);
    assert.equal(steps.filter(s=>s==="device_approved").length,1);
    assert.deepEqual(errors,[]);
  });
}

for (const [game,name] of [['family-bikes','Bodee Bikes'],['family-paintball','Family Paintball'],['tank-battle','Tank Battle']]) {
  test('X mobile visitor • '+name+' • busy, paused, consent, return and time lock',async t=>{
    const {js,html}=await fixture;
    const browser=await chromium.launch(process.env.FAMILY_CHROME==='1'?{channel:'chrome'}:{});
    t.after(()=>browser.close());
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},userAgent:'Mozilla/5.0 Twitter for Android'});
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    const errors=[],events=[],calls=[],profiles=[];
    let state='lookup',player=null;
    const options={pairing:true,sync:false,revision:0,plan:'free',updates:false,notice:'test-notice'};
    const switching={canSetPin:true,pin:false};
    const adult=game==='tank-battle', opt=game==='family-paintball';
    page.on('pageerror',e=>errors.push(e.message));
    await context.route('**/*',async route=>{
      const req=route.request(), {origin,pathname}=new URL(req.url());
      if(origin!==books) return route.abort();
      if(req.isNavigationRequest()) return route.fulfill({contentType:'text/html',body:html});
      if(pathname==='/fixture.js')return route.fulfill({contentType:'application/javascript',body:js});
      if(pathname==='/api/family-attribution/')return route.fulfill({status:204});
      if(pathname==='/api/analytics/'){events.push(req.postDataJSON());return route.fulfill({status:204});}
      if(req.method()!=='POST') return route.abort();
      const data=req.postDataJSON(), {action,operation}=data;
      calls.push(action);
      const send=(json,status=200)=>route.fulfill({json,status});
      if(pathname==='/api/game-demo/'){
        if(state==='expired')return send({ended:true,left:0},410);
        if(state==='busy'||state==='paused')return send({hold:state},503);
        return send({left:300000,started:false});
      }
      if(action==='status')return send({profile:player,switching,demoBusy:state==='lookup',demoEligible:!player && state!=='lookup' && state!=='protected'});
      if(action==='tutor-plan'){ assert.equal(operation,'read');return send({}); }
      if(action==='family'){
        if(operation==='add'){
          assert.equal(data.dailyMinutes,12);
          assert.equal(data.name,adult?'Parent':'Example');
          assert.equal(data.adult,undefined);
          profiles.push({id:'p',name:data.name,dailyMinutes:12,usedSeconds:0,revision:1,devices:[]});
        }
        if(operation==='updates') {assert.equal(data.notice,options.notice);options.updates=data.enabled;}
        return send({options,switching,profiles,timeZone:'America/Chicago'});
      }
      if(action==='pair'){
        assert.equal(data.pin,'0123');assert.equal(data.studentId,'p');
        switching.pin=true;player={...profiles[0],remainingSeconds:720,allowed:true};return send({paired:true});
      }
      return route.abort();
    });
    const path=books+'/play/'+game+'/?utm_source=x';
    const button=name=>page.getByRole('button',{name,exact:true});
    const guest=button('Play as guest');
    const busy=page.getByText('Guest demos are busy');
    await page.clock.install();
    await page.goto(path);
    await busy.waitFor();
    assert.equal(calls.includes('check'),false);
    state='busy';
    await page.clock.fastForward(27000);
    await page.waitForFunction(()=>document.body.innerText.includes('Guest demos are busy') && /about (3\d|40) seconds/.test(document.body.innerText));
    state='eligible';
    await page.clock.fastForward(42000);
    await guest.waitFor();
    assert.equal(calls.includes('launch'),false);
    state='busy';await guest.click();await busy.waitFor();
    state='eligible';await page.clock.fastForward(73000);await guest.waitFor();
    assert.equal(calls.filter(c=>c==='launch').length,1);
    state='paused';await page.reload();await page.getByText('Guest demos are paused').waitFor();
    const count=calls.length;
    await page.clock.fastForward(85000);assert.equal(calls.length,count);
    state='protected';await page.reload();await page.getByText(/Guest play isn’t available/).waitFor();
    assert.equal(await guest.count(),0);
    state='expired';await page.reload();await page.getByText('Keep playing for free').waitFor();
    await page.getByRole('link',{name:'Create a free family account'}).click();
    await button('Copy sign-in link').waitFor();
    assert.equal(await button('Get a device code').isVisible(),false);
    await button('Fixture Google').click();
    await page.getByText('Set up a player',{exact:true}).waitFor();
    if(adult) await page.getByLabel('Myself (adult)').check();
    else await page.locator('[name=name]').fill('Example');
    await page.locator('[name=minutes]').fill('12');
    await button(adult?'Add my player':'Add child').click();
    await page.locator('[name=pin]').fill('0123');
    await page.locator('[name=repeat]').fill('0123');
    const updates=page.getByRole('checkbox',{name:/Send updates/}),go=button('Continue to '+name);
    assert.equal(await updates.isChecked(),false);
    assert.equal(await page.locator('input[name=activity]').count(),0);
    const gap=(await go.boundingBox()).y-(await updates.boundingBox()).y;
    assert.ok(gap>0 && gap<220,'Email choice must precede the game button');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(opt) {await updates.click();await page.getByText('Subscribed to parent updates.').waitFor();assert.equal(await updates.isChecked(),true);}
    await go.click();await page.waitForURL(books+'/play/'+game+'/?profiles=1');
    const play=button('Play '+(game==='family-paintball'?'Paintball':name));
    await play.waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.parent),undefined);
    assert.equal(options.updates,opt);
    assert.equal(events.filter(e=>e.kind==='arrival'&&e.source==='x').length,1);
    for(const step of ['landing','busy','account','offered','email_choice'])
      assert.equal(events.filter(e=>e.kind==='x-game'&&e.step===step).length,1,step);
    player.allowed=false;player.remainingSeconds=0;player.reason='Daily game time used';
    const checks=calls.filter(c=>c==='check').length;
    await page.reload();await page.getByText('No game time left',{exact:true}).waitFor();
    assert.equal(await guest.count(),0);assert.equal(await play.count(),0);
    assert.equal(calls.filter(c=>c==='check').length,checks);
    await button('Change player').click();
    assert.equal(await page.getByLabel('Myself (adult)').count(),0);
    assert.equal(calls.filter(c=>c==='pair').length,1);
    assert.deepEqual(errors,[]);
  });
}

test('Bikes keeps the game destination while the original parent reviews this browser',async t=>{
  const {js,html}=await fixture;
  const browser=await chromium.launch(process.env.FAMILY_CHROME==='1'?{channel:'chrome'}:{});
  t.after(()=>browser.close());
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:360,height:780}});
  const page=await context.newPage();
  page.setDefaultTimeout(6500);
  const button=name=>page.getByRole('button',{name,exact:true});
  const path=books+'/family/?from=family-bikes';
  const actions=[];
  let connected=true, owner=false, fail=false, held=false, resume;
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',async route=>{
    const req=route.request(), {origin,pathname}=new URL(req.url());
    if(origin!==books)return route.abort();
    if(req.isNavigationRequest())return route.fulfill({contentType:'text/html',body:html});
    if(pathname==='/fixture.js')return route.fulfill({contentType:'application/javascript',body:js});
    if(pathname==='/api/analytics/'||pathname==='/api/family-attribution/')return route.fulfill({status:204});
    if(pathname!=='/api/family-game-profile/')return route.abort();
    const {action}=req.postDataJSON();
    actions.push(action);
    if(action==='family'&&req.postDataJSON().operation==='browser-help'){
      assert.deepEqual(req.postDataJSON(),{action:'family',operation:'browser-help',browserLabel:'BC109B80'});
      actions.push('help');
      if(fail)return route.fulfill({status:429,json:{error:'Please wait before requesting help again.'}});
      return route.fulfill({json:{requested:true}});
    }
    if(action==='family'&&held)await new Promise(resolve=>{resume=resolve;});
    if(action==='family'&&fail)return route.fulfill({status:503,json:{error:'offline'}});
    if(action==='forget'){
      assert.ok(owner && connected);
      connected=false;
      return route.fulfill({json:{forgotten:true}});
    }
    if(action==='status')return route.fulfill({json:{profile:null}});
    const data={profiles:[{id:'p',name:'Test Rider',dailyMinutes:12,usedSeconds:0,revision:1,devices:[]}],
      switching:{canSetPin:true,pin:true},options:{pairing:true,sync:false,revision:0,plan:'free',updates:false},
      browserLabel:connected?"BC109B80":undefined,differentFamily:connected&&!owner,connectedHere:connected&&owner};
    return route.fulfill({json:action==='tutor-plan'?{}:data});
  });
  await page.goto(path);
  await button('Fixture Google').click();
  await button('Switch parent account').waitFor();
  await page.getByText('current@example.test').waitFor();
  await button('Sign out').click();
  await page.waitForURL(books+'/');
  assert.equal(await page.evaluate(()=>sessionStorage.parent),undefined);
  assert.equal(connected,true);
  assert.equal(actions.includes('forget'),false);
  await page.goto(path);
  await button('Fixture Google').click();
  await button('Switch parent account').waitFor();
  connected=false;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await button('Choose Test Rider').waitFor();
  assert.equal(await button('Switch parent account').count(),0);
  assert.equal(await page.evaluate(()=>sessionStorage.parent),'yes');
  connected=true;
  await page.goto(books+'/play/family-bikes/');
  await page.getByRole('link',{name:'Review browser connection'}).waitFor();
  await page.getByText('current@example.test').waitFor();
  await button('Sign out').waitFor();
  connected=false;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.getByRole('heading',{name:'Who’s playing?'}).waitFor();
  assert.equal(await page.getByLabel('Player profile').inputValue(),'');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await button('Sign out').click();
  await page.waitForURL(books+'/');
  assert.equal(await page.evaluate(()=>sessionStorage.parent),undefined);
  assert.equal(actions.includes('forget'),false);
  assert.equal(actions.includes('pair'),false);
  connected=true;
  await page.goto(path);
  await button('Fixture Google').click();
  await button('Switch parent account').waitFor();
  await page.goto(books+'/play/family-bikes/');
  await page.getByRole('link',{name:'Review browser connection'}).click();
  await page.waitForURL(path);
  await page.getByText('current@example.test').waitFor();
  await page.getByText('Browser BC109B80',{exact:true}).first().waitFor();
  await page.getByText('Can’t remember the account?').click();
  assert.equal(actions.includes('help'),false);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  fail=true;
  await button('Send a help request').click();
  await page.getByText('Please wait before requesting help again.').waitFor();
  fail=false;
  await button('Send a help request').click();
  await page.getByText(/Request sent/).waitFor();
  assert.equal(await button('Send a help request').count(),0);
  assert.equal(actions.filter(a=>a==='help').length,2);
  assert.equal(await button('Choose Test Rider').count(),0);
  assert.equal(await button('Disconnect this browser').count(),0);
  const read=page.waitForRequest(r=>r.method()==='POST'&&r.postDataJSON()?.action==='family');
  held=true;
  await button('Check again').click();
  await read;
  await button('Checking…').waitFor();
  assert.ok(await button('Checking…').isDisabled());
  held=false;
  resume();
  await page.getByText(/Still connected to another family/).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await button('Choose Test Rider').count(),0);
  fail=true;
  await button('Check again').click();
  await page.getByText(/Couldn’t check the connection/).waitFor();
  fail=false;
  connected=false;
  await button('Check again').click();
  await page.getByText(/Connection checked. You can choose a player now/).waitFor();
  assert.equal(await page.getByText(/BC109B80|Request sent/).count(),0);
  await button('Choose Test Rider').waitFor();
  assert.equal(actions.includes('forget'),false);
  connected=true;
  await page.reload();
  await button('Switch parent account').click();
  await button('Fixture Google').waitFor();
  assert.equal(page.url(),path+'&review=1');
  await button('Fixture Google').click();
  await button('Switch parent account').waitFor();
  assert.equal(await button('Disconnect this browser').count(),0);
  await button('Switch parent account').click();
  owner=true;
  await button('Fixture Google').click();
  const disconnect=button('Disconnect this browser');
  await disconnect.waitFor();
  await button('Sign out').waitFor();
  page.once('dialog',d=>d.dismiss());
  await disconnect.click();
  await disconnect.waitFor();
  assert.equal(actions.includes('forget'),false);
  page.once('dialog',d=>d.accept());
  await disconnect.click();
  await button('Fixture Google').waitFor();
  assert.equal(page.url(),path);
  owner=false;
  await button('Fixture Google').click();
  await button('Choose Test Rider').waitFor();
  assert.equal(actions.filter(a=>a==='forget').length,1);
  assert.equal(actions.includes('pair'),false);
  assert.deepEqual(errors,[]);
});

test('free parents can change game time on the dashboard and from Bikes, with Daily Plan protected per player',async t=>{
  const {js,html}=await fixture;
  const browser=await chromium.launch(process.env.FAMILY_CHROME==='1'?{channel:'chrome'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(6000);
  const changes=[], errors=[];
  const button=name=>page.getByRole('button',{name,exact:true});
  const profiles=['Alex','Beth','Cameron','Devon','Ellie','Finn','Greg','Harper'].map((name,i)=>({
    name,id:'kid-'+i,planned:false,dailyMinutes:30,usedSeconds:i*60,revision:1,devices:[],week:{sessions:i,gameSeconds:120*i}
  }));
  let guard=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const r=route.request(),{origin,pathname}=new URL(r.url());
    if(origin!==books)return route.abort();
    if(r.isNavigationRequest())return route.fulfill({contentType:'text/html',body:html});
    if(pathname==='/fixture.js')return route.fulfill({contentType:'application/javascript',body:js});
    if(pathname==='/api/analytics/'||pathname==='/api/family-attribution/')return route.fulfill({status:204});
    if(pathname!=='/api/family-game-profile/')return route.abort();
    const data=r.postDataJSON();
    if(data.action==='tutor-plan')return route.fulfill({json:{}});
    if(data.action==='status')return route.fulfill({json:{profile:null}});
    if(data.operation==='minutes'){
      const item=profiles.find(p=>p.id===data.studentId);
      assert.ok(!item.planned);
      assert.equal(data.revision,item.revision);
      changes.push([item.name,data.dailyMinutes]);
      item.dailyMinutes=data.dailyMinutes;
      item.revision++;
    }
    const family={timeZone:'America/Chicago',profiles:profiles.map(p=>({...p,remainingSeconds:Math.max(0,p.dailyMinutes*60-p.usedSeconds)})),
      options:{sync:false,plan:guard?'guard':'free',pairing:true,revision:1},switching:{pin:true,canSetPin:true}};
    return route.fulfill({json:family});
  });
  const assertFits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const columns=()=>page.locator('[data-pick]').evaluateAll(list=>new Set(list.map(b=>Math.round(b.getBoundingClientRect().x))).size);
  await page.goto(books+'/family/');
  await button('Fixture Google').click();
  await button('Choose Alex').waitFor();
  assert.equal(await page.getByRole('link',{name:/BodeeGuard dashboard|Daily Plan/}).count(),0);
  assert.equal(await button('Edit limit').count(),8);
  assert.equal(await columns(),4);
  await assertFits();
  await button('Edit limit').first().click();
  const minutes=page.getByLabel('Daily game minutes');
  await button('45 min').click();
  assert.equal(await minutes.inputValue(),'45');
  await button('Cancel').click();
  assert.deepEqual(changes,[]);
  await button('Edit limit').first().click();
  await minutes.fill('241');
  await button('Save limit').click();
  assert.deepEqual(changes,[]);
  await minutes.fill('17');
  await button('Save limit').click();
  await page.getByText('17 min daily').waitFor();
  await page.getByText('Daily limit saved.').waitFor();
  assert.deepEqual(changes,[['Alex',17]]);
  await page.goto(books+'/play/family-bikes/');
  await page.getByLabel('Player profile').selectOption('kid-0');
  await page.getByText('17 min daily').waitFor();
  await page.getByRole('link',{name:'Manage game limits',exact:true}).click();
  await page.waitForURL(books+'/family/?from=family-bikes');
  await button('Choose Beth').waitFor();
  assert.equal(await columns(),4);
  await assertFits();
  for(const [width,n] of [[1024,2],[768,2],[390,1],[320,1]]){
    await page.setViewportSize({width,height:850});
    assert.equal(await columns(),n);
    await assertFits();
  }
  await button('Edit limit').nth(1).click();
  await button('60 min').click();
  await assertFits();
  await button('Save limit').click();
  await page.getByText('60 min daily').waitFor();
  assert.deepEqual(changes,[['Alex',17],['Beth',60]]);
  guard=true;profiles[0].planned=true;
  await page.reload();
  await page.getByText('17 min daily').waitFor();
  assert.equal(await button('Edit limit').count(),7);
  assert.equal(await page.getByRole('link',{name:'Daily Plan',exact:true}).getAttribute('href'),'/guard/dashboard/');
  await assertFits();
  assert.deepEqual(errors,[]);
});

test('parent PIN recovery waits for a parent request and handles missing email setup, lockout and expired PINs',async t=>{
  const {js,html}=await fixture;
  const browser=await chromium.launch(process.env.FAMILY_CHROME==='1'?{channel:'chrome'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:600},serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  let state={pin:true,unlocked:false,recovery:false}, requests=0;
  await page.route('**/*',async route=>{
    const req=route.request(),{origin,pathname}=new URL(req.url());
    if(origin!==books)return route.abort();
    if(req.isNavigationRequest())return route.fulfill({contentType:'text/html',body:html});
    if(pathname==='/fixture.js')return route.fulfill({contentType:'application/javascript',body:js});
    if(pathname!=='/api/parent-controls/')return route.abort();
    const {mode}=req.postDataJSON();
    if(mode==='status')return route.fulfill({json:state});
    if(mode==='request-reset'){
      requests++;
      return route.fulfill({status:429,json:{error:'Please wait before trying again.'}});
    }
    return route.fulfill({status:410,json:{error:'Request a new code.'}});
  });
  const dialog=page.getByRole('dialog');
  const button=name=>page.getByRole('button',{name,exact:true});
  await page.goto(books+'/account/');
  await button('Unlock').click();
  await dialog.getByLabel('Parent PIN',{exact:true}).waitFor();
  assert.equal(await button('Forgot PIN?').count(),0);
  await button('Cancel').click();
  state={...state,locked:true,recovery:true};
  await button('Unlock').click();
  await dialog.getByText(/Too many incorrect/).waitFor();
  await button('Forgot PIN?').click();
  await button('I already have a code').click();
  assert.equal(requests,0);
  assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
  await dialog.getByLabel('Six-digit email code').fill('001234');
  await dialog.getByLabel('New parent PIN').fill('1111');
  await dialog.getByLabel('Confirm new PIN').fill('1111');
  await button('Reset PIN').click();
  await dialog.getByText('Request a new code.').waitFor();
  await button('Email me a code').click();
  await dialog.getByText('Please wait before trying again.').waitFor();
  assert.equal(requests,1);
  await button('Cancel').click();
  state={...state,locked:false,needsRecovery:true};
  await button('Unlock').click();
  await dialog.getByText(/expired after a parent password change/).waitFor();
  assert.equal(await dialog.locator('input').count(),0);
  await button('Email me a code').waitFor();
  assert.equal(requests,1);
  await button('Cancel').click();
});

test('parent controls in Family, Bikes and Guard require approval, retry once and relock', async t=>{
  const {js,html}=await fixture;
  const browser=await chromium.launch(process.env.FAMILY_CHROME==='1'?{channel:'chrome'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  await page.addInitScript(()=>{if(!sessionStorage.started){sessionStorage.parent='yes';sessionStorage.started='yes';}});
  const button=name=>page.getByRole('button',{name,exact:true});
  const dialog=page.getByRole('dialog');
  const pinField=dialog.getByLabel('Parent PIN',{exact:true});
  const profiles=[{id:'alex',name:'Alex',dailyMinutes:30,usedSeconds:0,revision:1,devices:[]}];
  const writes=[],errors=[];
  let pin='',open=false,remembered=false;
  page.on('pageerror',e=>errors.push(e.message));
  let sent=0;
  const state=()=>({pin:!!pin,recovery:!!pin,unlocked:open,remaining:open?300000:0,
    ...(remembered?{dashboardRemaining:2592000000}:{})});
  await page.route('**/*',async route=>{
    const r=route.request(),{origin,pathname}=new URL(r.url());
    if(origin!==books)return route.abort();
    const reply=(json,status=200)=>route.fulfill({status,json});
    if(pathname==='/guard/dashboard/workspace/')return route.fulfill({contentType:'text/html',body:
      '<style>@media(max-width:900px){.sidebar{display:none}}@media(min-width:901px){#tab-mobile-more{display:none}}</style>'+
      '<div id="admin-dashboard"><aside class="sidebar"><div id="parent-controls-lock"></div></aside><section id="tab-mobile-more"><nav class="mobile-account-links"></nav></section></div>'+
      '<script src="/guard-admin/parent-unlock.js"></script><button id="time">Give time</button><script>document.getElementById("time").onclick=async function(){this.textContent="Checking";const r=await fetch("/guard/dashboard/bridge/",{method:"POST",signal:AbortSignal.timeout(150),body:JSON.stringify({action:"game-add-time"})});this.textContent=r.ok?"Saved":"Canceled";};</script>'});
    if(pathname==='/guard-admin/parent-unlock.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync('public/guard-admin/parent-unlock.js','utf8')});
    if(r.isNavigationRequest())return route.fulfill({contentType:'text/html',body:html});
    if(pathname==='/fixture.js')return route.fulfill({contentType:'application/javascript',body:js});
    if(pathname==='/api/analytics/'||pathname==='/api/family-attribution/')return route.fulfill({status:204});
    if(!['/guard/dashboard/bridge/','/api/parent-controls/','/api/family-game-profile/'].includes(pathname))return route.abort();
    const data=r.postDataJSON();
    if(pathname==='/api/parent-controls/'){
      if(data.mode==='setup'){assert.equal(pin,'');pin=data.value;open=true;}
      if(data.mode==='lock'){open=false;remembered=false;}
      if(data.mode==='unlock'){
        if(data.value!==pin)return reply({error:'Check the PIN and try again.'},403);
        open=true;
      }
      if(data.rememberDashboard===true){
        assert.ok(['setup','unlock'].includes(data.mode) && open);
        remembered=true;
      }
      if(data.mode==='request-reset'){sent++;return reply({sent:true});}
      if(data.mode==='reset'){
        if(data.code!=='032145')return reply({error:'Check your email code.'},403);
        pin=data.value;open=false;
        return reply({...state(),notified:true});
      }
      if(['remove','change'].includes(data.mode)){
        assert.ok(open);
        if(data.currentPin!==pin)return reply({error:'Enter your current PIN again.'},403);
        pin=data.value||'';open=false;
      }
      return reply(state());
    }
    const family={profiles,switching:{canSetPin:true,pin:!!pin,parentPin:true},timeZone:'America/Chicago',
      options:{pairing:true,revision:1,plan:'free',sync:false}};
    if(data.action==='tutor-plan')return reply({});
    if(data.action==='status')return reply({profile:null});
    if(data.action==='profiles'||data.operation==='read')return reply(family);
    if(!open && !(remembered && data.action==='game-add-time'))return reply({error:'Please unlock parent controls.'},428);
    writes.push(data.operation||data.action);
    if(data.operation==='minutes')profiles[0].dailyMinutes=data.dailyMinutes;
    if(data.action==='pair'){open=false;return reply({paired:true});}
    return reply(family);
  });
  const unlock=async(value='0123')=>{
    await pinField.fill(value);
    await dialog.getByRole('button',{name:'Unlock and continue'}).click();
  };
  const set=async(value)=>{
    await dialog.getByLabel('New parent PIN').fill(value);
    await dialog.getByLabel('Confirm new PIN').fill(value);
    await dialog.getByRole('button',{name:'Set PIN and continue'}).click();
  };
  await page.goto(books+'/family/');
  await button('Edit limit').click();await button('45 min').click();await button('Save limit').click();
  await dialog.getByText('Set your parent PIN').waitFor();
  const remember=dialog.getByRole('checkbox',{name:/Remember this browser/});
  assert.equal(await remember.count(),0);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  assert.deepEqual(writes,[]);
  await button('Save limit').click();await set('0123');
  await page.getByText('45 min daily').waitFor();
  await button('Lock now').click();
  await button('Edit limit').click();await button('60 min').click();await button('Save limit').click();
  await unlock('9999');await dialog.getByText('Check the PIN and try again.').waitFor();
  assert.deepEqual(writes,['minutes']);
  assert.equal(await pinField.inputValue(),'');
  assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
  await unlock();
  await page.getByText('60 min daily').waitFor();
  await button('Edit limit').click();await button('30 min').click();await button('Save limit').click();
  await page.getByText('30 min daily').waitFor();
  assert.deepEqual(writes,['minutes','minutes','minutes']);
  await button('Change PIN').click();
  await dialog.getByLabel('Current parent PIN').fill('9999');
  await dialog.getByLabel('New parent PIN').fill('9876');
  await dialog.getByLabel('Confirm new PIN').fill('9876');
  await dialog.getByRole('button',{name:'Save PIN'}).click();
  await dialog.getByText('Enter your current PIN again.',{exact:true}).waitFor();
  assert.equal(pin,'0123');
  await dialog.getByLabel('Current parent PIN').fill('0123');
  await dialog.getByLabel('New parent PIN').fill('9876');
  await dialog.getByLabel('Confirm new PIN').fill('9876');
  await dialog.getByRole('button',{name:'Save PIN'}).click();
  await button('Unlock').waitFor();
  assert.equal(open,false);
  await button('+ Add a player').click();await page.locator('[name=name]').fill('Sam');await button('Add child').click();
  await unlock('9876');await button('+ Add a player').waitFor();
  assert.equal(writes.at(-1),'add');
  await button('Remove PIN').click();
  await dialog.getByLabel('Current parent PIN').fill('9876');
  await dialog.getByRole('button',{name:'Remove PIN'}).click();
  await button('Unlock').waitFor();assert.equal(pin,'');
  await button('Unlock').click();await set('0123');
  await button('Lock now').click();
  await button('Unlock').waitFor();
  await page.goto(books+'/dashboard/');
  const frame=page.frameLocator('iframe');
  await frame.getByText('Give time').click();
  await dialog.waitFor();
  assert.equal(await remember.isChecked(),false);
  // Simulate taking longer to enter a PIN than the request timeout.
  await page.waitForTimeout(250);
  await unlock();
  await frame.getByText('Saved').waitFor();
  assert.equal(writes.at(-1),'game-add-time');
  const lock=frame.getByRole('button',{name:'Lock parent controls',exact:true});
  assert.equal(remembered,false);
  assert.equal(await page.getByText(/Parent controls open/).count(),0);
  await frame.locator('.mobile-account-links button').click();
  await lock.waitFor({state:'hidden'});

  // A rejected PIN never remembers this browser or repeats the change.
  const count=writes.length;
  await frame.getByText('Saved').click();
  await remember.check();
  await unlock('9999');
  await dialog.getByText('Check the PIN and try again.').waitFor();
  assert.equal(remembered,false);
  assert.equal(writes.length,count);
  assert.equal(await remember.isChecked(),true);
  assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
  await unlock();
  await dialog.waitFor({state:'hidden'});
  await frame.getByText('Saved').waitFor();
  assert.equal(remembered,true);
  await lock.waitFor();
  open=false; // The five-minute grant has expired.
  await page.setViewportSize({width:1280,height:800});
  await page.reload();
  await frame.locator('.sidebar button').waitFor();
  await frame.getByText('Give time').click();
  await frame.getByText('Saved').waitFor();
  assert.equal(writes.length,count+2);
  assert.equal(await dialog.count(),0);
  assert.equal(await page.getByText(/Parent controls open/).count(),0);
  assert.ok(await page.evaluate(()=>!JSON.stringify([localStorage,sessionStorage]).includes('0123')));

  // Even remembered sessions require a fresh PIN for account changes.
  await page.goto(books+'/account/');
  await page.getByText('Dashboard remembered in this browser').waitFor();
  await button('Remove computer').click();
  await pinField.waitFor();
  assert.equal(await remember.count(),0);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await page.goto(books+'/dashboard/');
  await frame.locator('.sidebar button').click();
  await lock.waitFor({state:'hidden'});
  assert.equal(remembered,false);
  await frame.getByText('Give time').click();
  assert.equal(await remember.isChecked(),false);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await frame.getByText('Canceled').waitFor();
  assert.equal(writes.length,count+2);

  // Setting a first PIN from the dashboard can also remember the browser.
  pin='';
  await frame.getByText('Canceled').click();
  await remember.check();
  await set('0123');
  await frame.getByText('Saved').waitFor();
  assert.equal(remembered,true);
  await lock.click();
  await lock.waitFor({state:'hidden'});
  await page.setViewportSize({width:390,height:844});
  await page.goto(books+'/account/');
  await button('Remove computer').click();
  await dialog.getByRole('button',{name:'Cancel'}).click();
  assert.notEqual(await page.title(),'Confirmed');
  await button('Remove computer').click();await unlock();
  await page.waitForFunction(()=>document.title==='Confirmed');
  await button('Lock now').click();await button('Unlock').waitFor();
  await page.goto(books+'/play/family-bikes/');
  await button('Use this profile').click();
  await button('Forgot PIN?').click();
  assert.equal(sent,0);
  await button('Email me a code').click();
  const codeField=dialog.getByLabel('Six-digit email code');
  await codeField.waitFor();
  assert.equal(sent,1);
  assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
  const reset=async code=>{
    await codeField.fill(code);
    await dialog.getByLabel('New parent PIN').fill('2244');
    await dialog.getByLabel('Confirm new PIN').fill('2244');
    await button('Reset PIN').click();
  };
  await reset('111111');
  await dialog.getByText('Check your email code.').waitFor();
  assert.equal(pin,'0123');
  assert.equal(await codeField.inputValue(),'');
  await reset('032145');
  await dialog.getByText('Your parent PIN has been reset').waitFor();
  await dialog.getByText(/Parent controls are locked on all devices/).waitFor();
  await button('Done').click();
  await button('Unlock').waitFor();
  assert.equal(open,false);
  assert.ok(!writes.includes('pair'));
  await button('Use this profile').click();await unlock('2244');
  await page.waitForFunction(()=>!sessionStorage.parent);
  assert.equal(writes.at(-1),'pair');
  assert.equal(open,false);
  assert.deepEqual(errors,[]);
});
