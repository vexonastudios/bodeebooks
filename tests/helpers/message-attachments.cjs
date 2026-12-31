'use strict';
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Electron runs the fixture in its CommonJS main process.
const assert = require('node:assert/strict');

// The test bridge always records writes separately from reads. A 503 may
// mean either the request or only its acknowledgement failed.
function recoveryFixture() {
  const posts = [], rows = [], uploads = [], release = [];
  let mode = '';
  function handle(input, res) {
    if (!mode) return false;
    const reply = (body, status = 200) => { res.statusCode = status; res.end(JSON.stringify(body)); return true; };
    if (input.action === 'upload-file') {
      uploads.push(input);
      if (mode === 'reject') { res.statusCode=413; res.end('Payload too large'); return true; }
      const accept = () => reply({saved:true,file:{id:input.id,studentId:input.studentId}});
      if (mode === 'slow') { release.push(accept); return true; }
      return accept();
    }
    if (input.action === 'send-shared-message') {
      posts.push(input);
      if (mode === 'offline') return reply({error:'Interrupted before posting'},503);
      if (mode === 'lost') {
        rows.push({id:input.familyThreadId,body:input.body,sender:'parent',createdAt:new Date().toISOString(),
          attachment:{id:input.recipients.at(-1).fileId,mime:'application/pdf',size:7,name:'test.pdf'}});
        return reply({error:'Receipt lost'},503);
      }
      return reply({id:input.familyThreadId,saved:true,recipients:input.recipients.map(r=>r.studentId)});
    }
    return false;
  }
  async function check({ js, wait, capture, win }) {
    const attach = async (phase, text = '') => {
      mode = phase;
      await js(`{
        const files=new DataTransfer(), picker=document.querySelector('#messages-attachment');
        const file=${phase === 'lost'} ? new File(['%PDF-1.7'],'test.pdf',{type:'application/pdf'})
          : new File([Uint8Array.from(atob(document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]), c=>c.charCodeAt(0))],'12345678901234567890123456789012.jpg',{type:'image/jpeg'});
        files.items.add(file);
        picker.files=files.files;picker.dispatchEvent(new Event('change'));
        document.querySelector('#messages-reply-input').value=${JSON.stringify(text)};
      }`);
    };
    const until = async test => {
      for (let i=0; i<150; i++) { if (test()) return; await new Promise(resolve=>setTimeout(resolve,25)); }
      throw Error('Timed out waiting for '+test);
    };
    const tap = async selector => {
      const {x,y,hit} = await js(`(()=>{
        const b=document.querySelector('${selector}'),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return {x,y,hit:!b.disabled && r.width>=30 && r.height>=30 && b.contains(document.elementFromPoint(x,y))};
      })()`);
      assert.ok(hit, selector+' is enabled and reachable');
      win.webContents.sendInputEvent({type:'mouseDown',x:Math.round(x),y:Math.round(y),button:'left',clickCount:1});
      win.webContents.sendInputEvent({type:'mouseUp',x:Math.round(x),y:Math.round(y),button:'left',clickCount:1});
    };
    const send='#messages-reply-btn', clear='#messages-attachment-clear', retry='#messages-delivery-controls button';
    const edit='#messages-delivery-controls button:last-child';
    const failed='!document.querySelector("#messages-delivery-controls").hidden';
    const cleared='document.querySelector("#messages-attachment-clear").hidden && !document.querySelector("#messages-reply-input").disabled';
    await attach("reject","Keep this caption");await tap(send);
    await wait(failed);
    await js('document.dispatchEvent(new Event("bodeeguard-parent-activity"))');
    await wait('!document.querySelector("#messages-older").disabled || document.querySelector("#messages-cloud-status").textContent.includes("too large")');
    await capture('failed-photo');
    assert.match(await js('document.querySelector("#messages-cloud-status").textContent'),/too large/);
    await tap(clear);await wait(cleared);
    assert.equal(await js('document.querySelector("#messages-reply-input").value'),'Keep this caption');
    assert.equal(posts.length,0);
    await tap(send);await until(()=>posts.length===1);await wait('!document.querySelector("#messages-reply-input").value');
    assert.ok(posts[0].recipients.every(p=>!p.fileId));
    await attach("slow");await tap(send);await until(()=>release.length===3);
    await tap(clear);await wait(cleared);
    release.forEach(f=>f());
    await attach("offline");await tap(send);await wait(failed);
    assert.equal(posts.length,2,'no late post from a cancelled upload');
    await capture('unknown-photo');
    for(const [width,height] of [[320,568],[390,420],[844,390],[390,844]]) {
      win.setContentSize(width,height);
      await new Promise(resolve=>setTimeout(resolve,130));
      const inView = await js(`[${[send,clear,retry,edit].map(selector=>JSON.stringify(selector)).join(',')}].every(selector=>{
        const b=document.querySelector(selector),r=b.getBoundingClientRect();
        return !b.disabled && r.width>=44 && r.height>=44 && r.bottom<=innerHeight+1 &&
          b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      })`);
      assert.ok(inView, 'Retry, Edit, Send and Remove are reachable at '+width+'x'+height);
    }
    await tap(clear);await wait(cleared);
    assert.match(await js('document.querySelector("#messages-cloud-status").textContent'),/may still arrive/);
    await attach("offline");await tap(send);await wait(failed);
    const uploadsBeforeRetry=uploads.length;
    mode='retry';await tap(retry);await wait(cleared);
    assert.equal(uploads.length,uploadsBeforeRetry,'a post retry reuses the uploaded copies');
    assert.equal(posts.length,4);
    assert.deepEqual(posts[2],posts[3]);
    assert.notEqual(posts[1].familyThreadId,posts[2].familyThreadId);
    await attach("lost");await tap(send);await until(()=>rows.length===1);await wait(cleared);
    assert.equal(posts.length,5,'a saved post with a lost receipt is recognized without another send');
    await attach('offline','Original caption');await tap(send);await wait(failed);
    await tap(edit);
    await wait('document.querySelector("#messages-delivery-controls").hidden && !document.querySelector("#messages-reply-input").disabled');
    assert.equal(await js('document.querySelector("#messages-reply-input").value'),'Original caption');
    assert.equal(await js('document.querySelector("#messages-attachment-clear").hidden'),false);
    assert.match(await js('document.querySelector("#messages-cloud-status").textContent'),/may still arrive/);
    await js('document.querySelector("#messages-reply-input").value="Edited caption"');
    mode='edited';await tap(send);await wait(cleared);
    assert.equal(posts.length,7);
    assert.equal(posts[6].body,'Edited caption');
    assert.notEqual(posts[6].familyThreadId,posts[5].familyThreadId,'changing the caption starts a new message');
    assert.ok(posts[6].recipients.every(p=>p.fileId),'the photo stays attached after editing');
    mode='';
    console.log('Group attachment removal, interrupted upload, retry and lost receipt reconciliation passed.');
  }
  return { check, handle, rows };
}
module.exports = recoveryFixture;
