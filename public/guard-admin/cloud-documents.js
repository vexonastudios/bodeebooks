import { wordParagraphs } from './cloud-word-import.js';
import { previewDocument, closeDocumentPreview } from './cloud-document-preview.js?v=20261214-sent1';

export const documentNode = (tag, className = '', text = '') => {
  const node = document.createElement(tag); node.className = className; node.textContent = text; return node;
};
export function documentButton(label, icon, action, className = 'btn btn-secondary') {
  const button = documentNode('button', className); button.type = 'button';
  const glyph = documentNode('i'); glyph.dataset.lucide = icon; glyph.setAttribute('aria-hidden', 'true');
  button.append(glyph, document.createTextNode(label)); button.addEventListener('click', action); return button;
}
export function setupCloudDocuments({ request, gradePaper, getStudents, navigate }) {
  const root = document.getElementById('tab-documents');
  let active = false, loading = null, files = [], loaded = false, lastLoaded = 0, refreshAgain = false;
  const reviewing = new Map(), reviewErrors = new Map();
  let reviewRevision = 0, editablePreview = null;
  const header = documentNode('div', 'tab-header');
  const heading = documentNode('h2', '', 'Documents');
  const refresh = documentButton('Refresh', 'refresh-cw', () => void load(true));
  const sendDocument = documentButton('Send to child', 'send', openSend, 'btn btn-primary');
  sendDocument.setAttribute('aria-controls', 'send-document');
  sendDocument.setAttribute('aria-expanded', 'false');
  const headerActions = documentNode('div', 'cloud-document-actions'); headerActions.append(sendDocument, refresh);
  header.append(heading, headerActions);
  const intro = documentNode('p', 'cloud-note', 'Review writing and papers your children submit.');
  sendDocument.hidden = true;
  const filters = documentNode('div', 'cloud-document-filters');
  const children = documentNode('select', 'admin-input'); children.setAttribute('aria-label', 'Child');
  const state = documentNode('select', 'admin-input'); state.setAttribute('aria-label', 'Review status');
  for (const [value, text] of [['', 'All documents'], ['pending', 'Awaiting review'], ['reviewed', 'Completed'], ['graded', 'Graded'], ['sent', 'Sent to children']]) {
    const option = documentNode('option', '', text); option.value = value; state.append(option);
  }
  const search = documentNode('input', 'admin-input'); search.type = 'search'; search.placeholder = 'Find a document'; search.setAttribute('aria-label', 'Find a document');
  filters.append(children, state, search);
  const status = documentNode('p', 'cloud-note'); status.setAttribute('role', 'status');
  const list = documentNode('div', 'cloud-document-list');
  const reviewStatus = documentNode('p', 'cloud-note cloud-document-review-status'); reviewStatus.setAttribute('role', 'status'); reviewStatus.tabIndex = -1; reviewStatus.hidden = true;
  root.replaceChildren(header, intro, filters, status, reviewStatus, list);
  const sendPanel = documentNode('form', 'cloud-document-send');
  sendPanel.id = 'send-document';
  sendPanel.hidden = true;
  const papersSend = documentButton('Send to child', 'send', () => {
    navigate('documents');
    openSend();
  }, 'btn btn-secondary cloud-document-paper-send');
  papersSend.hidden = true;
  const sentFilter = state.querySelector('option[value="sent"]');
  sentFilter.hidden = true;
  document.getElementById('cloud-paper-add')?.before(papersSend);
  const sendHeading = documentNode('h3', '', 'Send a document to your child');
  const recipient = documentNode('select', 'admin-input'); recipient.required = true;
  function field(label, control) {
    const node = documentNode('label', 'cloud-document-send-field', label); node.append(control); return node;
  }
  const choices = documentNode('div', 'cloud-document-modes');
  choices.setAttribute('role','group'); choices.setAttribute('aria-label','Add document');
  const write = documentButton('Write or paste', 'file-pen-line', () => setMode(false));
  const upload = documentButton('Upload a file', 'upload', () => setMode(true));
  choices.append(write, upload);
  const picker = documentNode('input', 'admin-input'); picker.type = 'file'; picker.accept = '.docx,.txt,.pdf,.png,.jpg,.jpeg,.webp';
  const fileField = field('File · Word (.docx), text, PDF or photo', picker);
  const title = documentNode('input', 'admin-input'); title.maxLength = 120;
  const body = documentNode('textarea', 'admin-input'); body.rows = 10; body.maxLength = 100000;
  const textFields = documentNode('div', 'cloud-document-send-text'); textFields.hidden = false; fileField.hidden = true;
  title.placeholder = 'My story';
  body.placeholder = 'Paste the writing here or start a new draft…';
  textFields.append(field('Document title', title), field('Document text', body));
  const help = documentNode('p', 'cloud-note');
  const sendStatus = documentNode('div', 'cloud-document-send-status');
  sendStatus.setAttribute('role','status');
  sendStatus.setAttribute('aria-atomic','true');
  function clearSendStatus() {
    sendStatus.classList.remove('is-sent');
    sendStatus.replaceChildren();
  }
  sendPanel.addEventListener('input', clearSendStatus);
  function showSent(name, fileName, editable) {
    const check = documentNode('span', 'cloud-document-sent-check', '✓');
    check.setAttribute('aria-hidden','true');
    const copy = documentNode('div');
    const location = editable ? 'Writing → Documents from parent' : 'My Papers → Check papers';
    copy.append(documentNode('strong', '', 'Sent to ' + name),
      documentNode('span', '', 'Open “' + fileName + '” in ' + location + '.'));
    sendStatus.classList.add('is-sent');
    sendStatus.replaceChildren(check, copy);
    if (active && !sendPanel.hidden) sendStatus.scrollIntoView({block:'nearest'});
  }
  const submit = documentButton('Send document', 'send', () => {} ,'btn btn-primary'); submit.type = 'submit';
  const cancel = documentButton('Cancel', 'x', () => {
    if (sending || (delivery && !confirm('The document may already have arrived. Stop retrying and check your sent documents?'))) return;
    delivery = null;
    sendPanel.reset(); setMode(false); sendingControls();
    sendPanel.hidden = true; sendDocument.setAttribute('aria-expanded','false'); sendDocument.focus();
  });
  const sendActions = documentNode('div', 'cloud-document-actions'); sendActions.append(submit,cancel);
  sendPanel.append(sendHeading,field('Child',recipient),choices,fileField,textFields,help,sendStatus,sendActions);
  intro.after(sendPanel);
  let delivery = null, sending = false;
  const inputs = [recipient,write,upload,picker,title,body];
  function sendingControls() {
    for (const input of inputs) input.disabled = sending || !!delivery;
    submit.disabled = cancel.disabled = sending;
    submit.textContent = sending ? 'Sending…' : delivery ? 'Retry sending this document' : 'Send document';
  }
  function sendChildren() {
    const selected = recipient.value;
    const placeholder = documentNode('option', '', 'Choose a child'); placeholder.value = '';
    recipient.replaceChildren(placeholder,...getStudents().filter(child => !child.archived_at).map(child => {
      const option = documentNode('option', '', child.name); option.value = child.id; return option;
    }));
    if ([...recipient.options].some(option => option.value === selected)) recipient.value = selected;
  }
  function openSend() {
    if (sendDocument.hidden) return;
    if (sendPanel.hidden) {
      sendChildren();
      if (children.value) recipient.value = children.value;
      sendPanel.hidden = false;
      sendDocument.setAttribute('aria-expanded','true');
    }
    sendPanel.scrollIntoView({block:'start'});
    if (!sending) (delivery ? submit : recipient).focus({preventScroll:true});
  }
  function setMode(fromFile) {
    write.setAttribute('aria-pressed', String(!fromFile));
    upload.setAttribute('aria-pressed', String(fromFile));
    textFields.hidden = fromFile; fileField.hidden = !fromFile;
    picker.required = fromFile; title.required = body.required = !fromFile;
    clearSendStatus();
    help.textContent = fromFile
      ? 'Word (.docx) and .txt files open as editable text in Writing. PDFs and photos up to 2 MB open in My Papers for viewing.'
      : 'Your child will see the title when they open Writing. Their edits save on their computer.';
  }
  setMode(false);
  sendPanel.addEventListener('submit', async event => {
    event.preventDefault(); if (sending) return;
    clearSendStatus();
    sending = true; sendingControls();
    try {
      if (!delivery) {
        if (!getStudents().some(child => child.id === recipient.value && !child.archived_at)) throw Error('Choose an active child.');
        if (fileField.hidden) {
          if (!title.value.trim() || !body.value.trim()) throw Error('Enter a title and document text.');
          delivery = {id:crypto.randomUUID(),studentId:recipient.value,purpose:'paper',title:title.value.trim(),text:body.value};
        } else {
          const file = picker.files[0];
          if (!file) throw Error('Choose a file.');
          if (/\.(txt|docx)$/i.test(file.name)) {
            if (file.size > 12 * 1024 * 1024) throw Error('Choose a document under 12 MB.');
            const text = /\.docx$/i.test(file.name) ? await wordParagraphs(file) : await file.text();
            if (!text.trim() || text.length > 100000) throw Error('Choose a document with 1 to 100,000 characters.');
            delivery = {id:crypto.randomUUID(),studentId:recipient.value,purpose:'paper',title:file.name.replace(/\.(txt|docx)$/i,'').trim().slice(0,120) || 'Document',text};
          } else {
            if (!/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) throw Error('Choose a Word (.docx), text, PDF or photo file.');
            delivery = {...await window.cloudFileTools.encode(file,'paper'),studentId:recipient.value};
          }
        }
      }
      sendingControls(); sendStatus.textContent = 'Sending document…';
      const receipt = await request('upload-file',delivery);
      if (!receipt.saved || receipt.file?.id !== delivery.id || receipt.file.studentId !== delivery.studentId || receipt.file.source !== 'parent' ||
          receipt.file.purpose !== 'paper' || !receipt.file.ready || (delivery.text !== undefined && receipt.file.mime !== 'application/vnd.bodeeguard.writing+json'))
        throw Error('Delivery could not be confirmed.');
      const name = getStudents().find(child => child.id === delivery.studentId)?.name || 'your child';
      const editable = delivery.text !== undefined;
      delivery = null;
      if (fileField.hidden) title.value = body.value = '';
      else picker.value = '';
      state.value = 'sent'; children.value = recipient.value; search.value = '';
      // Reuse the confirmed metadata without fetching the list again.
      reviewRevision++;
      files = [receipt.file, ...files.filter(item => item.id !== receipt.file.id)];
      render();
      showSent(name, receipt.file.name, editable);
    } catch (error) { sendStatus.textContent = error.message + (delivery ? ' Keep this page open and retry the same document.' : ''); }
    finally { sending = false; sendingControls(); }
  });
  function update() {
    if (!sendPanel.hidden && !delivery && !sending) sendChildren();
    const selected = children.value;
    const all = documentNode('option', '', 'All children'); all.value = '';
    children.replaceChildren(all, ...getStudents().map(student => {
      const option = documentNode('option', '', student.name + (student.archived_at ? ' (archived)' : '')); option.value = student.id; return option;
    }));
    if ([...children.options].some(option => option.value === selected)) children.value = selected;
    if (loaded) render(); else if (getStudents().length) void load();
  }
  const canGrade = file => file.source === 'child' && !file.gradeId && getStudents().some(child => child.id === file.studentId && !child.archived_at);
  function grade(file) { closeDocumentPreview(); gradePaper(file, () => load(true)); }
  function open(file, print = false) {
    if (file.mime === 'application/vnd.bodeeguard.writing+json') {
      editablePreview?.close();
      const dialog = documentNode('dialog','cloud-document-dialog'); editablePreview = dialog;
      const text = documentNode('pre','cloud-document-text-preview','Loading…');
      dialog.append(documentNode('h3','',file.name),text,documentButton('Close','x',()=>dialog.close()));
      dialog.addEventListener('close',()=>{dialog.remove();if(editablePreview===dialog)editablePreview=null;},{once:true}); root.append(dialog); dialog.showModal();
      request('read-file',{id:file.id}).then(result=>{
        const bytes = Uint8Array.from(atob(result.data),c=>c.charCodeAt(0));
        text.textContent = JSON.parse(new TextDecoder().decode(bytes)).text;
      }).catch(error=>{text.textContent=error.message;});
      return;
    }
    void previewDocument({ file, read: () => request('read-file', { id: file.id }), print,
      childName: getStudents().find(child => child.id === file.studentId)?.name || 'Child',
      review: saveReview, grade: canGrade(file) ? grade : null });
  }
  function saveReview(file) {
    if (reviewing.has(file.id)) return reviewing.get(file.id);
    const complete = !file.reviewedAt;
    reviewErrors.delete(file.id); reviewStatus.hidden = true; reviewRevision++;
    const pending = Promise.resolve().then(async () => {
      const result = await request('review-file', { id: file.id, rotation: file.rotation || 0, reviewed: complete, gradeId: file.gradeId });
      if (result.file?.id !== file.id || result.file.studentId !== file.studentId || result.file.purpose !== 'paper' || !result.file.ready || Boolean(result.file.reviewedAt) !== complete) throw Error('Completion could not be confirmed. Please try again.');
      files = files.map(item => item.id === file.id ? result.file : item); reviewRevision++;
      reviewStatus.textContent = complete ? file.name + ' marked complete. It is saved under Completed.' : file.name + ' returned to Awaiting review.';
      reviewStatus.hidden = false; return result.file;
    }).catch(error => { reviewErrors.set(file.id, error.message || 'Completion could not be saved. Try again.'); throw error; })
      .finally(() => { reviewing.delete(file.id); render(); });
    reviewing.set(file.id, pending); render(); return pending;
  }
  async function changeReview(file) {
    try { await saveReview(file); } catch { /* The affected card retains its error and a retry button. */ }
  }
  const reminders = ['overview', 'grades'].map(tab => {
    const reminder = documentNode('aside', 'cloud-document-attention'); reminder.hidden = true;
    reminder.setAttribute('aria-label', 'Documents awaiting your review');
    const copy = documentNode('div'), title = documentNode('strong'), detail = documentNode('span', '', 'Open a submission to proofread, print or grade it.');
    copy.append(title, detail);
    reminder.append(copy, documentButton('Review documents', 'file-check', () => { state.value = 'pending'; children.value = ''; search.value = ''; navigate('documents'); render(); }));
    document.querySelector('#tab-' + tab + ' .tab-header')?.after(reminder);
    return { reminder, title };
  });
  function attention() {
    const total = files.filter(file => file.source === 'child' && file.ready && !file.reviewedAt && !file.gradeId).length;
    for (const {reminder, title} of reminders) { reminder.hidden = !total; title.textContent = total + (total === 1 ? ' document needs your review' : ' documents need your review'); }
    for (const nav of document.querySelectorAll('[data-tab="documents"],[data-mobile-tab="grades"]')) {
      let badge = nav.querySelector('.cloud-document-count');
      if (!badge) { badge = documentNode('span', 'cloud-unread-badge cloud-document-count'); badge.setAttribute('aria-hidden', 'true'); nav.append(badge); }
      badge.hidden = !total; badge.textContent = total > 99 ? '99+' : String(total);
      nav.setAttribute('aria-label', (nav.dataset.mobileTab ? 'Papers' : 'Documents') + (total ? ', ' + total + ' awaiting review' : ''));
    }
  }
  function render() {
    attention();
    if (!active) return; // Keep hidden document cards out of live dashboard refreshes.
    const focusedReview = list.contains(document.activeElement) ? document.activeElement.closest('[data-document-review]')?.dataset.documentReview : null;
    const matches = files.filter(file => (!children.value || file.studentId === children.value) &&
      (!search.value || file.name.toLocaleLowerCase().includes(search.value.toLocaleLowerCase())) &&
      (!state.value || (state.value === 'sent' ? file.source === 'parent' : file.source === 'child' && (state.value === 'pending' ? !file.reviewedAt && !file.gradeId : state.value === 'graded' ? !!file.gradeId : !!file.reviewedAt))));
    status.textContent = `${matches.length} ${matches.length === 1 ? 'document' : 'documents'} · ${files.filter(file => file.source === 'child' && file.ready && !file.reviewedAt && !file.gradeId).length} awaiting review`;
    list.replaceChildren(...matches.map(file => {
      const row = documentNode('article', 'cloud-document-card'); row.dataset.documentId = file.id;
      const title = documentNode('h3', '', file.name);
      const meta = documentNode('p', 'cloud-note', `${getStudents().find(child => child.id === file.studentId)?.name || 'Child'} · ${new Date(file.createdAt).toLocaleDateString()} · ${file.mime === 'application/vnd.bodeeguard.writing+json' ? 'Editable document' : file.mime === 'application/pdf' ? 'PDF' : 'Image'}`);
      const badge = documentNode('span', 'cloud-document-badge', !file.ready ? 'Upload pending' : file.source === 'parent' ? 'Sent to child' : file.gradeId ? 'Graded' : file.reviewedAt ? 'Completed' : 'Awaiting review');
      badge.dataset.state = file.gradeId || file.reviewedAt ? 'reviewed' : 'pending';
      const details = documentNode('div', 'cloud-document-details'); details.append(title, meta, badge);
      const actions = documentNode('div', 'cloud-document-actions');
      const busy = reviewing.has(file.id);
      if (file.ready) {
        actions.append(documentButton('Open', 'file-text', () => open(file), 'btn btn-primary'));
        if (file.mime !== 'application/vnd.bodeeguard.writing+json') actions.append(documentButton('Print', 'printer', () => open(file, true)));
        if (file.source === 'child' && !file.gradeId) {
          const complete = documentButton(busy ? file.reviewedAt ? 'Reopening…' : 'Completing…' : file.reviewedAt ? 'Reopen review' : 'Mark complete', file.reviewedAt ? 'rotate-ccw' : 'check-check', () => void changeReview(file));
          complete.dataset.documentReview = file.id; complete.setAttribute('aria-label', (file.reviewedAt ? 'Reopen review for ' : 'Mark complete: ') + file.name);
          if (busy) complete.setAttribute('aria-busy', 'true');
          actions.append(complete);
        }
        if (canGrade(file)) actions.append(documentButton('Grade', 'clipboard-check', () => grade(file)));
      } else details.append(documentNode('p', 'cloud-note', file.source === 'child' ? 'The child can retry this upload in My Papers.' : 'This upload has not been confirmed yet.'));
      if (reviewErrors.has(file.id)) { const error = documentNode('p', 'cloud-document-review-error', reviewErrors.get(file.id)); error.setAttribute('role', 'alert'); details.append(error); }
      if (busy) actions.querySelectorAll('button').forEach(button => { button.disabled = true; });
      row.append(details, actions); return row;
    }));
    if (!matches.length) list.append(documentNode('p', 'cloud-document-empty', files.length ? 'No documents match these filters.' : sendDocument.hidden ? 'Nothing submitted yet. Your child can choose Submit to parent in Writing.' : 'Choose Send to child to share a draft. Work your children submit also appears here.'));
    if (focusedReview) {
      const next = [...list.querySelectorAll('[data-document-review]')].find(button => button.dataset.documentReview === focusedReview);
      (next && !next.disabled ? next : reviewStatus.hidden ? refresh : reviewStatus).focus({ preventScroll: true });
    }
    window.lucide?.createIcons();
  }
  async function load(force = false) {
    if (document.hidden) { refreshAgain = true; return; }
    if (loading) { if (force) refreshAgain = true; return loading; }
    if (!force && loaded && Date.now() - lastLoaded < 60000) { attention(); return; }
    refreshAgain = false; refresh.disabled = true; status.textContent = 'Loading documents…';
    loading = (async () => {
      try {
        const revision = reviewRevision;
        const result = await request('list-files');
        if (revision !== reviewRevision) { refreshAgain = true; return; }
        // Existing Writing releases already submit child-owned paper PDFs.
        // Never request local editable drafts or list message attachments here.
        const enabled = result.canSendDocuments === true;
        sendDocument.hidden = papersSend.hidden = sentFilter.hidden = !enabled;
        if (!enabled) { sendPanel.hidden = true; if (state.value === 'sent') state.value = ''; }
        intro.textContent = enabled ? 'Send your child a draft to keep writing, or review their work below.' : 'Review writing and papers your children submit.';
        files = result.files.filter(file => file.purpose === 'paper' && !file.removed && (enabled || file.source === 'child')); loaded = true; lastLoaded = Date.now(); render();
      } catch (error) { status.textContent = `${error.message} Select Refresh to try again.`; }
      finally { refresh.disabled = false; loading = null; if (refreshAgain && !document.hidden) { refreshAgain = false; void load(true); } }
    })(); return loading;
  }
  children.addEventListener('change', render); state.addEventListener('change', render); search.addEventListener('input', render);
  window.cloudOpenSubmittedDocument = async id => {
    if (typeof id !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return;
    state.value = ''; children.value = ''; search.value = ''; navigate('documents');
    await (loading || load(true));
    let file = files.find(item => item.id === id && item.ready);
    if (!file) { await load(true); file = files.find(item => item.id === id && item.ready); }
    if (file && active) open(file);
    else status.textContent = 'This submission is no longer available. Refresh Documents to see the remaining copies.';
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(refreshAgain); });
  window.addEventListener('cloud-documents-changed', () => void load(true));
  update(); window.lucide?.createIcons();
  return { update, refreshPending: load, setActive(value) { active = value; if (active) void load(true); else { closeDocumentPreview(); editablePreview?.close(); } } };
}
