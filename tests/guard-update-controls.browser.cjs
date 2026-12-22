/* eslint-disable @typescript-eslint/no-require-imports -- Standalone browser fixture. */
// Isolated, synthetic PCs. Never use a live dashboard or contact a release service.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');

for (const [engine,width] of [[chromium,1250],[chromium,360],[webkit,390]]) {
  test('Update requests from Overview and Reports · '+engine.name()+' '+width,async t=>{
    const browser = await engine.launch();
    t.after(()=>browser.close());
    const page = await browser.newPage({viewport:{width,height:1040},hasTouch:width<500});
    page.setDefaultTimeout(5000);
    const errors=[], requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:
        '<style>body { background:#0b0c18; color:white; font:16px system-ui; margin:12px }</style><div id="overview-grid"></div><div class="report-device"></div>'});
      if(url.pathname==='/module.js')return route.fulfill({path:'public/guard-admin/cloud-update-progress.js',contentType:'text/javascript'});
      requests.push(url.pathname);
      return route.fulfill({json:{channel:'family-beta',version:'1.2.376'}});
    });
    await page.goto('https://fixture.test/');
    await page.addStyleTag({path:'public/guard-admin/cloud-reports.css'});
    await page.evaluate(async()=>{
      const {setupUpdateProgress}=await import('/module.js');
      const students=['Taylor','Sam','Robin','Avery','Sky','Jamie'].map((name,i)=>({id:'child-'+i,name}));
      const devices=students.map(({id,name},i)=>({id:'pc-'+i,student_id:id,platform:'windows',app_version:i===4?'1.2.374':'1.2.375',
        release_channel:'beta',computer_name:name+'’s laptop',online:i!==3}));
      const snapshot={students,devices,betaChannel:'family-beta'};
      window.commands=[];
      const progress=window.progress=setupUpdateProgress({getSnapshot:()=>snapshot,now:Date.now,
        connectionState:d=>d.online?'Connected':'Not connected',refreshReports:()=>{
          document.querySelector('.report-device').replaceChildren(progress.feedback(progress.model(devices[2]),devices[2]));
        },
        sendCommand:async data=>{window.commands.push(data);if(data.kind==='update-retry')throw Error('Delivery unconfirmed.');}
      });
      const update=window.update=(index,state,extra={})=>{
        const d=devices[index];
        progress.receive({deviceId:d.id,studentId:d.student_id,running:d.app_version,target:'1.2.376',at:Date.now(),
          controls:'available',state,...extra});
      };
      progress.sync();
      update(0,'waiting-for-idle',{reason:'school'});
      update(1,'retrying',{reason:'network'});
      update(2,'up-to-date',{target:null});
      update(3,'waiting-for-idle');
      update(4,'waiting-for-idle',{controls:undefined});
      update(5,'up-to-date',{running:'1.2.376',target:null,recovery:'ready'});
    });
    await page.locator('summary').click();
    await page.getByText('Get update',{exact:true}).first().waitFor();
    const row=name=>page.locator('.pc-update-row').filter({hasText:name});
    assert.equal(await row('Avery').locator('button').count(),0);
    assert.equal(await row('Sky').locator('button').count(),0);
    assert.match(await row('Jamie').innerText(),/Check for updates/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.BG_UPDATE_PREVIEW)await page.locator('.pc-updates').screenshot({
      path:path.join(process.env.BG_UPDATE_PREVIEW,'controls-'+width+'.png')});
    const click=button=>width<500?button.tap():button.click();
    const restart=row('Taylor').locator('button');
    page.once('dialog',dialog=>dialog.dismiss());
    await click(restart);
    assert.equal(await page.evaluate(()=>window.commands.length),0);
    page.once('dialog',dialog=>dialog.accept());
    await click(restart);
    assert.ok(await restart.isDisabled());
    await page.evaluate(()=>{
      window.update(0,'waiting-for-idle',{reason:'school',controls:'scheduled'});
      window.update(0,'waiting-for-idle',{receipt:{id:window.commands[0].requestId,accepted:true}});
    });
    assert.match(await row('Taylor').innerText(),/Computer confirmed/);
    assert.equal(await restart.count(),0);
    await click(row('Sam').locator('button'));
    assert.match(await row('Sam').innerText(),/Delivery unconfirmed/);
    await click(page.locator('.report-device button'));
    await page.evaluate(()=>window.update(2,'up-to-date',{target:null,receipt:{id:window.commands[2].requestId,accepted:true}}));
    assert.ok(await row('Robin').locator('button').isDisabled());
    await page.evaluate(()=>window.update(2,'waiting-for-idle',{reason:'writing'}));
    assert.ok(await row('Robin').locator('button').isEnabled());
    assert.deepEqual(await page.evaluate(()=>window.commands.map(c=>[c.kind,c.studentId,c.deviceId])),[
      ['update-restart','child-0','pc-0'],['update-retry','child-1','pc-1'],['update-check','child-2','pc-2']]);
    const reopen=row('Jamie').getByRole('button',{name:/Restart BodeeGuard/});
    page.once('dialog',dialog=>dialog.dismiss());
    await click(reopen);
    assert.equal(await page.evaluate(()=>window.commands.length),3);
    page.once('dialog',dialog=>dialog.accept());
    await click(reopen);
    assert.equal(await page.evaluate(()=>window.commands[3].kind),'update-reopen');
    await page.evaluate(()=>window.update(5,'up-to-date',{receipt:{id:window.commands[3].requestId,accepted:false,result:'blocked'}}));
    assert.match(await row('Jamie').innerText(),/Restart paused/);
    assert.ok(await reopen.isEnabled());
    page.once('dialog',dialog=>dialog.accept());
    await click(reopen);
    await page.evaluate(()=>window.update(5,'up-to-date',{receipt:{id:window.commands[4].requestId,accepted:true,result:'restarting'}}));
    assert.match(await row('Jamie').innerText(),/Restart accepted/);
    assert.ok(await reopen.isDisabled());
    await page.evaluate(()=>window.update(5,'up-to-date',{recovery:'checking'}));
    assert.equal(await reopen.count(),0);
    await page.evaluate(()=>window.progress.disconnected());
    assert.equal(await page.locator('.pc-update-action').count(),0);
    assert.deepEqual(requests,['/guard/download/release/']);
    assert.deepEqual(errors,[]);
  });
}
