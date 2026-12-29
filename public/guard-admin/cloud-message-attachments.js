// Both the recorder and the drop zone belong to the current conversation.
// Resolve its ID at each event so switching threads cannot reuse another draft.
export function mountMessageAttachments({
  createVoiceRecorder,
  el,
  helpNote,
  getSelected,
  isSending,
  drafts,
  newBroadcastDraft,
  note,
  controls,
}) {
  const { localFiles, voices, attachments, pending } = drafts;
  let previewFile = null,
    previewUrl = null,
    recordingChild = null;
  const voicePanel = document.createElement('div');
  voicePanel.className = 'cloud-chat-voice';
  voicePanel.innerHTML =
    '<div class="cloud-chat-voice-actions"><button id="messages-record" class="btn btn-secondary" type="button" disabled><i data-lucide="mic"></i><span>Record voice</span></button><span id="messages-record-status" role="status"></span></div><div id="messages-voice-preview" class="cloud-chat-voice-preview" hidden><audio id="messages-voice-audio" controls preload="metadata" aria-label="Preview your voice message"></audio><span id="messages-voice-duration"></span><button id="messages-voice-discard" class="btn btn-secondary" type="button"><i data-lucide="trash-2"></i>Discard</button></div>';
  el('messages-compose-tools').prepend(voicePanel);
  helpNote.textContent =
    'Record a voice message up to 60 seconds, or attach a photo up to 20 MB (compressed automatically), PDF or audio file up to 2 MB. Messages travel over an encrypted connection. Received means delivered to the computer.';
  const voice = createVoiceRecorder({
    onChange: value => {
      const recording = value.phase === 'recording',
        label = el('messages-record').querySelector('span');
      label.textContent = recording ? 'Stop recording' : 'Record voice';
      el('messages-record').setAttribute('aria-label', label.textContent);
      el('messages-record').classList.toggle('recording', recording);
      const mark = document.createElement('i');
      mark.dataset.lucide = recording ? 'square' : 'mic';
      el('messages-record').firstElementChild.replaceWith(mark);
      window.lucide?.createIcons();
      el('messages-record-status').textContent =
        value.error ||
        {
          requesting: 'Opening microphone…',
          recording: `${Math.floor(value.seconds / 60)}:${String(value.seconds % 60).padStart(2, '0')} / 1:00`,
          finishing: 'Preparing preview…',
        }[value.phase] ||
        '';
      if (value.phase === 'ready' && recordingChild === getSelected()) {
        const extension = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mpeg': 'mp3' }[
          value.blob.type.split(';')[0]
        ];
        const file = new File([value.blob], `Voice message.${extension}`, { type: value.blob.type });
        localFiles.set(getSelected(), file);
        voices.set(getSelected(), { file, seconds: value.seconds });
        newBroadcastDraft();
        note('Listen to your recording, then press Send.');
      }
      controls();
    },
  });
  function recordingBusy() {
    return ['requesting', 'recording', 'finishing'].includes(voice.state().phase);
  }
  function preview() {
    const value = voices.get(getSelected()),
      file = value?.file || null;
    if (previewFile !== file) {
      const audio = el('messages-voice-audio');
      audio.pause();
      audio.removeAttribute('src');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = null;
      previewFile = file;
      if (file) {
        previewUrl = URL.createObjectURL(file);
        audio.src = previewUrl;
      }
    }
    el('messages-voice-preview').hidden = !file;
    el('messages-voice-duration').textContent = value ? `${value.seconds}s · Ready to send` : '';
  }

  function canChooseAttachment() {
    return (
      Boolean(getSelected()) &&
      !isSending() &&
      !recordingBusy() &&
      !pending.has(getSelected()) &&
      !attachments.has(getSelected()) &&
      !voices.has(getSelected())
    );
  }
  function stageAttachment(file) {
    if (!canChooseAttachment()) return;
    if (!file || !file.size || file.size > (/^image\/(?:jpeg|png|webp)$/.test(file.type) ? 20 : 2) * 1024 * 1024) {
      note('Choose one photo under 20 MB, or a PDF or audio file under 2 MB. Photos are compressed when sent.');
      return;
    }
    if (!/\.(?:png|jpe?g|webp|pdf|wav|mp3|webm|ogg)$/i.test(file.name)) {
      note('Messages accepts PNG, JPEG, WebP, PDF, WAV, MP3, WebM, or OGG files.');
      return;
    }
    const transfer = new DataTransfer();
    transfer.items.add(file);
    el('messages-attachment').files = transfer.files;
    localFiles.set(getSelected(), file);
    newBroadcastDraft();
    controls();
    note(`${file.name} is ready to send.`);
  }
  const dropZone = el('messages-attachment-dropzone');
  const clearDropState = () => dropZone.classList.remove('is-dragging');
  dropZone.addEventListener('dragenter', event => {
    if (!canChooseAttachment() || !Array.from(event.dataTransfer?.types || []).includes('Files')) return;
    event.preventDefault();
    dropZone.classList.add('is-dragging');
  });
  dropZone.addEventListener('dragover', event => {
    if (!canChooseAttachment() || !Array.from(event.dataTransfer?.types || []).includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    dropZone.classList.add('is-dragging');
  });
  dropZone.addEventListener('dragleave', clearDropState);
  dropZone.addEventListener('drop', event => {
    if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
    event.preventDefault();
    clearDropState();
    const files = [...(event.dataTransfer?.files || [])];
    if (files.length !== 1) {
      note('Drop one image, PDF, or audio file at a time.');
      return;
    }
    stageAttachment(files[0]);
  });
  el('messages-attachment').addEventListener('change', () => {
    if (!getSelected() || attachments.has(getSelected())) return;
    const file = el('messages-attachment').files[0];
    if (file) {
      localFiles.set(getSelected(), file);
      newBroadcastDraft();
    } else localFiles.delete(getSelected());
    controls();
  });
  function clearAttachment() {
    if (!getSelected() || isSending() || pending.has(getSelected())) return;
    attachments.delete(getSelected());
    localFiles.delete(getSelected());
    voices.delete(getSelected());
    voice.cancel();
    el('messages-attachment').value = '';
    controls();
    note('Attachment cleared.');
  }
  el('messages-attachment-clear').addEventListener('click', clearAttachment);
  el('messages-voice-discard').addEventListener('click', clearAttachment);
  el('messages-record').addEventListener('click', () => {
    if (voice.state().phase === 'recording') voice.stop();
    else if (canChooseAttachment() && !localFiles.has(getSelected())) {
      recordingChild = getSelected();
      void voice.start();
    }
  });
  function releasePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }
  return { voice, recordingBusy, preview, releasePreview };
}
