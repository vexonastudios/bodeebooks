import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

function load(relative, overrides = {}) {
  const filename = path.resolve(relative), localRequire = createRequire(filename), component = new Module(filename);
  component.filename = filename;
  component.require = name => {
    if (name === '../../family/ParentPin') return { __esModule: true, default: () => null };
    if (Object.hasOwn(overrides, name)) return overrides[name];
    if (name.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
    if (name === './navigation') return load('app/guard/dashboard/navigation.ts');
    if (name === './visible-viewport') return load('app/guard/dashboard/visible-viewport.ts');
    return localRequire(name);
  };
  component._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
  return component.exports;
}
const { dashboardQuery } = load('app/guard/dashboard/navigation.ts');
test('the dashboard retries missing local CSS only once without reloading the iframe', () => {
  const { recoverDashboardStyles } = load('app/guard/dashboard/ParentWorkspace.tsx', {
    '@clerk/nextjs': {}, 'next/image': {}
  });
  const original = globalThis.window;
  const origin = 'https://guard.example';
  const style = (href, sheet = null) => ({href, sheet, dataset: {}});
  const aborted = {get cssRules(){throw new DOMException('Load aborted', 'SecurityError');}};
  const styles = [style(origin+'/guard-admin/base.css?v=1',aborted), style(origin+'/guard-admin/monitoring.css',{cssRules:[]}),
    style(origin+'/guard-admin/cloud-workspace.css'),
    style(origin+'/guard-admin/other.css',{cssRules:[{}]}), style('https://fonts.example/font.css'),
    {...style(origin+'/guard-admin/manual.css'), disabled:true}];
  const frame = { contentDocument: {readyState:'loading',head:{querySelectorAll:()=>styles}} };
  try {
    globalThis.window = {location:{origin}};
    recoverDashboardStyles(frame);
    assert.ok(styles.every(link => !link.dataset.styleRetry));
    frame.contentDocument.readyState = 'complete';
    recoverDashboardStyles(frame);
    assert.equal(styles[0].href,origin+'/guard-admin/base.css?v=1&style-retry=1');
    assert.equal(styles[1].href,origin+'/guard-admin/monitoring.css?style-retry=1');
    assert.equal(styles[2].href,origin+'/guard-admin/cloud-workspace.css?style-retry=1');
    assert.ok(styles.slice(3).every(link => !link.dataset.styleRetry));
    Object.freeze(styles[0]); Object.freeze(styles[1]);
    recoverDashboardStyles(frame);
  } finally { globalThis.window = original; }
});
const conversation = '11111111-1111-4111-8111-111111111111';
test('dashboard destinations retain only supported setup, coloring and conversation choices', () => {
  assert.equal(dashboardQuery({ coloring: conversation }), '?coloring='+conversation);
  assert.equal(dashboardQuery({ coloring: 'review' }), '?coloring=review');
  assert.equal(dashboardQuery({ coloring: 'https://foreign.invalid' }), '');
  assert.equal(dashboardQuery({ coloring: ['review'] }), '');
  assert.equal(dashboardQuery({ coloring: 'review', conversation }), '?conversation='+conversation);
  assert.equal(dashboardQuery({ setup: 'connect' }), '?setup=connect');
  assert.equal(dashboardQuery({ setup: '1', conversation }), '?setup=1&conversation=' + conversation);
  assert.equal(dashboardQuery({ setup: ['connect', '1'], conversation: ['bad'] }), '');
  assert.equal(dashboardQuery({ setup: 'https://foreign.invalid', conversation: '<script>' }), '');
});
function page(authenticated = true) {
  return load('app/guard/dashboard/page.tsx', {
    '@clerk/nextjs/server': { auth: async () => ({ isAuthenticated: authenticated }) },
    'next/navigation': { redirect: url => { throw new Error(url); } },
    './cloud-api': {cloudApi: async () => ({ready:true})},
    './ParentWorkspace': { __esModule: true, default: ({ query }) => React.createElement('iframe', { src: '/guard/dashboard/workspace/' + query }) },
    ...Object.fromEntries(['TrialCountdown', 'ParentPwa', 'ParentUpdate', 'ParentNotifications'].map(name => ['./' + name, { __esModule: true, default: () => null }])),
  }).default;
}
test('pairing link reaches the inner dashboard and survives server sign-in', async () => {
  const html = renderToStaticMarkup(await page()({ searchParams: Promise.resolve({ setup: 'connect' }) }));
  assert.match(html, /src="\/guard\/dashboard\/workspace\/\?setup=connect"/);
  await assert.rejects(page(false)({ searchParams: Promise.resolve({ setup: 'connect' }) }), error => error.message === '/guard/sign-in?redirect_url=' + encodeURIComponent('/guard/dashboard/?setup=connect'));
});
test('ready client workspace passes the selected destination into its real iframe', () => {
  const Workspace = load('app/guard/dashboard/ParentWorkspace.tsx', {
    '@clerk/nextjs': { useAuth: () => ({ getToken: async () => 'fixture', isLoaded: true }) },
    react: { ...React, useState: () => [true, () => {}] },
    'next/image': { __esModule: true, default: () => null },
  }).default;
  const html = renderToStaticMarkup(React.createElement(Workspace, { query: '?setup=connect' }));
  assert.match(html, /src="\/guard\/dashboard\/workspace\/\?setup=connect"/);
  assert.match(html, /title="BodeeGuard Parent Dashboard"/);
  assert.match(html, /sandbox="[^"]*allow-same-origin/);
});

test('a cold message notification survives the server sign-in redirect', async () => {
  await assert.rejects(page(false)({ searchParams: Promise.resolve({ conversation }) }), error => new URL(error.message,'https://guard.example').searchParams.get('redirect_url') === '/guard/dashboard/?conversation='+conversation);
  await assert.rejects(page(false)({ searchParams: Promise.resolve({ coloring: conversation }) }), error => new URL(error.message,'https://guard.example').searchParams.get('redirect_url') === '/guard/dashboard/?coloring='+conversation);
});

function browser() {
  const previous={window:globalThis.window,document:globalThis.document,navigator:globalThis.navigator};
  const win=new EventTarget(),doc=new EventTarget(),worker=new EventTarget(),navigated=[],opened=[],posted=[];
  let current=new URL('https://guard.example/dashboard/?conversation='+conversation);
  win.location={get origin(){return current.origin;},get href(){return current.href;},get search(){return current.search;},assign:url=>navigated.push(url)};
  win.history={state:{keep:true},replaceState:(state,_title,url)=>{assert.deepEqual(state,{keep:true});current=new URL(url,current);}};
  win.open=(...args)=>opened.push(args);
  doc.hidden=false;const contentWindow={postMessage:data=>posted.push(data)};
  doc.querySelector=()=>({contentWindow});worker.controller={postMessage(){}};
  const nav={serviceWorker:worker,userActivation:{isActive:true}};
  for(const [key,value]of Object.entries({window:win,document:doc,navigator:nav,location:win.location}))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  const dispatch=(target,source,data,origin=win.location.origin)=>target.dispatchEvent(Object.assign(new Event('message'),{source,data,origin}));
  return {win,doc,worker,nav,contentWindow,navigated,opened,posted,dispatch,restore(){for(const[key,value]of Object.entries(previous))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});delete globalThis.location;}};
}
const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};

test('session expiry preserves an open conversation and drafts; a real sign-in click returns to the child',async()=>{
  const b=browser(),effects=[];
  try {
    const Workspace=load('app/guard/dashboard/ParentWorkspace.tsx',{
      '@clerk/nextjs':{useAuth:()=>({getToken:async()=>null,isLoaded:true,isSignedIn:false})},
      react:{...React,useRef:()=>({current:{contentWindow:b.contentWindow,contentDocument:{body:{classList:{contains:value=>value==='cloud-messages-active'}}}}}),useState:()=>[true,()=>{}],useEffect:fn=>effects.push(fn)},
      'next/image':{__esModule:true,default:()=>null}
    }).default;
    renderToStaticMarkup(React.createElement(Workspace));const stop=effects[0]();await settle();
    assert.deepEqual(b.navigated,[]);assert.equal(b.posted.at(-1).type,'bodeeguard-session-required');
    b.dispatch(b.win,b.contentWindow,{type:'bodeeguard-sign-in',studentId:conversation},'https://foreign.example');
    b.dispatch(b.win,{}, {type:'bodeeguard-sign-in',studentId:conversation});assert.equal(b.opened.length,0);
    b.nav.userActivation.isActive=false;b.dispatch(b.win,b.contentWindow,{type:'bodeeguard-sign-in',studentId:conversation});assert.equal(b.opened.length,0);
    b.nav.userActivation.isActive=true;b.dispatch(b.win,b.contentWindow,{type:'bodeeguard-sign-in',studentId:conversation});
    assert.equal(b.opened.length,1);assert.equal(new URL(b.opened[0][0],b.win.location.origin).searchParams.get('redirect_url'),'/guard/dashboard/?conversation='+conversation);
    assert.deepEqual(b.opened[0].slice(1),['_blank','noopener']);stop();
  } finally {b.restore();}
});

test('a reused PWA remembers the newest notified child before forwarding to the iframe',async()=>{
  const b=browser(),effects=[],other='22222222-2222-4222-8222-222222222222';
  try {
    const Notifications=load('app/guard/dashboard/ParentNotifications.tsx',{
      '@clerk/nextjs':{useAuth:()=>({userId:'fixture-parent',isLoaded:true})},
      react:{...React,useRef:value=>({current:value}),useState:value=>[value,()=>{}],useEffect:fn=>effects.push(fn)},
      './parent-notifications-client.js':{defaultNotificationLabel:()=>'',createParentNotifications:()=>({renew:async()=>{},dispose(){}})},
      './conversation-presence.js':{createConversationPresence:()=>({refresh(){},set(){},dispose(){}})},
      './NotificationReply':{__esModule:true,default:()=>null}
    }).default;
    renderToStaticMarkup(React.createElement(Notifications));const stop=effects[2]();
    b.dispatch(b.worker,{}, {type:'bodeeguard-open-messages',studentId:other});assert.equal(new URL(b.win.location.href).searchParams.get('conversation'),conversation);
    b.dispatch(b.worker,b.worker.controller,{type:'bodeeguard-open-messages',studentId:other});
    assert.equal(new URL(b.win.location.href).searchParams.get('conversation'),other);assert.equal(b.posted.at(-1).studentId,other);
    b.dispatch(b.worker,b.worker.controller,{type:'bodeeguard-open-messages',studentId:'https://evil.example'});
    assert.equal(new URL(b.win.location.href).searchParams.get('conversation'),null);assert.equal(b.posted.at(-1).studentId,'');
    const art={type:'bodeeguard-open-coloring',requestId:other,accountUserId:'fixture-parent'};
    const count=b.posted.length;
    b.dispatch(b.worker,{},art);
    b.dispatch(b.worker,b.worker.controller,{...art,accountUserId:'another-parent'});
    b.dispatch(b.worker,b.worker.controller,{...art,requestId:'https://evil.example'});
    assert.equal(b.posted.length,count);
    b.dispatch(b.worker,b.worker.controller,art);
    assert.equal(b.win.location.search,'?coloring='+other);
    assert.deepEqual(b.posted.at(-1),{type:art.type,requestId:other});
    b.dispatch(b.win,b.contentWindow,{type:'bodeeguard-coloring-opened',requestId:other});
    assert.equal(b.win.location.search,'');
    stop();
    // A fresh dashboard opened by the notification may mount before its frame.
    b.win.history.replaceState(b.win.history.state,'','/dashboard/?coloring=review');
    const close=effects[2]();await settle();
    b.dispatch(b.win,b.contentWindow,{type:'bodeeguard-messages-ready'});
    assert.deepEqual(b.posted.filter(item=>item.type===art.type).at(-1),{type:art.type,requestId:'review'});
    close();
  } finally {b.restore();}
});

test('only trusted, visible, freshly confirmed chats renew this parent window; hidden, stale and disposed pages release alerts',async()=>{
  const {createConversationPresence}=await import('data:text/javascript;base64,'+fs.readFileSync('app/guard/dashboard/conversation-presence.js').toString('base64'));
  const b=browser(),effects=[],calls=[],timers=new Map();let focused=true,clock=100000,number=0;
  const oldNow=Date.now;Date.now=()=>clock;b.doc.hasFocus=()=>focused;
  const timerBrowser={crypto:{randomUUID:()=> 'window-id'},setTimeout:(cb,ms)=>{timers.set(++number,{cb,ms});return number;},clearTimeout:id=>timers.delete(id)};
  try{
    const Notifications=load('app/guard/dashboard/ParentNotifications.tsx',{
      '@clerk/nextjs':{useAuth:()=>({userId:'fixture-parent',isLoaded:true})},
      react:{...React,useRef:value=>({current:value}),useState:value=>[value,()=>{}],useEffect:fn=>effects.push(fn)},
      './parent-notifications-client.js':{defaultNotificationLabel:()=>'',createParentNotifications:()=>({renew:async()=>{},view:async(studentId,viewId)=>{calls.push({studentId,viewId});return true;},dispose(){}})},
      './conversation-presence.js':{createConversationPresence:options=>createConversationPresence({...options,browser:timerBrowser})},
      './NotificationReply':{__esModule:true,default:()=>null}
    }).default;
    renderToStaticMarkup(React.createElement(Notifications));const stop=effects[2]();await settle();calls.length=0;
    const report={type:'bodeeguard-conversation-view',studentId:conversation};
    b.dispatch(b.win,{},report);b.dispatch(b.win,b.contentWindow,report,'https://foreign.example');await settle();assert.equal(calls.length,0);
    b.dispatch(b.win,b.contentWindow,{...report,studentId:'all-kids'});await settle();assert.equal(calls.length,0);
    b.dispatch(b.win,b.contentWindow,report);await settle();assert.deepEqual(calls,[{studentId:conversation,viewId:'window-id'}]);
    clock+=15000;timers.values().next().value.cb();await settle();assert.equal(calls.at(-1).studentId,conversation);
    // A dead/reloaded iframe no longer confirms its view: do not mute forever.
    clock+=15000;timers.values().next().value.cb();await settle();assert.equal(calls.at(-1).studentId,null);
    b.dispatch(b.win,b.contentWindow,report);await settle();assert.equal(calls.at(-1).studentId,conversation);
    b.doc.hidden=true;b.doc.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(calls.at(-1).studentId,null);
    b.doc.hidden=false;b.doc.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(calls.at(-1).studentId,conversation);
    focused=false;b.win.dispatchEvent(new Event('blur'));await settle();assert.equal(calls.at(-1).studentId,null);
    focused=true;b.win.dispatchEvent(new Event('focus'));await settle();assert.equal(calls.at(-1).studentId,conversation);
    stop();await settle();assert.equal(calls.at(-1).studentId,null);assert.equal(timers.size,0);
    const count=calls.length;b.dispatch(b.win,b.contentWindow,report);await settle();assert.equal(calls.length,count);
  }finally{Date.now=oldNow;b.restore();}
});
