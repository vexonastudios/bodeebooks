// The parent phone layout uses the same authenticated cloud actions as desktop.
import { preparePhotoForUpload } from './parent-photo-upload.js';
export function setupCloudMobile({ navigate, refresh, openMediaPage = (id, configure) => { configure(); navigate(id); } }) {
  const byId = id => document.getElementById(id);
  const make = (tag, className, text = '') => { const el = document.createElement(tag); el.className = className; el.textContent = text; return el; };
  const button = (label, action, className = 'secondary') => {
    const el = make('button', className, label); el.type = 'button'; el.addEventListener('click', action); return el;
  };
  const icon = name => { const el = make('i', ''); el.dataset.lucide = name; el.setAttribute('aria-hidden', 'true'); return el; };
  const root = byId('admin-dashboard');
  const main = root.querySelector('.main-content');
  const media = window.matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1180px)');
  const expanded = new Set();
  const header = make('header', 'app-header cloud-mobile-only');
  const brand = make('div', '');
  brand.append(make('p', 'eyebrow', 'Parent dashboard'), make('h1', '', 'BodeeGuard'));
  const actions = make('div', 'header-actions');
  const assistant = byId('parent-assistant-launcher');
  const assistantHome = document.createComment('Assistant desktop position');
  assistant?.before(assistantHome);
  if (assistant) assistant.title = 'Ask BodeeGuard';
  const reload = button('↻', () => void refresh(), 'icon-button'); reload.setAttribute('aria-label', 'Refresh dashboard');
  const account = make('a', 'text-button mobile-account-button', 'Parent account'); account.href = '/guard/account/'; account.target = '_top';
  actions.append(reload, account); header.append(brand, actions); root.prepend(header);

  const menus = {};
  for (const [id, title] of [['mobile-add', 'Add schoolwork & media'], ['mobile-more', 'More']]) {
    const nav = button(title, () => navigate(id), 'nav-item'); nav.dataset.tab = id; nav.hidden = true;
    root.querySelector('.sidebar-nav').append(nav);
    const section = make('section', 'tab-content cloud-mobile-menu'); section.id = `tab-${id}`;
    section.setAttribute('aria-label', title); section.append(make('h1', '', title));
    const list = make('div', 'more-list'); section.append(list); main.append(section); menus[id] = list;
  }
  function styleMoreRow(item, id, glyph, label, description) {
    item.classList.add('mobile-more-item');
    item.dataset.moreItem = id;
    const mark = make('span', 'mobile-more-symbol');
    mark.append(icon(glyph));
    const copy = make('span', 'mobile-more-copy');
    copy.append(make('span', 'mobile-more-label', label));
    if (description) copy.append(make('small', 'mobile-more-description', description));
    item.replaceChildren(mark, copy, icon('chevron-right'));
  }

  const accountLinks = make('nav', 'mobile-account-links');
  accountLinks.setAttribute('aria-label', 'Parent account and computer setup');
  for (const [id, label, detail, href, symbol] of [
    ['computer-setup', 'Set up a child computer', 'Get the installer and connect a child’s PC from your phone.', '/guard/account/?setup=connect', 'laptop'],
    ['approve-computer', 'Approve a computer', 'Enter the pairing code from a child’s PC.', '/guard/activate/', 'monitor-check'],
    ['parent-account', 'Parent account', 'Manage your account, subscription and computers.', '/guard/account/', 'user-round']
  ]) {
    const link = make('a', '');
    link.href = href;
    link.target = '_top';
    styleMoreRow(link, id, symbol, label, detail);
    accountLinks.append(link);
  }
  const report = make('a', 'cloud-report-bug');
  report.href = '/guard/report/';
  report.target = '_top';
  styleMoreRow(report, 'report-bug', 'bug', 'Report a bug', 'Tell us what happened, by typing or recording.');
  const reportDetail = report.querySelector('.mobile-more-description');
  accountLinks.prepend(report);
  const desktopReport = make('a', 'nav-item cloud-report-bug', 'Report a bug');
  desktopReport.href = '/guard/report/'; desktopReport.target = '_top'; desktopReport.prepend(icon('bug'));
  root.querySelector('.sidebar-nav').append(desktopReport);
  menus['mobile-more'].before(accountLinks);
  const reportNotice=make('a','cloud-student-report-banner');reportNotice.href='/guard/report/#student-reports';reportNotice.target='_top';reportNotice.hidden=true;main.prepend(reportNotice);
  const reportNoticeText=make('span','cloud-student-report-copy');
  reportNotice.append(icon('triangle-alert'),reportNoticeText,icon('chevron-right'));
  const supportNotice=make('a','cloud-support-report-banner');
  const supportText=make('span','cloud-student-report-copy');
  supportNotice.target='_top';supportNotice.hidden=true;
  supportNotice.append(icon('message-square'),supportText,icon('chevron-right'));
  reportNotice.after(supportNotice);
  let reportCountBusy=false, reportRefreshQueued=false;
  async function refreshStudentReports(){
    if(document.hidden)return;
    if(reportCountBusy){reportRefreshQueued=true;return;}
    reportCountBusy=true;
    try {
      const response=await fetch('/guard/report/api/',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'student-count'}),signal:AbortSignal.timeout(10000)});
      if(!response.ok)return;
      const data=await response.json();
      const pending=Number(data.count)||0, resolved=Number(data.resolvedCount)||0;
      const childText=pending===1?'Your child reported a problem · Review report':pending+' student problem reports · Review';
      reportNotice.hidden=!pending;
      reportNoticeText.textContent=pending?childText:'';
      const update=data.supportUpdate;
      supportNotice.hidden=!update&&!resolved;
      if(update){
        supportText.textContent=update.kind==='reply'?'BodeeGuard replied to your report · Read reply':'Support resolved a bug report · View update';
        supportNotice.href='/guard/report/#support-update/'+encodeURIComponent(update.reportId)+'/'+encodeURIComponent(update.eventId);
      }else if(resolved){
        supportText.textContent='Support resolved a bug report · View updates';
        supportNotice.href='/guard/report/#your-reports';
      }
      const notices=[pending?pending+' student '+(pending===1?'report needs':'reports need')+' your review.':'',supportNotice.hidden?'':supportText.textContent].filter(Boolean).join(' ');
      reportDetail.textContent=notices||'Send or follow a report.';
      desktopReport.setAttribute('aria-label',notices?'Report a bug · '+notices:'Report a bug');
    } catch { /* The report page remains available after a failed refresh. */ }
    finally {
      reportCountBusy=false;
      if(reportRefreshQueued){reportRefreshQueued=false;void refreshStudentReports();}
    }
  }
  window.addEventListener('cloud-student-report-refresh',()=>void refreshStudentReports());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshStudentReports();});
  window.addEventListener('pageshow',event=>{if(event.persisted)void refreshStudentReports();});
  void refreshStudentReports();

  // Keep route IDs, badge nodes and existing shortcuts intact across layouts.
  const labels = { overview: 'Controls', grades: 'Papers', 'learning-videos': 'Learning videos', videos: 'Free-time videos' };
  const descriptions = {
    grades: 'Review papers and record grades',
    'learning-videos': 'School lessons for the whole family',
    videos: 'Choose children and add to playlists'
  };
  function rename(element, text) {
    const label = Array.from(element?.childNodes || []).find(node => node.nodeType === 3 && node.textContent.trim());
    if (label) label.textContent = ' ' + text + ' ';
  }
  for (const [id, label] of Object.entries(labels)) {
    rename(root.querySelector(`.sidebar .nav-item[data-tab="${id}"]`), label);
    rename(byId('tab-' + id)?.querySelector('h1'), id === 'grades' ? 'Papers & grades' : label);
  }
  const videoIds = ['learning-videos', 'videos'].filter(id => {
    const nav = root.querySelector(`.sidebar .nav-item[data-tab="${id}"]`);
    return byId('tab-' + id) && !nav?.hidden && nav?.style.display !== 'none';
  });
  function decorateVideo(current) {
    const panel = byId('tab-' + current);
    if (panel.querySelector(':scope > template[data-dashboard-panel]')) return;
    rename(panel.querySelector('h1'), labels[current]);
    if (current === 'learning-videos') {
      const back = button('', () => navigate('mobile-add'), 'text-button cloud-mobile-only video-hub-back');
      back.append(icon('arrow-left'), document.createTextNode('Add media'));
      panel.prepend(back);
      // The full editor and the compact library share a route, but only
      // the full editor has a category field and bulk link review.
      const form = panel.querySelector('.learning-video-add-row')?.closest('.settings-section');
      if (form) {
        form.classList.add('learning-link-form');
        const notice = form.previousElementSibling;
        if (notice?.classList.contains('settings-section')) {
          notice.classList.add('learning-access-note');
          rename(notice.querySelector('h3'), 'Shared with all children');
          rename(notice.querySelector('.settings-hint'), 'Lessons don’t use free-time minutes. Daily plan rules and computer locks still apply.');
        }
        rename(form.querySelector('h3 + .settings-hint'), 'Paste public or unlisted YouTube links, or search for public videos.');
      }
    }
    if (videoIds.length < 2) return;
    const choices = make('nav', 'video-destinations');
    choices.setAttribute('aria-label', 'Choose a video library');
    for (const id of videoIds) {
      const choice = button('', () => navigate(id), 'video-destination');
      const copy = make('span', '');
      copy.append(make('strong', '', labels[id]), make('small', '', descriptions[id]));
      choice.append(icon(id === 'videos' ? 'tv-2' : 'graduation-cap'), copy);
      if (id === current) {
        choice.setAttribute('aria-current', 'page');
        choice.disabled = true;
      }
      choices.append(choice);
    }
    panel.querySelector('.tab-header')?.after(choices);
  }
  videoIds.forEach(decorateVideo);
  const videoChoices = make('div', 'mobile-video-choices');
  if (videoIds.length) menus['mobile-add'].before(make('h2', 'mobile-video-title', 'Add a video'), videoChoices);
  if (videoIds.includes('learning-videos')) {
    const card = make('div', 'mobile-media-choice');
    card.dataset.schoolworkKind = 'learning-videos';
    const open = button('', () => navigate('learning-videos'), 'mobile-media-open mobile-schoolwork-open');
    const mark = make('span', 'mobile-media-symbol');
    mark.append(icon('graduation-cap'));
    const copy = make('span', 'mobile-media-copy');
    copy.append(make('strong', '', labels['learning-videos']), make('small', '', descriptions['learning-videos']));
    open.append(mark, copy, icon('chevron-right'));
    card.append(open); videoChoices.append(card);
  }

  const addTabs = ['music', 'videos', 'audiobooks', 'white-noise', 'learning-videos', 'spelling', 'vocabulary', 'poems', 'worksheets'];
  for (const nav of root.querySelectorAll('.sidebar .nav-item[data-tab]')) {
    const id = nav.dataset.tab;
    if ((nav.hidden && id !== 'chores') || nav.style.display === 'none' || id.startsWith('mobile-')) continue;
    const label = nav.cloneNode(true);
    label.querySelectorAll('.alert-badge, .help-badge').forEach(badge => badge.remove());
    const item = button('', () => navigate(id), '');
    styleMoreRow(item, id, nav.querySelector('[data-lucide]')?.dataset.lucide || 'layout-grid', label.textContent.trim(), id === 'grades' ? descriptions.grades : undefined);
    item.hidden = nav.hidden;
    if (id === 'chores') item.classList.add('chore-mobile-entry');
    menus['mobile-more'].append(item);
  }
  const addMenu = byId('tab-mobile-add');
  addMenu.classList.add('mobile-media-hub');
  const schoolHeading = make('h2', 'mobile-section-heading', 'Schoolwork');
  menus['mobile-add'].before(schoolHeading);
  menus['mobile-add'].className = 'mobile-schoolwork-choices';
  for (const [id, title, glyph, description] of [
    ['spelling', 'Spelling', 'spell-check', 'Create or assign a word list'],
    ['vocabulary', 'Vocabulary', 'book-a', 'Add words for your children'],
    ['poems', 'Poems', 'book-open', 'Scan or assign a poem'],
    ['worksheets', 'Worksheets', 'file-text', 'Add a worksheet or assignment']
  ]) {
    if (!byId('tab-' + id)) continue;
    const card = make('div', 'mobile-schoolwork-choice'); card.dataset.schoolworkKind = id;
    const open = button('', () => navigate(id), 'mobile-schoolwork-open');
    const symbol = make('span', 'mobile-schoolwork-symbol'); symbol.append(icon(glyph));
    const copy = make('span', 'mobile-schoolwork-copy'); copy.append(make('strong', '', title), make('small', '', description));
    open.append(symbol, copy, icon('chevron-right'));
    open.setAttribute('aria-label', 'Open ' + title.toLowerCase());
    card.append(open); menus['mobile-add'].append(card);
  }
  const mediaHeading = make('h2', 'mobile-section-heading mobile-media-heading', 'Music, audiobooks & sounds');
  menus['mobile-add'].after(mediaHeading);
  const mediaChoices = make('div', 'mobile-media-choices');
  mediaHeading.after(mediaChoices);
  for (const [id, title, glyph, description, inputId, subtab] of [
    ['videos', labels.videos, 'tv-2', descriptions.videos, 'video-yt-url', '[data-vstab="vlib"]'],
    ['music', 'Music', 'music-2', 'Add a song from YouTube', 'music-yt-url', '[data-stab="mlib"]'],
    ['audiobooks', 'Audiobooks', 'headphones', 'Add a book or read-aloud', 'ab-youtube-url', '[data-abtab="ab-library"]']
  ]) {
    if (id === 'videos' && !videoIds.includes(id)) continue;
    const card = make('div', 'mobile-media-choice'); card.dataset.mediaKind = id;
    const open = button('', () => openMedia(true), 'mobile-media-open');
    const symbol = make('span', 'mobile-media-symbol'); symbol.append(icon(glyph));
    const copy = make('span', 'mobile-media-copy'); copy.append(make('strong', '', title), make('small', '', description));
    open.append(symbol, copy, icon('chevron-right'));
    open.setAttribute('aria-label', 'Add ' + title.toLowerCase());
    const library = button('View library and playlists', () => openMedia(false), 'mobile-media-library');
    library.prepend(icon('library'));
    card.append(open, library); (id === 'videos' ? videoChoices : mediaChoices).append(card);
    function openMedia(add) {
      openMediaPage(id, () => configureMedia(add));
    }
    function configureMedia(add) {
      const panel = byId('tab-' + id);
      const input = byId(inputId);
      const form = input?.closest('.settings-section');
      if (!panel) return;
      if (!panel.querySelector('.mobile-media-toolbar')) {
        const toolbar = make('div', 'mobile-media-toolbar cloud-mobile-only');
        const back = button('', () => navigate('mobile-add'), 'text-button');
        back.append(icon('arrow-left'), document.createTextNode('Add media'));
        const heading = make('h1', '', title);
        const manage = button('View library', () => openMedia(false), 'btn btn-secondary mobile-media-manage');
        manage.prepend(icon('library'));
        toolbar.append(back, heading, manage); panel.prepend(toolbar);
      }
      panel.classList.add('mobile-media-page');
      panel.classList.toggle('mobile-media-add', Boolean(add && form));
      panel.querySelector('.mobile-media-toolbar h1').textContent = (add && form ? 'Add ' : '') + title.toLowerCase();
      if (form) {
        form.classList.add('mobile-media-add-form');
        input.parentElement.classList.add('mobile-media-link-row');
        for (let parent = form.parentElement; parent && parent !== panel; parent = parent.parentElement) parent.classList.add('mobile-media-add-path');
        form.querySelector('[id$="preview"]')?.classList.add('mobile-media-preview');
      }
      if (!add) panel.querySelector(subtab)?.click();
      window.lucide?.createIcons();
    }
  }
  if (byId('tab-white-noise')) {
    const card = make('div', 'mobile-media-choice'); card.dataset.mediaKind = 'white-noise';
    const open = button('', () => navigate('white-noise'), 'mobile-media-open');
    const symbol = make('span', 'mobile-media-symbol'); symbol.append(icon('waves'));
    const copy = make('span', 'mobile-media-copy');
    copy.append(make('strong', '', 'White Noise'), make('small', '', 'Choose who can listen and add calm MP3 sounds'));
    open.append(symbol, copy, icon('chevron-right')); open.setAttribute('aria-label', 'Open White Noise');
    card.append(open); mediaChoices.append(card);
    const back = button('', () => navigate('mobile-add'), 'text-button cloud-mobile-only');
    back.append(icon('arrow-left'), document.createTextNode('Add media')); byId('tab-white-noise').prepend(back);
  }
  // Keep postMessage out of tail position. On a real tap WebKit can otherwise
  // report the parent as the sender, so the dashboard rejects the request.
  function requestInstall() {
    window.parent.postMessage({ type: 'bodeeguard-install' }, window.location.origin);
  }
  const install = button('', requestInstall, 'cloud-parent-mobile-install');
  styleMoreRow(install, 'install', 'smartphone', 'Add to Home Screen');
  install.hidden = true;
  menus['mobile-more'].prepend(install);
  // Filter existing destinations only. The install and chore controls still
  // own their visibility, including changes while More is open.
  const search = make('input', 'mobile-more-search');
  search.type = 'search';
  search.placeholder = 'Find a tool or setting';
  search.setAttribute('aria-label', 'Search parent tools');
  search.autocomplete = 'off';
  const empty = make('p', 'mobile-more-empty', 'No tools found. Try another word or clear the search.');
  empty.setAttribute('role', 'status');
  accountLinks.before(search);
  menus['mobile-more'].after(empty);
  const keywords = {
    overview: 'overview live monitoring quick controls unlock time', grades: 'gradebook grades', 'daily-plan': 'schedule',
    'learning-videos': 'school lesson videos', videos: 'free time entertainment videos playlists',
    'computer-setup': 'install download', 'approve-computer': 'pair', 'parent-account': 'billing',
    'report-bug': 'support help', install: 'install shortcut'
  };
  function filterTools() {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    for (const row of byId('tab-mobile-more').querySelectorAll('[data-more-item]')) {
      const words = row.textContent.toLowerCase() + ' ' + (keywords[row.dataset.moreItem] || '');
      row.classList.toggle('filtered-out', !terms.every(term => words.includes(term)));
    }
  }
  search.addEventListener('input', filterTools);
  const desktopInstall = button('', requestInstall, 'nav-item cloud-parent-install');
  desktopInstall.hidden = true;
  const appIcon = make('i', 'nav-icon'); appIcon.dataset.lucide = 'app-window'; appIcon.setAttribute('aria-hidden', 'true');
  desktopInstall.append(appIcon, document.createTextNode('Install parent app'));
  desktopInstall.title = 'Open BodeeGuard in its own app window; pin it to your taskbar';
  const sidebar = root.querySelector('.sidebar'), accountBadge = byId('admin-user-badge');
  if (accountBadge) {
    const footer = make('div', 'cloud-sidebar-footer'); accountBadge.before(footer);
    const clients = sidebar.querySelector('.sidebar-clients'); if (clients) footer.append(clients);
    footer.append(desktopInstall, accountBadge);
  } else sidebar.append(desktopInstall);
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== window.location.origin || event.data?.type !== 'bodeeguard-pwa-display') return;
    desktopInstall.hidden = install.hidden = Boolean(event.data.standalone);
  });
  window.parent.postMessage({ type: 'bodeeguard-pwa-state-request' }, window.location.origin);
  const bottom = make('nav', 'bottom-nav cloud-mobile-only'); bottom.setAttribute('aria-label', 'BodeeGuard navigation');
  const tabs = [['overview', '⌂', labels.overview], ['grades', '▣', labels.grades], ['messages', '✉', 'Messages'], ['mobile-add', '＋', 'Add media'], ['mobile-more', '•••', 'More']];
  for (const [id, icon, label] of tabs) {
    const nav = button('', () => navigate(id), 'nav-button'); nav.dataset.mobileTab = id;
    nav.append(make('span', '', icon), make('small', '', label)); bottom.append(nav);
  }
  root.append(bottom);
  const shortcut = button('', () => navigate('grades'), 'mobile-paper-shortcut cloud-mobile-only');
  const paperIcon = make('span', 'mobile-paper-shortcut-icon'); paperIcon.append(icon('camera'));
  shortcut.append(paperIcon, make('strong', '', 'Papers'));
  shortcut.setAttribute('aria-label', 'Photograph school papers'); shortcut.title = 'Photograph school papers';
  byId('overview-grid').before(shortcut);
  const overviewShortcuts = make('nav', 'mobile-overview-shortcuts cloud-mobile-only');
  overviewShortcuts.setAttribute('aria-label', 'Parent tools');
  // Move the existing controls, so their handlers and optional visibility stay intact.
  // Anchors return them to their original desktop positions when the viewport grows.
  const overviewTools = [root.querySelector('.chore-summary'), shortcut].filter(Boolean).map(control => {
    const anchor = document.createComment('Parent tool position'); control.before(anchor);
    return { control, anchor };
  });
  overviewTools[0].anchor.before(overviewShortcuts);
  // Camera input feeds the existing upload form and its normal validation.
  const file = byId('cloud-paper-file');
  if (file && !file.dataset.gradebookCamera) {
    const camera = make('input', ''); camera.type = 'file'; camera.accept = 'image/*'; camera.setAttribute('capture', 'environment'); camera.hidden = true;
    const takePhoto = button('Take a photo', () => camera.click(), 'btn btn-primary cloud-mobile-only');
    file.before(takePhoto, camera);
    camera.addEventListener('change', async () => {
      if (!camera.files?.length || file.disabled) return;
      const photo = camera.files[0]; const submit = byId('cloud-paper-upload');
      takePhoto.disabled = true; const wasDisabled = submit.disabled; submit.disabled = true;
      const status = byId('cloud-files-status'); status.textContent = 'Preparing photo…';
      try {
        if (photo.size > 20 * 1024 * 1024) throw new Error('Choose a photo smaller than 20 MB.');
        let prepared = await preparePhotoForUpload(photo);
        if (prepared.byteSize > 2 * 1024 * 1024) prepared = await preparePhotoForUpload(photo, { maxEdge: 1400, quality: 0.7 });
        if (prepared.byteSize > 2 * 1024 * 1024) throw new Error('This photo is too large. Try a smaller photo.');
        const bytes = Uint8Array.from(atob(prepared.dataUrl.split(',')[1]), char => char.charCodeAt(0));
        const transfer = new DataTransfer(); transfer.items.add(new File([bytes], 'School-paper.jpg', { type: 'image/jpeg' }));
        if (!file.disabled) { file.files = transfer.files; file.dispatchEvent(new Event('change', { bubbles: true })); status.textContent = 'Photo ready. Choose a child and tap Upload paper.'; }
      } catch (error) { status.textContent = error.message; }
      finally { camera.value = ''; takePhoto.disabled = false; submit.disabled = wasDisabled; }
    });
  }
  let coachDetails;
  function decorateSpelling() {
    const spellingCoach = byId('tab-spelling')?.querySelector('.spelling-coach-panel');
    if (!spellingCoach || coachDetails) return;
    coachDetails = make('details', 'mobile-spelling-coach');
    coachDetails.open = !media.matches;
    const summary = make('summary', '');
    summary.append(icon('brain-circuit'), make('span', '', 'Spelling coach settings'), icon('chevron-down'));
    const content = make('div', 'mobile-spelling-coach-body');
    while (spellingCoach.firstChild) content.append(spellingCoach.firstChild);
    coachDetails.append(summary, content); spellingCoach.append(coachDetails);
  }
  decorateSpelling();
  const dailyPlanShortcut = root.querySelector('#overview-actions .cloud-daily-plan-shortcut');
  const lockAll = byId('cloud-lock-all');
  const dailyPlanAnchor = document.createComment('Desktop Daily Plan position');
  dailyPlanShortcut?.before(dailyPlanAnchor);
  function resize() {
    document.body.classList.toggle('cloud-mobile', media.matches);
    if (dailyPlanShortcut && lockAll) {
      if (media.matches) lockAll.after(dailyPlanShortcut);
      else dailyPlanAnchor.after(dailyPlanShortcut);
    }
    for (const { control, anchor } of overviewTools) {
      if (media.matches) overviewShortcuts.append(control); else anchor.after(control);
    }
    if (coachDetails) coachDetails.open = !media.matches;
    if (assistant) { if (media.matches) actions.prepend(assistant); else assistantHome.after(assistant); }
    for (const card of document.querySelectorAll('.monitor-card')) placeQuickUnlock(card);
    if (!media.matches && document.querySelector('.cloud-mobile-menu.active')) navigate('overview');
  }
  function placeQuickUnlock(card) {
    const quick = card.querySelector('.monitor-quick-unlock');
    const top = card.querySelector('.monitor-card-top');
    const primary = card.querySelector('.monitor-primary-actions');
    if (!quick || !top || !primary) return;
    if (media.matches) top.insertBefore(quick, top.querySelector('.mobile-card-toggle'));
    else primary.prepend(quick);
  }
  media.addEventListener('change', resize); resize();
  return {
    decorateMedia() { videoIds.forEach(decorateVideo); },
    decorateSpelling,
    setActive(id) {
      if (id !== 'mobile-more' && search.value) {
        search.value = '';
        filterTools();
      }
      const selected = tabs.some(([tab]) => tab === id) ? id : addTabs.includes(id) ? 'mobile-add' : 'mobile-more';
      for (const nav of bottom.children) {
        const active = nav.dataset.mobileTab === selected; nav.classList.toggle('active', active);
        if (active) nav.setAttribute('aria-current', 'page'); else nav.removeAttribute('aria-current');
      }
      if (media.matches) main.scrollTop = 0;
    },
    decorateCard(card, id) {
      card.classList.add('student-card');
      const top = card.querySelector('.monitor-card-top');
      const body = make('div', 'mobile-card-body'); body.id = `mobile-card-${id}`;
      for (const child of [...card.children]) if (child !== top) body.append(child);
      const shortcuts = make('div', 'cloud-actions cloud-mobile-only');
      shortcuts.append(button('Screenshots', () => navigate('screenshots'), 'btn btn-secondary'));
      body.append(shortcuts);
      const toggle = button('', () => {
        if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
        card.classList.toggle('is-open', expanded.has(id)); toggle.setAttribute('aria-expanded', String(expanded.has(id)));
      }, 'icon-button cloud-mobile-only mobile-card-toggle');
      toggle.append('Controls', icon('chevron-down'));
      toggle.setAttribute('aria-label', `Controls for ${card.querySelector('.monitor-name').textContent}`);
      toggle.setAttribute('aria-controls', body.id); toggle.setAttribute('aria-expanded', String(expanded.has(id)));
      top.append(toggle); card.append(body); card.classList.toggle('is-open', expanded.has(id));
      const quick = card.querySelector('.monitor-quick-unlock');
      if (quick) { quick.setAttribute('aria-label', `Quick Unlock for ${card.querySelector('.monitor-name').textContent}`); quick.title = `Quick Unlock for ${card.querySelector('.monitor-name').textContent}`; }
      placeQuickUnlock(card);
    }
  };
}
