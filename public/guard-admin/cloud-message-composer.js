import { ALL_KIDS, FAMILY, groupId, groupKey, el, textNode } from './cloud-message-directory.js';
import { createSharedMessage, createRecipientGroup, deliverSharedMessage, deliverPrivateMessage, confirmsPost } from './cloud-message-delivery.js';

// An upload prepares private files. Only the final post can deliver a message.
// Keep one attempt per conversation until an exact receipt, a matching history row,
// or an explicit edit. A late upload must never send a removed attachment.
export function mountMessageComposer({
  pending, drafts, localFiles, voices, voice, recordingBusy, directory, recipients,
  getSelected, getChosen, resetChosen, request, choose, conversationVisible, render, refresh, controls, note, restoreComposerFocus,
}) {
  const form = el('messages-reply-box');
  const input = el('messages-reply-input');
  const send = el('messages-reply-btn');
  const actions = textNode('div', '', 'cloud-chat-reconnect');
  actions.id = 'messages-delivery-controls';
  const retry = textNode('button', 'Retry', 'btn btn-primary');
  const edit = textNode('button', 'Edit draft', 'btn btn-secondary');
  retry.type = edit.type = 'button';
  actions.hidden = true;
  actions.append(retry, edit);
  form.before(actions);
  retry.addEventListener('click', () => { if (!send.disabled) form.requestSubmit(send); });
  edit.addEventListener('click', () => {
    const current = pending.get(getSelected());
    if (!current || current.busy) return;
    pending.delete(getSelected());
    render();
    note(current.uncertain ? 'The earlier message may still arrive. Check the chat before sending a new copy.' : 'You can change your draft.');
    input.focus();
  });

  function update(closed) {
    const current = pending.get(getSelected());
    actions.hidden = closed || !current?.error || current.busy;
    retry.disabled = send.disabled;
    send.title = send.getAttribute('aria-label');
    if (current?.busy) note(current.progress);
    else if (current?.error) note(current.error);
  }

  function complete(target, draft) {
    if (pending.get(target) !== draft) return;
    pending.delete(target);
    drafts.delete(target);
    localFiles.delete(target);
    voices.delete(target);
    if (target === ALL_KIDS) resetChosen();
    if (target !== getSelected()) return;
    if (draft.recipients) directory.showArchived(false);
    input.value = '';
    el('messages-attachment').value = '';
    voice.cancel();
    note('Message sent.');
  }

  function reconcile(target, messages) {
    const draft = pending.get(target);
    if (!draft?.posted || !messages.some(row => confirmsPost(draft, row))) return false;
    complete(target, draft);
    return true;
  }

  function prepare(target) {
    const file = localFiles.get(target);
    const body = input.value.trim() || (voices.has(target) ? 'Voice message · ' + voices.get(target).seconds + 's' : '');
    if (!body && !file) { note('Type a message or attach a file.'); return; }
    const newGroup = target === ALL_KIDS;
    const group = groupId(target);
    let draft;
    if (group || newGroup || target === FAMILY) {
      const members = group ? directory.groups.find(item => item.id === group)?.members || [] :
        recipients().filter(student => !newGroup || getChosen().has(student.id))
          .map(student => ({ studentId: student.id, name: student.name }));
      draft = createSharedMessage(members, body, newGroup ? crypto.randomUUID() : group);
    } else draft = { id: crypto.randomUUID(), body };
    draft.file = file;
    // Do not copy the automatically generated voice label into the text field.
    drafts.set(target, input.value);
    pending.set(target, draft);
    return draft;
  }

  // A new group draft is keyed by the recipient picker until its first post succeeds.
  async function checkDelivery(target, draft) {
    if (target !== ALL_KIDS) {
      if (target === getSelected()) void refresh();
      return;
    }
    try {
      const result = await request('list-group-messages', { groupId: draft.groupId });
      if (pending.get(target) === draft && result.group?.id === draft.groupId &&
          reconcile(target, result.messages || []) && target === getSelected() && conversationVisible()) {
        choose(groupKey(draft.groupId));
      }
    } catch { /* Keep the original attempt available for an explicit retry. */ }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const target = getSelected();
    if (!target || form.hidden || send.disabled || recordingBusy() || pending.get(target)?.busy) return;
    const wasComposing = [input, send, retry].includes(document.activeElement);
    let draft;
    try { draft = pending.get(target) || prepare(target); }
    catch (failure) { note(failure.message); return; }
    if (!draft) return;
    draft.busy = true;
    draft.posted = Boolean(draft.uncertain);
    draft.error = '';
    draft.progress = draft.file ? 'Preparing attachment…' : 'Sending…';
    const current = () => pending.get(target) === draft;
    const show = () => { if (current() && getSelected() === target) render(); };
    const transmit = async (action, payload) => {
      if (!current()) throw new Error('Draft changed.');
      const previous = draft.progress;
      if (action === 'send-message' || action === 'send-shared-message') {
        draft.posted = true;
        draft.progress = 'Sending message…';
      } else if (action === 'upload-file') draft.progress = 'Uploading attachment…';
      if (getSelected() === target && previous !== draft.progress) controls();
      return request(action, payload);
    };
    try {
      show();
      if (draft.file && !draft.attachment) draft.attachment = await window.cloudFileTools.encode(draft.file, 'message');
      if (!current()) return;
      if (target === ALL_KIDS && !draft.created) {
        const group = await createRecipientGroup(draft, transmit);
        if (!current()) return;
        directory.prependGroup(group);
        directory.renderStudents();
        if (group.closedAt) throw new Error('This chat is archived. Reopen it from Archived before sending.');
        draft.groupId = group.id;
        draft.created = true;
      }
      if (draft.recipients) await deliverSharedMessage(draft, transmit);
      else await deliverPrivateMessage(draft, target, transmit);
      if (!current()) return;
      complete(target, draft);
      if (getSelected() === target) {
        if (target === ALL_KIDS && conversationVisible()) choose(groupKey(draft.groupId));
        else { render(); void refresh(); }
        restoreComposerFocus(target, wasComposing);
      }
    } catch (failure) {
      if (!current()) return;
      draft.busy = false;
      const rejected = [400, 401, 403, 404, 409, 413, 415, 422, 429].includes(failure.status);
      draft.uncertain ||= draft.posted && !rejected;
      const reason = failure.name === 'TimeoutError' ? 'The connection timed out.' :
        failure.name === 'TypeError' ? 'Check your connection.' : failure.message;
      draft.error = draft.uncertain
        ? 'Send not confirmed. Your draft is retained. Use Retry to avoid a duplicate. ' + reason
        : 'Not sent. ' + reason + ' Your draft is retained.';
      show();
      if (draft.uncertain) void checkDelivery(target, draft);
    }
  });
  return { update, reconcile };
}
