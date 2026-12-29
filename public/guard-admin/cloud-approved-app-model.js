// Start Menu shortcuts can point to Windows utilities, accessibility tools,
// repair helpers and uninstallers. This only organizes the parent's view.
// Approval and revocation always use the original per-device record.
const otherTools = new Set([
  'charmap', 'cleanmgr', 'dfrgui', 'iscsicpl', 'livecaptions', 'magnify', 'mdsched',
  'msconfig', 'msinfo32', 'mstsc', 'narrator', 'odbcad32', 'onedrive', 'osk', 'powershell_ise',
  'psr', 'recoverydrive', 'regedit', 'resmon', 'rstrui', 'taskmgr', 'voiceaccess',
  'componentservices', 'computerdefaults', 'eventvwr', 'mmc', 'optionalfeatures',
  'perfmon', 'printmanagement', 'quickassist', 'sdclt', 'systempropertiesadvanced',
  'windowsdefender', 'windowsterminal', 'workfolders', 'sebconfigtool', 'safeexambrowser.resetutility'
]);

function isTool(app) {
  const exe = app.executable.trim().toLowerCase().replace(/\.exe$/, '');
  return otherTools.has(exe) || /^(?:unins\d*|uninstall(?:er)?|setup|install(?:er)?|updater)(?:[ ._-].*)?$/.test(exe)
    || /^(?:uninstall|remove program|repair installation)\b/i.test(app.name.trim());
}

function publisherName(publisher) {
  const subject = (publisher || '').trim();
  if (!subject.includes('=')) return subject;
  // Show only the common name or organization. Never fall back to the full certificate.
  const fields = subject.matchAll(/(?:^|,\s*)([\w.]+)\s*=\s*(?:"((?:[^"]|"")*)"|((?:\\.|[^,\\])+))/g);
  let organization = '';
  for (const [, key, quoted, plain] of fields) {
    const value = (quoted ?? plain).replace(/\\,/g, ',').replace(/""/g, '"').trim();
    if (key.toUpperCase() === 'CN') return value;
    if (key.toUpperCase() === 'O') organization = value;
  }
  return organization;
}

// A shortcut can be "BodeeBuilder.exe" even if the parent types "Bodee Builder".
const searchText = value => value.normalize('NFKD').toLowerCase().replace(/[\p{M}\s._-]/gu, '');

const referenceIde = app => app.signature_valid === false && app.review_build === 'antigravity-ide-2.10.0-x64'
  && app.executable === 'Antigravity IDE.exe';

const reviewable = app => referenceIde(app) || (app.signature_valid === false && app.parent_reviewable === true);
const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const timeFormat = new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:'UTC'});
function displayTime(value) {
  const [hour,minute] = value.split(':').map(Number);
  return timeFormat.format(Date.UTC(2000,0,1,hour,minute));
}
function scheduleText(schedule, computer) {
  const {days:allowed, start, end, afterSchool} = schedule || {};
  const when = !allowed || allowed.length === 7 ? 'Every day' : allowed.map(d => days[d]).join(', ');
  return [when, start ? displayTime(start) + '–' + displayTime(end) : !afterSchool && 'All day', afterSchool && 'After required schoolwork on school days',
    schedule && computer.time_zone].filter(Boolean).join(' · ');
}
function needsUpdate(computer,app,schedule) {
  const version = (computer.app_version || '').split('.').map(Number);
  const capable = version[0]>1 || (version[0]===1 && (version[1]>2 || (version[1]===2 && version[2]>=368)));
  return !capable && (schedule || app.parent_reviewable && !referenceIde(app));
}

export { isTool, publisherName, searchText, referenceIde, reviewable, scheduleText, needsUpdate, days };
