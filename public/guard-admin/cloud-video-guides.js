import { videoGuides } from './cloud-guide-catalog.js';

// Only offer a named, reviewed example. A chat response never supplies a URL,
// a selector, or an action to perform on the parent's dashboard.
export function matchingGuide(prompt, response) {
  if (!['guide','ai'].includes(response.mode) || response.notice || response.clarification || response.showSettingsCatalog) return;
  const q = prompt.toLowerCase().replace(/[-–]/g,' ').replace(/\b(?:a )?video (?:guide )?(?:on|showing|about|of)\b/g,' ');
  if (/\b(schedule|permanent|every day|tomorrow|remove|reduce|less|stop|disable|lock|not|cannot|can't|why|error|broken|bodee ?books)\b/.test(q)) return;
  const all = /\b(all|everyone|everybody|every child|every kid|whole family)\b/.test(q);
  if (/\b(learning videos?|school videos?|drivers?|rewards?|chores?|weekly|per day|daily limit|school hours|without|password|recovery|help desk|support|delete|attachment|photos?)\b/.test(q)) return;
  if (!/\b(how|show me|guide|tutorial|walk me through|where|can i|steps)\b/.test(q)) return;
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
  const messages = guide.category === 'Messages';
  const id = ({
    'extra-games-time':'workflow-game-time', 'all-game-time':'workflow-game-time',
    'unlock-games':'workflow-game-unlock', 'unlock-music':'workflow-music-unlock',
    'message-family':'messages', 'message-group':'workflow-message-group', 'message-child':'messages',
  })[guide.id] || 'workflow-media-time';
  if (surface === 'desktop' && response.sources?.[0]?.id === id) return response;
  const source = {id, title:guide.title, tab:messages ? 'messages' : 'overview'};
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
  draft.placeholder = 'For example, how do I set up a weekly chore?';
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
  function browse() {
    stop();
    if (!dialog.open) scroll = 0;
    body.replaceChildren(library);
    open(false);
    body.scrollTop = scroll;
  }
  function watch(guide) {
    stop();
    if (body.contains(library)) scroll = body.scrollTop;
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
    body.replaceChildren(heading,video,status,retry,node('h4','Steps on your phone'),transcript);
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

  library.append(node('p','Follow along on your phone. These short demos use a sample family and won’t change your settings.'));
  for (const category of new Set(videoGuides.map(g=>g.category))) {
    library.append(node('h3',category));
    for (const guide of videoGuides.filter(g=>g.category===category)) {
      const row = button('','guide-choice',()=>watch(guide));
      row.append(node('span',guide.title),node('time',duration(guide.seconds)));
      library.append(row);
    }
  }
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
