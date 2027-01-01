/* eslint-disable @typescript-eslint/no-require-imports -- CLI also runs in Electron. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const core=require('./recipes.cjs');
const plans=require('./drafts/plans.cjs');
const released=list=>[...core,...plans.filter(p=>list.some(g=>g.id===p.id))];

// The recorder loads this before serving the demo. Its console can disappear
// mid-recording and report EPIPE after console.log returns. Keep website builds
// that import the catalog free of process-wide listeners.
if(require.main===module || (process.versions.electron && process.type==='browser')){
  const onConsoleError=error=>{
    if(error.code!=='EPIPE')throw error;
  };
  process.stdout.on('error',onConsoleError);
  process.stderr.on('error',onConsoleError);
}

const recipes=[...core,...plans];
const ids=new Set(recipes.map(r=>r.id));
if(ids.size!==recipes.length||[...ids].some(id=>!/^([a-z0-9]+-)*[a-z0-9]+$/.test(id)))throw Error('Invalid video guide ID');
const root=path.resolve(__dirname,'../..');
const staging=path.join(root,'.tmp/guard-guides');
const output=path.join(root,'public/guard-guides');
const admin=path.join(root,'public/guard-admin');
const catalog=path.join(admin,'cloud-guide-catalog.js');
const hash=value=>createHash('sha256').update(value).digest('hex');
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const watched = recipe => {
  const names=['base.css','cloud-workspace.js','cloud-workspace.css','cloud-mobile.js','cloud-mobile.css',
    'parent-mobile.css','cloud-monitoring.js','cloud-monitoring-model.js','cloud-monitoring.css',
    'monitoring.css','cloud-control-queue.js','cloud-dashboard-loading.css',
    'cloud-action-feedback.js','cloud-workspace-model.js','cloud-student-profile.js','cloud-student-profile.css'];
  if(recipe.category==='Messages')names.push(...fs.readdirSync(admin).filter(n=>/^cloud-message.*\.(js|css)$/.test(n)).sort());
  if(recipe.id==='all-game-time')names.push('cloud-video-guides.js','assistant.css','cloud-assistant.css','cloud-assistant.js','cloud-assistant-reply.js','cloud-assistant-dictation.js');
  if(recipe.category==='School schedules') names.push('cloud-calendar.js','cloud-attendance.js','cloud-calendar-settings.js','cloud-calendar.css',
    'cloud-workspace-editor.js','cloud-school-hours-form.js','cloud-school-hours.css','cloud-school-schedule.js','cloud-workspace-schedule.js');
  if(recipe.category==='Chores') names.push(...fs.readdirSync(admin).filter(n=>/^cloud-chore.*\.(js|css)$/.test(n)).sort(),'cloud-settings.css');
  if(recipe.category==='Rewards') names.push('cloud-economy.js','economy.css','cloud-economy-controls.css');
  if(recipe.action==='assign') names.push('cloud-workspace-family.js','cloud-student-assignment.js');
  if(recipe.action==='download') names.push('cloud-installer-code.js');
  if(recipe.fixture==='media'||(recipe.fixture==='draft'&&recipe.kind)){
    names.push('cloud-dashboard-features.js');
    if(recipe.kind==='games'){
      names.push('cloud-games-ui.js','cloud-games-catalog.js','cloud-game-settings.js','cloud-game-approvals.js','cloud-games.css');
    } else {
      names.push('cloud-media-admin.js','cloud-media-transport.js','cloud-media-response-cache.js',
        'media-children.js','media-recipient-picker.js','media-defaults.js','media-youtube-search.js');
      const prefix='media-'+recipe.kind;
      names.push(...fs.readdirSync(admin).filter(n=>n.startsWith(prefix)&&n.endsWith('.js')).sort());
      if(recipe.kind==='video')names.push('media-learning-videos.js');
    }
  }
  return names;
};
function fingerprint(recipe){
  const dash=path.join(root,'app/guard/dashboard');
  const {html}=JSON.parse(read(path.join(dash,'generated/workspace.json')));
  const styles=JSON.parse(read(path.join(dash,'workspace/styles.json')));
  const names=watched(recipe);
  const sections=['overview',...(recipe.category==='Messages'?['messages']:[])].map(id=>{
    const section=html.match(new RegExp('<section [^>]*id="tab-'+id+'"[\\s\\S]*?</section>'));
    if(!section)throw Error('Check dashboard markup for '+id);
    return section[0];
  });
  if(recipe.id==='all-game-time'){
    const assistant=html.match(/<button id="parent-assistant-launcher"[\s\S]*?<\/aside>/);
    if(!assistant)throw Error('Check assistant markup');
    sections.push(assistant[0]);
  }
  if(recipe.fixture==='draft'){
    sections.push(read(path.join(__dirname,'drafts/demo.cjs')));
    if(!recipe.kind)sections.push(read(path.join(__dirname,'guard-record.electron.cjs')));
  }
  if(recipe.fixture==='media'||(recipe.fixture==='draft'&&recipe.kind)){
    for(const file of ['media-demo.cjs','media-frame.cjs','guard-record.electron.cjs'])
      sections.push(read(path.join(__dirname,file)));
    sections.push(read(path.join(dash,'workspace/route.ts')));
    if(recipe.kind==='games'){
      const covers=path.join(admin,'family-games/v1');
      for(const file of fs.readdirSync(covers).sort())sections.push([file,hash(fs.readFileSync(path.join(covers,file)))]);
    }else{
      const panels=JSON.parse(read(path.join(dash,'generated/media.json')));
      const panel=panels[recipe.category.toLowerCase()];
      if(!panel)throw Error('Missing media panel for '+recipe.id);
      sections.push(panel);
    }
  }
  if(recipe.fixture==='parent'||(recipe.fixture==='draft'&&!recipe.kind)){
    sections.push(read(path.join(__dirname,'parent-demo.cjs')));
    const tab={'School schedules':'calendar',Chores:'chores',Rewards:'economy'}[recipe.category] || 'overview';
    for(const name of new Set([tab,...(recipe.action==='settings'?['settings']:[])])){
      const pos=html.indexOf('id="tab-'+name+'"');
      if(pos<0)throw Error('Missing tab '+name);
      sections.push(html.slice(pos).split(/<section [^>]*id="tab-/)[0]);
    }
    if(['pair','download'].includes(recipe.action)){
      const files=recipe.action==='pair'?['activate/ActivationForm.tsx','activate/page.tsx','actions.ts']:
        ['account/ChildSetup.tsx','account/InstallerShareLink.tsx','account/page.tsx','account/account.module.css'];
      for(const file of [...files,'portal.module.css','../globals.css'])sections.push(read(path.join(dash,'..',file)));
      sections.push(read(path.join(__dirname,'portal.cjs')));
    }
  }
  return hash(JSON.stringify([recipe,sections,styles.mobile,styles.styles.filter(p=>names.includes(p.split('?')[0])),
    names.map(n=>[n,hash(read(path.join(admin,n)))]),read(path.join(__dirname,'frame.cjs')), read(path.join(__dirname,'demo.cjs'))]));
}
function entry(recipe,seconds,sha256){
  const {title,id,category}=recipe;
  const steps=recipe.steps.map(s=>s.text.replace(/<br>/g,' ').replace(/<\/?strong>/g,'')+(s.type&&recipe.fixture!=='media'&&s.selector!=='#userCode'&&!s.text.includes(s.type)?' “'+s.type+'”':''));
  return {id,title,category,seconds,steps,sha256,inputs:fingerprint(recipe)};
}
function receipt(recipe,seconds,initial){
  const file=path.join(staging,recipe.id);
  const data=entry(recipe,Math.round(seconds),hash(fs.readFileSync(file+'.mp4')));
  if(initial!==data.inputs)throw Error('Dashboard changed during recording');
  fs.writeFileSync(file+'.json',JSON.stringify(data));
}
const header='// Generated by npm run guides:approve. Only reviewed recordings belong here.\nexport const videoGuides = ';
const generate=list=>header+JSON.stringify(list,null,2)+';\n';
function approved(){
  if(!fs.existsSync(catalog))return [];
  const contents=read(catalog);
  if(!contents.startsWith(header))throw Error('Malformed video guide catalog');
  return JSON.parse(contents.slice(header.length,-2));
}
function problem(recipe,row,where=output){
  if(!row)return 'missing review';
  if(!Number.isInteger(row.seconds)||row.seconds<1||row.seconds>120)return 'invalid duration';
  const file=path.join(where,recipe.id+'.mp4');
  if(!fs.existsSync(file)||hash(fs.readFileSync(file))!==row.sha256)return 'missing or changed recording';
  if(JSON.stringify(entry(recipe,row.seconds,row.sha256))!==JSON.stringify(row))return 'dashboard or guide changed';
  return '';
}
function main([op,...ids]){
  const list=approved();
  const recipes=op==='approve' || (op==='record' && ids.length) ? [...core,...plans] : released(list);
  const byId=new Map(list.map(r=>[r.id,r]));
  const states=recipes.map(r=>[r.id,problem(r,byId.get(r.id))]).filter(([,reason])=>reason);
  const choose=ids.length?ids:states.map(([id])=>id);
  const selected=recipes.filter(r=>choose.includes(r.id));
  if(selected.length!==choose.length)throw Error('Unknown or repeated guide ID');
  if(op==='check'){
    for(const [id,reason] of states)console.error(id,reason);
    const files=fs.readdirSync(output).filter(n=>n.endsWith('.mp4')).sort();
    if(states.length||!list.length||read(catalog)!==generate(recipes.map(r=>byId.get(r.id)))||
       files.join()!==recipes.map(r=>r.id+'.mp4').sort().join()){
      throw Error('Video guide check failed. Run npm run guides:record and review the affected guides.');
    }
    return console.log('Verified '+list.length+' current dashboard video guides.');
  }
  if(op==='record'){
    if(!selected.length)return console.log('No guides need refreshing.');
    const cloud=process.env.BODEEGUARD_ROOT;
    if(!cloud||!path.isAbsolute(cloud))throw Error('Set BODEEGUARD_ROOT to the absolute development checkout path.');
    for(const {id,fixture} of selected){
      // Keep the launcher connected to this process even if our terminal closes.
      const run=spawnSync(process.execPath,[path.join(cloud,'scripts/run-electron-fixture.js'),path.join(__dirname,'guard-record.electron.cjs'),'--guide='+id,...(fixture==='draft'?['--private-draft']:[])],{cwd:cloud,stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:165000});
      if(run.stdout?.length)process.stdout.write(run.stdout);
      if(run.stderr?.length)process.stderr.write(run.stderr);
      if(run.status!==0)throw run.error||Error('Recording failed for '+id);
    }
    return console.log('Review the MP4s and contact sheets in .tmp/guard-guides before approval.');
  }
  if(op==='approve'&&ids.length){
    for(const recipe of selected){
      const row=JSON.parse(read(path.join(staging,recipe.id+'.json')));
      const reason=problem(recipe,row,staging);
      if(reason)throw Error(recipe.id+' '+reason);
      byId.set(recipe.id,row);
    }
    fs.mkdirSync(output,{recursive:true});
    for(const {id} of selected)fs.copyFileSync(path.join(staging,id+'.mp4'),path.join(output,id+'.mp4'));
    fs.writeFileSync(catalog,generate(recipes.map(r=>byId.get(r.id)).filter(Boolean)));
    return;
  }
  throw Error('Choose check, record [ids], or approve <reviewed ids>');
}
module.exports={released,entry,receipt,fingerprint,problem,watched,approved,generate,check:()=>main(['check'])};
if(require.main===module){
  try { main(process.argv.slice(2)); }
  catch(error) { console.error(error.message); process.exitCode=1; }
}
