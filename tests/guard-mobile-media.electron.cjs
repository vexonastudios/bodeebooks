'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Isolated Electron browser fixture. */
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const assert = require('node:assert/strict');
const site = path.resolve(__dirname, '..');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-mobile-media-'));
app.setPath('userData', profile);
app.disableHardwareAcceleration();
const panels = require(path.join(site, 'app/guard/dashboard/generated/media.json'));
let html = require(path.join(site, 'app/guard/dashboard/generated/workspace.json')).html;
for (const [id, panel] of Object.entries(panels))
  html = html.replace(new RegExp(`<section class="tab-content" id="tab-${id}"[\\s\\S]*?<\\/section>`), panel);
html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace('</head>', '<link rel="stylesheet" href="/guard-admin/parent-mobile.css"><link rel="stylesheet" href="/guard-admin/cloud-mobile.css"></head>')
  .replace('</body>', '<script src="/guard-admin/lucide.min.js"></script><script src="/guard-admin/media-defaults.js"></script><script type="module" src="/fixture.js"></script></body>');
const writes = [];
const students = [{ id: 'child-1', name: 'Ava' }, { id: 'child-2', name: 'Ben' }];
const family = [...students, ...['Casey', 'Drew', 'Emery', 'Fran', 'Gabe', 'Hope'].map((name, index) => ({id:'sib-'+index, name}))];
let picker = null;
let failVideoGrant = false;

async function checkVideoLayout(win, evalJs, wait) {
  const original = win.getContentSize();
  const resize = async (width, height) => {
    win.setContentSize(width, height);
    await wait(`innerWidth === ${width} && innerHeight === ${height} && document.body.classList.contains('cloud-mobile') === ${width < 900}`);
  };
  await evalJs("window.fixtureNavigate('videos')");
  await wait('document.querySelectorAll("#video-recipients .media-children-list input").length === 8');
  const checkForm = async () => {
    const sizes = await evalJs(`(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const review = rect('#video-lookup-btn');
      const search = rect('#tab-videos [data-youtube-search-target=video]');
      const child = rect('#video-recipients .media-children-list label');
      return {
        sideBySide: review.top === search.top && review.right < search.left,
        tapTargets: Math.min(review.height, search.height, child.height) >= 44,
        firstChildVisible: child.bottom <= rect('.bottom-nav').top,
        fits: document.querySelector('.video-add-form').scrollWidth <= rect('.video-add-form').width + 1
      };
    })()`);
    assert.deepEqual(sizes, {sideBySide:true, tapTargets:true, firstChildVisible:true, fits:true});
  };
  for (const [width, height] of [[320,640], [360,740], [390,844]]) {
    await resize(width, height);
    await checkForm();
    assert.equal(await evalJs('document.querySelector(".video-section-picker select").offsetHeight >= 44'), true);
    assert.equal(await evalJs('[...document.querySelectorAll(".video-stab")].some(btn => btn.offsetWidth)'), false);
  }
  await evalJs(`document.querySelector('#video-yt-url').value='https://youtu.be/12345678901';
    document.querySelector('#video-yt-url').dispatchEvent(new Event('input'));
    document.querySelector('#video-recipients input[value=child-1]').click()`);
  for (const section of ['vchannels','vplay','vsett','vhist','vlib']) {
    await evalJs(`(() => {
      const menu = document.querySelector('.video-section-picker select');
      menu.value = '${section}';
      menu.dispatchEvent(new Event('change', {bubbles:true}));
    })()`);
    assert.deepEqual(await evalJs('[...document.querySelectorAll(".video-stab-body")].filter(el => el.offsetWidth).map(el => el.id)'), [section]);
  }
  await resize(1280, 900);
  assert.equal(await evalJs('document.querySelector(".video-section-picker").offsetWidth'), 0);
  assert.equal(await evalJs('[...document.querySelectorAll(".video-stab")].filter(btn => btn.offsetWidth).length'), 5);
  await evalJs("document.querySelector('[data-vstab=vsett]').click()");
  await resize(...original);
  assert.equal(await evalJs('document.querySelector(".video-section-picker select").value'), 'vsett');
  await evalJs("document.querySelector('[data-vstab=vlib]').click()");
  assert.equal(await evalJs('document.querySelector("#video-yt-url").value'), 'https://youtu.be/12345678901');
  assert.equal(await evalJs('document.querySelector("#video-recipients input[value=child-1]").checked'), true);
  assert.equal(writes.length, 0);
  await evalJs(`document.querySelector('#video-recipients input[value=child-1]').click();
    document.querySelector('#video-yt-url').value='';
    document.querySelector('#video-yt-url').dispatchEvent(new Event('input'));
    window.fixtureNavigate('mobile-add')`);
  return checkForm;
}
let failAudioGrant = false;
const savedVideos = [];
const sources = new Map();
for (const library of ['music','video','audiobooks']) {
  for (const kind of library === 'music' ? ['playlist'] : ['playlist','channel']) {
    const id=library+'-'+kind, base='/api/'+library+'/';
    sources.set(id,{id,kind,field:kind+'_id',map:{'child-2':[id]},reads:0,fail:false,
      collection:base+(kind==='playlist'?'youtube-playlists':'channels'),
      assignments:base+(kind==='playlist'?'youtube-playlist-assignments':'channel-assignments'),
      action:base+'assign-'+kind+'-many'});
  }
}
const reply = (res, body, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://fixture');
  if (url.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(html); return; }
  if (url.pathname === '/fixture.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    res.end(`import '/guard-admin/cloud-media-admin.js';import {setupCloudMobile} from '/guard-admin/cloud-mobile.js';
      window._adminApiKey='fixture';window.showToast=(message,error)=>{window.lastToast={message,error};};
      let mobile;const navigate=id=>{document.querySelectorAll('.tab-content').forEach(panel=>panel.classList.toggle('active',panel.id==='tab-'+id));mobile?.setActive(id);};
      mobile=setupCloudMobile({navigate,refresh:async()=>{}});navigate('mobile-add');window.fixtureNavigate=navigate;`);
    return;
  }
  if (url.pathname === '/guard/dashboard/bridge/') {
    let raw = ''; for await (const chunk of req) raw += chunk;
    const command = JSON.parse(raw); const route = command.path;
    if (command.method !== 'GET') writes.push(command);
    if (process.env.BODEE_VIDEO_LIST) {
      if (route === '/api/video/videos' && command.method === 'GET') return reply(res, {status:200,body:[{id:'old',youtube_id:'abcdefghijk',title:'Existing',active:1,screened:1}]});
      if (route === '/api/video/videos' && command.method === 'POST') return reply(res, {status:201,body:{success:true,id:command.body.youtube_id}});
      if (route === '/api/video/assign-many') return reply(res, {status:200,body:{success:true,studentCount:command.body.student_ids.length}});
    }
    for (const source of sources.values()) {
      const {id,kind,field,map}=source;
      const ok=body=>reply(res,{status:200,body});
      if (route===source.collection && command.method==='POST') {
        if (source.fail) return reply(res,{status:422,body:{error:'Check this source.'}});
        return ok({id:'new-'+id,success:true,studentCount:command.body.student_ids?.length,video_count:2,sync_status:'ready'});
      }
      if (route===source.collection && command.method==='GET') {
        const common={active:1,sync_status:'ready',catalog_video_count:16,[field]:'synthetic-'+kind,
          thumbnail_url:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#293753"/><path d="M0 54L32 14L60 54Z" fill="#69ad9e"/><circle cx="61" cy="16" r="9" fill="#f3ce80"/></svg>')};
        const assigned_student_ids = Object.keys(map).filter(child => map[child].includes(id));
        return ok([{...common,id,name:kind==='playlist'?'Piano Favorites':'Nature Explorers',is_global:0,assigned_student_ids},
          {...common,id:'unused-'+id,name:'New collection',is_global:0,assigned_student_ids:[]},
          {...common,id:'global-'+id,name:'Every child',is_global:1}]);
      }
      if (route===source.collection+'/'+id+'/assign/child-1' && command.method==='DELETE') {
        delete map['child-1'];
        return ok({success:true});
      }
      if (route===source.assignments) { source.reads++; return ok(map); }
      if (route===source.action) {
        if (source.fail) return reply(res,{status:409,body:{error:'Try again.'}});
        for (const student of command.body.student_ids) (map[student] ||= []).push(command.body[field]);
        return ok({success:true,studentCount:command.body.student_ids.length,changedCount:command.body.student_ids.length});
      }
    }
    if (picker) {
      if (route === '/api/students') return reply(res, {status:200, body:family});
      const ok = body => reply(res, {status:200, body});
      const base = '/api/' + picker.kind;
      if (route === base + '/assign-many') {
        if (picker.fail) return reply(res, {status:409, body:{error:'Try again.'}});
        for (const id of command.body.student_ids) (picker.map[id] ||= []).push(command.body[picker.field]);
        return ok({success:true, studentCount:command.body.student_ids.length, changedCount:command.body.student_ids.length});
      }
      if (route === base + '/assignments') { picker.reads++; return ok(picker.map); }
      if (route === base + '/videos' || route === base + '/items') {
        const common = {active:1, screened:1, is_global:0, thumbnail_url:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#293753"/><path d="M0 54L32 14L60 54Z" fill="#69ad9e"/><circle cx="61" cy="16" r="9" fill="#f3ce80"/></svg>')};
        return ok([
          {...common,id:'one',title:'The Hidden Valley',channel:'Nature Lab',author:'R. Pérez'},
          {...common,id:'two',title:'Blue Sky'},
          {...common,id:'three',title:'For everyone',is_global:1},
          {...common,id:'four',title:'Needs review',screened:0},
          {...common,id:'five',title:'No longer active',active:0}
        ]);
      }
      if (route.startsWith(base)) return ok(route.endsWith('assignments') || route.endsWith('settings') ? {} : []);
    }
    if (route.startsWith('/api/youtube/search')) return reply(res, { status: 200, body: { results: [{ title: 'Test video', channel: 'Test channel', youtube_url: 'https://www.youtube.com/watch?v=abcdefghijk', thumbnail_url: '' }] } });
    if (route === '/api/students') return reply(res, { status: 200, body: family });
    if (route === '/api/music/settings') return reply(res, { status: 200, body: {} });
    if (route === '/api/music/tracks' && command.method === 'POST') return reply(res, { status: 200, body: { success:true, id: 'song-1' } });
    if (route === '/api/audiobooks/items') return reply(res,{status:200,body:command.method==='POST'?{success:true,id:'book-1'}:[]});
    if (route === '/api/music/assign-many' || route === '/api/audiobooks/assign-many') {
      if (failAudioGrant) return reply(res,{status:409,body:{error:'Retry.'}});
      return reply(res,{status:200,body:{success:true,studentCount:command.body.student_ids.length}});
    }
    if (route === '/api/music/tracks') return reply(res, { status: 200, body: [] });
    if (route.startsWith('/api/music/lookup')) return reply(res, { status: 200, body: { title: 'Test song', author_name: 'Test artist' } });
    if (route === '/api/music/assignments') return reply(res, { status: 200, body: {} });
    if (route === '/api/video/videos' && command.method === 'POST') {
      const id = 'video-' + (savedVideos.length + 1);
      savedVideos.push({...command.body, id, active:1});
      return reply(res, { status:201, body:{ success:true, id } });
    }
    if (route === '/api/video/videos') return reply(res, {status:200,body:savedVideos});
    if (process.env.BODEE_SINGLE_VIDEO && route === '/api/video/assignments')
      return reply(res, {status:200,body:{'child-2':['video-3']}});
    if (process.env.BODEE_SINGLE_VIDEO && route === '/api/video/settings')
      return reply(res, {status:200,body:{video_enabled:true,video_start_time:'13:00',video_end_time:'21:00'}});
    if (route === '/api/video/assign-many') {
      if (failVideoGrant) return reply(res, {status:409,body:{error:'Please retry.'}});
      return reply(res, {status:200,body:{success:true,studentCount:command.body.student_ids.length}});
    }
    return reply(res, { status: 200, body: route.includes('requests') ? [] : {} });
  }
  if (url.pathname === '/api/youtube/search')
    return reply(res, { results: [{ title: 'Test video', channel: 'Test channel', youtube_url: 'https://www.youtube.com/watch?v=abcdefghijk', thumbnail_url: '' }] });
  if (!/^\/guard-admin\/[a-zA-Z0-9._/-]+$/.test(url.pathname) || url.pathname.includes('..')) { res.writeHead(404); res.end(); return; }
  const file = path.join(site, 'public', url.pathname);
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': file.endsWith('.css') ? 'text/css' : 'text/javascript' }); res.end(fs.readFileSync(file));
});
(async () => {
  let win;
  try {
    await app.whenReady();
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    session.defaultSession.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith(origin + '/') && !details.url.startsWith('data:') }));
    win = new BrowserWindow({ show: false, width: Number(process.env.BODEE_WIDTH || 390), height: 844, webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling:false } });
    const evalJs = code => win.webContents.executeJavaScript(code);
    const wait = async code => { for (let i = 0; i < 160; i++) { if (await evalJs(code)) return; await new Promise(resolve => setTimeout(resolve, 50)); } throw Error('Timed out: ' + code); };
    const waitWrite = async predicate => { for (let i = 0; i < 160; i++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 50)); } throw Error('Timed out waiting for media save'); };
    await win.loadURL(origin);
    await wait('document.querySelectorAll(".mobile-media-choice").length===5');
    if (process.env.BODEE_AUDIO_PICKER) {
      const press = selector => evalJs('document.querySelector('+JSON.stringify(selector)+').click()');
      for (const kind of ['music','audiobooks']) {
        const song=kind==='music', prefix=song?'music':'ab';
        const input=song?'music-yt-url':'ab-youtube-url', review=song?'music-lookup-btn':'ab-lookup';
        const approve=song?'music-screened-input':'ab-screened', save=song?'music-add-btn':'ab-add';
        const field='#'+prefix+'-preview-recipients', child=field+' input[value=child-1]';
        const all=field+' .media-children-all input';
        const done=async text=>wait(`document.querySelector("#${prefix}-preview + .media-add-feedback").textContent.includes("${text}")`);
        const paste=async id=>{
          await evalJs(`document.getElementById("${input}").value="${id}";document.getElementById("${input}").dispatchEvent(new Event("input"))`);
          await press('#'+review);
          await wait(`document.getElementById("${prefix}-preview").style.display==="block"`);
          if (!song) await evalJs("document.getElementById('ab-title').value='Nature Tales';document.getElementById('ab-title').dispatchEvent(new Event('input'))");
        };
        win.setContentSize(390,844);
        await wait('document.body.classList.contains("cloud-mobile")');
        await evalJs("window.fixtureNavigate('mobile-add')");
        await press('[data-media-kind='+kind+'] .mobile-media-open');
        await wait(`document.querySelectorAll("${field} .media-children-list input").length===8`);
        const before = writes.length;
        await press(child);
        await paste('abcdefghijk');
        await press(field+' input[value=sib-1]');
        assert.ok(await evalJs(`document.getElementById("${save}").disabled`));
        await press('#'+approve);
        assert.equal(await evalJs(`document.getElementById("${save}").textContent`),'Add for 2 children');
        assert.ok(await evalJs(`document.querySelector("${field}").scrollWidth<=document.querySelector("${field}").clientWidth+1`));
        if (process.env.BODEE_CAPTURE) {
          const folder=path.join(site,'.tmp','mobile-media-ui');
          fs.mkdirSync(folder,{recursive:true});
          await evalJs(`document.querySelector("#${save}").scrollIntoView({block:'center'})`);
          win.webContents.invalidate();
          await evalJs('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
          await new Promise(resolve=>setTimeout(resolve,350));
          fs.writeFileSync(path.join(folder,kind+'-picker-phone.png'),(await win.webContents.capturePage()).toPNG());
        }
        failAudioGrant=true;
        await press('#'+save);
        await done('Sharing failed');
        assert.equal(writes.length,before+2);
        assert.equal(writes.at(-2).body.screened,true);
        assert.deepEqual(writes.at(-1).body.student_ids,['child-1','sib-1']);
        assert.ok(await evalJs(`document.querySelector("${field}").disabled`));
        failAudioGrant=false;
        await press('#'+save);
        await done('Added for Ava, Drew');
        assert.equal(writes.length,before+3);
        assert.deepEqual(writes.at(-1).body,writes.at(-2).body);
        win.setContentSize(1280,900);
        await wait('!document.body.classList.contains("cloud-mobile")');
        await press('#tab-'+kind+' .mobile-media-manage');
        await paste('12345678901');
        await press(all);
        if (!song) assert.equal(await evalJs("document.querySelector('#ab-global').checked"),false);
        await press('#'+approve);
        await press('#'+save);
        await done('Added for Ava, Ben');
        assert.deepEqual(writes.at(-1).body.student_ids,family.map(c=>c.id));
        await paste('12345678902');
        await press('#'+save);
        await done('Saved to your library');
        assert.equal(writes.length,before+6);
        assert.equal(writes.at(-1).body.screened,false);
        if (!song) {
          await paste('12345678903');
          await press(all);
          await press('#ab-global');
          await press('#'+approve);
          await press('#'+save);
          await done('current and future');
          assert.equal(writes.length,before+7);
          assert.equal(writes.at(-1).body.is_global,true);
        }
        console.log(kind+' mobile, desktop, approval, recipients, retry, library-only and select-all checks passed');
      }
      return;
    }
    if (process.env.BODEE_SINGLE_VIDEO) {
      const checkForm = await checkVideoLayout(win, evalJs, wait);
      const click = selector => evalJs('document.querySelector('+JSON.stringify(selector)+').click()');
      const picker = '#video-recipients';
      const first = picker+' input[value=child-1]';
      const all = picker+' .media-children-all input';
      const count = () => evalJs('document.querySelectorAll("#video-recipients .media-children-list input:checked").length');
      const review = async (id, title='Exploring the night sky') => {
        await evalJs(`document.querySelector('#video-yt-url').value="https://youtu.be/${id}";document.querySelector('#video-yt-url').dispatchEvent(new Event('input'));`);
        await click('#video-lookup-btn');
        await wait('document.querySelector("#video-preview").style.display==="block"');
        await evalJs(`for(const [key, value] of [['title','${title}'],['channel','Science Club']]) {
          const field=document.getElementById('video-'+key+'-input');
          if(!field.readOnly){field.value=value;field.dispatchEvent(new Event('input'))}
        }`);
      };
      const captureReview = async label => {
        await wait('document.querySelector("#video-recipients").offsetWidth > 0');
        assert.equal(await evalJs(`['.video-add-form','#video-recipients','#video-preview','.video-confirm'].every(s=>{
          const el=document.querySelector(s);return el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=window.innerWidth+1;
        })`),true);
        if (!process.env.BODEE_CAPTURE) return;
        const folder=path.join(site,'.tmp','mobile-media-ui');
        fs.mkdirSync(folder,{recursive:true});
        // A hidden window can still hold the frame from before the last click.
        win.webContents.invalidate();
        await evalJs('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
        await new Promise(resolve=>setTimeout(resolve,350));
        const bounds = await evalJs(`(() => {
          const rect=document.querySelector('#tab-videos').getBoundingClientRect();
          const bottom=document.querySelector('.video-hours').getBoundingClientRect().bottom;
          return window.innerWidth<600 ? undefined : {x:Math.round(rect.x),y:Math.max(0,Math.round(rect.y)),width:Math.floor(rect.width),height:Math.ceil(bottom-rect.y+8)};
        })()`);
        fs.writeFileSync(path.join(folder,label+'.png'),(await win.webContents.capturePage(bounds)).toPNG());
      };
      await click('[data-media-kind=videos] .mobile-media-open');
      await wait('document.querySelectorAll("#video-recipients .media-children-list input").length===8');
      await checkForm();
      assert.equal(await evalJs('document.querySelector(".video-section-picker").offsetWidth'), 0);
      assert.equal(await count(),0);
      await click(first);
      await review('12345678901');
      assert.equal(await count(),1);
      assert.equal(await evalJs('document.querySelector("#video-add-btn").disabled'),true);
      await click('#video-screened-input');
      assert.equal(await evalJs('document.querySelector("#video-add-btn").textContent'),'Add for Ava');
      await evalJs('document.querySelector("#video-preview").scrollIntoView({block:"start"})');
      await captureReview('video-child-phone');
      assert.equal(writes.length,0);
      failVideoGrant=true;
      await click('#video-add-btn');
      await wait('document.querySelector("#video-add-btn").textContent==="Retry sharing" && !document.querySelector("#video-add-btn").disabled');
      assert.equal(await evalJs('document.querySelector("#video-recipients").disabled'),true);
      assert.equal(writes.length,2);
      assert.equal(writes[0].body.is_global,false);
      assert.equal(writes[0].body.screened,true);
      failVideoGrant=false;
      await click('#video-add-btn');
      await wait('document.querySelector(".video-result").textContent.includes("Added for Ava") && !document.querySelector("#video-yt-url").disabled');
      assert.equal(writes.length,3);
      assert.deepEqual(writes[1].body,{video_id:'video-1',student_ids:['child-1']});
      assert.deepEqual(writes[1].body,writes[2].body);
      assert.equal(await count(),0);
      await review('12345678901');
      assert.equal(await evalJs('document.querySelector("#video-title-input").readOnly'),true);
      await click(picker+' input[value=child-2]');
      await click('#video-add-btn');
      await wait('document.querySelector(".video-result").textContent.includes("Added for Ben") && !document.querySelector("#video-yt-url").disabled');
      assert.equal(writes.length,4,'existing video only needs a grant');
      assert.deepEqual(writes.at(-1).body,{video_id:'video-1',student_ids:['child-2']});
      win.setContentSize(1280,960);
      await wait('!document.body.classList.contains("cloud-mobile")');
      await click('#tab-videos .mobile-media-manage');
      await wait('!document.querySelector("#tab-videos").classList.contains("mobile-media-add")');
      await evalJs('document.querySelector(".main-content").scrollTop = 0');
      await review('12345678902','How to draw a fox');
      await click(first);
      await click(picker+' input[value=sib-1]');
      await click('#video-screened-input');
      await captureReview('video-children-desktop');
      await click(all);
      assert.equal(await count(),8);
      assert.equal(await evalJs('document.querySelector("#video-global-input").checked'),false);
      await click('#video-add-btn');
      await wait('document.querySelector(".video-result").textContent.includes("Added for Ava, Ben") && !document.querySelector("#video-yt-url").disabled');
      assert.equal(writes[4].body.is_global,false);
      assert.deepEqual(writes[5].body.student_ids,family.map(child=>child.id));
      await review('12345678903');
      await click(all);
      await click('#video-global-input');
      await click(first);
      assert.equal(await evalJs('document.querySelector("#video-global-input").checked'),false);
      await click('#video-cancel-btn');
      assert.equal(await count(),0);
      await review('12345678904');
      await click('#video-add-btn');
      await wait('document.querySelector(".video-result").textContent.includes("Saved to your library")');
      assert.equal(writes.length,7);
      assert.equal(writes[6].body.screened,false);
      assert.equal(writes[6].body.is_global,false);
      await wait('!document.querySelector("#video-yt-url").disabled');
      await evalJs('document.querySelector("#video-yt-url").value="12345678904";document.querySelector("#video-lookup-btn").click()');
      await wait('document.querySelector("#video-batch").textContent.includes("earlier sharing settings")');
      assert.equal(writes.length,7,'prior sharing was not reactivated');
      await review('12345678905');
      await click(all);
      await click('#video-global-input');
      await click('#video-screened-input');
      await click('#video-add-btn');
      await wait('document.querySelector(".video-result").textContent.includes("all current and future children") && !document.querySelector("#video-yt-url").disabled');
      assert.equal(writes.length,8);
      assert.equal(writes[7].body.is_global,true);
      assert.equal(writes[7].body.screened,true);
      assert.equal(await count(),0);
      await evalJs('document.querySelector("#video-yt-url").value="12345678905";document.querySelector("#video-lookup-btn").click()');
      await wait('document.querySelector("#video-batch").textContent.includes("already available")');
      assert.equal(writes.length,8);
      console.log('Single video passed on phone and desktop for individual, duplicate, existing grants, all, future, library, cancel and retry.');
      return;
    }
    if (process.env.BODEE_VIDEO_LIST) {
      await evalJs("window.fixtureNavigate('mobile-add');document.querySelector('[data-media-kind=videos] .mobile-media-open').click()");
      await wait('document.querySelector("#tab-videos.mobile-media-add.active textarea#video-yt-url")');
      const links = ['https://youtu.be/12345678901','abcdefghijk','https://youtube.com/shorts/12345678901','bad','https://www.youtube.com/watch?v=12345678902'];
      await evalJs('document.querySelector("#video-yt-url").value='+JSON.stringify(links.join('\n'))+';document.querySelector("#video-lookup-btn").click()');
      await wait('document.querySelectorAll("#video-batch article").length===3');
      assert.match(await evalJs('document.querySelector("#video-batch h4").textContent'), /2 new.*1 already.*1 repeated.*1 invalid/);
      assert.equal(writes.length,0);
      assert.equal(await evalJs('document.querySelector("#video-batch .btn-primary").disabled'),true);
      await evalJs('document.querySelectorAll("#video-batch article div input:first-child").forEach((el,i)=>{el.value="Test "+i;el.dispatchEvent(new Event("input"))})');
      await wait('document.querySelectorAll("#video-batch fieldset:not([hidden]) .media-children-list input").length===8');
      await evalJs('document.querySelector("#video-batch fieldset label input").click()');
      assert.equal(await evalJs('document.querySelector("#video-batch .btn-primary").disabled'),true);
      await evalJs('document.querySelector("#video-batch > div:not(.video-list) label input").click()');
      for (const width of [390,1280]) {
        win.setContentSize(width, 844);
        await new Promise(resolve=>setTimeout(resolve,200));
        if(width>600) await evalJs("window.fixtureNavigate('videos')");
        await wait('document.querySelector("#video-batch").offsetWidth>0');
        assert.equal(await evalJs('document.querySelector("#video-batch").scrollWidth <= document.querySelector("#video-batch").clientWidth+1'),true);
      }
      await evalJs('document.querySelector("#video-batch .btn-primary").click()');
      await wait('document.querySelector("#video-batch [role=status]").textContent.includes("3 added and shared")');
      assert.deepEqual(writes.map(item=>item.path),['/api/video/videos','/api/video/assign-many','/api/video/assign-many','/api/video/videos','/api/video/assign-many']);
      assert.equal(writes[2].body.video_id,'old');
      for(const item of writes.filter(item=>item.path.endsWith('assign-many'))) assert.deepEqual(item.body.student_ids,family.map(x=>x.id));
      assert.equal(await evalJs('document.querySelector("#video-yt-url").value'),'bad');
      console.log('Video list passed on mobile and desktop with eight synthetic children.');
      return;
    }
    await evalJs("window.fixtureNavigate('music');document.getElementById('mreq-badge').textContent='5';document.getElementById('mreq-badge').style.display='inline-block'");
    const musicTabs = await evalJs("(() => { const tabs=[...document.querySelectorAll('#tab-music .music-subnav .music-stab')]; const rows=tabs.map(tab=>Math.round(tab.getBoundingClientRect().top)); const nav=document.querySelector('#tab-music .music-subnav'); return { count:tabs.length, rows, height:nav.getBoundingClientRect().height, scrollWidth:document.getElementById('tab-music').scrollWidth, clientWidth:document.querySelector('.main-content').clientWidth }; })()");
    assert.equal(musicTabs.count, 6);
    assert.equal(musicTabs.rows[0], musicTabs.rows[1]);
    assert.equal(new Set(musicTabs.rows).size, 3);
    assert.ok(musicTabs.height < 190, 'Music tabs should fit in three compact rows');
    assert.ok(musicTabs.scrollWidth <= musicTabs.clientWidth + 1, 'Music page should fit the phone width');
    if (process.env.BODEE_CAPTURE) {
      const folder = path.join(site, '.tmp', 'mobile-media-ui'); fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, 'music-navigation.png'), await win.webContents.capturePage().then(image => image.toPNG()));
    }
    await evalJs("document.querySelector('#tab-music [data-stab=\"mytplay\"]').click()");
    await wait("getComputedStyle(document.getElementById('mytplay')).display!=='none'");
    const playlistFields = await evalJs("(() => { const fields=[...document.querySelectorAll('.music-ypl-fields .form-group')].map(field=>field.getBoundingClientRect()); const main=document.querySelector('.main-content').getBoundingClientRect(); return { sameLeft:Math.abs(fields[0].left-fields[1].left)<1, stacked:fields[1].top>fields[0].bottom, within:fields.every(field=>field.right<=main.right+1) }; })()");
    assert.deepEqual(playlistFields, { sameLeft: true, stacked: true, within: true });
    const click = selector => evalJs(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const shown = selector => wait(`document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`);
    const search = (id, term) => evalJs(`(()=>{const input=document.getElementById('${id}-search');input.value='${term}';input.dispatchEvent(new Event('input'));})()`);
    const capture = async label => {
      if (!process.env.BODEE_CAPTURE) return;
      const folder=path.join(site,'.tmp','mobile-media-ui');
      await evalJs('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
      await new Promise(resolve=>setTimeout(resolve,250));
      fs.writeFileSync(path.join(folder,label+'.png'), (await win.webContents.capturePage()).toPNG());
    };
    const checkAddForm = async id => {
      const source=sources.get(id);
      const [global,name,url,add]={
        'music-playlist':['music-ypl-global','music-ypl-name','music-ypl-url','music-ypl-add'],
        'video-channel':['channel-global-input','channel-name-input','channel-id-input','channel-add-btn'],
        'video-playlist':['youtube-playlist-global-input','youtube-playlist-name-input','youtube-playlist-url-input','youtube-playlist-add-btn'],
        'audiobooks-channel':['ab-channel-global','ab-channel-name','ab-channel-id','ab-channel-add'],
        'audiobooks-playlist':['ab-ypl-global','ab-ypl-name','ab-ypl-url','ab-ypl-add']
      }[id];
      const field='fieldset.media-recipients:has(#'+global+')';
      const boxes=field+' .media-children-list input';
      const all=field+' .media-children-all input';
      const get=selector=>'document.querySelector('+JSON.stringify(selector)+')';
      const count=()=>evalJs('document.querySelectorAll('+JSON.stringify(boxes+':checked')+').length');
      const address=source.kind==='channel'?'UC1234567890123456789012':'https://youtube.com/playlist?list=PL12345678901';
      const fill=()=>evalJs(get('#'+name)+'.value="Family picks";'+get('#'+url)+'.value="'+address+'"');
      await shown(boxes);
      assert.equal(await count(),0);
      assert.equal(await evalJs(get('#'+global)+'.checked'),false);
      await fill();
      await click(boxes+'[value="child-1"]');
      await click(boxes+'[value="sib-1"]');
      await evalJs(get(field)+'.scrollIntoView({block:"center",behavior:"instant"})');
      await capture(id+'-create');
      for(const width of [320,1280,390]){
        win.setContentSize(width,844);
        // The resize event can precede the matchMedia layout change in a hidden window.
        await wait('innerWidth==='+width+' && document.body.classList.contains("cloud-mobile")==='+(width <= 900));
        assert.ok(await evalJs('(()=>{const f='+get(field)+';return f.scrollWidth<=f.clientWidth+1 && f.getBoundingClientRect().right<=innerWidth+1})()'),id+' fits '+width);
      }
      const send=async(fail, expected)=>{
        const before=writes.length;
        source.fail=fail;
        await evalJs('(()=>{const b='+get('#'+add)+';b.click();b.click()})()');
        await wait('!'+get('#'+add)+'.disabled');
        assert.equal(writes.length,before+1,id+' one save');
        const command=writes.at(-1);
        assert.equal(command.path,source.collection);
        assert.equal(command.body.is_global,expected===true);
        assert.deepEqual(command.body.student_ids,Array.isArray(expected)?expected:undefined);
        assert.equal(await evalJs(get('#'+url)+'.value'),fail?address:'');
        assert.equal(await count(),fail?2:0);
      };
      await send(true,['child-1','sib-1']);
      await send(false,['child-1','sib-1']);
      await fill();
      await click(all);
      await send(false,family.map(child=>child.id));
      await fill();
      await click(all);
      await click('#'+global);
      await click(boxes);
      assert.equal(await evalJs(get('#'+global)+'.checked'),false);
      await click(all);
      await click('#'+global);
      await send(false,true);
      await fill();
      await send(false,false);
      console.log(id+' create with selected children, all, future and library only passed');
    };
    const checkSource = async (id, lib, personal, current, openList) => {
      await checkAddForm(id);
      const source=sources.get(id), before=writes.length;
      const term=source.kind==='channel'?'Nature':'Piano';
      const choose=list=>'#'+list+' .media-choose[title*="'+term+'"]';
      const open=async list=>{await click(choose(list));await shown('#media-children[open]');};
      const close=async action=>{await click('#media-children-'+action);await wait('!document.getElementById("media-children")');};
      await shown(choose(lib));
      assert.equal(await evalJs(`document.querySelectorAll('#${lib} .media-choose').length`),2,'global access stays separate');
      const names = () => evalJs(`[...document.querySelectorAll('#${lib} .media-source-access > span')].map(el=>el.textContent.trim())`);
      const everyone = 'Assigned to '+family.map(child=>child.name).join(', ');
      assert.deepEqual(await names(),['Assigned to Ben','Library only · No children assigned',everyone]);
      if (!id.startsWith('audiobooks')) assert.equal(source.reads,0,'library avoids separate grant requests');
      await search(lib,'Ben '+term);
      assert.equal(await evalJs(`document.querySelectorAll('#${lib} .media-source-row:not([hidden])').length`),1);
      await search(lib,'Casey '+term);
      assert.equal(await evalJs(`document.querySelectorAll('#${lib} .media-source-row:not([hidden])').length`),0);
      const reads=source.reads;
      await search(lib,term.toLowerCase());
      assert.equal(source.reads,reads);
      assert.equal(await evalJs(`document.querySelectorAll('#${lib} .media-source-row:not([hidden])').length`),1);
      await evalJs(`document.getElementById('${lib}').scrollIntoView({block:'center',behavior:'instant'})`);
      assert.ok(await evalJs(`document.querySelector('#${lib}').closest('[id^="tab-"]').scrollWidth<=document.querySelector('.main-content').clientWidth+1`),id+' should fit the phone width');
      await capture(id+'-library');
      await open(lib);
      assert.equal(source.reads,reads,'open uses recipients from source list');
      assert.equal(await evalJs('document.querySelector("#media-children-save").disabled'),true);
      assert.equal(await evalJs('document.querySelectorAll("#media-children input:disabled:checked").length'),1);
      await click('#media-select-all');
      await close('cancel');
      assert.equal(writes.length,before);
      const loaded=source.reads;
      await open(lib);
      await click('#media-children input[value="sib-0"]');
      await click('#media-children input[value="sib-1"]');
      await capture(id+'-picker');
      source.fail=true;
      await evalJs('document.getElementById("media-children-save").click();document.getElementById("media-children-save").click()');
      await wait('document.querySelector("#media-children [role=status]").textContent.includes("Try again")');
      assert.equal(writes.length,before+1);
      assert.equal((await names())[0],'Assigned to Ben','failed changes should leave access labels alone');
      source.fail=false;
      await close('save');
      assert.equal(writes.at(-1).path,source.action);
      assert.deepEqual(writes.at(-1).body,{[source.field]:id,student_ids:['sib-0','sib-1']});
      assert.equal(source.reads,loaded);
      assert.equal((await names())[0],'Assigned to Ben, Casey, Drew');
      await search(lib,'Casey '+term);
      assert.equal(await evalJs(`document.querySelectorAll('#${lib} .media-source-row:not([hidden])').length`),1);
      for(const width of [320,1280,390]){
        win.setContentSize(width,844);
        await wait('innerWidth==='+width);
        await evalJs(`document.getElementById('${lib}').scrollIntoView({block:'center',behavior:'instant'})`);
        assert.ok(await evalJs(`[...document.querySelectorAll('#${lib} .media-source-access')].every(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth+1)`),id+' recipients fit '+width);
        if(width!==320) await capture(id+'-names-'+width);
      }
      if(openList) await click(openList);
      await shown(choose(personal));
      const listReads=source.reads;
      await open(personal);
      assert.equal(await evalJs('document.querySelectorAll("#media-children input:disabled:checked").length'),3);
      assert.equal(await evalJs('document.querySelector("#media-children-save").textContent'),'Add for 1 child');
      await click('#media-select-all');
      assert.equal(await evalJs('document.querySelector("#media-children-save").textContent'),'Add for 5 children');
      await close('save');
      await shown(choose(current));
      await open(current);
      assert.ok(await evalJs('document.getElementById("media-children-save").disabled'));
      await close('cancel');
      assert.equal(source.reads,listReads);
      assert.equal(writes.length,before+3);
      assert.ok(family.every(child=>source.map[child.id]?.join(',')===id));
      assert.equal((await names())[0],everyone,'a save on a child list updates the library');
      await evalJs(`document.querySelector('${choose(current)}').parentElement.querySelector('button').click()`);
      await wait(`document.querySelector('#${lib} .media-source-access > span').textContent==='Assigned to Ben, Casey, Drew, Emery, Fran, Gabe, Hope'`);
      assert.equal(writes.at(-1).method,'DELETE');
      console.log(id+' recipient labels, search, assignment, retry and removal passed');
    };
    await checkSource('music-playlist','music-ypl-list','music-ypl-assignments','music-ypl-assignments');
    for (const video of [true,false]) {
      const kind = video ? 'video' : 'audiobooks', field = video ? 'video_id' : 'audiobook_id';
      const lib = video ? 'video-track-list' : 'ab-library-list';
      const prefix = video ? 'vplay' : 'ab';
      const available = prefix+'-available-list', assigned = prefix+'-assigned-list';
      const term = video ? 'nature' : 'perez';
      const before = writes.length;
      picker = {kind, field, reads:0, fail:false, map:{'child-2':['one']}};
      await evalJs(`window.fixtureNavigate('${video ? 'videos':'audiobooks'}')`);
      await shown('#'+lib+' .media-choose');
      assert.equal(await evalJs(`document.querySelectorAll('#${lib} .media-choose').length`),2,'global and unapproved titles stay out');
      await search(lib, term);
      assert.equal(await evalJs(`document.querySelectorAll('#${lib} .media-title-row:not([hidden])').length`),1);
      assert.equal(picker.reads,0);
      await evalJs(`document.getElementById('${lib}').scrollIntoView({block:'center',behavior:'instant'})`);
      await capture(kind+'-library');
      await click('#'+lib+' .media-choose');
      await shown('#media-children[open]');
      assert.equal(await evalJs("document.querySelector('#media-children-save').disabled"),true,'no default target from library');
      assert.equal(await evalJs("document.querySelectorAll('#media-children input:checked:disabled').length"),1);
      await click('#media-select-all');
      assert.equal(await evalJs('document.getElementById("media-children-save").textContent'),'Add for 7 children');
      await click('#media-children-cancel');
      await wait('!document.getElementById("media-children")');
      assert.equal(writes.length,before);
      await click('#'+lib+' .media-choose');
      await shown('#media-children[open]');
      await click('#media-children input[value="sib-1"]');
      await click('#media-children-save');
      await wait('!document.getElementById("media-children")');
      assert.deepEqual(writes.at(-1).body,{[field]:'one',student_ids:['sib-1']});
      assert.equal(picker.reads,1);
      await click(video?'[data-vstab="vplay"]':'[data-abtab="ab-playlists"]');
      await shown('#'+available+' .media-choose');
      const reads = picker.reads;
      await search(available,'missing');
      assert.equal(await evalJs(`document.getElementById('${available}-search').nextElementSibling.textContent`),'No matches');
      await search(available,'valley '+term);
      await evalJs(`document.getElementById('${available}').scrollIntoView({block:'center',behavior:'instant'})`);
      await capture(kind+'-list');
      await click('#'+available+' .media-choose');
      await shown('#media-children[open]');
      await click('#media-children input[value="sib-0"]');
      assert.equal(await evalJs('document.getElementById("media-children-save").textContent'),'Add for 2 children');
      for (const width of [320,390,1280]) {
        win.setContentSize(width, 740);
        await wait(`innerWidth===${width}`);
        assert.ok(await evalJs('(()=>{const d=document.getElementById("media-children");return d.scrollWidth<=d.clientWidth+1 && d.querySelector("footer").getBoundingClientRect().bottom<=innerHeight+1})()'));
        if (width===390) await capture(kind+'-picker');
      }
      picker.fail=true;
      await evalJs('document.getElementById("media-children-save").click();document.getElementById("media-children-save").click()');
      await wait('document.querySelector("#media-children [role=status]").textContent.includes("Try again")');
      assert.equal(writes.length,before+2);
      picker.fail=false;
      await click('#media-children-save');
      await wait('!document.getElementById("media-children")');
      assert.equal(writes.at(-1).path,'/api/'+kind+'/assign-many');
      assert.deepEqual(writes.at(-1).body,{[field]:'one', student_ids:['child-1','sib-0']});
      assert.equal(await evalJs(`document.getElementById('${available}-search').value`),'valley '+term);
      await click('#'+assigned+' .media-choose');
      await shown('#media-children[open]');
      await click('#media-select-all');
      assert.equal(await evalJs('document.getElementById("media-children-save").textContent'),'Add for 4 children');
      await click('#media-children-save');
      await wait('!document.getElementById("media-children")');
      assert.equal(writes.length,before+4);
      assert.equal(picker.reads,reads,'no reads for filtering, opening from shelves or saving');
      assert.ok(family.every(child=>picker.map[child.id]?.join(',')==='one'));
      win.setContentSize(390,844);
      await wait('innerWidth===390');
      for(const source of ['channel','playlist']){
        const channel=source==='channel';
        await click(video?'[data-vstab="vchannels"]':channel?'[data-abtab="ab-channels"]':'[data-abtab="ab-youtube-playlists"]');
        const libraryList=video?(channel?'video-channel-list':'youtube-playlist-list'):(channel?'ab-channel-list':'ab-ypl-list');
        const suffix=video?'sources':channel?'channels':'youtube-playlists';
        await checkSource(kind+'-'+source,libraryList,prefix+'-available-'+suffix,prefix+'-assigned-'+suffix,
          video?'[data-vstab="vplay"]':'[data-abtab="ab-playlists"]');
      }
      picker=null;
      win.setContentSize(390,844);
      await wait('innerWidth===390');
      console.log(kind+' library and individual child picker passed');
    }
    await evalJs("window.fixtureNavigate('mobile-add')");
    assert.deepEqual(await evalJs(`Array.from(document.querySelectorAll('.mobile-video-choices .mobile-media-open'), button => {
      const rect = button.getBoundingClientRect();
      return [button.querySelector('strong').textContent, rect.top >= 0 && rect.bottom < document.querySelector('[data-mobile-tab="mobile-add"]').getBoundingClientRect().top];
    })`), [['Learning videos',true],['Free-time videos',true]], 'Both video choices are visible before scrolling');
    assert.deepEqual(await evalJs('[...document.querySelectorAll(".mobile-schoolwork-copy strong")].map(el=>el.textContent)'),
      ['Spelling', 'Vocabulary', 'Poems', 'Worksheets']);
    assert.equal(await evalJs('document.querySelector(".mobile-schoolwork-choices").getBoundingClientRect().top < document.querySelector(".mobile-media-choices").getBoundingClientRect().top'), true);
    if (process.env.BODEE_CAPTURE) {
      const folder = path.join(site, '.tmp', 'mobile-media-ui'); fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, 'add-media.png'), await win.webContents.capturePage().then(image => image.toPNG()));
    }
    for (const width of [320,390]) {
      win.setContentSize(width, width===320 ? 690 : 844);
      await wait('innerWidth==='+width);
      await evalJs('document.querySelector(".mobile-video-choices [data-schoolwork-kind=learning-videos] button").click()');
      await wait('document.querySelector("#tab-learning-videos.active .learning-link-form")');
      assert.equal(await evalJs(`document.querySelector('#learning-video-url').getBoundingClientRect().top < document.querySelector('[data-mobile-tab="mobile-add"]').getBoundingClientRect().top`),true,'School link entry fits on phone');
      assert.equal(await evalJs('document.querySelector("#tab-learning-videos").scrollWidth<=document.querySelector(".main-content").clientWidth+1'),true);
      await evalJs('document.querySelector(".video-hub-back").click()');
      await wait('document.querySelector("#tab-mobile-add.active")');
    }
    win.setContentSize(1280,900);
    await wait('innerWidth===1280 && !document.body.classList.contains("cloud-mobile")');
    await evalJs('window.fixtureNavigate("learning-videos")');
    for (const id of ['videos','learning-videos']) {
      assert.equal(await evalJs('document.querySelector(".tab-content.active .video-destination[aria-current=page]").disabled'),true);
      await evalJs('document.querySelector(".tab-content.active .video-destination:not(:disabled)").click()');
      await wait(`document.getElementById('tab-${id}').classList.contains('active')`);
    }
    win.setContentSize(390,844);
    await wait('innerWidth===390 && document.body.classList.contains("cloud-mobile")');
    await evalJs("window.fixtureNavigate('mobile-add')");
    for (const kind of ['spelling', 'vocabulary', 'poems', 'worksheets', 'learning-videos']) {
      await evalJs(`document.querySelector('[data-schoolwork-kind="${kind}"] .mobile-schoolwork-open').click()`);
      await wait(`document.getElementById('tab-${kind}').classList.contains('active')`);
      await evalJs("window.fixtureNavigate('mobile-add')");
    }
    assert.equal(await evalJs('document.getElementById("tab-mobile-add").scrollWidth<=document.querySelector(".main-content").clientWidth+1'), true);
    assert.deepEqual(await evalJs('[...document.querySelectorAll(".mobile-media-copy strong")].map(el=>el.textContent)'), ['Learning videos', 'Free-time videos', 'Music', 'Audiobooks', 'White Noise']);
    for (const [kind, input, audience] of [['videos', 'video-yt-url', 'video-global-input'], ['music', 'music-yt-url', 'music-all-students-input'], ['audiobooks', 'ab-youtube-url', 'ab-global']]) {
      await evalJs(`document.querySelector('[data-media-kind="${kind}"] .mobile-media-open').click()`);
      await wait(`document.getElementById('tab-${kind}').classList.contains('mobile-media-add')&&document.getElementById('tab-${kind}').classList.contains('active')`);
      assert.equal(await evalJs(`document.getElementById('tab-${kind}').scrollWidth<=document.querySelector('.main-content').clientWidth+1`), true);
      assert.equal(await evalJs(`!!document.getElementById('${input}') && getComputedStyle(document.getElementById('${input}')).display!=='none'`), true);
      await evalJs(`document.querySelector('#tab-${kind} [data-youtube-search-target]').click()`);
      await wait('document.getElementById("youtube-search-modal")?.classList.contains("active")');
      await evalJs(`document.getElementById('desktop-yts-query').value='test';document.getElementById('desktop-yts-form').requestSubmit()`);
      await wait('document.querySelector("[data-yts-result]")');
      await evalJs('document.querySelector("[data-yts-result]").click()');
      const preview = kind === 'videos' ? 'video-preview' : kind === 'music' ? 'music-preview' : 'ab-preview';
      await wait(`document.getElementById('${preview}').style.display!=='none'`);
      if (process.env.BODEE_CAPTURE && kind === 'music') {
        const folder = path.join(site, '.tmp', 'mobile-media-ui');
        await new Promise(resolve => setTimeout(resolve, 100));
        fs.writeFileSync(path.join(folder, 'add-music.png'), await win.webContents.capturePage().then(image => image.toPNG()));
      }
      assert.equal(await evalJs(`document.getElementById('${audience}').checked`), false);
      if (kind === 'videos') {
        await evalJs(`document.getElementById('video-title-input').value='Test video';document.querySelector('#video-recipients input[value="child-2"]').click();document.getElementById('video-screened-input').click();document.getElementById('video-add-btn').click()`);
        await waitWrite(() => writes.some(item => item.path === '/api/video/assign-many' && item.body?.video_id === 'video-1'));
        assert.deepEqual(writes.at(-1).body, {video_id:'video-1',student_ids:['child-2']});
        assert.equal(writes.at(-2).body.is_global, false);
        assert.equal(writes.at(-2).body.screened, true);
      } else {
        const music=kind==='music';
        await wait(`document.querySelectorAll('#${preview}-recipients .media-children-list input').length===8`);
        if(!music) await evalJs("document.querySelector('#ab-title').value='Test book'");
        await click('#'+preview+'-recipients input[value=child-2]');
        await click(music?'#music-screened-input':'#ab-screened');
        await click(music?'#music-add-btn':'#ab-add');
        await wait(`document.querySelector('#${preview} + .media-add-feedback').textContent.includes('Added for Ben')`);
        assert.deepEqual(writes.at(-1).body,{[music?'track_id':'audiobook_id']:music?'song-1':'book-1',student_ids:['child-2']});
      }
      await evalJs(`document.querySelector('#tab-${kind} .mobile-media-toolbar button').click()`);
    }
    console.log('Mobile Add media passed for all three libraries and the selected recipients.');
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { win?.destroy(); server.close(); app.exit(process.exitCode || 0); }
})();
