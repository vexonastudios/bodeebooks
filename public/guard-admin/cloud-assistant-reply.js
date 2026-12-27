// Presentation only: all provider text becomes text nodes, never HTML or links.
const ASSISTANT_AREAS = {
  chores: ['Chores & routines', 'list-checks', 'chores'],
  spelling: ['Spelling', 'spell-check', 'spelling'],
  vocabulary: ['Vocabulary', 'book-a', 'learning'],
  poems: ['Poems', 'quote', 'learning'],
  typing: ['Typing', 'keyboard', 'learning'],
  'math-coach': ['Math Coach', 'calculator', 'learning'],
  'family-games': ['Games', 'gamepad-2', 'games'],
  videos: ['Free-time videos', 'video', 'videos'],
  music: ['Music', 'music', 'music'],
  audiobooks: ['Audiobooks', 'headphones', 'audiobooks'],
  'learning-videos': ['Learning videos', 'graduation-cap', 'learning'],
  messages: ['Messages', 'messages-square', 'messages'],
  economy: ['Coins & rewards', 'coins', 'rewards'],
  account: ['Account & billing', 'credit-card', 'account'],
  students: ['Children', 'users', 'general'],
  grades: ['Papers', 'notebook-tabs', 'learning'],
  'daily-plan': ['Daily plan', 'calendar-check', 'school'],
  calendar: ['Schedule', 'calendar-days', 'school'],
  overview: ['Controls', 'sliders-horizontal', 'general'],
  documents: ['Documents', 'files', 'learning'],
  'coloring-studio': ['Coloring Studio', 'palette', 'learning'],
  subjects: ['Activities', 'book-open', 'school'],
  reports: ['Reports', 'chart-no-axes-combined', 'general'],
  report: ['Report a bug', 'bug', 'general'],
  settings: ['Settings', 'settings', 'general'],
};
const ASSISTANT_TOPIC_AREAS = { 'workflow-media-lock': ['Entertainment rules', 'lock-keyhole', 'videos'] };
const ASSISTANT_CONTROLS = /\*\*[^*\n]+\*\*|\x60[^\x60\n]+\x60|\b(?:Quick Unlock|Add chore|Mark complete|Mark as done|Daily Plan|Daily plan|Family setup|Game Hub|Music Library|Math Coach|Your day|Open Store|Earn coins|Needs approval|Save settings|Start trial|Spelling|Vocabulary|Audiobooks|Videos|Chores|Save)\b/g;
function assistantInlineRuns(text) {
  text=String(text ?? '');
  const runs = []; let offset = 0;
  for (const match of String(text).matchAll(ASSISTANT_CONTROLS)) {
    if (match.index > offset) runs.push({kind:'text', text:text.slice(offset,match.index)});
    const value=match[0], kind=value.startsWith('**')?'strong':value.startsWith('\x60')?'code':'control';
    runs.push({kind, text:kind==='strong'?value.slice(2,-2):kind==='code'?value.slice(1,-1):value});
    offset=match.index+value.length;
  }
  if (offset < text.length) runs.push({kind:'text',text:text.slice(offset)});
  return runs;
}
function assistantReplyModel(text, {sources=[],mode=''} = {}) {
  const entries=Array.isArray(sources)?sources.filter(entry=>entry && typeof entry==='object'):[], first=entries.find(entry=>Object.hasOwn(ASSISTANT_TOPIC_AREAS,entry.id) || Object.hasOwn(ASSISTANT_AREAS,entry.tab));
  const area=first?(Object.hasOwn(ASSISTANT_TOPIC_AREAS,first.id)?ASSISTANT_TOPIC_AREAS[first.id]:ASSISTANT_AREAS[first.tab]):null;
  const titles=new Set(entries.map(entry=>entry.title));
  const blocks=[]; let current=null, afterSteps=false;
  const guideFooter='I can guide you to these controls; I have not changed anything.';
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line=raw.trim();
    if (!line) {current=null;continue;}
    if (mode==='guide' && line===guideFooter) {current=null;continue;}
    const heading=line.match(/^#{1,3}\s+(.+)/);
    if (heading || titles.has(line)) {blocks.push({kind:'heading',text:heading?heading[1]:line});current=null;afterSteps=false;continue;}
    const ordered=line.match(/^(\d{1,3})[.)]\s+(.+)/), bullet=line.match(/^[-*•]\s+(.+)/);
    if (ordered || bullet) {
      const kind=ordered?'ordered':'bullets';
      if (current?.kind!==kind) {current={kind,items:[]};blocks.push(current);}
      current.items.push({text:ordered?ordered[2]:bullet[1],...(ordered?{number:Number(ordered[1])}:{})});afterSteps=true;continue;
    }
    const explicitNote=line.match(/^(Note|Important|Remember|Keep in mind):\s*/i);
    const kind=explicitNote || mode==='guide' && afterSteps?'note':'paragraph';
    const value=explicitNote?line.slice(explicitNote[0].length):line, label=kind==='note'?(explicitNote?explicitNote[1]:'Keep in mind'):null;
    if (current?.kind===kind && current.label===label) current.text+=' '+value;
    else {current={kind,text:value,label};blocks.push(current);}
  }
  const state=mode==='settings-status'?['Current saved settings','status']:mode==='clarification'?['One more detail · Nothing changed','guide']:mode==='guide'?['Guide only · Nothing changed','guide']:mode==='ai'?['AI guidance · Nothing changed','guide']:['settings-review','game-time-review','music-review'].includes(mode)?['Review before saving','review']:mode==='action'?['Request saved','saved']:mode==='status'?['Latest reported check-ins','status']:null;
  return {area,blocks,state};
}

export { ASSISTANT_AREAS, assistantInlineRuns, assistantReplyModel };
