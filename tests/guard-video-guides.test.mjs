import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { matchingGuide,videoAnswer } from '../public/guard-admin/cloud-video-guides.js';
import { videoGuides } from '../public/guard-admin/cloud-guide-catalog.js';
import recipes from '../scripts/guard-guides/recipes.cjs';
import catalog from '../scripts/guard-guides/catalog.cjs';

const guidance = {mode:'guide',message:'Other topic',sources:[{id:'students',tab:'students'}]};
const cases = {
  'extra-games-time': 'How do I add game time for one child?',
  'all-game-time': 'Show me how to give everyone 30 more minutes of game time',
  'extra-music-time': 'Where can I add more music time today?',
  'extra-audiobook-time': 'Can I give a kid extra audio book time?',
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
    const answer=videoAnswer(prompt,guidance,'mobile');
    assert.equal(answer.sources[0].tab,id.startsWith('message-')?'messages':'overview');
    assert.ok(answer.message.startsWith(clip.title));
    for(const step of clip.steps)assert.ok(answer.message.includes(step));
    assert.doesNotMatch(answer.message,/Other topic|<strong>|<br>/);
  }
  assert.equal(matchingGuide('Can I get a video on how to add more game time?',guidance).id,'extra-games-time');
  const ai={mode:'ai',message:'Existing AI answer'};
  assert.equal(videoAnswer(cases['unlock-games'],ai,'mobile'),ai);
  assert.equal(matchingGuide(cases['unlock-games'],ai).id,'unlock-games');
});
test('no inferred settings changes, misleading lock examples or overwritten approvals',()=>{
  for (const mode of ['action','settings-review','game-time-review','music-review','status','clarification']) {
    const response={...guidance,mode};
    assert.equal(videoAnswer(cases['all-game-time'],response,'mobile'),response);
    assert.equal(matchingGuide(cases['all-game-time'],response),undefined);
  }
  for(const q of ['How do I lock music?','How do I increase the daily limit on games?',
    'How do I unlock BodeeBooks Games?', 'How can I add time for Learning Videos?',
    'How do I give everyone more music time?', 'How do I send a picture message?',
    'How do I manage sibling messages?', 'How do I add both game and video time?',
    'How do I message everyone except one child?', 'How do I add a child?', 'Give me 30 minutes of game time']){
    assert.equal(matchingGuide(q,guidance),undefined,q);
  }
  assert.equal(matchingGuide(cases['message-family'],{...guidance,notice:'Try again'}),undefined);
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
    assert.equal(deps.includes('cloud-message-composer.js'),r.category==='Messages');
    assert.equal(deps.includes('cloud-assistant.js'),r.id==='all-game-time');
    assert.ok(!deps.includes('cloud-guide-catalog.js'));
  }
});
