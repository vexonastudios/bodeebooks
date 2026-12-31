const el = id => document.getElementById(id);
const ALL_KIDS = 'all-kids';
const FAMILY = 'family-conversation';
const groupKey = id => `group:${id}`;
const groupId = key => key?.startsWith('group:') ? key.slice(6) : null;
const textNode = (tag, text, className = '') => { const node = document.createElement(tag); node.textContent = text; node.className = className; return node; };
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('');
const quietPeriod = 14 * 24 * 60 * 60 * 1000;
const messageTime = chat => Date.parse(chat.lastMessageAt) || 0;
// An empty group ages from creation. Older APIs omit lastMessageAt entirely,
// so don't mistake an unknown message history for an inactive chat.
const quietAt = chat => 'lastMessageAt' in chat
  ? (messageTime(chat) || Date.parse(chat.createdAt) || Infinity) + quietPeriod : Infinity;
function recentFirst(a, b) {
  const time = messageTime(b) - messageTime(a);
  if (time) return time;
  const left = BigInt(a.lastSequence || 0), right = BigInt(b.lastSequence || 0);
  return left === right ? 0 : left > right ? -1 : 1;
}

export { ALL_KIDS, FAMILY, groupKey, groupId, el, textNode, initials };

export function createMessageDirectory({
  section, recipients, getSelected, getListState, recentChildMessages, rememberChildMessage, isActive, request, choose, render, note,
}) {
  let peerSaving = false, peerRevision = 0, childPeerRevision = 0;
  let childPeerSettings = null;
  const childPeerSaving = new Set();
  let archivedGroups = false;
  let groups = [], peerEnabled = false;
  let family = {}, clockOffset = 0, listRevision = 0, archiveTimer, signalTimer;
  const now = () => Date.now() + clockOffset;
  const isArchived = (chat, time = now()) => Boolean(chat.closedAt || chat.duplicateOf || quietAt(chat) <= time);

  const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Search your children'; search.className = 'cloud-chat-search'; search.setAttribute('aria-label', 'Search conversations');
  const messageAll = document.createElement('button'); messageAll.type = 'button'; messageAll.id = 'messages-all-kids'; messageAll.className = 'btn cloud-chat-all';
  messageAll.innerHTML = '<i data-lucide="users" aria-hidden="true"></i><span><strong>Message all kids</strong><small></small></span><i data-lucide="chevron-right" aria-hidden="true"></i>';
  messageAll.addEventListener('click', () => choose(ALL_KIDS));
  const listToolbar = textNode('div', '', 'cloud-chat-list-toolbar');
  const tabs = textNode('div', '', 'cloud-chat-list-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Conversations');
  const listTabs = new Map(), listQueries = { children: '', groups: '' };
  let listScope = 'children';
  for (const [scope, label] of [['children', 'Children'], ['groups', 'Groups']]) {
    const tab = textNode('button', '', 'btn cloud-chat-list-tab'); tab.type = 'button'; tab.id = 'messages-tab-' + scope;
    tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', 'messages-' + scope + '-panel');
    tab.append(textNode('span', label), textNode('span', '', 'cloud-chat-tab-count'));
    tab.addEventListener('click', () => setListScope(scope));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault(); const next = event.key === 'Home' ? 'children' : event.key === 'End' ? 'groups' : scope === 'children' ? 'groups' : 'children';
      setListScope(next); listTabs.get(next).focus();
    });
    listTabs.set(scope, tab); tabs.append(tab);
  }
  const settingsButton = textNode('button', '', 'btn cloud-chat-settings-button'); settingsButton.type = 'button'; settingsButton.id = 'messages-settings';
  settingsButton.innerHTML = '<i data-lucide="settings-2" aria-hidden="true"></i>';
  settingsButton.setAttribute('aria-label', 'Messaging settings'); settingsButton.setAttribute('aria-haspopup', 'dialog'); settingsButton.setAttribute('aria-controls', 'messages-settings-dialog');
  listToolbar.append(tabs, settingsButton);
  const childrenPanel = textNode('div', '', 'cloud-chat-list-panel'); childrenPanel.id = 'messages-children-panel';
  const groupsPanel = textNode('div', '', 'cloud-chat-list-panel'); groupsPanel.id = 'messages-groups-panel';
  for (const [scope, panel] of [['children', childrenPanel], ['groups', groupsPanel]]) { panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', 'messages-tab-' + scope); }
  const settingsDialog = textNode('dialog', '', 'cloud-chat-settings-dialog'); settingsDialog.id = 'messages-settings-dialog'; settingsDialog.setAttribute('aria-labelledby', 'messages-settings-title');
  const settingsHeader = textNode('div', '', 'cloud-chat-settings-heading');
  const settingsTitle = textNode('h2', 'Messaging settings'); settingsTitle.id = 'messages-settings-title';
  const settingsClose = textNode('button', '', 'btn cloud-chat-settings-close'); settingsClose.type = 'button'; settingsClose.setAttribute('aria-label', 'Close messaging settings'); settingsClose.innerHTML = '<i data-lucide="x" aria-hidden="true"></i>';
  settingsClose.addEventListener('click', () => settingsDialog.close());
  settingsHeader.append(settingsTitle, settingsClose); settingsDialog.append(settingsHeader); section.append(settingsDialog);
  settingsButton.addEventListener('click', () => { settingsDialog.showModal(); settingsClose.focus(); });
  settingsDialog.addEventListener('close', () => { if (isActive()) settingsButton.focus(); });
  const peerLabel = textNode('label', '', 'cloud-peer-setting');
  const peerToggle = document.createElement('input'); peerToggle.type = 'checkbox'; peerToggle.setAttribute('role', 'switch'); peerToggle.setAttribute('aria-describedby', 'messages-peer-hint');
  peerLabel.append(textNode('span', 'Kid-to-kid chats'), peerToggle);
  const peerHint = textNode('small', 'Allow sibling chats and group replies. You can review or close any chat.'); peerHint.id = 'messages-peer-hint';
  const settingsStatus = textNode('p', '', 'cloud-chat-settings-status'); settingsStatus.setAttribute('role', 'status');
  const peerSettings = textNode('div', '', 'cloud-peer-settings'); peerSettings.append(peerLabel, peerHint, settingsStatus); settingsDialog.append(peerSettings);
  const childSettings = textNode('section', '', 'cloud-child-peer-settings');
  childSettings.append(textNode('h3', 'Choose children'),
    textNode('p', 'Pause family, sibling and group chats for a child who needs fewer distractions. Mom & Dad messages still work.', 'cloud-child-peer-hint'));
  const childSettingsRows = textNode('div', '', 'cloud-child-peer-rows');
  const childSettingsStatus = textNode('p', '', 'cloud-chat-settings-status'); childSettingsStatus.setAttribute('role', 'status');
  childSettings.append(childSettingsRows, childSettingsStatus); settingsDialog.append(childSettings);
  function renderChildPeerSettings() {
    const focusedId = childSettingsRows.contains(document.activeElement) ? document.activeElement.dataset.studentId : null;
    childSettingsRows.replaceChildren(...recipients().map(student => {
      const row = textNode('label', '', 'cloud-peer-setting cloud-child-peer-row');
      const label = textNode('span', student.name);
      const toggle = document.createElement('input'); toggle.type = 'checkbox'; toggle.setAttribute('role', 'switch');
      toggle.dataset.studentId = student.id;
      toggle.setAttribute('aria-label', `Allow sibling and group chats for ${student.name}`);
      toggle.checked = childPeerSettings?.get(student.id) !== false;
      toggle.disabled = !childPeerSettings || childPeerSaving.has(student.id);
      toggle.addEventListener('change', async () => {
        const desired = toggle.checked; childPeerRevision++; childPeerSaving.add(student.id);
        toggle.disabled = true; childSettingsStatus.classList.remove('is-error'); childSettingsStatus.textContent = `Saving ${student.name}…`;
        try {
          const saved = await request('child-peer-message-settings', { studentId: student.id, enabled: desired });
          if (saved.studentId !== student.id || saved.enabled !== desired) throw new Error('The child messaging setting could not be confirmed.');
          childPeerSettings.set(student.id, desired);
          childSettingsStatus.textContent = desired ? `${student.name} can use family and sibling chats.` : `${student.name}’s family and sibling chats are paused.`;
        } catch (failure) {
          childSettingsStatus.textContent = `${failure.message} ${student.name}’s previous setting is still shown.`;
          childSettingsStatus.classList.add('is-error');
        } finally { childPeerSaving.delete(student.id); renderChildPeerSettings(); }
      });
      row.append(label, toggle); return row;
    }));
    if (focusedId) childSettingsRows.querySelector(`[data-student-id="${focusedId}"]`)?.focus();
    if (!childPeerSettings) childSettingsRows.append(textNode('p', 'Loading child settings…', 'cloud-child-peer-hint'));
  }
  peerToggle.addEventListener('change', async () => {
    const desired = peerToggle.checked; peerSaving = true; peerRevision++; peerToggle.disabled = true;
    settingsStatus.textContent = 'Saving…'; settingsStatus.classList.remove('is-error');
    try { const saved = await request('peer-message-settings', { enabled: desired });
      if (saved.peerMessagingEnabled !== desired) throw new Error('The sibling messaging setting could not be confirmed.');
      peerEnabled = desired; if (getSelected() === FAMILY || groupId(getSelected())) render();
      settingsStatus.textContent = desired ? 'On · Children can chat with siblings.' : 'Off · Sibling chats are paused. History is kept.';
    } catch (failure) { settingsStatus.textContent = failure.message + ' The previous setting is still shown.'; settingsStatus.classList.add('is-error'); }
    finally { peerSaving = false; peerToggle.disabled = false; renderStudents(); }
  });
  const groupList = textNode('div', '', 'cloud-group-list');
  const groupRows = textNode('div', '', 'cloud-chat-group-rows');
  const archiveGroups = textNode('button', '', 'btn cloud-chat-archive-groups'); archiveGroups.type = 'button'; archiveGroups.id = 'messages-archived-groups';
  function showArchived(value) {
    if (archivedGroups === value) return;
    archivedGroups = value;
    listQueries.groups = '';
    if (listScope === 'groups') search.value = '';
    groupRows.scrollTop = 0;
  }
  archiveGroups.addEventListener('click', () => { showArchived(!archivedGroups); renderStudents(); });
  el('messages-student-list').before(listToolbar, search, childrenPanel, groupsPanel);
  const archiveHelp = textNode('p', 'Chats move here after 14 days without a message. A new message brings them back. Closed chats stay read-only.', 'cloud-chat-archive-help');
  childrenPanel.append(el('messages-student-list')); groupRows.append(archiveHelp, groupList); groupsPanel.append(messageAll, archiveGroups, groupRows);
  search.addEventListener('input', () => { listQueries[listScope] = search.value; renderStudents(); });
  function setListScope(scope) {
    listQueries[listScope] = search.value; listScope = scope; search.value = listQueries[scope];
    search.placeholder = scope === 'children' ? 'Search your children' : 'Search groups'; search.setAttribute('aria-label', search.placeholder);
    renderStudents();
  }

  async function loadGroups() {
    clearTimeout(signalTimer);
    const revision = peerRevision, childRevision = childPeerRevision, ticket = ++listRevision;
    try {
      const result = await request('list-message-groups', {});
      if (ticket !== listRevision) return;
      groups = result.groups || [];
      family = result.familyActivity || {};
      clockOffset = (Date.parse(result.asOf) || Date.now()) - Date.now();
      for (const [id, sequence] of Object.entries(result.directSequences || {})) rememberChildMessage(id, sequence);
      if (!peerSaving && revision === peerRevision) peerEnabled = result.peerMessagingEnabled === true;
      if (childRevision === childPeerRevision) childPeerSettings = new Map((result.childPeerSettings || []).map(item => [item.studentId, item.enabled === true]));
      renderStudents();
      if (groupId(getSelected()) && !groups.some(group => group.id === groupId(getSelected()))) choose(null);
    } catch (failure) { if (ticket === listRevision && groupId(getSelected())) note(`Group conversations could not load. ${failure.message}`); }
  }
  function notify() {
    // A shared post can signal once per recipient. Refresh the directory once.
    clearTimeout(signalTimer);
    signalTimer = setTimeout(() => { if (isActive() && !document.hidden) void loadGroups(); }, 250);
  }
  function recordReply(key, message) {
    const chat = key === FAMILY ? family : groups.find(item => item.id === groupId(key));
    if (!chat || !message?.createdAt) return;
    const update = { lastMessageAt: message.createdAt, lastSequence: message.sequence };
    if (recentFirst(update, chat) >= 0) return;
    const wasQuiet = isArchived(chat);
    Object.assign(chat, update);
    if (wasQuiet && !isArchived(chat) && key === getSelected()) showArchived(false);
  }
  function groupRow(chat, selected) {
    const everyone = chat === family;
    const key = everyone ? FAMILY : groupKey(chat.id);
    const names = everyone ? 'Family conversation' : chat.members.map(member => member.name).join(', ');
    const all = !everyone && chat.members.length === recipients().length &&
      chat.members.every(member => recipients().some(student => student.id === member.studentId));
    const type = everyone ? 'Everyone in your family' : chat.members.length + (chat.members.length === 1 ? ' child · ' : ' children · ') +
      (chat.kind === 'siblings' ? 'Sibling chat' : 'Group chat');
    const status = chat.duplicateOf ? 'Earlier chat' : chat.closedAt ? 'Closed' : archivedGroups ? 'Quiet' : '';
    const row = textNode('button', '', 'btn btn-secondary cloud-chat-group-row');
    row.classList.add(everyone ? 'cloud-family-conversation-link' : 'cloud-group-list-item');
    row.type = 'button'; row.title = names; row.dataset.groupId = everyone ? FAMILY : chat.id;
    row.setAttribute('aria-pressed', String(key === selected));
    const icon = document.createElement('i'); icon.dataset.lucide = everyone ? 'house' : 'users'; icon.setAttribute('aria-hidden', 'true');
    const copy = textNode('span', '', 'cloud-chat-group-copy');
    copy.append(textNode('strong', all ? 'All children' : names), textNode('small', status ? status + ' · ' + type : type));
    row.append(icon, copy);
    let label = status ? names + ', ' + status : names;
    if (messageTime(chat)) {
      const date = new Date(chat.lastMessageAt), today = new Date(now());
      const time = textNode('time', date.toDateString() === today.toDateString()
        ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' }));
      time.dateTime = date.toISOString(); time.title = 'Last message ' + date.toLocaleString();
      row.append(time); label += ', ' + time.title;
    }
    row.setAttribute('aria-label', label);
    row.addEventListener('click', () => choose(key));
    return row;
  }
  function renderStudents() {
    const { students, selected, unread } = getListState();
    const focused = document.activeElement;
    const focusedChild = el('messages-student-list').contains(focused) ? focused.dataset.studentId : null;
    const focusedGroup = groupList.contains(focused) ? focused.dataset.groupId : null;
    if (!peerSaving) peerToggle.checked = peerEnabled;
    renderChildPeerSettings();
    settingsButton.setAttribute('aria-label', 'Messaging settings. Kid-to-kid chats ' + (peerEnabled ? 'on' : 'off'));
    settingsButton.classList.toggle('has-kid-chats', peerEnabled);
    childrenPanel.hidden = listScope !== 'children'; groupsPanel.hidden = listScope !== 'groups';
    const time = now(), active = [], archived = [];
    let next = Infinity;
    for (const chat of [family, ...groups]) {
      if (isArchived(chat, time)) archived.push(chat);
      else {
        active.push(chat);
        next = Math.min(next, quietAt(chat));
      }
    }
    clearTimeout(archiveTimer);
    if (isActive() && Number.isFinite(next)) archiveTimer = setTimeout(() => {
      if (isActive() && !document.hidden) renderStudents();
    }, Math.min(next - time, quietPeriod));
    for (const [scope, tab] of listTabs) {
      tab.setAttribute('aria-selected', String(listScope === scope));
      tab.tabIndex = listScope === scope ? 0 : -1;
      tab.querySelector('.cloud-chat-tab-count').textContent = String(scope === 'children' ? recipients().length : active.length);
    }
    const childQuery = listQueries.children.trim().toLocaleLowerCase(), groupQuery = listQueries.groups.trim().toLocaleLowerCase();
    messageAll.hidden = archivedGroups;
    archiveHelp.hidden = !archivedGroups;
    archiveGroups.innerHTML = archivedGroups ? '<i data-lucide="arrow-left" aria-hidden="true"></i><span>Back to active groups</span>' : '<i data-lucide="archive" aria-hidden="true"></i><span>Archived (' + archived.length + ')</span>';
    archiveGroups.setAttribute('aria-pressed', String(archivedGroups));
    if (listScope === 'groups') { search.placeholder = archivedGroups ? 'Search archived chats' : 'Search groups'; search.setAttribute('aria-label', search.placeholder); }
    window.lucide?.createIcons({ root: archiveGroups });
    messageAll.setAttribute('aria-pressed', String(selected === ALL_KIDS));
    messageAll.querySelector('strong').textContent = 'New group message';
    messageAll.querySelector('small').textContent = 'Choose from ' + recipients().length + (recipients().length === 1 ? ' child' : ' kids');
    const visible = archivedGroups ? archived : active;
    const matchedGroups = visible.filter(chat => {
      if (chat === family) return 'family conversation everyone in your family'.includes(groupQuery);
      return chat.members.some(member => member.name.toLocaleLowerCase().includes(groupQuery)) ||
        (chat.kind === 'siblings' ? 'sibling chat' : 'group chat').includes(groupQuery);
    }).sort(recentFirst);
    groupList.replaceChildren(...matchedGroups.map(chat => groupRow(chat, selected)));
    if (!matchedGroups.length) {
      const empty = archivedGroups ? 'No archived chats.' : 'Start a new group or open Archived to continue a chat.';
      groupList.append(textNode('p', groupQuery ? 'No groups match your search.' : empty, 'cloud-chat-list-empty'));
    }
    const matches = recipients().filter(student => student.name.toLocaleLowerCase().includes(childQuery))
      .sort((a, b) => { const left = recentChildMessages.get(a.id) || 0n, right = recentChildMessages.get(b.id) || 0n; return left === right ? 0 : left > right ? -1 : 1; });
    el('messages-student-list').replaceChildren(...matches.map(student => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'btn btn-secondary cloud-chat-person'; button.dataset.studentId = student.id;
      const count=unread.get(student.id)||0;
      const avatar = document.createElement('span'); avatar.className = 'cloud-chat-avatar'; avatar.setAttribute('aria-hidden', 'true'); avatar.textContent = initials(student.name);
      const copy = document.createElement('span'); copy.className = 'cloud-chat-person-copy';
      const name = document.createElement('strong'); name.textContent = student.name;
      const hint = document.createElement('small'); hint.textContent = count ? 'New message' + (count === 1 ? '' : 's') : 'Open conversation';
      copy.append(name, hint); button.append(avatar, copy);
      button.setAttribute('aria-label', student.name + (count ? ', ' + count + ' unread messages' : ''));
      if(count){const badge=document.createElement('span');badge.className='cloud-unread-badge';badge.textContent=count>99?'99+':String(count);button.append(badge);}
      button.setAttribute('aria-pressed', String(student.id === selected)); button.addEventListener('click', () => choose(student.id)); return button;
    }));
    window.lucide?.createIcons({ root: groupRows });
    if (focusedChild || focusedGroup) { const rows = focusedChild ? el('messages-student-list').children : groupList.children; (Array.from(rows).find(row => focusedChild ? row.dataset.studentId === focusedChild : row.dataset.groupId === focusedGroup) || listTabs.get(listScope)).focus(); }
    if (!matches.length) { const empty = document.createElement('p'); empty.className = 'cloud-chat-list-empty'; empty.textContent = students.length ? 'No children match your search.' : 'Your children’s conversations will appear here.'; el('messages-student-list').append(empty); }
  }

  function focusSelected() {
    const selected = getSelected();
    const row = selected === ALL_KIDS ? messageAll :
      (selected === FAMILY || groupId(selected) ? groupList : el('messages-student-list')).querySelector('[aria-pressed="true"]');
    (row || listTabs.get(listScope)).focus();
  }

  return {
    renderStudents, loadGroups, setListScope, settingsDialog, focusSelected, recordReply, isArchived, notify,
    get groups() { return groups; },
    get peerEnabled() { return peerEnabled; },
    showArchived,
    replaceGroup(id, updated) {
      listRevision++;
      groups = groups.map(group => group.id === id ? { ...group, ...updated } : group);
    },
    prependGroup(group) {
      listRevision++;
      groups = [{ ...groups.find(item => item.id === group.id), ...group }, ...groups.filter(item => item.id !== group.id)];
    },
  };
}
