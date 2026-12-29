import { createMessageDirectory, ALL_KIDS, FAMILY, groupKey, groupId, el, textNode, initials } from './cloud-message-directory.js';
// Existing Admin conversation layout, with only the cloud transport replaced.
import { createVoiceRecorder } from './voice-recording.js';
import { createMessageThread } from './message-thread.js';
import { createMessageReactions } from './message-reactions.js';
import { mountMessageAttachments } from './cloud-message-attachments.js';
import { mountMessageConnection } from './cloud-message-connection.js';
import { createSharedMessage, createRecipientGroup, deliverSharedMessage } from './cloud-message-delivery.js';
import { createMessageMediaActions } from './cloud-message-media-actions.js?v=20261015-all-activities1';
export function setupCloudMessages({ endpoint, onBack = () => {}, getSnapshot = () => null, saveControl }) {
  let broadcastResult = null;
  const recipients = () => students.filter(student => !student.archived_at);
  let students = [];
  let chosenKids = new Set(), chosenInitialized = false, groupDraftId = null;
  let unread = new Map();
  const recentChildMessages = new Map();
  const sequence = value => typeof value === 'string' && /^[1-9][0-9]{0,18}$/.test(value) ? BigInt(value) : 0n;
  function rememberChildMessage(studentId, value) {
    const next = sequence(value);
    if (next > (recentChildMessages.get(studentId) || 0n)) recentChildMessages.set(studentId, next);
  }
  let selected = null;
  let active = false;
  let page = null;
  let older = [];
  let cursor;
  let generation = 0;
  let timer = null;
  let loading = false;
  let live = false, refreshQueued = false;
  let sending = false;
  let failures = 0;
  let error = '';
  const drafts = new Map();
  const pending = new Map();
  const attachments = new Map();
  const localFiles = new Map(), voices = new Map();
  const threadRows = createMessageThread(el('messages-thread-content'));
  const familyPanel = textNode('div', '', 'cloud-family-thread-intro');
  const familyRows = textNode('div', '', 'cloud-family-thread-rows');
  const familyEmpty = textNode('p', 'No family messages yet. Send the first one below.', 'cloud-family-thread-empty');
  const familyThreadRows = createMessageThread(familyRows);
  const groupPanel = textNode('div', '', 'cloud-group-panel');
  const groupTitle = textNode('h3', 'New group message');
  const groupDescription = textNode('p', 'Choose who belongs. Everyone selected can see and reply in one shared chat.');
  const groupPeople = textNode('div', '', 'cloud-group-people');
  const groupClose = textNode('button', 'Close group', 'btn btn-secondary cloud-group-close'); groupClose.type = 'button';
  const groupReopen = textNode('button', 'Reopen chat', 'btn btn-secondary cloud-group-close'); groupReopen.type = 'button';
  const groupStatus = textNode('p', '', 'cloud-group-status');
  groupPanel.append(groupTitle, groupDescription, groupPeople, groupClose, groupReopen, groupStatus);
  groupClose.addEventListener('click', async () => {
    const id = groupId(selected); if (!id || sending) return;
    groupClose.disabled = true;
    try { const result = await request('close-message-group', { groupId: id });
      directory.replaceGroup(id, result.group);
      if (page) page.group = result.group;
      render(); renderStudents(); note('Chat archived. Its history is kept, and children cannot reply.');
    } catch (failure) { note(failure.message); }
    finally { groupClose.disabled = false; }
  });
  groupReopen.addEventListener('click', async () => {
    const id = groupId(selected); if (!id || sending) return;
    const current = directory.groups.find(group => group.id === id);
    if (current?.duplicateOf) { directory.showArchived(false); choose(groupKey(current.duplicateOf)); return; }
    groupReopen.disabled = true;
    try { const result = await request('reopen-message-group', { groupId: id });
      directory.replaceGroup(id, result.group);
      directory.showArchived(false);
      if (result.group.id !== id) { choose(groupKey(result.group.id)); void loadGroups(); }
      else { if (page) page.group = result.group; render(); renderStudents(); }
      note('Chat reopened. Children can reply while sibling messaging is on.');
    } catch (failure) { note(failure.message); }
    finally { groupReopen.disabled = false; }
  });
  const familyTitle = textNode('h3', 'Family conversation');
  const familyDescription = textNode('p', 'Everyone can read this thread. Only parents can post unless you turn on children’s replies.');
  const familyToggleLabel = textNode('label', '', 'cloud-family-thread-setting');
  const familyToggle = document.createElement('input'); familyToggle.type = 'checkbox';
  familyToggleLabel.append(familyToggle, textNode('span', 'Let children post here'));
  const familyProgress = textNode('div', '', 'cloud-family-thread-progress');
  familyPanel.append(familyTitle, familyDescription, familyToggleLabel, familyProgress);
  familyToggle.addEventListener('change', async () => {
    const desired = familyToggle.checked; familyToggle.disabled = true;
    try { const saved = await request('family-message-settings', { childrenCanPost: desired });
      if (saved.childrenCanPost !== desired) throw new Error('The family setting could not be confirmed.');
      if (page) page.childrenCanPost = desired;
      note(desired ? 'Children can now post in the family conversation.' : 'Only parents can post in the family conversation.');
    } catch (failure) { familyToggle.checked = !desired; note(`${failure.message} The previous setting is still shown.`); }
    finally { familyToggle.disabled = !directory.peerEnabled; }
  });
  const mobile = window.matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1180px)');
  const section = el('tab-messages') || document.querySelector('.cloud-messages-panel');
  section.dataset.messageView = 'list';
  const listBack = document.createElement('button'); listBack.type = 'button'; listBack.id = 'messages-back'; listBack.className = 'btn cloud-messages-back';
  listBack.setAttribute('aria-label', 'Back to previous page'); listBack.title = 'Back to previous page';
  listBack.innerHTML = '<i data-lucide="arrow-left" aria-hidden="true"></i>';
  section.querySelector('.tab-header h1').before(listBack); listBack.addEventListener('click', onBack);
  const threadHeader = document.createElement('div'); threadHeader.className = 'cloud-chat-heading';
  const back = document.createElement('button'); back.type = 'button'; back.className = 'btn cloud-chat-back';
  back.setAttribute('aria-label', 'Back to conversations'); back.innerHTML = '<i data-lucide="arrow-left" aria-hidden="true"></i>';
  el('messages-thread-header').before(threadHeader); threadHeader.append(back, el('messages-thread-header'));
  const threadAvatar = document.createElement('span'); threadAvatar.className = 'cloud-chat-avatar'; threadAvatar.setAttribute('aria-hidden', 'true'); back.after(threadAvatar);
  const directory = createMessageDirectory({
    section, recipients, recentChildMessages, choose, render, note,
    getSelected: () => selected, getListState: () => ({ students, selected, unread }),
    isActive: () => active, request: (...args) => request(...args),
  });
  const { renderStudents, loadGroups, setListScope, settingsDialog } = directory;
  const lowerBack = back.cloneNode(true);
  lowerBack.classList.add('cloud-chat-bottom-back');
  lowerBack.title = 'Back to conversations';
  const composer = el('messages-reply-box');
  composer.prepend(lowerBack);
  function returnToList() {
    pauseMedia();
    clearTimeout(timer);
    showConversation(false);
    void loadGroups();
    renderStudents();
    directory.focusSelected();
  }
  back.addEventListener('click', returnToList);
  lowerBack.addEventListener('click', returnToList);

  el('messages-reply-input').placeholder = 'Message…';
  el('messages-attachment').setAttribute('aria-label', 'Attach an image, PDF or audio file');
  el('messages-attachment-clear').innerHTML = '<i data-lucide="x" aria-hidden="true"></i><span>Clear attachment</span>';
  el('messages-attachment-clear').setAttribute('aria-label', 'Remove attachment');
  const help = document.createElement('details'); help.className = 'cloud-chat-help';
  const summary = document.createElement('summary'); summary.textContent = 'About messages';
  const helpNote = document.querySelector('.cloud-messages-panel > .cloud-note');
  settingsDialog.append(help); help.append(summary, helpNote);
  function showConversation(value) { section.dataset.messageView = value ? 'thread' : 'list'; document.body.classList.toggle('cloud-conversation-open', active && value); sizeInput(); publishConversationView(); }
  function publishConversationView() {
    const studentId = conversationVisible() && selected !== ALL_KIDS && selected !== FAMILY && !groupId(selected) && live && !error && section.dataset.messageLoad === 'ready' ? selected : null;
    window.parent.postMessage({type:'bodeeguard-conversation-view',studentId},location.origin);
  }
  window.addEventListener('message', event => {
    if(event.origin===location.origin && event.source===window.parent && event.data?.type==='bodeeguard-conversation-view-request') publishConversationView();
  });
  function conversationVisible() { return active && !document.hidden && document.documentElement.dataset.parentIdle !== 'true' && selected && (!mobile.matches || section.dataset.messageView === 'thread'); }
  function sizeInput() {
    const input = el('messages-reply-input'); input.style.removeProperty('height');
    if (mobile.matches) { input.style.height = '44px'; input.style.height = `${Math.min(112, Math.max(44, input.scrollHeight + 2))}px`; }
  }
  function newBroadcastDraft() {
    if (selected === FAMILY && broadcastResult && !pending.has(FAMILY)) { broadcastResult = null; note(''); renderFamily(); }
  }
  el('messages-reply-input').addEventListener('input', () => { sizeInput(); newBroadcastDraft(); });
  el('messages-reply-input').title = 'Enter to send; Shift+Enter for a new line.';
  el('messages-reply-input').setAttribute('aria-description', 'Enter to send; Shift+Enter for a new line.');
  el('messages-reply-input').addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    const send = el('messages-reply-btn');
    if (event.repeat || event.currentTarget.disabled || send.disabled) return;
    el('messages-reply-box').requestSubmit(send);
  });
  mobile.addEventListener('change', () => { publishConversationView(); sizeInput(); if (conversationVisible()) void refresh(); else { clearTimeout(timer); pauseMedia(); } });
  const { voice, recordingBusy, preview, releasePreview } = mountMessageAttachments({
    createVoiceRecorder, el, helpNote, getSelected: () => selected, isSending: () => sending,
    drafts: { localFiles, voices, attachments, pending }, newBroadcastDraft, note, controls,
  });
  const { request, recoveryActions, reconnect, retry } = mountMessageConnection({
    endpoint, el, textNode, refresh, note,
    getChild: () => selected === ALL_KIDS || selected === FAMILY || groupId(selected) ? '' : selected,
    hasDraft: () => el('messages-reply-input').value.trim() || [...drafts.values()].some(Boolean) ||
      pending.size || localFiles.size || recordingBusy(),
  });
  const mediaActions = createMessageMediaActions({ request: saveControl || request, getStudents: () => students, getSnapshot });

  function note(text) { el('messages-cloud-status').textContent = text; el('messages-cloud-status').classList.toggle('is-routine', text === 'Messages updated.'); }
  function controls() {
    const closed = Boolean(groupId(selected) && (page?.group || directory.groups.find(group => group.id === groupId(selected)))?.closedAt);
    composer.hidden = closed;
    // Archived groups have no reply form, but still need a way back.
    if (closed && lowerBack.parentNode === composer) composer.before(lowerBack);
    else if (!closed && lowerBack.parentNode !== composer) composer.prepend(lowerBack);
    el('messages-reply-input').disabled = !selected || closed || sending || pending.has(selected);
    el('messages-reply-btn').disabled = !selected || closed || sending || recordingBusy() || (selected === ALL_KIDS && !chosenKids.size);
    el('messages-attachment').disabled = !selected || sending || recordingBusy() || pending.has(selected) || Boolean(attachments.get(selected)) || Boolean(voices.get(selected));
    el('messages-attachment-clear').disabled = !selected || sending || recordingBusy() || pending.has(selected);
    el('messages-voice-discard').disabled = sending || pending.has(selected);
    el('messages-record').disabled = !selected || sending || pending.has(selected) || ['requesting', 'finishing'].includes(voice.state().phase) || voice.state().phase !== 'recording' && Boolean(localFiles.get(selected) || attachments.get(selected));
    el('messages-attachment-status').textContent = attachments.get(selected)?.name || localFiles.get(selected)?.name || '';
    el('messages-attachment-status').hidden = voices.has(selected);
    el('messages-attachment-clear').hidden = !attachments.has(selected) && !localFiles.has(selected) || voices.has(selected);
    const sendLabel = sending ? 'Sending…' : selected === ALL_KIDS || groupId(selected) ? (pending.has(selected) ? 'Retry message' : 'Send to group') : selected === FAMILY ? (pending.has(selected) ? 'Retry message' : 'Send to family') : pending.has(selected) ? 'Retry same message' : 'Send';
    el('messages-reply-btn').innerHTML = `<i data-lucide="send" aria-hidden="true"></i><span>${sendLabel}</span>`;
    el('messages-reply-btn').setAttribute('aria-label', sendLabel);
    el('messages-record').setAttribute('aria-label', el('messages-record').querySelector('span').textContent);
    retry.disabled = loading || sending;
    el('messages-older').disabled = !selected || loading || !(cursor === undefined ? page?.nextBefore : cursor);
    el('messages-older').hidden = !(cursor === undefined ? page?.nextBefore : cursor);
    sizeInput(); preview(); window.lucide?.createIcons();
  }
  function messageMeta(message) {
    const date = new Date(message.createdAt);
    const today = date.toDateString() === new Date().toDateString();
    const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return `${today ? '' : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ' · '}${time}${message.sender === 'parent' ? ' · ' + (message.receivedAt ? 'Received' : 'Saved online') : ''}`;
  }
  // Messages and history are replaced on receipt or reaction, never mutated.
  // Retain references here rather than storing the conversation on a DOM node.
  let rendered = null;
  function conversationMessages() {
    const byId = new Map(older.map(message => [message.id, message]));
    for (const message of page?.messages || []) byId.set(message.id, message);
    return [...byId.values()];
  }
  function updateReactions(id, reactions) {
    const update = item => item.id === id ? { ...item, reactions } : item;
    older = older.map(update);
    if (page) page = { ...page, version: null, messages: page.messages.map(update) };
    render();
    return reactions;
  }
  function render() {
    if (selected === ALL_KIDS || selected === FAMILY || groupId(selected)) { renderFamily(); controls(); return; }
    const thread = el('messages-thread-content');
    const mediaKey = mediaActions.fingerprint(selected);
    if (rendered?.child !== selected || rendered?.messages !== page?.messages || rendered?.older !== older || rendered?.mediaKey !== mediaKey) {
      const unique = conversationMessages();
      const atBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 40;
      threadRows.update(unique, { fingerprint: message => JSON.stringify([selected, message.sender, message.body, message.attachment, mediaKey]), refresh: (row, message) => {
        row.querySelector('.cloud-message-meta').textContent = messageMeta(message);
        row.messageReactions.update(message.reactions);
      }, create: message => {
        const row = document.createElement('article'); row.className = `cloud-message ${message.sender === 'parent' ? 'parent' : 'child'}`;
        const meta = document.createElement('small'); meta.className = 'cloud-message-meta'; meta.textContent = messageMeta(message);
        const body = document.createElement('p'); body.textContent = message.body;
        meta.title = new Date(message.createdAt).toLocaleString();
        row.append(body);
        if(message.sender==='child' && message.body.startsWith('🎵 Song request:')) {
          const review=document.createElement('button');review.type='button';review.className='btn btn-secondary';review.textContent='Review song requests';
          review.onclick=()=>document.dispatchEvent(new CustomEvent('cloud-open-song-requests'));row.append(review);
        }
        const attachment = message.attachment ? window.cloudFileTools.attachment(message.attachment, () => request('read-file', { id: message.attachment.id })) : null;
        if (message.attachment?.purpose === 'paper' && !message.attachment.removed && typeof window.cloudOpenSubmittedDocument === 'function') {
          const paper = textNode('button', 'Open document for review or printing', 'btn btn-primary'); paper.type = 'button';
          paper.addEventListener('click', () => window.cloudOpenSubmittedDocument(message.attachment.id));
          row.append(paper);
        }
        if (attachment) row.append(attachment);
        row.append(meta);
        const child = selected;
        const unlock = mediaActions.attach({ message, studentId: child, canAct: () => selected === child && conversationVisible() });
        if (unlock) row.append(unlock.node);
        const reactions = createMessageReactions({ messageElement: row, otherChild: students.find(student => student.id === child)?.name || 'Child', onReact: async emoji => {
          if (selected !== child || !conversationVisible()) throw new Error('Reopen this conversation before reacting.');
          const result = await request('react-message', { studentId: child, messageId: message.id, emoji });
          if (selected !== child || result.id !== message.id || result.studentId !== child || !result.saved || !Array.isArray(result.reactions)) throw new Error('The reaction could not be confirmed. Reopen this conversation.');
          return updateReactions(message.id, result.reactions);
        } });
        row.messageReactions = reactions; row.append(reactions.node);
        return { node: row, dispose: () => { reactions.dispose(); attachment?.dispose?.(); unlock?.dispose(); } };
      } });
      rendered = { child: selected, messages: page?.messages, older, mediaKey };
      if (atBottom) thread.scrollTop = thread.scrollHeight;
    }
    const uncertain = pending.get(selected);
    if (uncertain && (page?.messages.some(message => message.id === uncertain.id) || older.some(message => message.id === uncertain.id))) {
      pending.delete(selected); drafts.delete(selected); attachments.delete(selected); localFiles.delete(selected); voices.delete(selected); voice.cancel(); el('messages-reply-input').value = ''; el('messages-attachment').value = '';
    }
    controls();
    markVisibleConversation();
  }
  function markVisibleConversation() {
    if (selected === ALL_KIDS || selected === FAMILY || groupId(selected)) return;
    const thread=el('messages-thread-content');
    if(!conversationVisible()||thread.scrollHeight-thread.scrollTop-thread.clientHeight>=40)return;
    const latest=page?.messages.filter(message=>message.sender==='child').at(-1);
    if(latest)window.parent.postMessage({type:'bodeeguard-conversation-read',studentId:selected,messageId:latest.id},location.origin);
  }
  el('messages-thread-content').addEventListener('scroll',markVisibleConversation,{passive:true});
  function requestPage(child, before) {
    const options = before ? { before } : { version: page?.version };
    if (child === FAMILY) return request('list-family-messages', options);
    const group = groupId(child);
    if (group) return request('list-group-messages', { groupId: group, ...options });
    if (!before) {
      options.receivedIds = page?.messages
        .filter(message => message.sender === 'child' && !message.receivedAt)
        .map(message => message.id) || [];
    }
    return request('list-messages', { studentId: child, ...options });
  }

  function prependHistory(result) {
    const thread = el('messages-thread-content');
    const anchor = thread.querySelector('.cloud-message');
    const top = anchor?.getBoundingClientRect().top;
    older = [...result.messages, ...older];
    cursor = result.nextBefore;
    render();
    // Preserve the reader's position, including browsers with scroll anchoring.
    if (anchor && thread.contains(anchor)) thread.scrollTop += anchor.getBoundingClientRect().top - top;
  }

  function retainLoadedHistory(result) {
    if (cursor === undefined) return; // The user has not opened an older page.
    // A live reply can push a row off the latest page while the older cursor
    // already points past it. Keep only the prefix before the first shared row.
    const first = result.messages[0];
    const overlap = first && result.nextBefore ? page.messages.findIndex(message => message.id === first.id) : -1;
    if (overlap < 0) {
      // A complete replacement or a gap needs the server's new history cursor.
      older = [];
      cursor = undefined;
    } else if (overlap > 0) {
      const now = Date.now();
      const prefix = page.messages.slice(0, overlap).filter(message => !message.expiresAt || Date.parse(message.expiresAt) > now);
      older = older.concat(prefix);
    }
  }

  function showLatest(child, result) {
    if (!result.notModified) {
      retainLoadedHistory(result);
      page = result;
      if (child !== FAMILY && !groupId(child)) {
        for (const message of result.messages || []) {
          if (message.sender === 'child') rememberChildMessage(child, message.sequence);
        }
      }
      renderStudents();
    } else if (groupId(child) && page && result.group) page.group = result.group;
    failures = 0; error = ''; reconnect.hidden = true; section.dataset.messageLoad = 'ready';
    render();
    note(pending.has(child) ? 'Send status is uncertain. The draft is retained; Retry uses the same message ID.' : 'Messages updated.');
  }

  function refresh() { return loadConversation(); }

  async function loadConversation(before) {
    if (!conversationVisible()) return;
    if (selected === ALL_KIDS) { render(); return; }
    if (loading) {
      if (!before) refreshQueued = true;
      return;
    }
    clearTimeout(timer);
    const child = selected, ticket = generation;
    loading = true;
    controls();
    try {
      const result = await requestPage(child, before);
      if (ticket !== generation || child !== selected) return;
      const group = groupId(child);
      if (child !== FAMILY && !group && result.studentId !== child) return;
      if (group && result.group && result.group.id !== group) return;
      if (before) prependHistory(result);
      else showLatest(child, result);
    } catch (failure) {
      if (ticket !== generation) return;
      if (before) { note(failure.message); return; }
      failures++; error = failure.message; section.dataset.messageLoad = 'error';
      recoveryActions(Boolean(failure.sessionRecovery || failure.status === 401));
      note(`${error} ${page ? 'Previously loaded messages are still shown. ' : ''}Your draft stays here while you reconnect.`);
    } finally {
      loading = false;
      controls();
      publishConversationView();
      const immediate = refreshQueued || ticket !== generation;
      refreshQueued = false;
      if (conversationVisible() && (immediate || !live || failures)) {
        const backoff = Math.min(15 * 60000, 5 * 60000 * 2 ** Math.min(failures, 2));
        timer = setTimeout(refresh, immediate ? 0 : backoff);
      }
    }
  }
  function choose(child) {
    if (child) setListScope(child === ALL_KIDS || child === FAMILY || groupId(child) ? 'groups' : 'children');
    showConversation(Boolean(child));
    if (mobile.matches && child) back.focus();
    if (selected === child) { void refresh(); return; }
    voice.cancel(); threadRows.clear(); familyThreadRows.clear(); rendered = null;
    if (selected) drafts.set(selected, el('messages-reply-input').value);
    selected = child; generation++; page = null; older = []; cursor = undefined;
    if (child === ALL_KIDS && !chosenInitialized && !pending.has(ALL_KIDS)) { chosenKids = new Set(recipients().map(student => student.id)); chosenInitialized = true; }
    reconnect.hidden = true; section.dataset.messageLoad = 'loading'; publishConversationView();
    window.cloudFileTools.close(); el('messages-attachment').value = '';
    el('messages-reply-input').value = drafts.get(child) || '';
    const group = directory.groups.find(item => item.id === groupId(child));
    const name = child === ALL_KIDS ? 'New group message' : child === FAMILY ? 'Family conversation' : group ? 'Group conversation' : students.find(student => student.id === child)?.name || 'Conversation';
    el('messages-thread-header').textContent = name; threadAvatar.textContent = child === ALL_KIDS || child === FAMILY || group ? 'All' : child ? initials(name) : ''; threadAvatar.hidden = !child;
    render(); renderStudents(); note(child === ALL_KIDS ? 'Choose recipients and send a group message.' : 'Loading conversation…'); void refresh();
  }
  function renderFamily() {
    const family = selected === FAMILY, newGroup = selected === ALL_KIDS;
    const currentGroup = page?.group || directory.groups.find(item => item.id === groupId(selected));
    const batch = pending.get(selected) || (family ? broadcastResult : null);
    const people = batch?.recipients || (currentGroup ? currentGroup.members : recipients().filter(student => chosenKids.has(student.id)).map(student => ({ studentId: student.id, name: student.name })));
    const total = people.length;
    const thread = el('messages-thread-content');
    const atBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 40;
    if ((family ? familyPanel : groupPanel).parentElement !== thread) thread.replaceChildren(family ? familyPanel : groupPanel, familyRows);
    familyToggle.checked = Boolean(page?.childrenCanPost);
    familyToggle.disabled = !page || !directory.peerEnabled;
    familyDescription.textContent = directory.peerEnabled ? 'Everyone can read this thread. Turn on replies below if you want children to post here.' :
      'Everyone can read this thread. Turn on sibling messaging from the conversation list before allowing replies.';
    const progress = family ? familyProgress : groupStatus;
    progress.replaceChildren();
    if (!family) {
      groupTitle.textContent = newGroup ? 'Who should receive this?' : currentGroup?.kind === 'siblings' ? currentGroup.members.length > 2 ? 'Sibling group' : 'Sibling chat' : 'Group conversation';
      groupDescription.textContent = newGroup ? `${total} selected · Tap a name to include or remove them. Children can reply when sibling messaging is on.` :
        currentGroup?.duplicateOf ? 'This earlier chat is archived. Its messages are kept here; continue in the existing chat.' : currentGroup?.closedAt ? 'This chat is archived. Reopen it to send messages again.' :
        directory.peerEnabled ? 'Everyone in this chat can read and reply.' : 'Only parents can post while sibling messaging is off.';
      groupPeople.replaceChildren(...recipients().filter(student => newGroup || currentGroup?.members.some(member => member.studentId === student.id)).map(student => {
        const selectedKid = newGroup ? chosenKids.has(student.id) : true;
        const chip = textNode('button', student.name, 'cloud-group-chip'); chip.type = 'button';
        chip.setAttribute('aria-pressed', String(selectedKid)); chip.disabled = !newGroup || Boolean(batch) || sending;
        chip.addEventListener('click', () => { selectedKid ? chosenKids.delete(student.id) : chosenKids.add(student.id); chosenInitialized = true; render(); });
        return chip;
      }));
      groupClose.hidden = newGroup || Boolean(currentGroup?.closedAt);
      groupReopen.hidden = newGroup || !currentGroup?.closedAt;
      groupReopen.textContent = currentGroup?.duplicateOf ? 'Open existing chat' : 'Reopen chat';
      if (newGroup) {
        const match = directory.groups.find(group => !group.duplicateOf && group.members.length === chosenKids.size && group.members.every(member => chosenKids.has(member.studentId)));
        if (match) {
          progress.append(textNode('span', match.closedAt ? 'This chat is archived. Open it and choose Reopen chat before sending.' : 'You already have a chat with these children. Your message will go there.'));
          const open = textNode('button', 'Open existing chat', 'btn btn-secondary'); open.type = 'button';
          open.addEventListener('click', () => { directory.showArchived(Boolean(match.closedAt)); choose(groupKey(match.id)); }); progress.append(open);
        }
      }
    }
    if (batch) progress.append(textNode('span', sending ? 'Sending to everyone…' : 'This message is ready to retry. No partial post was published.'));
    const unique = conversationMessages();
    const mediaKeys = new Map();
    function mediaKey(studentId) {
      if (!mediaKeys.has(studentId)) mediaKeys.set(studentId, mediaActions.fingerprint(studentId));
      return mediaKeys.get(studentId);
    }
    familyEmpty.textContent = family ? 'No family messages yet. Send the first one below.' : 'No group messages yet. Send the first one below.';
    familyEmpty.hidden = unique.length > 0 || newGroup;
    if (familyEmpty.parentElement !== familyRows) familyRows.append(familyEmpty);
    familyThreadRows.update(unique, {
      fingerprint: message => JSON.stringify([selected, message.sender, message.authorStudentId, message.senderName, message.body, message.attachment, mediaKey(message.authorStudentId)]),
      refresh: (row, message) => row.messageReactions.update(message.reactions),
      create: message => {
        const row = textNode('article', '', `cloud-message ${message.sender === 'parent' ? 'parent' : 'child'}`);
        row.append(textNode('strong', message.senderName || 'Mom & Dad'), textNode('p', message.body));
        const attachment = message.attachment ? window.cloudFileTools.attachment(message.attachment, () => request('read-file', { id: message.attachment.id })) : null;
        if (attachment) row.append(attachment);
        row.append(textNode('small', new Date(message.createdAt).toLocaleString()));
        const conversation = selected;
        const unlock = mediaActions.attach({ message, studentId: message.authorStudentId, canAct: () => selected === conversation && conversationVisible() });
        if (unlock) row.append(unlock.node);
        const reactions = createMessageReactions({ messageElement: row, onReact: async emoji => {
          if (selected !== conversation || !conversationVisible()) throw new Error('Reopen this conversation before reacting.');
          const result = await request('react-message', { shared: true, groupId: groupId(conversation), messageId: message.id, emoji });
          if (selected !== conversation || result.id !== message.id || !result.saved || !Array.isArray(result.reactions)) throw new Error('The reaction could not be confirmed.');
          return updateReactions(message.id, result.reactions);
        } });
        row.messageReactions = reactions; row.append(reactions.node);
        return { node: row, dispose: () => { reactions.dispose(); attachment?.dispose?.(); unlock?.dispose(); } };
      }
    });
    if (atBottom) thread.scrollTop = thread.scrollHeight;
  }
  function restoreComposerFocus(recipient, wasComposing) {
    const input = el('messages-reply-input');
    if (!wasComposing || selected !== recipient || !active || document.hidden || input.disabled) return;
    if (![document.body, document.documentElement, input, el('messages-reply-btn')].includes(document.activeElement)) return;
    try { input.focus({ preventScroll: true }); } catch { input.focus(); }
  }
  async function sendShared(wasComposing) {
    const target = selected, family = target === FAMILY, newGroup = target === ALL_KIDS;
    const file = localFiles.get(target) || el('messages-attachment').files[0];
    const body = el('messages-reply-input').value.trim() || (voices.has(target) ? `Voice message · ${voices.get(target).seconds}s` : '');
    if (!pending.has(target) && (!body && !file || newGroup && !chosenKids.size)) return;
    sending = true; controls(); note('Preparing message…');
    let batch = pending.get(target);
    try {
      if (!batch) {
        // Freeze names, recipients, contents and per-child retry IDs before the first write.
        const members = family ? recipients().map(student => ({ studentId: student.id, name: student.name }))
          : newGroup ? recipients().filter(student => chosenKids.has(student.id)).map(student => ({ studentId: student.id, name: student.name }))
          : directory.groups.find(group => group.id === groupId(target))?.members || [];
        batch = createSharedMessage(members, body, family ? null : newGroup ? groupDraftId || crypto.randomUUID() : groupId(target));
        if (newGroup) groupDraftId = batch.groupId;
        if (file) batch.attachment = await window.cloudFileTools.encode(file, 'message');
        pending.set(target, batch); drafts.set(target, body); if (family) broadcastResult = batch;
      }
      if (newGroup && !batch.created) {
        const group = await createRecipientGroup(batch, request);
        directory.prependGroup(group); renderStudents();
        if (group.closedAt) throw new Error('This chat is archived. Reopen it from Archived before sending.');
        batch.groupId = group.id; batch.created = true;
      }
      if (selected === target) render();
      await deliverSharedMessage(batch, request);
      {
        pending.delete(target); drafts.delete(target); attachments.delete(target); localFiles.delete(target); voices.delete(target);
        if (family) broadcastResult = null;
        if (selected === target) { voice.cancel(); el('messages-reply-input').value = ''; el('messages-attachment').value = ''; }
        if (newGroup) { groupDraftId = null; chosenKids = new Set(recipients().map(student => student.id)); chosenInitialized = true; }
      }
      if (selected === target) {
        note('Message saved for this conversation.');
        if (newGroup && !pending.has(target)) choose(groupKey(batch.groupId)); else void refresh();
      }
    } catch (failure) {
      if (selected === target) note(`${failure.message} Your draft is retained.`);
    } finally { sending = false; if (selected === target) render(); else controls(); if (!pending.has(target)) restoreComposerFocus(target, wasComposing); }
  }
  el('messages-reply-box').addEventListener('submit', async event => {
    event.preventDefault(); if (!selected || sending || recordingBusy()) return;
    const composer = el('messages-reply-input');
    const wasComposing = [composer, el('messages-reply-btn')].includes(document.activeElement);
    if (selected === ALL_KIDS || selected === FAMILY || groupId(selected)) { await sendShared(wasComposing); return; }
    const child = selected;
    const file = localFiles.get(child) || el('messages-attachment').files[0];
    const body = el('messages-reply-input').value.trim() || (voices.has(child) ? `Voice message · ${voices.get(child).seconds}s` : ''); if (!body && !attachments.has(child) && !file) return;
    const message = pending.get(child) || { id: crypto.randomUUID(), body };
    pending.set(child, message); drafts.set(child, message.body); sending = true; controls(); note('Sending…');
    try {
      let attachment = attachments.get(child);
      if (!attachment && file) { attachment = await window.cloudFileTools.encode(file, 'message'); attachments.set(child, attachment); }
      if (attachment && !message.fileId) {
        const saved = await request('upload-file', { ...attachment, studentId: child });
        if (saved.file?.id !== attachment.id || !saved.saved) throw new Error('The attachment receipt did not match. Retry the same message.');
        message.fileId = attachment.id;
      }
      const receipt = await request('send-message', { studentId: child, ...message });
      if (receipt.id !== message.id || receipt.studentId !== child || receipt.saved !== true) throw new Error('The message receipt did not match.');
      pending.delete(child); drafts.delete(child); attachments.delete(child); localFiles.delete(child); voices.delete(child);
      if (selected === child) { voice.cancel(); el('messages-reply-input').value = ''; el('messages-attachment').value = ''; note('Message sent.'); }
      void refresh();
    } catch (failure) {
      if ([400, 413, 415].includes(failure.status)) {
        pending.delete(child);
        if (selected === child) note(`${failure.message} Nothing was sent. Your draft is retained so you can edit it.`);
      } else if (selected === child) note(`${failure.message} Draft retained. Retry sends the same message without duplicating it; keep this page open until confirmed.`);
    } finally { sending = false; controls(); if (!pending.has(child)) restoreComposerFocus(child, wasComposing); }
  });
  el('messages-older').addEventListener('click', () => {
    const before = cursor === undefined ? page?.nextBefore : cursor;
    if (before) void loadConversation(before);
  });
  function pauseMedia() { if (recordingBusy()) voice.cancel(); el('messages-voice-audio').pause(); threadRows.pause(); familyThreadRows.pause(); }
  document.addEventListener('bodeeguard-parent-activity', () => { publishConversationView(); clearTimeout(timer); if (conversationVisible()) void refresh(); });
  document.addEventListener('visibilitychange', () => { publishConversationView(); clearTimeout(timer); if (!document.hidden) { if (active) void loadGroups(); void refresh(); } else pauseMedia(); });
  window.addEventListener('focus', () => { if (error && !loading) void refresh(); });
  window.addEventListener('online', () => { if (error && !loading) void refresh(); });
  window.addEventListener('beforeunload', event => { if ([...pending.keys()].some(key => key === ALL_KIDS || key === FAMILY || groupId(key))) { event.preventDefault(); event.returnValue = ''; } });
  window.addEventListener('pagehide', () => { window.parent.postMessage({type:'bodeeguard-conversation-view',studentId:null},location.origin); clearTimeout(timer); voice.cancel(); threadRows.clear(); familyThreadRows.clear(); rendered = null; releasePreview(); });
  return {
    restoreThread(open) {
      if (!active || open === (section.dataset.messageView === 'thread')) return;
      if (open && selected) choose(selected);
      else returnToList();
    },
    setUnread(items){unread=new Map(items.map(item=>[item.studentId,item.count]));for(const item of items)rememberChildMessage(item.studentId,item.sequence);renderStudents();},
    openStudent(id, { focusReply = false } = {}) {
      if (!students.some(student => student.id === id)) return;
      choose(id);
      // Only an explicit notification open requests typing focus. Keep the
      // phone's conversation heading and existing unsent drafts intact.
      const input = el('messages-reply-input');
      if (focusReply && !mobile.matches && active && !document.hidden && !input.disabled) input.focus({ preventScroll: true });
    },
    setLive(value) { if (live === Boolean(value)) return; live = Boolean(value); publishConversationView(); clearTimeout(timer); if (active) return refresh(); },
    notify(studentId) { if ((studentId === selected || selected === FAMILY || groupId(selected)) && active) return refresh(); },
    update(value) { students = value || []; const ids = new Set(recipients().map(student => student.id)); for(const id of recentChildMessages.keys())if(!ids.has(id))recentChildMessages.delete(id); for(const student of recipients())rememberChildMessage(student.id,student.last_child_message_sequence); if (!chosenInitialized) { chosenKids = new Set(ids); chosenInitialized = true; } renderStudents(); if (selected === ALL_KIDS) { if (!recipients().length && !pending.has(ALL_KIDS)) choose(null); else render(); } else if (selected && selected !== FAMILY && !groupId(selected) && !students.some(student => student.id === selected)) choose(null); else if (selected) render(); },
    setActive(value) { active = value; document.body.classList.toggle('cloud-messages-active', active); showConversation(section.dataset.messageView === 'thread'); clearTimeout(timer); if (active) { void loadGroups(); return refresh(); } else { if (settingsDialog.open) settingsDialog.close(); pauseMedia(); } }
  };
}
