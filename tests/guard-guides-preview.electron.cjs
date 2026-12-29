/* eslint-disable @typescript-eslint/no-require-imports -- Local offline preview test. */
'use strict';
const {app,BrowserWindow,session} = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {approved} = require('../scripts/guard-guides/catalog.cjs');
if (app.isPackaged) throw Error('Development fixture only');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'bg-preview-')));
const folder = path.resolve(__dirname,'../.tmp/guard-guides');
const file = path.join(folder,'library.html');
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));

async function run() {
  await app.whenReady();
  session.defaultSession.webRequest.onBeforeRequest((details,callback) =>
    callback({cancel:details.url!==pathToFileURL(file).href && !details.url.startsWith('data:')}));
  const win = new BrowserWindow({show:false,width:1280,height:900,useContentSize:true,
    webPreferences:{offscreen:true,contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
  const js = code => win.webContents.executeJavaScript(code,true);
  await win.loadFile(file);
  const entries=approved();
  assert.equal(await js('document.querySelectorAll("nav button").length'),entries.length);
  const filter=term=>js('(()=>{const f=document.querySelector("#filter");f.value='+JSON.stringify(term)+';f.dispatchEvent(new Event("input"));return [...document.querySelectorAll("nav button:not([hidden])")].map(row=>row.id)})()');
  assert.deepEqual(await filter('refund purchase'),['refund-reward']);
  assert.deepEqual(await filter('xyzxyz'),[]);
  assert.equal((await filter('')).length,entries.length);
  await js('document.getElementById("download-code").click(); document.getElementById("next").click()');
  assert.equal(await js('document.querySelector("nav button[aria-pressed=true]").id'),'approve-computer');
  await js('document.getElementById("next").click()');
  assert.equal(await js('document.querySelector("nav button[aria-pressed=true]").id'),'assign-computer');
  assert.equal(await js('document.querySelector("#next").hidden'),true);
  for (const {id,seconds,steps,title} of entries) {
    await js('document.getElementById('+JSON.stringify(id)+').click()');
    for(let i=0;i<70 && !await js('document.querySelector("video").currentTime>0');i++)await delay(50);
    const state=await js('(()=>{const v=document.querySelector("video");v.pause();return [v.currentTime,Math.round(v.duration),v.videoWidth,v.videoHeight,document.querySelector("h3").textContent,document.querySelectorAll("li").length]})()');
    assert.ok(state[0]>0,'Playback '+id);
    assert.deepEqual(state.slice(1),[seconds,720,1280,title,steps.length]);
  }
  for (const width of [1280,390,320]) {
    win.setContentSize(width,870);
    await js('document.getElementById("download-code").click()');
    await delay(180);
    assert.equal(await js('document.documentElement.scrollWidth<=window.innerWidth+1'),true);
    fs.writeFileSync(path.join(folder,'library-'+width+'.png'),(await win.webContents.capturePage()).toPNG());
  }
  console.log('Verified offline playback, resolution, durations, transcripts and responsive layout for '+entries.length+' guides.');
  app.exit(0);
}
run().catch(error=>{console.error(error);app.exit(1);});
