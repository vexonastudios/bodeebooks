// Browser dictation only edits the draft. Never attach audio or submit a result.
export function setupAssistantDictation({ input, form, send, help }) {
  const mic = document.createElement('button');
  mic.id = 'parent-assistant-mic';
  mic.type = 'button';
  mic.setAttribute('aria-controls', input.id);
  mic.innerHTML = '<i data-lucide="mic" aria-hidden="true"></i><i data-lucide="square" aria-hidden="true"></i>';
  send.before(mic);

  const bar = document.createElement('div');
  bar.className = 'assistant-dictation';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  bar.append(status, cancel);
  form.before(bar);
  const privacy = document.createElement('p');
  privacy.className = 'assistant-dictation-privacy';
  privacy.textContent = 'Dictation uses your browser’s speech service, which may process audio online. BodeeGuard only receives the text you send.';
  help.append(privacy);

  let active = null;
  function display(message = '') {
    const label = active ? 'Stop dictation' : 'Dictate a question';
    mic.title = label;
    mic.setAttribute('aria-label', label);
    mic.setAttribute('aria-pressed', String(Boolean(active)));
    bar.hidden = !message;
    cancel.hidden = !active;
    status.textContent = message;
  }
  display();

  function finish(session, message, discard = false) {
    if (session !== active) return;
    active = null;
    clearTimeout(session.timer);
    if (discard || !session.heard) {
      input.value = session.draft;
      input.setSelectionRange(session.start, session.end);
    }
    input.readOnly = false;
    send.disabled = false;
    mic.disabled = false;
    display(message);
  }
  function abort(message = '', discard = true) {
    const session = active;
    if (!session) { display(message); return; }
    // Invalidate first. Some browsers emit errors and late results after abort.
    finish(session, message, discard);
    try { session.recognition.abort(); } catch { /* Already ended. */ }
  }
  function stop() {
    const session = active;
    if (!session || session.stopping) return;
    session.stopping = true;
    mic.disabled = true;
    display('Finishing dictation…');
    clearTimeout(session.timer);
    session.timer = setTimeout(() => abort('Dictation stopped. Check the text before sending.', false), 4000);
    try { session.recognition.stop(); }
    catch { abort('Dictation stopped. Check the text before sending.', false); }
  }

  function start() {
    if (input.readOnly || send.disabled) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const fallback = 'Use the microphone on your keyboard or your device’s dictation tool.';
    if (!Recognition) {
      input.focus({ preventScroll: true });
      display(fallback);
      return;
    }
    const draft = input.value;
    const start = input.selectionStart, end = input.selectionEnd;
    const left = draft.slice(0, start), right = draft.slice(end);
    const room = input.maxLength - left.length - right.length;
    if (room <= 0) { display('Shorten your question before dictating more.'); return; }

    try {
      const recognition = new Recognition();
      const session = { recognition, draft, start, end };
      active = session;
      input.readOnly = true;
      send.disabled = true;
      display('Starting microphone…');
      recognition.lang = navigator.language || 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onstart = () => {
        if (active === session && !session.stopping) display('Listening… Tap stop when you’re done.');
      };
      recognition.onresult = event => {
        if (active !== session) return;
        // An interim phrase can be revised. Rebuild from the original selection
        // each time so repeated partial results never duplicate earlier words.
        const words = Array.from(event.results, result => result[0].transcript.trim()).filter(Boolean).join(' ');
        if (!words) return;
        const before = /\S$/.test(left) && !/^[.,!?)]/.test(words) ? ' ' : '';
        const after = /^[^\s.,!?)]/.test(right) ? ' ' : '';
        const insert = before + words + after;
        session.heard = true;
        session.clipped = insert.length > room;
        const text = insert.slice(0, room).replace(/[\uD800-\uDBFF]$/, '');
        input.value = left + text + right;
        input.setSelectionRange(start + text.length, start + text.length);
        input.scrollTop = input.scrollHeight;
        if (session.clipped) stop();
      };
      recognition.onerror = event => {
        if (active !== session) return;
        const errors = {
          'not-allowed': 'Allow microphone access in your browser, then try again.',
          'service-not-allowed': fallback,
          'audio-capture': 'Check your microphone and close any other app using it.',
          'no-speech': 'No speech detected. Tap the microphone to try again.',
          network: 'Dictation lost its connection. Check your connection and try again.',
        };
        finish(session, errors[event.error] || fallback);
      };
      recognition.onend = () => {
        if (active !== session) return;
        finish(session, session.clipped ? 'Question limit reached. Check the last words before sending.'
          : session.heard ? 'Review your question, then tap Send.' : 'No speech detected. Tap the microphone to try again.');
      };
      session.timer = setTimeout(stop, 60000);
      recognition.start();
    } catch {
      abort(fallback);
    }
  }
  mic.addEventListener('click', () => active ? stop() : start());
  cancel.addEventListener('click', () => { abort(); mic.focus(); });
  input.addEventListener('input', () => { if (!active) display(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active) abort(); });
  return {
    get active() { return Boolean(active); },
    cancel: () => abort(),
    setBusy(busy) { mic.disabled = busy; if (busy) display(); },
  };
}
