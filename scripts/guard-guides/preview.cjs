/* eslint-disable @typescript-eslint/no-require-imports -- Local, standalone review copy. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('./catalog.cjs');
const root = path.resolve(__dirname, '../..');
catalog.check();
const list = catalog.approved().map(({id, title, category, seconds, steps}) => ({
  id, title, category, seconds, steps,
  video: fs.readFileSync(path.join(root, 'public/guard-guides', id+'.mp4')).toString('base64'),
}));
const output = path.join(root, '.tmp/guard-guides/library.html');
fs.mkdirSync(path.dirname(output), {recursive:true});

function browse(records) {
  const $ = id => document.getElementById(id);
  const video = $('player');
  const rows = [];
  const label = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  function select(item, play) {
    for (const row of rows) row.setAttribute('aria-pressed', String(item.id === row.id));
    $('subject').textContent = item.category;
    $('title').textContent = item.title;
    $('steps').replaceChildren(...item.steps.map(text=>label('li',text)));
    video.setAttribute('aria-label',item.title);
    video.src = 'data:video/mp4;base64,'+item.video;
    if (play) {
      video.play().catch(()=>{});
      if (matchMedia('(max-width:800px)').matches) $('detail').scrollIntoView({block:'start'});
    }
  }
  for (const group of new Set(records.map(r=>r.category))) {
    $('list').append(label('h2',group));
    for (const item of records.filter(r=>r.category===group)) {
      const row = label('button','');
      row.id = item.id;
      row.append(label('span',item.title),label('time',Math.floor(item.seconds/60)+':'+String(item.seconds%60).padStart(2,'0')));
      row.addEventListener('click',()=>select(item,true));
      $('list').append(row);
      rows.push(row);
    }
  }
  $('back').onclick = () => {video.pause(); $('list').scrollIntoView();};
  document.onvisibilitychange = () => {if (document.hidden) video.pause();};
  select(records.find(r=>r.id===location.hash.slice(1))||records[0],false);
}
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src data:">
<title>Ask BodeeGuard • Parent video guides</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 0 0,#123450,transparent 60%),#081020;color:#ecf5ff;font:16px/1.5 system-ui,sans-serif}
main{width:min(1220px,94%);margin:auto;padding:32px 0 50px}
header{margin-bottom:24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}
header span{padding:7px 13px;font-size:13px;border:1px solid #314361;border-radius:24px;color:#bed2ed}
h1,h2,h3,p{margin:0}h1{font-size:clamp(26px,3.4vw,36px);letter-spacing:-.04em}h2,b{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#89ebce}h3{font-size:25px;line-height:1.2;letter-spacing:-.03em;margin:8px 0 22px}
nav h2{margin:20px 0 10px}nav h2:first-child{margin-top:0}
.layout{display:grid;grid-template-columns:minmax(300px,35%) 1fr;gap:28px}
button{cursor:pointer;font:inherit;color:inherit;background:#132640;border:1px solid #28405c;border-radius:13px;padding:12px 14px;display:flex;align-items:center;gap:10px;width:100%;margin:6px 0;text-align:left;font-weight:550;font-size:15px}
nav button:before{content:'';border:5px solid transparent;border-left:9px solid #84ecd6}
button[aria-pressed=true]{border-color:#6cd6bf;background:#123841}
button:hover{background:#1d4556}button:focus-visible{outline:2px solid #fff}time{margin-left:auto;font-size:13px;font-variant-numeric:tabular-nums;color:#b4cde4}
#detail{align-self:start;display:grid;grid-template-columns:minmax(230px,48%) 1fr;gap:26px;padding:22px;background:#101d34;border:1px solid #2b415c;border-radius:24px}
video{width:100%;aspect-ratio:9/16;background:#02081b;display:block;border-radius:16px}ol{padding-left:22px}li{padding-left:4px;margin-bottom:14px}li::marker{color:#89ebce;font-weight:700}
p{font-size:14px;color:#b3c6df}#back{display:none}
@media(max-width:1050px){#detail{grid-template-columns:1fr;gap:20px}video{max-width:330px;margin:auto}.layout{grid-template-columns: minmax(280px,43%) 1fr}}
@media(max-width:800px){main{width:91%;padding-top:18px}.layout{display:flex;flex-direction:column}#detail{width:100%;padding:14px;gap:10px}#back{display:block;padding:8px 12px}video{max-width:min(36vh,340px)}}
</style></head><body><main><header><div><b>Ask BodeeGuard</b><h1>Parent video guides</h1></div>
<span>${list.length} phone demos · Offline preview</span></header>
<div class="layout"><nav id="list" aria-label="Choose a video"></nav>
<article id="detail"><button id="back">‹ All guides</button><video id="player" controls playsinline muted></video>
<section><b id="subject"></b><h3 id="title"></h3><ol id="steps"></ol>
<p>These silent walkthroughs use a fictional family. Playing a video won’t change your settings.</p></section></article></div></main>
<script>(${browse.toString()})(${JSON.stringify(list).replaceAll('<','\\u003c')})</script></body></html>`;
fs.writeFileSync(output, html);
console.log('Offline library ready at '+output);
