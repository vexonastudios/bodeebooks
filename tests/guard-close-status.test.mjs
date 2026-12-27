import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import { createConnectionRefresh } from '../public/guard-admin/cloud-connection-refresh.js';

const script = fs.readFileSync('public/guard-admin/cloud-monitoring.js','utf8')
  .replace(/^import .*$/gm,'').replace(/^export /gm,'');
const closeFeedback = vm.runInNewContext(script+'\ncloseFeedback;');
const now=Date.parse('2026-12-26T23:47:14Z');
function display(reason,remaining=119000,received=true) {
  return closeFeedback({connection:{closeStatus:{reason,received,expiresAt:new Date(now+remaining).toISOString()}}},now);
}
test('Close explains time rejection, waiting for save, offline and unconfirmed delivery',()=>{
  assert.match(display('expired').title,/Close failed/);
  assert.match(display('expired').detail,/Ctrl\+Alt\+Q/);
  assert.match(display('save-dialog').detail,/save question/);
  assert.ok(display('waiting').waiting);
  assert.match(display('recheck').detail,/online/);
  assert.match(display('device').detail,/paired/);
  assert.match(display('service').title,/delayed/);
  assert.match(display('service',-1).title,/failed/);
  assert.equal(display(null),null);
  assert.equal(display(null,-1),null);
  assert.match(display(null,-1,false).title,/unconfirmed/);
  assert.equal(display('expired',-1800001),null);
  assert.equal(closeFeedback({},now),null);
  assert.doesNotMatch(display('<private detail>').detail,/private/);
});

test('two Close requests coalesce into one early check and hidden dashboards stop',async()=>{
  let checks=0;
  const timers=new Map(), doc={dispatchEvent(){},hidden:false,querySelector:()=>null,addEventListener(){},removeEventListener(){}};
  const refresh=createConnectionRefresh({document:doc,window:null,now:()=>1,
    setTimer:(fn,ms)=>{timers.set(fn,ms);return fn;}, clearTimer:fn=>timers.delete(fn),
    refresh:async()=>{checks++;}});
  refresh.start();refresh.afterClose();refresh.afterClose();
  const due=[...timers].filter(([,delay])=>delay===8000);
  assert.equal(due.length,1);
  due[0][0]();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(checks,1);
  doc.hidden=true;refresh.stop();refresh.afterClose();
  assert.equal(checks,1);
});
