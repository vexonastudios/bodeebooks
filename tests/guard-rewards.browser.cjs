/* eslint-disable @typescript-eslint/no-require-imports -- Synthetic parent dashboard fixture. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const shell = require('../app/guard/dashboard/generated/workspace.json').html;
const panel = shell.match(/<section class="tab-content" id="tab-economy"[\s\S]*?<\/section>/)[0];
const assets = path.resolve('public/guard-admin');
const fixture = width => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
  ${['base','cloud-workspace','economy','cloud-mobile','cloud-economy-controls'].map(name=>'<link rel="stylesheet" href="/'+name+'.css">').join('')}
  <style>body{display:block;overflow:auto;padding:${width<650?14:30}px;height:auto}#tab-economy{display:block}</style>
  <body class="${width<650?'cloud-mobile':''}">${panel}
  <script src="/lucide.min.js"></script>
  <script type="module">
    import { setupCloudEconomy } from '/cloud-economy.js';
    const node=(tag,cls='',text='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el};
    const button=(text,fn,cls='btn btn-secondary')=>{const el=node('button',cls,text);el.type='button';el.onclick=fn;return el};
    const mutate=async(action,body)=>{
      const r=await fetch('/api',{method:'POST',body:JSON.stringify({action,...body})});const v=await r.json();
      if(!r.ok)throw Error(v.error);return v;
    };
    window.page=setupCloudEconomy({endpoint:'/api',mutate,node,button,editor:title=>window.title=title,field:()=>node('input')});
    window.page.setActive(true);
  </script>`;
for (const [engine,width] of [[chromium,1320],[chromium,360],[webkit,390],[chromium,320]]) {
  test('Rewards · '+engine.name()+' '+width, async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:920},hasTouch:width<650});
    page.setDefaultTimeout(4000);
    const errors=[],commands=[],reads=[],receipts=new Map(),challengeReads=[];
    const children=['Alex','Sam','Avery','Taylor','Jamie','Jordan','Morgan','Robin'];
    const balances=children.map((name,i)=>({name,studentId:String(i),wallet:{balance:[120,532,1455,780,2000,430,8250,55][i],totalEarned:[2750,3100,2980,1140,6700,855,10520,740][i],revision:1,initialized:true}}));
    const catalog=['Music time','Family game time','Choose a dessert','Movie night'].map((name,i)=>({
      id:String(i),name,price:150,active:i!==3,daily_limit:1,description:'',type:i<2?'time':'privilege',
      time_minutes:15,media_type:['music','family_game'][i]}));
    const data={balances,items:catalog,redemptions:[{id:'r1',student_id:'0',item:catalog[2],coins_spent:150,status:'pending',purchased_at:'2026-11-11T15:00:00Z'}],
      earnings:{timeZone:'America/Chicago',automaticRewards:[],history:[],settings:{children:{},school:{coins:200,bonusEnabled:false,finishBy:'14:00',bonusCoins:100}}}};
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!=='https://test.invalid')return route.abort();
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:fixture(width)});
      if(url.pathname==='/api'){
        const request=JSON.parse(route.request().postData());
        if(request.action==='list-store'){ reads.push(request);return route.fulfill({json:data}); }
        if(request.action==='learning-challenges-read'){
          challengeReads.push(request);return route.fulfill({status:503,json:{error:'Sample unavailable'}});
        }
        commands.push(request);
        if(!receipts.has(request.id)){
          const gifts=balances.filter(c=>request.studentIds.includes(c.studentId));
          for(const {wallet} of gifts){wallet.balance+=request.amount;wallet.revision++;wallet.totalEarned+=request.amount;}
          receipts.set(request.id,{id:request.id,gifts,saved:true});
          if(commands.length===1)return route.fulfill({status:503,json:{error:'Response lost.'}});
        }
        return route.fulfill({json:receipts.get(request.id)});
      }
      return route.fulfill({path:path.join(assets,path.basename(url.pathname))});
    });
    await page.goto('https://test.invalid/');
    await page.waitForSelector('.wallet-row');
    const review=page.locator('#reward-gift [type=submit]'), send=page.locator('#gift-send');
    const dialogs=[];
    page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});
    const capture=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' viewport');
      if(process.env.REWARDS_PREVIEW)await page.screenshot({path:path.join(process.env.REWARDS_PREVIEW,name+'-'+width+'.png'),fullPage:true});
    };
    assert.ok(await review.isDisabled());
    await page.fill('#gift-amount','1000');
    const message = page.locator('#gift-message');
    const reason = 'Thank you for helping with breakfast! 💚';
    assert.equal(await message.getAttribute('maxlength'),'220');
    await message.fill(reason);
    assert.match(await page.textContent('#gift-preview'),/8 children × 1,000 coins = 8,000 coins total/);
    await capture('balances');
    await review.click();
    assert.ok(await page.locator('#gift-review').isVisible());
    assert.equal(await page.textContent('#gift-review-total'),'8,000 coins total');
    assert.equal(await page.textContent('#gift-review-names'),children.join(', '));
    assert.ok(await message.isEditable());
    assert.equal(await message.inputValue(),reason);
    await capture('review');
    if (process.env.REWARDS_PREVIEW) await page.locator('#reward-gift').screenshot({path:path.join(process.env.REWARDS_PREVIEW,'gift-card-'+width+'.png')});
    await page.click('#gift-edit');
    assert.equal(await message.inputValue(),reason);
    assert.equal(await page.inputValue('#gift-amount'),'1000');
    await page.click('[data-coins="25"]');
    await review.click();
    await message.fill('Thanks for helping!');
    await message.press('Enter');
    await message.fill(reason);
    assert.equal(commands.length,0);
    assert.deepEqual(dialogs,[]);
    await send.click(); await page.waitForSelector('#gift-status.is-error');
    assert.equal(await message.inputValue(),reason);
    assert.equal(commands[0].reason,reason);
    await send.click(); await page.waitForSelector('#gift-status.is-success');
    assert.deepEqual(commands[0],commands[1]);
    assert.equal(await message.inputValue(),'');
    assert.equal(commands[0].studentIds.length,8);
    assert.equal(await page.locator('.wallet-balance').first().textContent(),'145 coins');
    assert.ok(await review.isDisabled());
    await capture('sent');
    await page.click('input[value=some]');
    await page.fill('#gift-amount','-5');assert.ok(await review.isDisabled());
    await page.fill('#gift-amount','35');assert.ok(await review.isDisabled());
    await page.check('#gift-children input[value="2"]');
    await page.check('#gift-children input[value="5"]');
    await capture('selected');
    await review.click();
    assert.equal(await page.textContent('#gift-review-names'),'Avery, Jordan');
    assert.equal(await page.textContent('#gift-review-total'),'70 coins total');
    await send.click();await page.waitForSelector('#gift-status.is-success');
    assert.deepEqual(commands[2].studentIds,['2','5']);assert.equal(commands[2].amount,35);
    assert.ok(!('reason' in commands[2]));
    assert.equal(reads.length,1);
    await page.uncheck('#gift-children input[value="2"]');
    await page.click('[data-coins="50"]');
    await review.click();
    assert.equal(await page.textContent('#gift-review-names'),'Jordan');
    await send.click(); await page.waitForSelector('#gift-status.is-success');
    assert.deepEqual(commands[3].studentIds,['5']);
    assert.deepEqual(dialogs,[]);
    assert.match(await page.textContent('#gift-status'),/50 coins to Jordan/);
    await page.click('[data-coins="10"]');
    await review.click();
    balances[5].name='Updated name';
    await page.click('#cloud-economy-refresh');
    await page.waitForSelector('#gift-review',{state:'hidden'});
    assert.ok(await send.isDisabled());
    assert.equal(commands.length,4);
    assert.match(await page.textContent('#gift-status'),/review the gift again/);
    await page.locator('.wallet-row button').first().click();assert.match(await page.evaluate(()=>window.title),/Adjust Alex/);
    for(const name of ['store','purchases','earnings']){
      await page.click('[data-rewards="'+name+'"]');
      assert.equal(await page.locator('[data-reward-view]:visible').count(),1);
      await capture(name);
      if(name==='store'){
        await page.click('#reward-catalog-add');
        await page.waitForSelector('#reward-catalog-modal.active');
        await page.click('#reward-catalog-cancel');
      }
    }
    assert.equal(challengeReads.length,0);
    await page.click('#reward-challenges summary');
    await page.waitForSelector('#reward-challenges .challenge-admin-status:text("Sample unavailable")');
    assert.equal(challengeReads.length,1);
    assert.deepEqual(errors,[]);
  });
}
