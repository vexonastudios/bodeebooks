'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Isolated staff dashboard fixture. */
const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const http=require('node:http'),assert=require('node:assert/strict');
const {build}=require('esbuild');
if(app.isPackaged)throw Error('Development only');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'guard-guide-report-')));
app.disableHardwareAcceleration();
const root=path.resolve(__dirname,'..'),out=path.join(root,'.tmp','guide-report');
fs.mkdirSync(out,{recursive:true});
let reads=0;
const report={today:'2026-12-29', topics:[
  {title:'How do I send a photo in Messages?',group:'record',week:2,month:8,quarter:13,latest:'2026-12-28'},
  {title:'How do I change Abeka lesson speed for one child?',group:'record',week:0,month:4,quarter:12,latest:'2026-12-10'},
  {title:'How do I print a worksheet?',group:'record',week:6,month:9,quarter:14,latest:'2026-12-29'},
  {title:'How do I add a school website?',group:'record',week:3,month:15,quarter:26,latest:'2026-12-29'},
  {title:'How do I set up chore reminders?',group:'record',week:1,month:5,quarter:8,latest:'2026-12-27'},
  {title:'Videos', group:'explore',week:4,month:18,quarter:34,latest:'2026-12-27'},
  {title:'How do I add an audiobook?',group:'covered',clip:'Add an audiobook for one child',week:1,month:21,quarter:76,latest:'2026-12-28'}
]};
const server=http.createServer(async(req,res)=>{
  if(req.url==='/guard/admin/bridge/' && req.method==='POST'){
    let body='';for await (const part of req)body+=part;
    assert.deepEqual(JSON.parse(body),{action:'video-guide-demand'});
    res.setHeader('content-type','application/json');
    reads++;
    if(reads===2)res.writeHead(503);
    return res.end(JSON.stringify(reads===1?report:{today:report.today,topics:[]}));
  }
  if(['/panel.js','/panel.css'].includes(req.url)){
    res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript':'text/css');
    return res.end(fs.readFileSync(path.join(out,req.url.slice(1))));
  }
  res.setHeader('Content-Type','text/html');
  res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/panel.css"><style>body{margin:0;--font-inter:Arial}#demo{background:#1c2542;color:#b8cbff;font:bold 12px Arial;letter-spacing:1px;text-align:center;padding:9px}</style><div id="demo">PREVIEW · SAMPLE COUNTS</div><div id="root"></div><script src="/panel.js"></script>');
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
  await app.whenReady();
  await build({absWorkingDir:root,stdin:{contents:`
    import {createRoot} from 'react-dom/client';
    import OperatorPanel from './app/guard/admin/OperatorPanel';
    createRoot(document.getElementById('root')).render(<OperatorPanel initial={{}} initialTab="video-guides"/>);`,
    loader:'tsx',resolveDir:root},bundle:true,jsx:'automatic',loader:{'.css':'local-css'},
    outfile:path.join(out,'panel.js'),define:{'process.env.NODE_ENV':'"production"'},
    plugins:[{name:'test-links',setup(ctx){
      ctx.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'fixture'}));
      ctx.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export default "a"'}));
    }}]});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  session.defaultSession.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith(origin+'/')}));
  const win=new BrowserWindow({show:false,width:1150,height:1090,webPreferences:{offscreen:true,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  const js=code=>win.webContents.executeJavaScript(code,true);
  const wait=async condition=>{
    for(let i=0;i<120;i++){if(await js(condition))return;await pause(50);}
    throw Error('Timed out '+condition);
  };
  const tap=label=>js('[...document.querySelectorAll("button")].find(el=>el.textContent.trim()==='+JSON.stringify(label)+').click()');
  await win.loadURL(origin+'/guard/admin/?tab=video-guides');
  await wait('document.querySelector("ol")');
  assert.equal(await js('document.querySelector("nav [aria-current]").textContent.trim()'),'Video guide ideas');
  assert.match(await js('document.querySelector("ol li").innerText'),/school website/);
  for(const width of [1150,768,390,320]){
    win.setContentSize(width,width<500?1430:1090);
    await pause(120);
    assert.equal(await js('document.documentElement.scrollWidth<=innerWidth'),true,'overflow '+width);
    if(width===1150||width===390)fs.writeFileSync(path.join(out,width+'.png'),(await win.webContents.capturePage()).toPNG());
  }
  await tap('7 days');
  await wait('document.querySelector("ol li").innerText.includes("worksheet")');
  assert.equal(await js('document.querySelector("ol").children.length'),4);
  await tap('90 days');
  await wait('document.querySelector("ol li").innerText.includes("26")');
  assert.equal(reads,1);
  await js('document.querySelectorAll("details summary").forEach(el=>el.click())');
  assert.ok(await js('document.body.innerText.includes("Current match")'));
  await tap('Refresh');await wait('document.querySelector("[role=alert]")');
  assert.equal(await js('document.querySelector("ol")===null'),true);
  await tap('Try again');await wait('document.body.innerText.includes("No missing videos")');
  assert.equal(reads,3);
  win.destroy();
  console.log('Staff guide rankings, time filters, broad topics, existing clips, retry, empty state and four widths passed.');
}
const timer=setTimeout(()=>app.exit(1),45000);
run().then(()=>{clearTimeout(timer);server.close();app.exit(0);}).catch(e=>{console.error(e);server.close();app.exit(1);});
