import { matchingGuide } from '../public/guard-admin/cloud-video-guides.js';

// Only these fixed keys may reach storage. Titles are editorial suggestions,
// never quotes from a conversation. A known workflow is more useful than the
// name of the page a parent happened to have open.
const tasks = {
  'add-child': 'How do I add a child?',
  'driver-restart': 'How do I restart Driver’s Ed?',
  'student-appearance': 'How can a child change their theme?',
  'video-playlist': 'Can I import a YouTube playlist?',
  'block-site': 'How do I block a website?',
  'school-speed': 'How do I change Abeka lesson speed for one child?',
  'school-hours-child': 'How do I set school hours for just one child?',
  'pairing-help': 'What if a computer won’t pair?',
  'computer-restart': 'How do I restart BodeeGuard remotely?',
  'video-hours': 'How do I schedule video time?',
  'video-limit': 'How do I change a daily video limit?',
  'music-hours': 'How do I schedule music time?',
  'music-limit': 'How do I change a daily music limit?',
  'book-limit': 'How do I change a daily audiobook limit?',
  'book-bulk': 'Can I import several audiobooks at once?',
  'photo-message': 'How do I send a photo in Messages?',
  'voice-message': 'How do I send a voice message?',
  'message-remove': 'Can I delete a message?',
  'chore-approval': 'How do I change who approves chores?',
  'chore-edit': 'How do I edit or remove a chore?',
  'coin-balance': 'How do I check or correct a coin balance?',
  'game-invite': 'How can siblings join the same game?',
  'password-reset': 'How do I reset my password?',
  'workflow-plan': 'How do I change required schoolwork?',
  'workflow-default-plan': 'How do I apply a family plan to my children?',
  'workflow-chore-lock': 'How do I require chores before rewards?',
  'workflow-chore-reminder': 'How do I set up chore reminders?',
  'workflow-driver-extra-time': 'How do I give extra Driver’s Ed time today?',
  'workflow-driver-daily-limit': 'How do I set a daily Driver’s Ed limit?',
  'workflow-math-enable': 'How do I turn on Math Coach?',
  'workflow-media-lock': 'Why is an activity still locked?',
  'workflow-video-archive': 'How do I restore an archived video?',
  'workflow-video-channel': 'How do I manage YouTube channels?',
  'workflow-spelling-list': 'How do I create or scan a spelling list?',
  'workflow-vocabulary-list': 'How do I create or scan a vocabulary list?',
  'workflow-list-archive': 'How do I find older study lists?',
  'workflow-poem': 'How do I assign a poem from a photo?',
  'workflow-voice': 'How do I choose a narration voice?',
  'workflow-typing': 'How do I adjust typing lessons?',
  'workflow-earn': 'How do I enable coin challenges?',
  'workflow-missing-coins': 'What if earned coins are missing?',
  'workflow-message-siblings': 'How do I let siblings message each other?',
  'workflow-offline-unlock': 'How do I save controls for an offline computer?',
  'workflow-remote-close': 'How do I close BodeeGuard from my phone?',
  'workflow-update-failure': 'What if a computer update is stuck?',
  'workflow-quiz-return': 'What if a child gets stuck after a quiz?',
  'workflow-documents': 'How do I manage writing assignments?',
  'workflow-grades': 'How do I grade a paper?',
  'workflow-studio': 'How do I manage Art Studio?',
  'workflow-report': 'How do I read school time reports?',
  'workflow-privacy': 'How do I manage backups?',
  'workflow-platform': 'Which devices can run BodeeGuard?',
  'workflow-billing': 'How do I manage my subscription?',
  'workflow-screenshot': 'How do I request a screenshot?',
  'workflow-learning-video': 'How do I assign a learning video?',
  'workflow-math-settings': 'How do I set Math Coach limits?',
  'workflow-quiz-builder': 'How do I create or review quizzes?',
  'workflow-reading': 'How do I review reading progress?',
  'workflow-white-noise': 'How do I set up study sounds?',
  'workflow-apps': 'How do I approve a Windows app?',
  'workflow-optional': 'How do I hide items on the student dashboard?',
  'workflow-game-lock': 'How do I lock games for everyone?',
  'workflow-learning-video-access': 'How do I restrict learning videos during school?',
  'workflow-site': 'How do I add a school website?',
  'workflow-abeka-tracker': 'How do I track Abeka quizzes and tests?',
  'workflow-quizlet-review': 'How do I review Quizlet questions?',
  'workflow-child-progress': 'How do I check unfinished schoolwork?',
  'workflow-bug-report': 'How do I report a problem on a child’s computer?',
  'workflow-document-review': 'How do I review or print submitted papers?',
  'workflow-bible-reading': 'How do I use Bible reading and audio?',
  'workflow-bible-study': 'How do I highlight Scripture?',
  'workflow-scripture-memory': 'How do I assign Bible memory passages?',
  'workflow-poem-method': 'How do I change how children practice a poem?',
  'workflow-term-dates': 'How do I set the first and last days of school?',
  'workflow-computer-backup': 'How do I restore writing on a replacement computer?',
  'workflow-youtube-help': 'What if a video asks for verification?',
  'workflow-playlist-access': 'How do I share a music playlist?',
  'workflow-workbook-pdf': 'How do I print a worksheet?',
  'workflow-watch-together': 'How can we watch a video together?',
  'workflow-browsing-history': 'How can I see which sites my child visited?',
  'workflow-school-login': 'How do I help my child sign in to Abeka?',
  'workflow-parent-password': 'When is the BodeeGuard parent password needed?',
  'workflow-math-speak': 'How do I use the Math Coach microphone?',
  'workflow-computer-sleep': 'How do I put a computer to sleep?',
  'workflow-offline-school': 'What schoolwork can continue offline?',
};

// These broad categories are kept separate from specific recording ideas.
// Do not present an uncertain source match as a particular parent's words.
const areas = {
  'cloud-start':'Computer setup', students:'Child profiles', updates:'Computer updates',
  recovery:'Account or computer recovery', offline:'Offline access', 'trial-billing':'Billing',
  subjects:'School subjects', calendar:'School schedules', grades:'Grades', reports:'Reports',
  'daily-plan':'Daily Plan', 'math-coach':'Math Coach', spelling:'Spelling', vocabulary:'Vocabulary',
  typing:'Typing', bible:'Bible', poems:'Poems', quizzes:'Quizzes', 'abeka-assessments':'Abeka tests',
  'online-school-portal':'Online school', worksheets:'Worksheets', documents:'Documents',
  'family-games':'Family Games', 'bodeebooks-games':'BodeeBooks Games', 'family-watch':'Family Watch',
  music:'Music', videos:'Videos', 'learning-videos':'Learning Videos', audiobooks:'Audiobooks',
  messages:'Messages', chores:'Chores', economy:'Coins and rewards', settings:'Settings',
  apps:'App Launcher', browsing:'Browsing history', screenshots:'Screenshots',
  'student-theme':'Student themes', 'student-dashboard':'Student dashboard',
  'coloring-studio':'Coloring Studio', 'white-noise':'White Noise', 'reading-log':'Reading log',
  'workflow-setup':'Family setup', 'workflow-calendar':'Calendar and attendance',
  'workflow-chore-enable':'Chore settings', 'workflow-chore-add':'Assigning chores',
  'workflow-chore-done':'Chore check-offs', 'workflow-wallet-adjust':'Wallet adjustments',
  'workflow-game-time':'Extra game time', 'workflow-game-limit':'Game limits',
  'workflow-game-unlock':'Game access', 'workflow-game-choices':'Choosing games',
  'workflow-music-add':'Adding music', 'workflow-music-unlock':'Music access',
  'workflow-media-time':'Media time', 'workflow-playback':'Playback controls',
  'workflow-message-group':'Group messages', 'workflow-message-media':'Message attachments',
  'workflow-computer-approval':'Computer approval', 'workflow-audiobook-shelf':'Sharing audiobooks',
  other:'Unclassified questions',
};

function specificTask(q) {
  if (/\bdriver'?s? (ed|education)\b/.test(q) && /\b(restart|reset|start over)\b/.test(q)) return 'driver-restart';
  if (/\b(themes?|colou?r scheme)\b/.test(q) && /\b(child|kid|student|change|choose)\b/.test(q)) return 'student-appearance';
  if (/\babeka\b/.test(q) && /\b(sign ?in|log ?in|log back in(?:to)?|sign back in(?:to)?|autofill|auto fill)\b/.test(q)) return 'workflow-school-login';
  if (/\b(block|restrict)\b/.test(q) && /\b(website|web site|youtube)\b/.test(q) && !/\b(videos?|channel|app)\b/.test(q)) return 'block-site';
  if (/\b(approve|allow)\b/.test(q) && /\b(windows app|application|app launcher|executable)\b/.test(q)) return 'workflow-apps';
  if (/\b(playlists?)\b/.test(q)) {
    if (/\bmusic\b/.test(q) && /\b(share|give|assign|access)\b/.test(q)) return 'workflow-playlist-access';
    if (/\byoutube\b/.test(q) && /\b(import|paste|add)\b/.test(q)) return 'video-playlist';
  }
  if (/\b(abeka|lesson)\b.*\bspeed\b|\bspeed\b.*\b(abeka|lesson)\b/.test(q)) return 'school-speed';
  if (/\bschool (hours|schedule)\b/.test(q) && /\b(one child|one kid|per child|individual|each child)\b/.test(q)) return 'school-hours-child';
  if (/\b(add|create|register) (?:a |my |another |new |a new )?(child|student|kid|profile)\b/.test(q) && !/\b(to|for|website|computer|device)\b/.test(q)) return 'add-child';
  if (/\b(reset|forgot|forgotten|recover)\b/.test(q) && /\bpassword\b/.test(q) && !q.includes('abeka')) return 'password-reset';
  if (/\bpair(ing)?\b/.test(q) && /\b(expired|failed|problem|wrong|won't|can't|cannot|not working)\b/.test(q)) return 'pairing-help';
  if (/\brestart\b/.test(q) && /\b(bodee ?guard|remotely|phone|dashboard)\b/.test(q)) return 'computer-restart';
  if (/\bprint(ing)?\b/.test(q) && /\bworksheets?\b/.test(q)) return 'workflow-workbook-pdf';
  if (/\b(website|web site|school site)\b/.test(q) && /\badd\b/.test(q)) return 'workflow-site';
  if (/\b(screenshots?|screen capture)\b/.test(q) && /\b(take|request|get|capture|view|see)\b/.test(q)) return 'workflow-screenshot';
  if (/\bchannels?\b/.test(q) && /\b(youtube|videos?)\b/.test(q)) return 'workflow-video-channel';
  if (/\b(audio ?books?)\b/.test(q) && /\b(bulk|list of|several|multiple|at once|links|batch)\b/.test(q)) return 'book-bulk';
  if (!/\b(learning|school|game|games|lessons?)\b/.test(q)) {
    const limit = /\b(limits?|daily|per day)\b/.test(q);
    const hours = /\b(schedule|hours|weekdays?|weekends?|days)\b/.test(q);
    if (/\bvideos?\b/.test(q) && (limit || hours)) return limit ? 'video-limit' : 'video-hours';
    if (/\bmusic\b/.test(q) && (limit || hours)) return limit ? 'music-limit' : 'music-hours';
    if (/\baudio ?books?\b/.test(q) && limit) return 'book-limit';
  }
  if (/\b(send|attach|share|message|text)\b/.test(q) && /\b(pictures?|photos?|images?)\b/.test(q)) return 'photo-message';
  if (/\b(voice|audio) (messages?|notes?)\b/.test(q)) return 'voice-message';
  if (/\bmessages?\b/.test(q) && /\b(delete|remove|unsend)\b/.test(q)) return 'message-remove';
  if (/\bchores?\b/.test(q)) {
    if (/\b(approval|automatically|auto approve)\b/.test(q)) return 'chore-approval';
    if (/\b(edit|remove|delete|stop)\b/.test(q)) return 'chore-edit';
  }
  if (/\b(balance|deduct|subtract)\b/.test(q) && /\b(coins?|wallet)\b/.test(q)) return 'coin-balance';
  if (/\b(games?|bodee bikes|paintball|tank battle)\b/.test(q) && /\b(invite|join|together|multiplayer)\b/.test(q)) return 'game-invite';
}

export function missingGuideTopic(prompt, result) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500 ||
      !['guide','ai'].includes(result?.mode) || result.notice || result.clarification || result.showSettingsCatalog ||
      matchingGuide(prompt,result)) return;
  const q = prompt.toLowerCase().replace(/’/g,"'").replace(/[-–]/g,' ');
  if (!/\?|\b(how|why|where|what|when|which|help|instructions?|show me|guide|tutorial|walk me through|can (i|we)|steps|trouble|can't|cannot|doesn't|won't|not working)\b/.test(q)) return;
  const task = specificTask(q);
  if (task && Object.hasOwn(tasks,task)) return task;
  const source = result.sources?.[0]?.id;
  if (typeof source !== 'string') return 'other';
  if (Object.hasOwn(tasks,source)) return source;
  const area = source.replace(/^(page|student)-/,'');
  if (Object.hasOwn(areas,source)) return source;
  return Object.hasOwn(areas,area) ? area : 'other';
}

export function describeTopic(topic) {
  if (Object.hasOwn(tasks, topic)) {
    const title = tasks[topic];
    // Once a new clip answers this example, old demand is no longer a recording priority.
    const clip = matchingGuide(title, {mode:'guide'});
    return {title, group:clip ? 'covered' : 'record', clip:clip?.title};
  }
  if (Object.hasOwn(areas, topic)) return {title:areas[topic], group:'explore'};
}
