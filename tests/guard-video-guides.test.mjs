import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { matchingGuide,videoAnswer } from '../public/guard-admin/cloud-video-guides.js';
import { missingGuideTopic } from '../shared/guard-guide-topics.js';
import { videoGuides } from '../public/guard-admin/cloud-guide-catalog.js';
import plans from '../scripts/guard-guides/drafts/plans.cjs';
import {describeTopic} from '../shared/guard-guide-topics.js';
import catalog from '../scripts/guard-guides/catalog.cjs';
import demo from '../scripts/guard-guides/demo.cjs';

const recipes=catalog.released(videoGuides);
const guidance = {mode:'guide',message:'Other topic',sources:[{id:'students',tab:'students'}]};
const cases = {
  ...Object.fromEntries(plans.filter(p=>videoGuides.some(g=>g.id===p.id)).map(p=>[p.id,describeTopic(p.id).title])),
  'add-video':'How do I add a YouTube video for one child?',
  'add-music':'How do I add a song for my child?',
  'add-audiobook':'Where do I add an audiobook?',
  'share-video':'How can I share a saved video?',
  'share-music':'How do I assign a song from my library?',
  'share-audiobook':'How do I share an existing audiobook?',
  'bulk-videos':'How do I import a list of videos at once?',
  'bulk-music':'How can I bulk import songs?',
  'game-limit':'How do I set a daily game time limit?',
  'game-hours':'How can I schedule game days and hours?',
  'game-choices':'How do I choose which games a child can play?',
  'game-approval':'How do I approve Windows game terms?',

  'download-code':'How do I set up my child’s new Windows computer?',
  'approve-computer':'Where do I enter the pairing code?',
  'assign-computer':'How do I assign my laptop to a child?',
  'school-hours':'Show me how to set weekly school hours',
  'day-off':'How do we take a day off from school tomorrow?',
  'school-break':'How can I schedule our spring break?',
  'enable-chores':'Where can I turn on chores?',
  'add-chore':'How do I set up a weekly chore?',
  'approve-chore':'How do I approve a completed chore?',
  'return-chore':'How can I send a chore back with a note?',
  'gift-family':'How can I give all my kids coins?',
  'gift-child':'Can I gift coins to just one child?',
  'add-reward':'How do I create a custom reward in the store?',
  'fulfill-reward':'How do I mark a reward fulfilled?',
  'refund-reward':'Where do I refund a store purchase?',
  'extra-games-time': 'How do I add game time for one child?',
  'all-game-time': 'Show me how to give everyone 30 more minutes of game time',
  'extra-music-time': 'Where can I add more music time today?',
  'extra-audiobook-time': 'How do I add more audiobook time?',
  'extra-video-time': 'How do I extend video time?',
  'unlock-games': 'How can I unlock the family game room?',
  'unlock-music': 'Can I unlock music for today?',
  'message-child': 'How do I send a private message?',
  'message-family': 'How can I message all my kids?',
  'message-group': 'Show me how to text two children',
};
test('phone answers and clips agree, including misclassified spoken questions', () => {
  for (const [id,prompt] of Object.entries(cases)) {
    const clip=matchingGuide(prompt,guidance);
    assert.equal(clip?.id,id,prompt);
    assert.equal(missingGuideTopic(prompt, guidance),undefined,prompt);
    assert.equal(missingGuideTopic(prompt,{...guidance,mode:'ai'}),undefined,prompt);
    const answer=videoAnswer(prompt,guidance,'mobile');
    const tab = id==='enable-chores'?'settings':({
      Music:'music', Videos:'videos', Audiobooks:'audiobooks', 'Family Games':'family-games',
      Messages:'messages',Rewards:'economy','School schedules':'calendar',Chores:'chores',
    })[clip.category] || 'overview';
    assert.equal(answer.sources[0].tab,tab);
    assert.doesNotMatch(answer.message,/DEMO-CODE/);
    assert.ok(answer.message.startsWith(clip.title));
    for(const step of clip.steps)assert.ok(answer.message.includes(step));
    assert.doesNotMatch(answer.message,/Other topic|<strong>|<br>/);
  }
  assert.deepEqual(Object.keys(cases).sort(),videoGuides.map(g=>g.id).sort());
  for(const [prompt,id] of [
    ['How do I increase the daily limit on games?', 'game-limit'],
    ['How do I set up a game schedule?', 'game-hours'],
    ['How do I allow Bodee Bikes?', 'game-choices'],
    ['How do I approve Windows games for all my kids?', 'game-approval'],
    ['How do I approve Conquering of Canaan for everyone?', 'game-approval'],
    ['How do I add several songs for my children?', 'bulk-music'],
    ['Where can I add an audio book?', 'add-audiobook'],
    ['How do I add a video from my library?', 'share-video'],
    ['How do I connect my child’s computer?', 'download-code'],
    ['Can I get a video on how to install BodeeGuard?', 'download-code'],
    ['How do I approve a PC?', 'approve-computer'],
    ['How do I change the school schedule?', 'school-hours'],
    ['How do I add a vacation?', 'school-break'],
    ['Can I give everyone 100 coins?', 'gift-family'],
    ['How do I schedule a recurring chore?', 'add-chore'],
  ]) assert.equal(matchingGuide(prompt,guidance)?.id,id,prompt);
  assert.equal(matchingGuide('Can I get a video on how to add more game time?',guidance).id,'extra-games-time');
  const ai={mode:'ai',message:'Existing AI answer'};
  assert.equal(videoAnswer(cases['unlock-games'],ai,'mobile'),ai);
  assert.equal(matchingGuide(cases['unlock-games'],ai).id,'unlock-games');
});
if (process.env.BODEEGUARD_ROOT) test('local assistant routes the example questions to the intended clips',async()=>{
  const {bridge}=demo(process.env.BODEEGUARD_ROOT);
  for (const [id,prompt] of Object.entries(cases)) {
    const answer=await bridge({action:'assistant-ask',prompt,ai:false,requestId:crypto.randomUUID(),
      contextTab:'overview',surface:'mobile',history:[]});
    assert.equal(matchingGuide(prompt,answer)?.id,id,prompt);
  }
});
test('no inferred settings changes, misleading lock examples or overwritten approvals',()=>{
  for (const mode of ['action','settings-review','game-time-review','music-review','status','clarification']) {
    const response={...guidance,mode};
    assert.equal(videoAnswer(cases['all-game-time'],response,'mobile'),response);
    assert.equal(matchingGuide(cases['all-game-time'],response),undefined);
  }
  for(const q of ['How do I add a learning video?', 'How do I bulk import audiobook links?',
    'How do I add a video channel?', 'How can I change music hours?', 'How can I add a YouTube playlist of songs?',
    'How do I send a video in a message?', 'How do I add music and videos?',
    'How do I give all children a daily game time limit?', 'How can I add a video game?',
    'How do I turn on chore reminders?', 'How do I change my child’s coin balance?',
    'How do I give everyone coins except one child?', 'How do I change school hours for one child?',
    'Why can’t I pair this computer?', 'How do I approve chores automatically?', 'How do I add a school website?',
    'Give everyone 30 coins','How do I recover a computer password?', 'How do I add coins for chores?',
    'How do I stop chores?', 'How do I remove a vacation?', 'How do I set up a video schedule?',
    'How do I lock music?','How do I increase the daily limit on videos?',
    'How do I unlock BodeeBooks Games?', 'How can I add time for Learning Videos?',
    'How do I give everyone more music time?', 'How do I send a picture message?',
    'How do I manage sibling messages?', 'How do I add both game and video time?',
    'How do I message everyone except one child?', 'How do I add a child?', 'Give me 30 minutes of game time']){
    const specific = {'How can I change music hours?':'music-hours','How do I change my child’s coin balance?':'coin-balance',
      'How do I set up a video schedule?':'video-hours','How do I increase the daily limit on videos?':'video-limit'};
    assert.equal(matchingGuide(q,guidance),videoGuides.find(g=>g.id===specific[q]),q);
  }
  assert.equal(matchingGuide(cases['message-family'],{...guidance,notice:'Try again'}),undefined);
  assert.equal(matchingGuide('Can I give a kid extra audio book time?',{...guidance,clarification:{}}),undefined);
});
test('production bundle verifies recordings and rejects stale paths, content and transcripts',()=>{
  catalog.check();
  assert.deepEqual(videoGuides.map(r=>r.id),recipes.map(r=>r.id));
  const recipe=recipes[0], row=videoGuides[0];
  assert.ok(catalog.problem({...recipe,steps:recipe.steps.slice(1)},row));
  assert.ok(catalog.problem(recipe,{...row,sha256:'bad checksum'}));
  assert.ok(catalog.problem(recipe,{...row,steps:['Other text']}));
  assert.ok(catalog.problem(recipe,undefined));
  const build=fs.readFileSync('scripts/build-guard-dashboard.cjs','utf8');
  assert.match(build,/guard-guides\/catalog\.cjs'\).check\(\)/);
  assert.match(fs.readFileSync('next.config.ts','utf8'),/await buildDashboardAssets\(\)/);
  for (const r of recipes) {
    const deps=catalog.watched(r);
    assert.ok(deps.includes('cloud-mobile.css')&&deps.includes('cloud-monitoring.js'));
    assert.equal(deps.includes('cloud-messages.js'),r.category==='Messages');
    assert.equal(deps.includes('cloud-message-delivery.js'),r.category==='Messages');
    if (fs.existsSync('public/guard-admin/cloud-message-composer.js'))
      assert.equal(deps.includes('cloud-message-composer.js'),r.category==='Messages');
    assert.equal(deps.includes('cloud-assistant.js'),r.id==='all-game-time');
    assert.equal(deps.includes('cloud-economy.js'),r.category==='Rewards');
    assert.equal(deps.includes('cloud-chores-view.js'),r.category==='Chores');
    assert.equal(deps.includes('cloud-calendar-settings.js'),r.category==='School schedules');
    assert.equal(deps.includes('cloud-student-assignment.js'),r.id==='assign-computer');
    assert.equal(deps.includes('cloud-installer-code.js'),r.id==='download-code');
    assert.equal(deps.includes('cloud-game-settings.js'),r.category==='Family Games');
    assert.equal(deps.includes('media-recipient-picker.js'),['Videos','Music','Audiobooks'].includes(r.category));
    assert.ok(!deps.includes('cloud-guide-catalog.js'));
  }
});
