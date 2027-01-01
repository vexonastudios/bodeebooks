/* eslint-disable @typescript-eslint/no-require-imports -- Isolated recording fixture. */
'use strict';
const assert = require('node:assert/strict');
const titles = {
  video:['River wildlife','Forest paths'], music:['Morning melody','Sunny afternoon'],
  audiobook:['The little seed'],
};
module.exports = function mediaDemo(cloud,recipe) {
  const base = require('./demo.cjs')(cloud);
  const {sample} = base, {students}=sample;
  const {kind,action}=recipe;
  const access = {allowed:false,remainingSeconds:3600,reason:'Finish schoolwork'};
  const paintball='family-paintball-showdown';
  const room={date:sample.activityDate,timeZone:sample.rules.schedule.timeZone,matches:[],
    licenseDigests:{[paintball]:'a'.repeat(64)},children:students.map(({id,name})=>({
      id,name,access,revision:1,acceptedGameTerms:['limit','hours'].includes(action)?{[paintball]:'a'.repeat(64)}:{},settings:{enabled:true,dailyMinutes:60,requireSchool:true,start:'13:00',end:'18:00',
        days:[4,5,6],unlockDate:null,blockedGames:action==='choices'?['bodee-bikes']:[]}
    }))};
  const saved=[],shared=[],assignments={};
  const catalog=(titles[kind]||[]).map((title,i)=>({
    title,id:'example-'+i,youtube_id:'DEMO_media'+(i+1),author:'Sample Library',artist:'Sample Library',
    channel:'Sample Library',thumbnail_url:'https://img.youtube.com/vi/DEMO_media'+(i+1)+'/mqdefault.jpg',
    active:true,screened:true,is_global:false,
  }));
  const items=action==='share'?[catalog[0]]:[];
  function metadata(url) {
    const item=catalog.find(x=>url.includes(x.youtube_id));
    assert.ok(item,'Unexpected demonstration URL');
    return {title:item.title,author_name:item.author};
  }
  function media({path,method,body}) {
    const route=path.split('?')[0];
    if(route==='/api/students')return students;
    if(method==='GET'){
      if(route.endsWith('/requests-count'))return {count:0};
      if(route.endsWith('/lookup'))return metadata(path);
      if(route.endsWith('/settings'))return {};
      if(route.endsWith('/assignments'))return assignments;
      if(route.endsWith('-assignments'))return {};
      if(/\/(videos|tracks|items)$/.test(route))return items;
      return [];
    }
    const [resource,field]=({video:['video/videos','video_id'],music:['music/tracks','track_id'],
      audiobook:['audiobooks/items','audiobook_id']})[kind];
    assert.equal(method,'POST');
    if(route==='/api/'+resource) {
      const item=catalog.find(x=>x.youtube_id===body.youtube_id);
      assert.equal(body.title,item.title);
      assert.ok(body.screened);
      assert.ok(!body.is_global);
      saved.push(item.id);
      items.push(item);
      return {id:item.id,success:true};
    }
    assert.equal(route,'/api/'+resource.split('/')[0]+'/assign-many');
    assert.ok(items.some(x=>x.id===body[field]));
    assert.deepEqual(body.student_ids,students.slice(0,action==='bulk'?2:1).map(c=>c.id));
    for(const id of body.student_ids)(assignments[id]??=[]).push(body[field]);
    shared.push(body[field]);
    return {success:true,studentCount:body.student_ids.length,changedCount:body.student_ids.length};
  }
  async function bridge(input){
    if(input.action==='media')return {status:200,body:media(input)};
    if(input.action==='game-room')return room;
    if(input.action==='game-license'){
      const digest=room.licenseDigests[paintball];
      if(input.operation==='review-all')return {agreements:[{gameKey:paintball,digest,terms:'Sample agreement for this walkthrough. Read the full terms for each game on your screen before approving.'}]};
      assert.equal(action,'approval');
      assert.equal(input.operation,'accept-all');
      assert.equal(input.accepted,true);
      assert.deepEqual(input.approvals,[{gameKey:paintball,digest,studentIds:students.map(c=>c.id)}]);
      for(const child of room.children)child.acceptedGameTerms={[paintball]:digest};
      saved.push('approval');
      return {saved:true};
    }
    if(input.action==='game-settings'){
      const c=room.children[0];
      assert.equal(input.studentId,c.id);
      assert.equal(input.revision,c.revision);
      const changes={limit:{dailyMinutes:45},hours:{start:'14:00',end:'17:00',days:[0,6]},choices:{blockedGames:[]}};
      assert.deepEqual(input.settings,{...c.settings,...changes[action]});
      saved.push(action);
      c.settings=input.settings;
      c.access={...access,remainingSeconds:c.settings.dailyMinutes*60};
      if(action==='choices'){
        assert.deepEqual(input.windowsApproval,{accepted:true,digests:room.licenseDigests});
        c.acceptedGameTerms={...room.licenseDigests};
      }
      return {saved:true,revision:++c.revision,approvalSaved:action==='choices'};
    }
    return base.bridge(input);
  }
  function verify(){
    if(kind==='games')return assert.deepEqual(saved,[action]);
    const expected=catalog.slice(0,action==='bulk'?2:1).map(c=>c.id);
    assert.deepEqual(saved,action==='share'?[]:expected);
    assert.deepEqual(shared,expected);
  }
  return {sample,bridge,verify,metadata};
};
