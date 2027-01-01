/* eslint-disable @typescript-eslint/no-require-imports -- Offline browser fixture. */
// Use the separate browser test installation. Clerk, profiles and all game
// traffic are simulated. A successful pair signs out WITHOUT a page reload.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium, webkit} = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const esbuild = require(process.env.ESBUILD_PATH || 'esbuild');

const auth = `
  import {useState} from 'react';
  let setParent;
  export const useReverification = callback => callback;
  export function useAuth() {
    const [parent, sign] = useState(sessionStorage.parent === "yes");
    setParent = sign;
    return {isLoaded:true, isSignedIn:parent, sessionId:parent ? "session" : null};
  }
  export const useClerk = () => ({loaded:true, signOut:async () => {
    if (window.failOnce) { window.failOnce = false; throw Error('Synthetic sign-out failure'); }
    delete sessionStorage.parent;
    setParent(false);
  }});
  const signIn = {
    status:"needs_first_factor",
    emailCode:{
      sendCode:async () => ({}),
      verifyCode:async () => { signIn.status = "complete"; return {}; }
    },
    reset:async () => ({}),
    finalize:async ({navigate}) => {
      sessionStorage.parent = "yes";
      navigate({session:{},decorateUrl:url=>url});
      return {};
    }
  };
  export const useSignIn = () => ({signIn,fetchStatus:"idle"});
  export const SignIn = () => <p>Parent password form</p>;
  export const UserButton = () => null;
  export const usePathname = () => location.pathname;
  export const isClerkAPIResponseError = () => false;
`;

async function bundle() {
  const {outputFiles} = await esbuild.build({
    write:false, bundle:true, outdir:'out', jsx:'automatic', minify:true,
    define:{'process.env.NODE_ENV':'"production"'},
    stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from "react-dom/client";
      import FamilyGameProfile from "./app/play/FamilyGameProfile";
      createRoot(document.getElementById("app")).render(
        <FamilyGameProfile game={location.pathname.split("/")[2]} publicFamily={location.search.includes("public=1")} timedLan />
      );
    `},
    plugins:[{name:'offline',setup(build) {
      build.onResolve({filter:/^(@clerk\/nextjs(\/errors)?|next\/navigation)$/},()=>({path:'auth',namespace:'mock'}));
      build.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:auth,loader:'tsx',resolveDir:process.cwd()}));
    }}],
  });
  const css = fs.readFileSync(path.resolve('app/globals.css'),'utf8') + outputFiles.find(f=>f.path.endsWith('.css')).text;
  return {
    js:outputFiles.find(f=>f.path.endsWith('.js')).text,
    html:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css +
      'html{--font-inter:Arial;--font-lora:Georgia}body{background:#07172b;color:white;padding:16px}main{max-width:430px;font-size:17px;line-height:1.5}</style>' +
      '<main id="app"></main><script src="/fixture.js"></script>',
  };
}

const fixture = bundle();
for (const engine of process.env.FAMILY_CHROME === '1' ? [chromium] : [chromium,webkit]) {
test(engine.name() + ' finds the correct timed host without a code, direct IP entry or solo launch', async t => {
  const {js,html} = await fixture;
  const browser = await engine.launch(process.env.FAMILY_CHROME === '1' ? {channel:'chrome'} : {});
  t.after(() => browser.close());
  const address='192.168.0.14',id='b'.repeat(32);
  const invitation='38fa95e0-e5fc-429f-92bf-408fad97d889.'+'a'.repeat(64);
  for (const [game,port] of [['family-paintball',8780],['tank-battle',8790],['family-bikes',8787]]) {
    for (const apple of [false,true]) {
      const page=await browser.newPage({hasTouch:true,viewport:{width:375,height:700},
        ...(apple?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15'}:{})});
      page.setDefaultTimeout(4500);
      const base='http://'+address+':'+port, handoff=base+'/timed/'+id+'/';
      const calls=[];
      // The family portal and browser permission dialog are synthetic. Do
      // not probe the developer's actual LAN or use a real paired account.
      await page.addInitScript(({base,id,game})=>{
        const real=window.fetch;
        window.fetch=async(url,opts)=>{
          if(url===base+'/lobby/'+id) return Response.json({game,id,timed:true,name:'Home match'});
          return real(url,opts);
        };
      },{base,id,game});
      await page.route('**/*',route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.href===handoff)return route.fulfill({body:'Joined',contentType:'text/html'});
        if(url.origin!=='https://family.test')return route.abort();
        if(url.pathname==='/fixture.js')return route.fulfill({body:js,contentType:'text/javascript'});
        if(url.pathname==='/play/'+game+'/')return route.fulfill({body:html,contentType:'text/html'});
        if(url.pathname==='/find')return route.fulfill({json:[{id,address,timed:true}]});
        if(url.pathname!=='/api/family-game-profile/')return route.abort();
        const body=req.postDataJSON();
        calls.push(body);
        if(body.action==='status')return route.fulfill({json:{profile:{name:'Alex',allowed:true,remainingSeconds:60,usedSeconds:0,dailyMinutes:1}}});
        if(body.action==='lan-find')return route.fulfill({json:{pass:'test',action:'/find'}});
        if(body.action==='lan-prepare')return route.fulfill({json:{invitation,handoff}});
        return route.abort();
      });
      await page.goto('https://family.test/play/'+game+'/?public=1&profiles=1'+(apple?'':'&lan=1'));
      if(apple)await page.locator('summary').filter({hasText:'Join LAN Game'}).tap();
      const section=page.getByLabel('Timed LAN games');
      await section.getByRole('button',{name:apple?/Join Windows game/:/Join Home match/}).tap();
      if(apple)await section.getByRole('link',{name:/Open timed Windows game/}).tap();
      await page.waitForURL(handoff+'#seat='+invitation+'&player=');
      assert.deepEqual(calls.map(x=>x.action),['status','lan-find','lan-prepare']);
      assert.deepEqual(calls.at(-1),{action:'lan-prepare',game,address,roomId:id});
      await page.close();
    }
  }
});

  test(engine.name() + ' sets a PIN, signs out, and checks the parent before showing siblings', async t => {
    const {js,html} = await fixture;
    const browser = await engine.launch(process.env.FAMILY_CHROME === '1' ? {channel:'chrome'} : {});
    t.after(() => browser.close());
    const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const players = [{id:'a',name:'Alex'}, {id:'b',name:'Sam'}];
    const switching = { canSetPin:true, pin:false, password:true, locked:false };
    const actions = [];
    let current = players[0];
    await page.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== 'https://family.test') return route.abort();
      if (url.pathname === '/fixture.js') return route.fulfill({body:js,contentType:'text/javascript'});
      if (url.pathname === '/play/family-paintball/') return route.fulfill({body:html,contentType:'text/html'});
      if (url.pathname !== '/api/family-game-profile/') return route.abort();
      const data = req.postDataJSON();
      actions.push(data.action);
      if (data.action === 'profiles') return route.fulfill({json:{profiles:players,switching}});
      if (data.action === 'pair' && data.studentId === 'a' && data.pin === '0123') {
        switching.pin = true;
        return route.fulfill({json:{paired:true}});
      }
      if (data.action === 'status') return route.fulfill({json:{switching,profile:{
        name:current.name,allowed:true,remainingSeconds:300,usedSeconds:0,dailyMinutes:5,
      }}});
      if (data.action === 'switch-unlock') {
        if (!['0123','synthetic-password'].includes(data.value)) return route.fulfill({status:403,json:{error:'Try again.'}});
        return route.fulfill({json:{token:'one-use',profiles:players.filter(player=>player.id!==current.id)}});
      }
      if (data.action === 'switch-player' && data.token === 'one-use' && data.studentId === 'b') {
        current = players[1];
        return route.fulfill({json:{paired:true}});
      }
      return route.abort();
    });
    const button = name => page.getByRole('button',{ name, exact:true });
    const fit = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.addInitScript(()=>{sessionStorage.parent='yes';});
    await page.goto('https://family.test/play/family-paintball/?profiles=1');
    await page.getByLabel('Child profile').selectOption('a');
    await page.getByLabel('Switching players').selectOption('set');
    await page.getByLabel('New PIN').fill('0123');
    await page.getByLabel('Confirm PIN').fill('1234');
    await button('Save and use this profile').click();
    await page.getByRole('alert').waitFor();
    assert.deepEqual(actions,['profiles']);
    await fit();
    await page.getByLabel('Confirm PIN').fill('0123');
    await button('Save and use this profile').click();
    await button('Play Paintball').waitFor();
    await page.getByRole('heading',{name:'Alex’s game time'}).waitFor();
    await button('Change player').click();
    const field = page.getByLabel('Family Games PIN',{exact:true});
    await field.fill('1111');
    await button('Choose player').click();
    await page.getByText('Try again.').waitFor();
    assert.equal(await field.inputValue(),'');
    assert.doesNotMatch(await page.locator('main').textContent(),/Sam/);
    await fit();
    await field.fill('0123');
    await button('Choose player').click();
    await button('Use Sam’s profile').waitFor();
    await button('Cancel').click();
    await button('Play Paintball').waitFor();
    const other = await page.context().newPage();
    other.setDefaultTimeout(5000);
    await other.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/fixture.js') return route.fulfill({body:js,contentType:'text/javascript'});
      if (path === '/play/tank-battle/') return route.fulfill({body:html,contentType:'text/html'});
      if (path !== '/api/family-game-profile/' || route.request().postDataJSON().action !== 'status') return route.abort();
      return route.fulfill({json:{switching,profile:{...current,allowed:true,remainingSeconds:300,usedSeconds:0,dailyMinutes:5}}});
    });
    await other.goto('https://family.test/play/tank-battle/?profiles=1');
    await other.getByRole('heading',{name:'Alex’s game time'}).waitFor();
    await other.getByRole('button',{name:'Play Tank Battle'}).waitFor();
    await page.bringToFront();
    await button('Change player').click();
    await field.fill('0123');
    await button('Choose player').click();
    await button('Use Sam’s profile').click();
    await page.getByRole('heading',{name:'Sam’s game time'}).waitFor();
    await other.getByRole('heading',{name:'Sam’s game time'}).waitFor();
    await other.close();
    assert.deepEqual(actions,['profiles','pair','status','switch-unlock','switch-unlock','switch-unlock','switch-player','status']);
    assert.equal(await page.evaluate(()=>sessionStorage.parent),undefined);
    await page.setViewportSize({width:1280,height:800});
    await button('Change player').click();
    await button('Use parent password').click();
    await page.getByLabel('BodeeGuard parent password').fill('synthetic-password');
    await button('Choose player').click();
    await button('Use Alex’s profile').waitFor();
    await fit();
    await button('Cancel').click();
    await button('Change player').click();
    await button('Sign in to reset PIN').click();
    await button('Email me a code').waitFor();
    await button('Back to Sam').click();
    await page.getByRole('heading',{name:'Sam’s game time'}).waitFor();
    assert.equal(actions.filter(a=>a==='pair').length,1);
  });

  test(engine.name() + ' explains a shared schedule lock and restores play on mobile', async t => {
    const {js,html} = await fixture;
    const browser = await engine.launch(process.env.FAMILY_CHROME === '1' ? {channel:'chrome'} : {});
    t.after(() => browser.close());
    const games = {'family-paintball':'Paintball','tank-battle':'Tank Battle','family-bikes':'Bodee Bikes'};
    for (const [game, name] of Object.entries(games)) {
      const page = await browser.newPage({viewport:{width:320,height:680},hasTouch:true});
      page.setDefaultTimeout(5000);
      const profile = {name:'Alex', allowed:false, reason:'This activity is outside its allowed days or hours.',
        remainingSeconds:3600, usedSeconds:0, dailyMinutes:60};
      const calls = [];
      const url = 'https://family.test/play/' + game + '/?public=1';
      await page.route('**/*', route => {
        const req = route.request(), path = new URL(req.url()).pathname;
        if (path === '/fixture.js') return route.fulfill({body:js,contentType:'text/javascript'});
        if (path === '/play/' + game + '/') return route.fulfill({body:html,contentType:'text/html'});
        if (path !== '/api/family-game-profile/') return route.abort();
        const {action} = req.postDataJSON();
        calls.push(action);
        if (action==='profiles') return route.fulfill({json:{profiles:[{...profile,id:'a'}]}});
        if (action==='pair') return route.fulfill({json:{paired:true}});
        if (action==='status') return route.fulfill({json:{profile}});
        if (action==='start' || action==='bikes-start') {
          profile.allowed=false;
          profile.reason='Outside family game hours';
          return route.fulfill({status:403,json:{error:'BodeeGuard: '+profile.reason}});
        }
        return route.abort();
      });
      const button = name => page.getByRole('button',{name,exact:true});
      const locked = async () => {
        await button('Check again').waitFor();
        assert.equal(await page.getByRole('button',{name:/^Play /}).count(),0);
        assert.equal(await page.locator('a[href^="/play/"], summary').count(),0);
        assert.equal(await page.getByText(/left today/).count(),0);
        assert.equal(await page.getByRole('link',{name:'Manage children and game limits'}).getAttribute('href'),'/family/?from='+game);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      };
      await page.addInitScript(()=>{sessionStorage.parent='yes';});
      await page.goto(url);
      await page.getByText('Outside game hours').waitFor();
      await button('Use this profile').tap();
      await locked();
      await page.getByText(/All Family Games are locked/).waitFor();
      await button('Check again').tap();
      await page.getByText(/still locked/).waitFor();
      assert.deepEqual(calls,['profiles','pair','status','status']);
      profile.allowed=true;
      profile.reason='';
      await button('Check again').tap();
      const play = button('Play '+name);
      await play.waitFor();
      assert.equal(await page.getByText(/still locked|Outside game hours/).count(),0);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const other = page.getByRole('navigation',{name:'Other games'});
      assert.equal(await other.getByRole('link').count(),2);
      for (const [id,label] of Object.entries(games)) {
        if (id!==game) assert.equal(await other.getByRole('link',{name:label}).getAttribute('href'),
          '/play/'+id+'/'+(id==='family-bikes'?'':'?profiles=1'));
      }
      // Simulate the end of the allowed window just as the player taps Play.
      await play.tap();
      await locked();
      assert.deepEqual(calls.slice(-2),[game==='family-bikes'?'bikes-start':'start','status']);
      profile.reason='Daily game time used';
      profile.remainingSeconds=0;
      profile.usedSeconds=3600;
      await button('Check again').tap();
      await page.getByText('No game time left').waitFor();
      await locked();
      profile.reason='Finish today’s required schoolwork';
      await button('Check again').tap();
      await page.getByText(profile.reason).waitFor();
      await locked();
      await button('Change player').tap();
      await page.getByText('Parent password form').waitFor();
      await button('Back to Alex').tap();
      await locked();
      await page.close();
    }
  });

  test(engine.name() + ' keeps game conflicts separate from parent-only player changes', async t => {
    const {js,html} = await fixture;
    const browser = await engine.launch(process.env.FAMILY_CHROME === '1' ? {channel:'chrome'} : {});
    t.after(() => browser.close());
    for (const game of ['family-paintball','tank-battle','family-bikes']) {
      const page = await browser.newPage({viewport:{width:360,height:760}});
      page.setDefaultTimeout(5000);
      const profile = {name:'Alex',allowed:true,remainingSeconds:600,usedSeconds:3000,dailyMinutes:60};
      const calls = [];
      await page.route('**/*', route => {
        const req = route.request(), url = new URL(req.url());
        if (url.origin !== 'https://family.test') return route.abort();
        if (url.pathname === '/fixture.js') return route.fulfill({body:js,contentType:'text/javascript'});
        if (url.pathname === '/play/' + game + '/') return route.fulfill({body:html,contentType:'text/html'});
        if (url.pathname === '/api/email-limit/' && req.method()==='POST') return route.fulfill({status:204});
        if (url.pathname !== '/api/family-game-profile/') return route.abort();
        const data = req.postDataJSON();
        calls.push(data);
        if (data.action === 'status') return route.fulfill({json:{profile}});
        if (data.action === 'lan-find') return route.fulfill({status:503,json:{}});
        if (data.action === 'profiles') return route.fulfill({json:{profiles:[{id:'a',name:'Alex'},{id:'b',name:'Sam'}]}});
        if (data.action === 'pair' && data.studentId === 'b') {
          profile.name = 'Sam';
          return route.fulfill({json:{paired:true}});
        }
        if (['start','bikes-start'].includes(data.action)) {
          return route.fulfill({status:409,json:{error:'BodeeGuard: Close the other game before opening another.'}});
        }
        return route.abort();
      });
      const button = name => page.getByRole('button',{name,exact:true});
      const fit = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 1));
      await page.goto('https://family.test/play/' + game + '/?profiles=1');
      const launch = button('Play '+({'family-bikes':'Bodee Bikes','family-paintball':'Paintball','tank-battle':'Tank Battle'})[game]);
      await launch.click();
      await page.getByText(/45 seconds/).waitFor();
      await fit();
      await button('Change player').click();
      await button('Email me a code').waitFor();
      await fit();
      assert.equal(await page.getByRole('alert').count(),0);
      assert.doesNotMatch(await page.locator('main').textContent(),/\bSam\b/);
      await button('Password').click();
      await page.getByText('Parent password form').waitFor();
      await button('Back to Alex').click();
      await launch.waitFor();
      assert.deepEqual(calls.map(c=>c.action),['status',game==='family-bikes'?'bikes-start':'start']);
      await button('Change player').click();
      await page.getByLabel('Parent email address').fill('parent@example.test');
      await button('Email me a code').click();
      await page.getByLabel('6-digit code').fill('123456');
      await button('Verify and choose player').click();
      await page.getByLabel('Child profile').waitFor();
      assert.ok(await button('Use this profile').isDisabled());
      await page.getByLabel('Child profile').selectOption('b');
      if (game === 'tank-battle') await page.evaluate(()=>{ window.failOnce = true; });
      await button('Use this profile').click();
      if (game === 'tank-battle') {
        await page.getByText(/parent account is still open/).waitFor();
        assert.equal(await launch.count(),0);
        await button('Finish signing out').click();
      }
      await page.getByRole('heading',{name:'Sam’s game time'}).waitFor();
      await launch.waitFor();
      assert.equal(await page.evaluate(()=>sessionStorage.parent),undefined);
      assert.equal(await page.getByLabel('Parent email address').count(),0);
      assert.equal(await page.getByLabel('Child profile').count(),0);
      assert.deepEqual(calls.slice(2),[{action:'profiles'},{action:'pair',studentId:'b'},{action:'status'}]);
      {
        const lan = page.locator('summary').filter({hasText:'Join LAN Game'});
        const search = page.waitForRequest(req=>req.postDataJSON()?.action === 'lan-find');
        await lan.click();
        await search;
        await lan.click();
        await page.getByLabel('Timed LAN games').waitFor({state:'detached'});
      }
      await page.goto("https://family.test/play/" + game + "/?profiles=1&public=1");
      const manage = page.getByRole("link",{name:"Manage children and game limits"});
      assert.equal(await manage.getAttribute("href"),"/family/?from="+game);
      {
        const searches = () => calls.filter(call=>call.action === 'lan-find').length;
        assert.equal(searches(),1, 'No automatic search on a public profile');
        const request = page.waitForRequest(req=>req.postDataJSON()?.action === 'lan-find');
        await page.locator('summary').filter({hasText:'Join LAN Game'}).click();
        assert.equal((await request).postDataJSON().game,game);
        await page.getByLabel('Timed LAN games').waitFor();
        await fit();
      }
      await page.close();
    }
  });
}
