import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import ts from 'typescript';

function load(file, mocks={}) {
  const filename=path.resolve(file), localRequire=createRequire(filename), mod=new Module(filename);
  mod.filename=filename;mod.require=name=>mocks[name]||(name==='./visible-viewport'?load('app/guard/dashboard/visible-viewport.ts'):name==='./navigation'?load('app/guard/dashboard/navigation.ts'):localRequire(name));
  mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,filename);
  return mod.exports;
}
test('dashboard refuses insecure API addresses before requesting or transmitting a parent token', async () => {
  const savedUrl=process.env.BODEEGUARD_COMMERCIAL_API_URL, savedFetch=globalThis.fetch;
  let tokens=0, requests=0;
  const {cloudApi}=load('app/guard/dashboard/cloud-api.ts',{'server-only':{},'@clerk/nextjs/server':{auth:async()=>({isAuthenticated:true,getToken:async()=>{tokens++;return 'synthetic-parent-token';}})}});
  globalThis.fetch=async(url,init)=>{requests++;assert.equal(url,'https://api.example/v1/account/dashboard/messages');assert.equal(init.redirect,'error');assert.equal(init.headers.Authorization,'Bearer synthetic-parent-token');return new Response('{}',{status:200});};
  try {
    for(const url of ['http://api.example','https://user:secret@api.example','https://api.example?token=secret','https://api.example#fragment']){
      process.env.BODEEGUARD_COMMERCIAL_API_URL=url;await assert.rejects(cloudApi('/messages'),/secure HTTPS/);
    }
    assert.equal(tokens,0);assert.equal(requests,0);
    process.env.BODEEGUARD_COMMERCIAL_API_URL='https://api.example';await cloudApi('/messages');assert.equal(tokens,1);assert.equal(requests,1);
  }finally{globalThis.fetch=savedFetch;if(savedUrl===undefined)delete process.env.BODEEGUARD_COMMERCIAL_API_URL;else process.env.BODEEGUARD_COMMERCIAL_API_URL=savedUrl;}
});
test('parent workspace delegates microphone access only to its own authenticated frame',async()=>{
  let authenticated=true;
  const route=load('app/guard/dashboard/workspace/route.ts',{
    './styles.json':{default:JSON.parse(fs.readFileSync('app/guard/dashboard/workspace/styles.json','utf8'))},
    '@/shared/guard-domain': load('shared/guard-domain.ts'),
    '@clerk/nextjs/server':{auth:async()=>({isAuthenticated:authenticated}),currentUser:async()=>({firstName:'Test parent'})},
    '../cloud-api':{cloudApi:async()=>({ready:true}),CloudApiError:class extends Error{}},
    '../generated/workspace.json':{default:{html:'<head></head><main class="main-content"></main>'}},'../generated/media.json':{default:{}},
    '../dashboardNotice':{dashboardNotice:()=>'<p>Sign in</p>'},'../dashboardLoading':{dashboardLoading:'<p>Loading</p>'}
  });
  const request=new Request('https://guard.example/guard/dashboard/workspace/',{headers:{'sec-fetch-dest':'iframe'}});
  const response=await route.GET(request);assert.equal(response.status,200);assert.equal(response.headers.get('permissions-policy'),'microphone=(self)');assert.match(response.headers.get('content-security-policy'),/media-src blob:/);assert.equal(response.headers.get('cache-control'),'private, no-store');
  authenticated=false;assert.equal((await route.GET(request)).status,401);
  const ParentWorkspace=load('app/guard/dashboard/ParentWorkspace.tsx',{
    react:{useRef:()=>({current:null}),useState:()=>[true,()=>{}],useEffect(){}},'@clerk/nextjs':{useAuth:()=>({isLoaded:true,getToken:async()=>null})},
    'next/image':{default:props=>props},'./workspace.module.css':{default:{}}
  }).default;
  const frame=ParentWorkspace({});assert.equal(frame.type,'iframe');assert.ok(frame.props.allow.includes("microphone 'self'"));assert.equal(frame.props.src,'/guard/dashboard/workspace/');assert.match(frame.props.sandbox,/allow-same-origin/);
});
test('remote computer commands require the parent session and same origin, and forward no submitted authority', async () => {
  let authenticated = false; const calls = [];
  const { POST } = load('app/guard/dashboard/bridge/route.ts', {
    '../notification-cookie': load('app/guard/dashboard/notification-cookie.ts'),
    '@clerk/nextjs/server': { auth: async () => ({ isAuthenticated: authenticated }) },
    '../cloud-api': { CloudApiError: class extends Error {}, cloudApi: async (...args) => { calls.push(args); return { delivery: 'pending' }; } },
  });
  const input = { action: 'computer-command', kind: 'close', deviceId: '11111111-1111-4111-8111-111111111111', revision: 4,
    requestId: '22222222-2222-4222-8222-222222222222', householdId: 'foreign', token: 'untrusted', path: '/admin', method: 'DELETE' };
  const request = (origin = 'https://guard.example', site = 'same-origin') => new Request('https://guard.example/guard/dashboard/bridge', {
    method: 'POST', headers: { origin, 'sec-fetch-site': site, 'content-type': 'application/json' }, body: JSON.stringify(input),
  });
  assert.equal((await POST(request())).status, 401); assert.equal(calls.length, 0);
  authenticated = true;
  assert.equal((await POST(request('https://other.example'))).status, 403);
  assert.equal((await POST(request('https://guard.example', 'cross-site'))).status, 403); assert.equal(calls.length, 0);
  const result = await POST(request()); assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  assert.equal(calls[0][0], '/computers/command'); assert.equal(calls[0][1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0][1].body), { kind: 'close', deviceId: input.deviceId, revision: 4, requestId: input.requestId });
});
test('dashboard errors have standalone styling, safe text and usable full-page recovery links',()=>{
  const {dashboardNotice}=load('app/guard/dashboard/dashboardNotice.ts');
  const unavailable=dashboardNotice('database secret',503);
  assert.match(unavailable,/<style>/);assert.match(unavailable,/color:#f4f2ff/);
  assert.match(unavailable,/href="\/guard\/dashboard\/" target="_top"/);
  assert.ok(!unavailable.includes('database secret'));
  const session=dashboardNotice('expired',401);
  assert.match(session,/Sign in/);assert.match(session,/connection-recovery.js/);
  assert.ok(dashboardNotice('<script>attack</script>',403).includes('&lt;script&gt;'));
});
test('account retry renews the token then performs a real reload, including a failed renewal',async()=>{
  const previous=globalThis.window;let reloads=0,renewals=0,fail=false;
  globalThis.window={location:{reload(){reloads++;}}};
  try {
    const Retry=load('app/guard/AccountRetry.tsx',{
      react:{useState:()=>[false,()=>{}]},
      '@clerk/nextjs':{useAuth:()=>({getToken:async options=>{assert.equal(options.skipCache,true);renewals++;if(fail)throw Error('offline');return 'synthetic';}})}
    }).default;
    await Retry({}).props.onClick();assert.equal(reloads,1);assert.equal(renewals,1);
    fail=true;await Retry({}).props.onClick();assert.equal(reloads,2);
  }finally{globalThis.window=previous;}
});

test('dashboard opened in a background tab waits for visibility before renewing and mounting its frame', async () => {
  const previous = { window: globalThis.window, document: globalThis.document, setTimeout: globalThis.setTimeout };
  const doc = new EventTarget(), win = new EventTarget(); doc.hidden = true;
  win.location = { origin: 'https://guard.example', assign() {} };
  let effect, renewals = 0; const ready = [];
  globalThis.window = win; globalThis.document = doc; globalThis.setTimeout = () => 0;
  try {
    const ParentWorkspace = load('app/guard/dashboard/ParentWorkspace.tsx', {
      react: { useRef: () => ({ current: null }), useState: () => [false, value => ready.push(value)], useEffect: fn => { effect ||= fn; } },
      '@clerk/nextjs': { useAuth: () => ({ isLoaded: true, getToken: async () => { renewals++; return 'synthetic'; } }) },
      'next/image': { default: props => props },
      './workspace.module.css': { default: {} },
    }).default;
    ParentWorkspace({}); const cleanup = effect();
    await Promise.resolve(); assert.equal(renewals, 0); assert.deepEqual(ready, []);
    doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
    for (let n = 0; n < 10; n++) await Promise.resolve();
    assert.equal(renewals, 1); assert.deepEqual(ready, [true]);
    cleanup();
  } finally { Object.assign(globalThis, previous); }
});

test('hiding during initial auth renewal does not mount a background dashboard and can resume immediately', async () => {
  const previous = { window: globalThis.window, document: globalThis.document, setTimeout: globalThis.setTimeout };
  const doc = new EventTarget(), win = new EventTarget(); doc.hidden = false;
  win.location = { origin: 'https://guard.example', assign() {} };
  let effect, resolveToken, renewals = 0; const ready = [];
  const token = new Promise(resolve => { resolveToken = resolve; });
  globalThis.window = win; globalThis.document = doc; globalThis.setTimeout = () => 0;
  try {
    const ParentWorkspace = load('app/guard/dashboard/ParentWorkspace.tsx', {
      react: { useRef: () => ({ current: null }), useState: () => [false, value => ready.push(value)], useEffect: fn => { effect ||= fn; } },
      '@clerk/nextjs': { useAuth: () => ({ isLoaded: true, getToken: () => { renewals++; return token; } }) },
      'next/image': { default: props => props },
      './workspace.module.css': { default: {} },
    }).default;
    ParentWorkspace({}); const cleanup = effect();
    doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange')); resolveToken('synthetic');
    for (let n = 0; n < 10; n++) await Promise.resolve();
    assert.deepEqual(ready, []);
    doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
    for (let n = 0; n < 10; n++) await Promise.resolve();
    assert.equal(renewals, 2); assert.deepEqual(ready, [true]); cleanup();
  } finally { Object.assign(globalThis, previous); }
});


test('a trusted rejected read forces renewal even just after opening; foreign frames cannot renew or force sign-out', async () => {
  const previous={window:globalThis.window,document:globalThis.document,setTimeout:globalThis.setTimeout};
  const doc=new EventTarget(),win=new EventTarget();doc.hidden=false;
  const redirects=[],posted=[],frame={postMessage:(...args)=>posted.push(args)};let renewals=0,effect,token='synthetic';
  win.location={origin:'https://guard.example',replace:url=>redirects.push(url)};
  globalThis.window=win;globalThis.document=doc;globalThis.setTimeout=()=>0;
  const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
  try {
    const Workspace=load('app/guard/dashboard/ParentWorkspace.tsx',{
      react:{useRef:()=>({current:{contentWindow:frame}}),useState:()=>[false,()=>{}],useEffect:fn=>{effect ||= fn;}},
      '@clerk/nextjs':{useAuth:()=>({isLoaded:true,isSignedIn:false,getToken:async()=>{renewals++;if(token instanceof Error)throw token;return token;}})},
      'next/image':{default:props=>props},'./workspace.module.css':{default:{}}
    }).default;
    Workspace({});const cleanup=effect();await flush();assert.equal(renewals,1);
    const signal=(source=frame,origin=win.location.origin)=>win.dispatchEvent(Object.assign(new Event('message'),{source,origin,data:{type:'bodeeguard-renew-session',reason:'authentication'}}));
    signal({},win.location.origin);signal(frame,'https://foreign.example');await flush();assert.equal(renewals,1);
    signal();await flush();assert.equal(renewals,2);assert.equal(redirects.length,0);
    assert.ok(posted.every(([data,origin])=>Object.keys(data).join()==='type'&&data.type==='bodeeguard-session-ready'&&origin===win.location.origin));
    token=new Error('offline');signal();await flush();assert.equal(redirects.length,0,'network trouble is not a confirmed sign-out');
    token=null;signal();await flush();assert.equal(redirects.length,1);assert.match(redirects[0],/sign-in/);cleanup();
  } finally {Object.assign(globalThis,previous);}
});


for (const hidden of [false, true]) test('a confirmed session opens on first visibility and can renew immediately, initially hidden=' + hidden, async () => {
  const previous = { window: globalThis.window, document: globalThis.document, setTimeout: globalThis.setTimeout };
  const win = new EventTarget(), doc = new EventTarget(), posted = [], ready = [], calls = [];
  const frame = { postMessage: (...args) => posted.push(args) };
  win.location = { origin: 'https://guard.example' };
  doc.hidden = hidden;
  let effect, resolve;
  const token = new Promise(done => { resolve = done; });
  const getToken = options => { calls.push(options); return token; };
  globalThis.window = win; globalThis.document = doc; globalThis.setTimeout = () => 0;
  try {
    const Workspace = load('app/guard/dashboard/ParentWorkspace.tsx', {
      react: { useRef: () => ({ current: { contentWindow: frame } }), useState: () => [false, value => ready.push(value)], useEffect: fn => { effect ||= fn; } },
      '@clerk/nextjs': { useAuth: () => ({ isLoaded: true, isSignedIn: true, getToken }) },
      'next/image': { default: props => props }, './workspace.module.css': { default: {} },
    }).default;
    Workspace({});
    const cleanup = effect();
    await Promise.resolve();
    if (hidden) {
      assert.deepEqual(ready, []);
      assert.deepEqual(calls, []);
      doc.hidden = false;
      doc.dispatchEvent(new Event('visibilitychange'));
    }
    assert.deepEqual(ready, [true]);
    const signal = (source = frame, origin = win.location.origin) => win.dispatchEvent(Object.assign(new Event('message'), {
      source, origin, data: { type: 'bodeeguard-renew-session' }
    }));
    signal({}); signal(frame, 'https://foreign.example');
    assert.deepEqual(calls, []);
    signal(); signal();
    assert.deepEqual(calls, [{ skipCache: true }]);
    resolve('synthetic-secret');
    await new Promise(done => setImmediate(done));
    signal();
    assert.equal(calls.length, 1);
    assert.deepEqual(posted, [[{ type: 'bodeeguard-session-ready' }, win.location.origin]]);
    cleanup();
  } finally { Object.assign(globalThis, previous); }
});

test('a missing refresh token alone does not redirect a parent who is still signed in', async()=>{
  const previous={window:globalThis.window,document:globalThis.document,setTimeout:globalThis.setTimeout};
  const doc=new EventTarget(),win=new EventTarget();doc.hidden=false;const redirects=[],posted=[];let effect;
  win.location={origin:'https://guard.example',replace:url=>redirects.push(url)};
  globalThis.window=win;globalThis.document=doc;globalThis.setTimeout=()=>0;
  try {
    const Workspace=load('app/guard/dashboard/ParentWorkspace.tsx',{
      react:{useRef:()=>({current:{contentWindow:{postMessage:data=>posted.push(data)}}}),useState:()=>[false,()=>{}],useEffect:fn=>{effect ||= fn;}},
      '@clerk/nextjs':{useAuth:()=>({isLoaded:true,isSignedIn:true,getToken:async()=>null})},
      'next/image':{default:props=>props},'./workspace.module.css':{default:{}}
    }).default;
    Workspace({});const cleanup=effect();await Promise.resolve();
    doc.dispatchEvent(new Event('visibilitychange'));
    for(let i=0;i<12;i++)await Promise.resolve();
    assert.deepEqual(redirects,[]);assert.deepEqual(posted,[],'no false renewal success is sent');cleanup();
  }finally{Object.assign(globalThis,previous);}
});

test('explicit parent sign-out clears even a hidden conversation before redirecting', () => {
  const previous = {window:globalThis.window, document:globalThis.document};
  const doc = new EventTarget(), win = new EventTarget(), redirects = [];
  doc.hidden = true;
  doc.body = {style:{}};
  doc.cookie = '__Secure-bb-parent-exit=previous';
  win.cookieStore = new EventTarget();
  let updates = 0;
  const panel = new EventTarget();
  panel.body = {classList:{contains:()=>true}};
  panel.addEventListener('cloud-family-time-changed',()=>updates++);
  const frame = {src:'workspace',contentDocument:panel};
  win.location = {search:'',replace(url) {
    assert.equal(doc.body.style.visibility,'hidden');
    assert.equal(frame.src,'about:blank');
    redirects.push(url);
  }};
  let effect;
  globalThis.window = win; globalThis.document = doc;
  try {
    const ParentWorkspace = load('app/guard/dashboard/ParentWorkspace.tsx', {
      react:{useRef:()=>({current:frame}),useState:()=>[true,()=>{}],useEffect:fn=>{effect ||= fn;}},
      '@clerk/nextjs':{useAuth:()=>({isLoaded:true,isSignedIn:true,getToken:async()=> 'parent'})},
      'next/image':{default:props=>props}, './workspace.module.css':{default:{}},
    }).default;
    ParentWorkspace({});
    const cleanup = effect();
    doc.cookie += '; __Secure-bb-game-update=some-change';
    win.cookieStore.dispatchEvent(new Event('change'));
    assert.equal(frame.src,'workspace');
    assert.equal(updates,1);
    win.cookieStore.dispatchEvent(new Event('change'));
    assert.equal(updates,1);
    doc.cookie = '__Secure-bb-parent-exit=next';
    win.cookieStore.dispatchEvent(new Event('change'));
    win.dispatchEvent(new Event('focus'));
    assert.equal(redirects.length,1);
    assert.match(redirects[0],/^\/guard\/sign-in\//);
    cleanup();
  } finally { Object.assign(globalThis,previous); }
});
