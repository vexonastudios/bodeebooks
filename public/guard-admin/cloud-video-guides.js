import { videoGuides } from './cloud-guide-catalog.js';

// These are examples of one task at a time. Keep troubleshooting, questions
// about rules and mixed requests with the assistant's original answer.
function parentGuide(q, all) {
  if (/\b(password|recovery|without|automatically|except|missing|lost|change.*pin|problem|wrong|reset|expired|again|unpair|reinstall|troubleshoot|reminders?|history|balance|deduct|penalty|undo|delete|cancel|instead of|and then)\b/.test(q)) return;
  if (/\b(apps?|applications?|programs?)\b/.test(q)) return;
  const computer = /\b(computers?|pcs?|laptops?|windows|devices?)\b/.test(q);
  const school = /\b(school|class|calendar|classes|vacations?|holidays?|day off|days off|spring break|winter break)\b/.test(q);
  const chore = /\b(chores?|routines?)\b/.test(q);
  const reward = /\b(coins?|rewards?|purchases?|store|redemptions?)\b/.test(q);
  if ([computer, school, chore, reward].filter(Boolean).length > 1) return;
  if (/\b(games?|videos?|music|audiobooks?|bedtime|apps? (?:limits?|hours)|attendance|subjects?|website|messages?|login|sign in)\b/.test(q)) return;
  if (computer || /\b(pairing code|download code|installer|(?:install|download|set up) bodee ?guard)\b/.test(q)) {
    if (/\b(assign|reassign|choose|which child|which student)\b/.test(q) && computer) return 'assign-computer';
    if (/\b(approve|pair|pairing|activate|activation|enter (?:the |my )?code)\b/.test(q) && !q.includes('download')) return 'approve-computer';
    if (/\b(download|install|installer|set ?up|connect|get bodee ?guard)\b/.test(q)) return 'download-code';
  }
  if (school && !/\b(one child|one kid|per child|individual|each child)\b/.test(q)) {
    if (/\b(one day|a day off|single day|no school|skip school)\b/.test(q)) return 'day-off';
    if (/\b(vacations?|holidays?|(?:school|spring|winter|summer|christmas) break|days off)\b/.test(q)) return 'school-break';
    if (/\b(hours|weekly|start time|end time|school days|school schedule|school calendar|school week)\b/.test(q)) return 'school-hours';
  }
  if (chore) {
    if (/\b(send .*\bback|return|redo|reject)\b/.test(q)) return 'return-chore';
    if (/\b(turn on|enable|activate)\b/.test(q) && !/\b(approval|notifications?)\b/.test(q)) return 'enable-chores';
    if (/\b(approve|review)\b/.test(q) && !/\b(require|approval)\b/.test(q)) return 'approve-chore';
    if (/\b(add|create|assign|set up|schedule|make)\b/.test(q) && !/\b(approval|locks?|blocking|due date)\b/.test(q)) return 'add-chore';
  }
  if (reward) {
    if (/\b(refund|reimburse)\b/.test(q) && /\b(purchase|reward|redemption|store)\b/.test(q)) return 'refund-reward';
    if (/\b(fulfil|fulfill|fulfilled|fulfilment|fulfillment)\b/.test(q)) return 'fulfill-reward';
    if (/\bcoins?\b/.test(q) && /\b(gift|give|send|award|add)\b/.test(q) && !/\b(earn|earning|cost|price|rates?|purchase|allowance|per day|daily|schoolwork)\b/.test(q)) return all ? 'gift-family' : 'gift-child';
    if (/\brewards?\b/.test(q) && /\b(add|create|set up|make)\b/.test(q) && !/\b(time|automatic|earning|bonus|limits?|price)\b/.test(q)) return 'add-reward';
  }
}

function entertainmentGuide(q) {
  if (/\b(why|failed|failure|broken|unable|troubleshoot|without|except|password|bypass|uninstall|learning videos?|school videos?|schoolwork|lessons?|family watch|driver'?s?|messages?|photos?|requests?|channels?|spotify|restrictions?|history|coins?|rewards?|chores?|apps?|websites?|xbox|playstation)\b/.test(q)) return;
  const games = /\b(games?|gaming|paintball|bodee bikes|tank battle|conquering of canaan)\b/.test(q);
  const kinds = [/\baudio ?books?\b/.test(q) && 'audiobook', /\b(music|songs?|tracks?)\b/.test(q) && 'music',
    /\bvideos?\b/.test(q) && 'video'].filter(Boolean);
  if (games) {
    if (!kinds.length && !/\b(time|minutes?|hours?|extra|unlock|today|tomorrow|more)\b/.test(q) &&
        /\b(terms|licen[cs]es?|agreements?|parent approval|approve .*install|approve (?:all (?:the )?)?windows games?|approve (?:tank battle|paintball|conquering of canaan))\b/.test(q)) return 'game-approval';
    if (kinds.length || /\b(all|everyone|each|every child|today|tomorrow|extra|more|additional|play together|download)\b/.test(q)) return;
    if (/\b(which games|choose games|allow|hide|block|enable|show|turn on)\b/.test(q) &&
        /\b(which games|choose games|bodee bikes|paintball|tank battle|specific|individual|certain)\b/.test(q)) return 'game-choices';
    if (/\b(schedule|weekends?|weekdays?|allowed days|game days|game hours|game times|opening time|closing time)\b/.test(q)) return 'game-hours';
    if (/\b(daily limit|daily game (?:time )?limit|daily minutes|game time limit|minutes per day|limit game time)\b/.test(q)) return 'game-limit';
    return;
  }
  if (kinds.length!==1 || /\b(time|minutes?|hours?|days?|limits?|schedule|youtube playlists?|playlist links?|playlists? from youtube|permissions?|unblock|unlocks?|download|record|upload|change|edit|replace|sync)\b/.test(q)) return;
  if (/\bplaylists?\b/.test(q) && !/\b(add|put) .+ (?:to|on) .+ playlists?\b/.test(q)) return;
  const [kind] = kinds;
  if (!/\b(add|import|paste|share|assign|give|send|put|bulk|choose|approve)\b/.test(q)) return;
  if (/\b(batch|bulk|list of|several|multiple|at once|in one go|links|many)\b/.test(q))
    return kind==='audiobook' ? undefined : kind==='video' ? 'bulk-videos' : 'bulk-music';
  if (/\b(saved|existing|approved|already|from (?:our |my |the )?library|share|assign)\b/.test(q)) return 'share-'+kind;
  if (/\b(add|import|paste|put)\b/.test(q)) return 'add-'+kind;
}

// These matches activate only after the reviewed MP4 joins the release catalog.
function scheduleOrBalance(q,all) {
  if (/\b(why|problem|missing|lost|failed|broken|except|without|unlock|extra|more|and then|instead|learning|lessons?|abeka|homework|games?|youtube|channels?|messages?|chores?|bonus|history|purchase|tomorrow|password|weekends?|weekdays?)\b/.test(q)) return;
  const types=[/\bvideos?\b/.test(q)&&'video',/\bmusic\b/.test(q)&&'music',/\baudio ?books?\b/.test(q)&&'book'].filter(Boolean);
  const school=/\b(school|term|calendar)\b/.test(q);
  const coins=/\b(coins?|wallet)\b/.test(q);
  if (types.length+Number(school)+Number(coins)!==1) return;
  if (coins && !all && /\bbalance\b/.test(q) && /\b(adjust|change|correct|check|see|view|fix)\b/.test(q)) return 'coin-balance';
  if (school && /\b(first|last|term|start|end)\b/.test(q) && /\b(days?|dates?)\b/.test(q) && !/\b(off|vacation|break|hours?|one child)\b/.test(q)) return 'workflow-term-dates';
  if (!types.length) return;
  if (!all && /\b(daily|per day|limit|limits)\b/.test(q) && !/\b(schedule|hours|days)\b/.test(q)) return types[0]+'-limit';
  if (types[0]!=='book' && /\b(hours|schedule)\b/.test(q) && !/\b(per|individual|one|child|kid|limits?|daily|minutes?|student)\b/.test(q)) return types[0]+'-hours';
}

// Only offer a named, reviewed example. A chat response never supplies a URL,
// a selector, or an action to perform on the parent's dashboard.
export function matchingGuide(prompt, response) {
  if (!['guide','ai'].includes(response.mode) || response.notice || response.clarification || response.showSettingsCatalog) return;
  const normalized = prompt.toLowerCase().replace(/’/g,"'").replace(/[-–]/g,' ');
  const q = normalized.replace(/\b(?:a )?video (?:guide )?(?:on|showing|about|of)\b(?! youtube\b)/g,' ');
  if (!/\b(how|show me|guide|tutorial|walk me through|where|can i|steps)\b/.test(q)) return;
  if (/\b(permanent|every day|remove|reduce|less|stop|disable|lock|not|cannot|can't|won't|doesn't|isn't|don't|didn't|why|error|broken|bodee ?books)\b/.test(q)) return;
  const all = /\b(all|everyone|everybody|every child|every kid|whole family)\b/.test(q);
  const example = scheduleOrBalance(q,all);
  const published = example && videoGuides.find(g=>g.id===example);
  if (published) return published;
  const topic = entertainmentGuide(q) || parentGuide(q, all);
  if (topic) return videoGuides.find(guide => guide.id === topic);
  if (/\b(tomorrow|schedule|learning videos?|school videos?|drivers?|rewards?|chores?|weekly|per day|daily|limits?|school hours|without|password|recovery|help desk|support|delete|attachment|photos?)\b/.test(q)) return;
  const games = /\b(games?|gaming|playtime)\b/.test(q);
  const media = [/\baudio ?books?\b/.test(q) && 'audiobook', /\bmusic\b/.test(q) && 'music', /\bvideos?\b/.test(q) && 'video'].filter(Boolean);
  const extra = /\b(extra|more|extend|bonus|increase|add|another|give)\b/.test(q) && /\b(time|minutes?|mins?|hours?)\b/.test(q);
  if (media.length + Number(games) > 1 || /\b(and then|other than|except|exclude|only on|always|screenshot|pin|mute|instead of|restrict|permission)\b/.test(q)) return;
  let id;
  if (/\bunlock\b/.test(q)) {
    if (!all && !/\buntil \d/.test(q)) {
      if (games) id = 'unlock-games';
      if (media[0] === 'music') id = 'unlock-music';
    }
  } else if (extra) {
    if (games && !/\b(video games?|android|playstation|xbox)\b/.test(q)) id = all ? 'all-game-time' : 'extra-games-time';
    if (media.length && !all) id = 'extra-' + media[0] + '-time';
  } else if (/\b(message|messages|text|chat)\b/.test(q) && !/\b(photo|picture|attachment|file|voice|video|delete|read|history|mute|sibling|audio)\b/.test(q)) {
    if (all || /\bfamily\b/.test(q)) id = 'message-family';
    else if (/\b(group|several|selected|multiple|two|kids|children)\b/.test(q)) id = 'message-group';
    else if (/\b(private|privately|child|kid|direct|send)\b/.test(q)) id = 'message-child';
  }
  return videoGuides.find(guide => guide.id === id);
}

// Keep written answers and the illustrated example together, even when the
// topic search mistakes "add game time for one child" for "add a child".
export function videoAnswer(prompt, response, surface) {
  const guide = matchingGuide(prompt, response);
  if (!guide || response.mode !== 'guide') return response;
  const tab = guide.id === 'enable-chores' ? 'settings' : ({
    Music:'music', Videos:'videos', Audiobooks:'audiobooks', 'Family Games':'family-games',
    Messages:'messages', Chores:'chores', Rewards:'economy', 'School schedules':'calendar',
  })[guide.category] || 'overview';
  const id = ({
    'add-video':'videos','share-video':'videos','bulk-videos':'videos',
    'add-music':'workflow-music-add','share-music':'music','bulk-music':'workflow-music-add',
    'add-audiobook':'audiobooks','share-audiobook':'workflow-audiobook-shelf',
    'game-limit':'workflow-game-limit','game-hours':'family-games',
    'game-choices':'workflow-game-choices','game-approval':'family-games',
    'download-code':'cloud-start', 'approve-computer':'workflow-computer-approval', 'assign-computer':'cloud-start',
    'school-hours':'workflow-calendar', 'day-off':'workflow-calendar', 'school-break':'workflow-calendar',
    'enable-chores':'workflow-chore-enable', 'add-chore':'workflow-chore-add',
    'approve-chore':'workflow-chore-done', 'return-chore':'workflow-chore-done',
    'coin-balance':'workflow-wallet-adjust','workflow-term-dates':'workflow-term-dates',
    'gift-family':'workflow-wallet-adjust', 'gift-child':'workflow-wallet-adjust',
    'add-reward':'economy', 'refund-reward':'economy', 'fulfill-reward':'economy',
    'extra-games-time':'workflow-game-time', 'all-game-time':'workflow-game-time',
    'unlock-games':'workflow-game-unlock', 'unlock-music':'workflow-music-unlock',
    'message-family':'messages', 'message-group':'workflow-message-group', 'message-child':'messages',
  })[guide.id] || 'workflow-media-time';
  if (surface === 'desktop' && response.sources?.[0]?.id === id) return response;
  const source = {id, title:guide.title, tab};
  const message = [guide.title,'On your phone, start on the Controls tab.',
    ...guide.steps.map((step,i)=>(i+1)+'. '+step)].join('\n');
  return {...response, message, sources:[source], suggestions:[]};
}

const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
function button(label, cls, click) {
  const el = node('button', label, cls);
  el.type = 'button';
  el.addEventListener('click',click);
  return el;
}
const duration = n => Math.floor(n/60) + ':' + String(n%60).padStart(2,'0');

function requestForm() {
  const form = node('form', '', 'guide-request');
  const label = node('label', 'What would you like us to show?');
  const draft = node('textarea');
  draft.maxLength = 500;
  draft.rows = 3;
  draft.required = true;
  draft.placeholder = 'For example, how do I print a worksheet?';
  label.append(draft);
  const send = node('button', 'Send request');
  send.type = 'submit';
  const status = node('p');
  status.setAttribute('role','status');
  const inbox = node('a','View support requests');
  inbox.href = '/guard/report/';
  inbox.target = '_top';
  inbox.hidden = true;
  form.append(label, node('p','Support receives just your request. Leave out names, passwords and codes.'),send,status,inbox);
  let pending;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    const text = draft.value.trim();
    if (text.length < 10) {
      status.textContent = 'Please use at least 10 characters.';
      draft.focus();
      return;
    }
    if (text !== pending?.text) pending = {text,id:crypto.randomUUID()};
    send.disabled = draft.readOnly = true;
    status.textContent = 'Sending your request…';
    try {
      const response = await fetch('/guard/report/api/',{
        method:'POST',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(20000),
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ action:'submit',id:pending.id,area:'parent-dashboard',
          description:'Video guide request\n'+text,studentIds:[],photos:[],occurredAt:null,includeSetup:false,inputKind:'typed' }),
      });
      const data = await response.json();
      if (!response.ok || !data.report?.reference) throw Error();
      pending = null;
      draft.value = '';
      status.textContent = 'Request received · '+data.report.reference;
      inbox.hidden = false;
    } catch {
      status.textContent = 'We couldn’t confirm delivery. Retry here or check your support requests.';
      inbox.hidden = false;
    } finally {
      send.disabled = draft.readOnly = false;
    }
  });
  return form;
}

async function fetchClip(guide, signal) {
  const response = await fetch('/guard-guides/'+guide.id+'.mp4?v='+guide.sha256.slice(0,12),
    {credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
  if (!response.ok) throw Error();
  const bytes = await response.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if (Array.from(hash,b => b.toString(16).padStart(2,'0')).join('') !== guide.sha256) throw Error();
  return new Blob([bytes],{type:'video/mp4'});
}

export function setupVideoGuides(drawer, help, stopDictation) {
  const dialog = node('dialog','','cloud-guide-panel');
  dialog.setAttribute('aria-label','Video guides');
  const header = node('header');
  const library = node('div','','guide-library');
  const body = node('div','','guide-body');
  const back = button('‹ All guides','guide-back',browse);
  const close = button('Close','guide-close',()=>dialog.close());
  const title = node('h2','Video guides');
  header.append(title,back,close);
  dialog.append(header,body);
  drawer.append(dialog);

  const launch = button('Video guides','cloud-guide-launch',browse);
  launch.append(node('span','Browse  ›'));
  help.before(launch);
  let controller, player, url, previous, scroll = 0;
  function stop() {
    controller?.abort();
    if (player) {
      player.onerror = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
      player = null;
    }
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function open(detail) {
    title.hidden = detail;
    back.hidden = !detail;
    if (!dialog.open) {
      stopDictation();
      previous = document.activeElement;
      dialog.showModal();
    }
    (detail ? back : close).focus({preventScroll:true});
  }
  function resetLibrary() {
    scroll = 0;
    search.value = '';
    topic.value = '';
    filterGuides();
  }
  function browse() {
    stop();
    if (!dialog.open) resetLibrary();
    body.replaceChildren(library);
    open(false);
    body.scrollTop = scroll;
  }
  function watch(guide) {
    stop();
    if (!dialog.open) resetLibrary();
    else if (body.contains(library)) scroll = body.scrollTop;
    const heading = node('h3',guide.title);
    const status = node('p','Loading video…');
    status.setAttribute('role','status');
    const transcript = node('ol');
    for (const step of guide.steps) transcript.append(node('li',step));
    const video = node('video');
    player = video;
    video.controls = video.muted = video.playsInline = true;
    video.setAttribute('aria-label',guide.title+' · silent video with captions');
    const retry = button('Try video again','guide-retry',()=>watch(guide));
    retry.hidden = true;
    const load = new AbortController();
    controller = load;
    const failed = () => {
      if (load.signal.aborted) return;
      video.hidden = true;
      status.textContent = 'Video unavailable. Follow the steps below.';
      retry.hidden = false;
    };
    video.onerror = failed;
    body.replaceChildren(heading,video,status,retry);
    const nextId = {'download-code':'approve-computer','approve-computer':'assign-computer'}[guide.id];
    const next = videoGuides.find(g=>g.id===nextId);
    if (next) body.append(button('Next · '+next.title+' ›','guide-next',()=>watch(next)));
    body.append(node('h4','Steps on your phone'),transcript);
    open(true);
    body.scrollTop = 0;
    fetchClip(guide,load.signal).then(blob=>{
      if (load.signal.aborted) return;
      url = URL.createObjectURL(blob);
      video.src = url;
      status.textContent = '';
      if (!document.hidden) video.play().catch(()=>{ if (!load.signal.aborted && !video.hidden) status.textContent = 'Tap play to start.'; });
    }).catch(failed);
  }

  library.append(node('p','These phone demos use a sample family. Watching won’t change your settings. Your dashboard may ask for your parent PIN.'));
  const search = node('input','','guide-search');
  search.type = 'search';
  search.placeholder = 'Find a video guide';
  search.setAttribute('aria-label',search.placeholder);
  const empty = node('p','No matching guides. Try another word or request a video below.');
  empty.setAttribute('role','status');
  empty.hidden = true;
  const topic = node('select','','guide-search');
  topic.setAttribute('aria-label','Filter video guides by topic');
  const allTopics = node('option','All topics · '+videoGuides.length+' guides');
  allTopics.value = '';
  topic.append(allTopics);
  library.append(search,topic,empty);
  const groups = [];
  for (const category of new Set(videoGuides.map(g=>g.category))) {
    topic.append(node('option',category));
    const heading = node('h3',category);
    const choices = [];
    library.append(heading);
    groups.push({heading,choices});
    for (const guide of videoGuides.filter(g=>g.category===category)) {
      const row = button('','guide-choice',()=>watch(guide));
      row.append(node('span',guide.title),node('time',duration(guide.seconds)));
      library.append(row);
      const related = {
        'all-game-time':'Family Games','extra-games-time':'Family Games','unlock-games':'Family Games',
        'extra-music-time':'Music','unlock-music':'Music','extra-audiobook-time':'Audiobooks','extra-video-time':'Videos',
      }[guide.id];
      choices.push({row,related,keywords:[category,related,guide.title,...guide.steps].join(' ').toLowerCase()});
    }
  }
  function filterGuides() {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    for (const {heading,choices} of groups) {
      for (const {row,keywords,related} of choices) {
        const inTopic = !topic.value || topic.value===heading.textContent || topic.value===related;
        row.hidden = !inTopic || !terms.every(term=>keywords.includes(term));
      }
      heading.hidden = choices.every(c=>c.row.hidden);
    }
    empty.hidden = groups.some(group=>!group.heading.hidden);
  }
  search.addEventListener('input',filterGuides);
  topic.addEventListener('change',filterGuides);
  const request = node('details');
  request.append(node('summary','Request a video guide'),requestForm());
  request.addEventListener('toggle',()=>{if(request.open) request.scrollIntoView({block:'nearest'});});
  library.append(request);
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('cancel',e=>{
    if (!back.hidden) { e.preventDefault(); browse(); }
  });
  dialog.addEventListener('close',()=>{
    stop();
    body.replaceChildren();
    if (previous?.isConnected && !drawer.inert) previous.focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) player?.pause(); });
  window.addEventListener('pagehide',()=>{stop();dialog.close();});
  return {
    close:()=>dialog.close(),
    offer(reply,prompt,response) {
      const guide = matchingGuide(prompt,response);
      const target = reply.querySelector('.assistant-reply-body');
      if (!target || response.notice || response.clarification || !['guide','ai'].includes(response.mode)) return;
      if (guide) {
        const show = button('Show me how · '+duration(guide.seconds),'guide-match',()=>watch(guide));
        show.append(node('span', 'Phone demo · '+guide.title));
        target.before(show);
      } else if (/\b(how|show me|walk me through)\b/i.test(prompt)) {
        reply.append(button('Browse or request a video','guide-more',browse));
      }
    },
  };
}
