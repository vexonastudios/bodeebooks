/* eslint-disable @typescript-eslint/no-require-imports -- Isolated Electron fixture. */
'use strict';
const {app, BrowserWindow, session} = require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const site=path.resolve(__dirname,'../..');
const cloud=process.cwd();
const gap=ms=>new Promise(r=>setTimeout(r,ms));
const out=path.join(site,'.tmp/guard-guides');
const draft=process.argv.includes('--private-draft');
const recipe=(draft?require('./drafts/plans.cjs'):require('./recipes.cjs')).find(g=>process.argv.includes('--guide='+g.id));
if(!recipe||app.isPackaged)throw Error('Choose a known guide in a development checkout.');
const catalog=require('./catalog.cjs');
const initial=catalog.fingerprint(recipe);
const {sample,bridge,verify,portal,metadata}=draft ? require('./drafts/demo.cjs')(recipe) : recipe.fixture==='media' ? require('./media-demo.cjs')(cloud,recipe) : recipe.fixture==='parent' ? require('./parent-demo.cjs')(cloud,recipe) : require('./demo.cjs')(cloud);
const setupPage=['download','pair'].includes(recipe.action)?require('./portal.cjs')(site,recipe.action):null;
const {workspace:source,framePage}=require('./frame.cjs')(site,recipe);
const workspace=metadata?require('./media-frame.cjs')(site,source):source;
fs.mkdirSync(out,{recursive:true});
const file=name=>path.join(out,recipe.id+name);
let failed;
let origin;
const server=http.createServer(async (req,res)=>{
  if('http://'+req.headers.host!==origin){res.writeHead(403);return res.end()}
  const route=new URL(req.url,origin).pathname;
  res.setHeader('Cache-Control','no-store');
  if(portal && req.method==='POST' && (route==='/guard/install/code/' || route==='/demo-approval')){
    let raw='';for await(const chunk of req)raw+=chunk;
    res.setHeader('Content-Type','application/json');
    try{return res.end(JSON.stringify(portal(route==='/demo-approval'?'pair':'download',raw)))}
    catch(error){failed=error;res.writeHead(400);return res.end('{}');}
  }
  if(setupPage && (route==='/guard/account/'||route==='/guard/activate/')){
    res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(setupPage.html);
  }
  if(setupPage && route==='/demo-portal.js'){res.setHeader('Content-Type','text/javascript');return res.end(setupPage.bundle);}
  if(metadata&&route==='/sample-metadata'){
    // Redirected public metadata requests have an opaque origin. Only sample titles are returned.
    res.setHeader('Access-Control-Allow-Origin','*');
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify(metadata(req.url)));
  }
  if(metadata&&route==='/sample-cover'){
    res.setHeader('Content-Type','image/svg+xml');
    return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#155267"/><circle cx="240" cy="45" r="25" fill="#ffde8b"/><path d="M0 130 L80 41 L190 125 L230 87 L320 150 V180 H0" fill="#48bca9"/><text x="18" y="162" fill="#081a2e" font-family="sans-serif" font-size="24" font-weight="bold">SAMPLE</text></svg>');
  }
  if(metadata&&/^\/guard-admin\/family-games\/v1\/[a-z0-9-]+\.(jpg|webp)$/.test(route)){
    res.setHeader('Content-Type',route.endsWith('jpg')?'image/jpeg':'image/webp');
    return res.end(fs.readFileSync(path.join(site,'public',route)));
  }
  if(route==='/video'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(framePage)}
  if(route==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(workspace)}
  if(/^\/(?:guard-admin|lib)\/[a-zA-Z0-9_\/.-]+\.(?:js|css|woff2)$/.test(route)){
    const file=path.join(site,'public',route);
    if(fs.existsSync(file)){
      res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':'text/javascript');
      return res.end(fs.readFileSync(file));
    }
  }
  res.setHeader('Content-Type','application/json');
  const send=obj=>res.end(JSON.stringify(obj));
  if(route==='/guard/report/api/')return send({count:0,reports:[]});
  if(route==='/guard/dashboard/bridge/'){
    if(req.method==='GET')return send({...sample,serverTime:new Date().toISOString()});
    let raw='';for await(const chunk of req)raw+=chunk;

    try{const body=JSON.parse(raw);console.log('Fixture',body.action,body.operation||'');return send(await bridge(JSON.parse(raw)))}
    catch(e){failed=e;res.writeHead(400);return send({error:'Demo verification failed'});}
  }
  res.writeHead(404);return send({});
});
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'bg-public-guide-')));
app.on('window-all-closed',()=>{});
const run=async()=>{
  await app.whenReady();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
  const partition='public-guide-'+require('node:crypto').randomUUID(),isolated=session.fromPartition(partition,{cache:false});
  isolated.webRequest.onBeforeRequest(({url},cb)=>{
    const id=metadata&&url.match(/DEMO_media[12]/)?.[0];
    if(id&&(url.startsWith('https://noembed.com/embed?')||url.startsWith('https://www.youtube.com/oembed?')))return cb({redirectURL:origin+'/sample-metadata?'+id});
    if(id&&url.startsWith('https://img.youtube.com/vi/'))return cb({redirectURL:origin+'/sample-cover?'+id});
    cb({cancel:!url.startsWith(origin+'/')});
  });
  isolated.setPermissionRequestHandler((_wc,_name,done)=>done(false));
  const win=new BrowserWindow({show:false,focusable:false,enableLargerThanScreen:true,width:450,height:800,useContentSize:true,webPreferences:{partition,offscreen:true,contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false}});
  const c=win.webContents;
  if(recipe.kind==='games')c.setUserAgent('Mozilla/5.0 (Linux; Android 14) Chrome/130.0.0.0 Mobile Safari/537.36');
  c.setWindowOpenHandler(()=>({action:'deny'}));c.setAudioMuted(true);
  c.on('console-message',e=>{if(e.level==='error')console.log(e.message.slice(0,140))});
  const outer=source=>c.executeJavaScript(source,true);
  const js=source=>outer('(()=>{ const window=document.querySelector("iframe").contentWindow;return (function(document){return '+source+'})(window.document)})()');
  await win.loadURL(origin+'/video');
  c.debugger.attach('1.3');
  const cmd=(name,params)=>c.debugger.sendCommand(name,params);
  await cmd('Emulation.setDeviceMetricsOverride',{width:450,height:800,deviceScaleFactor:2,mobile:false});
  await cmd('Emulation.setTouchEmulationEnabled',{enabled:true});

  await gap(950);
  const frames=[], photos=[];
  const shoot=async(count=1,still=false)=>{
    await gap(45);
    const jpeg=Buffer.from((await cmd('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true})).data,'base64');
    if(still)photos.push(jpeg);
    for(let i=0;i<count;i++)frames.push(jpeg);
  };
  const scenes=[[recipe.category.toUpperCase(),recipe.title],...recipe.steps.map((s,i)=>[s.result?'WHAT TO LOOK FOR':'STEP '+(i+1)+' OF '+(recipe.steps.length-1),s.text])];
  function paint({i,scene,r,progress,location}){
    const el=id=>document.getElementById(id);
    el('label').textContent=scene[0];el('text').innerHTML=scene[1];
    if(el('text').getBoundingClientRect().bottom>116)throw Error('caption too tall');
    document.querySelectorAll('#steps u').forEach((u,k)=>u.style.transform='scaleX('+(k<=i?1:0)+')');
    const style=el('target').style;
    style.display=r?'block':'none';
    if(r)Object.assign(style,{left:r.x-3+'px',top:r.y-3+'px',width:r.width+6+'px',height:r.height+6+'px'});
    for(const id of ['tap','ring']){
      const d=el(id).style;d.display=progress!=null?'block':'none';
      if(progress==null)continue;
      const k=progress;
      Object.assign(d,{left:(location.x-10)+'px',top:(location.y-10)+'px',opacity:String(id==='ring'?1-k:Math.min(1,5*k,4-4*k)),transform:'scale('+(id==='ring'?0.9+2.4*k:1.05-.35*Math.sin(Math.PI*k))+')'});
    }
  }
  const draw=(i,r,progress,location)=>outer('('+paint.toString()+')('+JSON.stringify({i,scene:scenes[i],r,progress,location})+')');

  function locate(s,mode){
    const el=[...document.querySelectorAll(s.selector)].find(e=>e.getClientRects().length && (!s.find||e.innerText.includes(s.find)));
    if(!el)return null;
    if(mode==='fill') {
      el.focus({preventScroll:true});
      el.value=s.value;
      for(const type of ['input','change'])el.dispatchEvent(new window.Event(type,{bubbles:true}));
      if(el.value!==s.value)throw Error('Field did not take value');
    }
    if(mode==='center')el.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    return {r:r.toJSON(),label:[el.innerText,el.getAttribute('aria-label'),el.value].join(' '),
      visible:x>0&&x<400&&y>0&&y<648&&el.contains(document.elementFromPoint(x,y))};
  }
  // Run the selector only in the synthetic dashboard, never in a parent's browser.
  const find=(step,mode='')=>js('('+locate.toString()+')('+JSON.stringify(step)+','+JSON.stringify(mode)+')');
  const tap=async location=>{
    await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:location.x+25,y:location.y+134}]});
    await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  if(recipe.kind==='games')await js("Object.defineProperty(window.navigator,'userAgentData',{value:{platform:'Android',mobile:true}});true");
  await draw(0);await shoot(27,true);
  for (const [i,step] of recipe.steps.entries()){
    let target;
    for(let retry=0;retry<32;retry++){
      if(failed)throw failed;
      target=await find(step);
      if(target&&(!step.label||target.label.toLowerCase().includes(step.label.toLowerCase())))break;
      await gap(100);
    }
    assert.ok(target,'Missing step '+step.selector);
    if(step.label)assert.ok(target.label.toLowerCase().includes(step.label.toLowerCase()),step.label+' vs '+target.label);
    if((step.observe&&!step.selector.startsWith('#parent-download'))||!target.visible||target.r.y<0||target.r.bottom>648){
      await find(step,'center');await gap(280);target=await find(step);
    }
    const {r,label,visible}=target;
    console.log(i+1,label.trim().slice(0,44),Math.round(r.y),Math.round(r.bottom));
    assert.ok(visible&&r.y>=-1&&r.bottom<=649,'Hidden or obstructed '+step.selector);
    const location={x:r.x+r.width/2,y:r.y+r.height/2};
    if(step.value){await find(step,'fill');await gap(220);}
    if(step.type){
      await tap(location);await gap(140);
      await cmd('Input.insertText',{text:step.type});await gap(260);
      assert.ok((await find(step)).label.includes(step.type),'Typed text missing');
    }
    await draw(i+1,(await find(step)).r);await shoot(step.result?54:34,true);
    if(!step.result&&!step.type&&!step.value&&!step.observe){
      if(setupPage && step.selector.startsWith('[data-more-item=')){
        const dest=await js('((a)=>{a.target="_self";return a.pathname+a.search})(document.querySelector('+JSON.stringify(step.selector)+'))');
        assert.equal(dest,recipe.action==='download'?'/guard/account/?setup=connect':'/guard/activate/');
      }
      for(let k=1;k<=8;k++){await draw(i+1,r,k/8,location);await shoot();}
      await draw(i+1);await tap(location);await gap(480);
    }
  }
  if(failed)throw failed;
  verify(recipe);
  const encode=(images,args)=>{
    const result=spawnSync('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','12','-vcodec','mjpeg','-i','pipe:0',...args],{windowsHide:true,input:Buffer.concat(images),timeout:60000});
    if(result.status!==0)throw result.error||Error(result.stderr.toString());
  };
  encode(photos,['-vf','scale=225:400,tile='+photos.length+'x1','-frames:v','1','-q:v','2',file('.jpg')]);
  encode(frames,['-an','-vf','scale=720:1280:flags=lanczos,format=yuv420p','-c:v','libx264','-threads','3','-crf','19','-preset','fast','-movflags','+faststart',file('.mp4')]);
  const seconds=frames.length/12;
  catalog.receipt(recipe,seconds,initial);
  console.log('Verified',recipe.id,seconds,'seconds');
  win.destroy();server.close();app.exit(0);
};
run().catch(async e=>{
  console.error(e);
  const win=BrowserWindow.getAllWindows()[0];
  try{if(win)fs.writeFileSync(file('-error.jpg'),Buffer.from((await win.webContents.debugger.sendCommand('Page.captureScreenshot',{format:'jpeg',quality:90})).data,'base64'));} catch {console.error('No diagnostic frame available');}
  app.exit(1);
});
