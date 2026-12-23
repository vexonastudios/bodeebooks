/* eslint-disable @typescript-eslint/no-require-imports -- Isolated parent dashboard fixture. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');

const request = {id:'req-song', student_name:'Avery', song_title:'The Most Beautiful Colours', artist_hint:'for KING + COUNTRY'};
const titles = [
  'for KING + COUNTRY – The Most Beautiful Colours (Official Lyric Video)',
  'The Most Beautiful Colours • Live from around the world',
  'The Most Beautiful Colours – Acoustic Session',
  'The Most Beautiful Colours (from the album film) | Behind the scenes with for KING + COUNTRY',
  'for KING + COUNTRY – The Most Beautiful Colours (Piano Cover)',
  'The Most Beautiful Colours • Live in Concert',
  'The Most Beautiful Colours (Lyrics Video)',
  'for KING + COUNTRY – The Most Beautiful Colours | Extended live performance with orchestra and choir',
];
const results = Array.from({length:16}, (_,i)=>({
  resource_type:'video', youtube_id:'test'+String(i).padStart(7,'0'),
  title:i===14?'LongTitle'.repeat(18):titles[i%titles.length],
  channel:['for KING + COUNTRY','Live Sessions','Acoustic Studio','for KING + COUNTRY'][i%4],
  thumbnail_url:'https://i.ytimg.com/vi/'+i+'/default.jpg'
}));
const fixture = width => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
  ${['base','cloud-workspace','cloud-mobile'].map(name=>'<link rel="stylesheet" href="/'+name+'.css">').join('')}
  <body class="${width<650?'cloud-mobile':''}"><div id="mreq-list"></div>
  <script src="/lucide.min.js"></script>
  <script type="module">
    import {setupSongRequests} from '/cloud-song-requests.js';
    setupSongRequests({endpoint:'/bridge',navigate:()=>{}});
    window.loadCloudSongRequests();
  </script>`;

async function checkRows(rows) {
  const bad = await rows.evaluateAll(buttons => buttons.flatMap((row,i)=>{
    const box = row.getBoundingClientRect();
    const overlap = i && buttons[i-1].getBoundingClientRect().bottom > box.top+1;
    const clipped = [...row.querySelectorAll('img,span,small')].some(part=>{
      const r = part.getBoundingClientRect();
      return r.top < box.top-1 || r.bottom > box.bottom+1 || r.right > box.right+1 ||
        r.left < box.left-1 || part.scrollWidth > part.clientWidth+1;
    });
    return overlap || clipped ? [i] : [];
  }));
  assert.deepEqual(bad, [], 'Each title, channel and thumbnail must fit its own row');
}

for (const [engine,width,height] of [[chromium,1200,880],[chromium,1024,850],[chromium,820,640],
  [chromium,844,390],[webkit,390,844],[chromium,320,700]]) {
  test(`Music request browsing on ${engine.name()} ${width}x${height}`,async t=>{
    const browser = await engine.launch();
    t.after(()=>browser.close());
    const page = await browser.newPage({viewport:{width,height}});
    page.setDefaultTimeout(5000);
    const calls = [];
    await page.route('**/*',route=>{
      const url = new URL(route.request().url());
      if (url.hostname==='i.ytimg.com') {
        const hue = Number(url.pathname.split('/')[2])*57;
        return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 54"><rect width="96" height="54" fill="hsl(${hue},47%,65%)"/><circle cx="62" cy="21" r="13" fill="#fff4b5"/><path d="M0 32L34 16L96 48V54H0Z" fill="hsl(${hue},45%,36%)"/><path d="M0 54L96 25V54Z" fill="hsl(${hue},45%,24%)"/></svg>`});
      }
      if (url.hostname==='www.youtube-nocookie.com') return route.fulfill({contentType:'text/html',body:'<body style="background:#101020"></body>'});
      if (url.hostname!=='test.invalid') return route.abort();
      if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:fixture(width)});
      if (url.pathname==='/bridge') {
        const command = route.request().postDataJSON();
        calls.push(command.path);
        const body = command.path==='/api/music/requests' ? [request] :
          command.path==='/api/music/tracks' ? [{id:'stored',title:'Library song',active:true,youtube_id:'abcdefghijk'}] :
          command.path.startsWith('/api/youtube/search?') ? {results} : {};
        return route.fulfill({json:{status:200,body}});
      }
      return route.fulfill({path:path.resolve('public/guard-admin',path.basename(url.pathname))});
    });
    await page.goto('https://test.invalid/');
    await page.click('[data-request-id=req-song] button');
    const dialog = page.locator('.song-review-dialog'), rows = dialog.locator('.song-review-result');
    await rows.first().waitFor();
    await page.waitForFunction(()=>document.querySelector('.song-review-result img')?.naturalWidth);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await rows.count(),results.length);
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1 && d.querySelector('.song-review-results').clientWidth>d.clientWidth*.8));
    await checkRows(rows);
    if (height>=600) assert.ok(await dialog.evaluate(d=>d.scrollHeight<=d.clientHeight+1),'Only the results should scroll while browsing');
    if (process.env.SONG_PREVIEW) await dialog.screenshot({path:path.join(process.env.SONG_PREVIEW,'results-'+width+'.png')});
    const selected = rows.nth(7);
    await selected.click();
    await dialog.locator('iframe').waitFor();
    assert.ok(await dialog.locator('.song-review-approve').isDisabled());
    assert.equal(await dialog.locator('.song-review-preview strong').innerText(),titles[7]);
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    if (width>=800) {
      assert.equal(await selected.getAttribute('aria-pressed'),'true');
      await checkRows(rows);
      if (process.env.SONG_PREVIEW) await dialog.screenshot({path:path.join(process.env.SONG_PREVIEW,'review-'+width+'.png')});
    } else assert.ok(await selected.isHidden());
    await dialog.locator('.song-review-consent input').check();
    await dialog.locator('.song-review-back').click();
    assert.ok(await selected.evaluate(row=>{
      const r=row.getBoundingClientRect(), list=row.parentElement.getBoundingClientRect();
      return document.activeElement===row && r.top>=list.top-1 && r.bottom<=list.bottom+1;
    }), 'Back restores the selected result');
    assert.equal(await dialog.locator('iframe').count(),0);
    await rows.last().click();
    assert.ok(await dialog.locator('.song-review-approve').isDisabled());
    if (width>=800) {
      await dialog.locator('.song-review-consent input').check();
      await rows.first().click();
      assert.ok(await dialog.locator('.song-review-approve').isDisabled());
      assert.equal(await dialog.locator('.song-review-preview strong').innerText(),titles[0]);
    }
    await dialog.locator('.song-review-back').click();
    await dialog.locator('select[aria-label^="Choose an approved"]').selectOption('stored');
    assert.equal(await dialog.locator('[aria-label="Recording title"]').inputValue(),'Library song');
    assert.equal(calls.filter(p=>p.includes('/search?')).length,1);
    assert.ok(!calls.some(p=>p.endsWith('/resolve')));
  });
}
