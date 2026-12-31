import { createParentSessionRecovery, isMessageRead } from './cloud-parent-session.js';

export function mountMessageConnection({ endpoint, el, textNode, hasDraft, getChild, refresh, note }) {
  const reconnect = document.createElement('div');
  reconnect.className = 'cloud-chat-reconnect';
  reconnect.hidden = true;
  const retry = textNode('button', 'Retry connection', 'btn btn-secondary');
  retry.type = 'button';
  const signIn = textNode('a', 'Sign in', 'btn btn-primary');
  signIn.rel = 'noopener';
  reconnect.append(retry, signIn);
  el('messages-cloud-status').after(reconnect);
  const session = createParentSessionRecovery({
    onState: state => {
      if (state === 'checking') note('Reconnecting to your messages…');
    },
  });
  retry.addEventListener('click', () => {
    reconnect.hidden = true;
    void refresh();
  });
  signIn.target = '_top';
  signIn.addEventListener('click', event => {
    if (hasDraft()) {
      // The trusted outer page opens sign-in; the sandboxed conversation stays
      // in place with its unsent text/files. No draft goes into storage or a URL.
      event.preventDefault();
      window.parent.postMessage({ type: 'bodeeguard-sign-in', studentId: getChild() }, location.origin);
      note('Sign in in the new window, then return here and retry. Your draft stays here.');
    }
  });
  function recoveryActions(authentication = false) {
    reconnect.hidden = false;
    signIn.hidden = !authentication;
    const student = getChild();
    const target =
      '/guard/dashboard/' + (student ? '?conversation=' + encodeURIComponent(student) : '') + '#messages';
    signIn.href = '/guard/sign-in/?redirect_url=' + encodeURIComponent(target);
  }
  async function request(action, input) {
    const options = {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(28000),
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, action }),
    };
    let response;
    try {
      response = isMessageRead(action)
        ? await session.readMessages(endpoint, { ...input, action }, options)
        : await fetch(action === 'upload-file' ? endpoint.replace(/bridge\/?$/, 'upload/') : endpoint, options);
    } catch (failure) {
      if (failure.sessionRecovery) recoveryActions(true);
      throw failure;
    }
    // An expired session or a proxy upload limit may return an HTML error page.
    const value = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401) recoveryActions(true);
      const failure = new Error(
        response.status === 401 ? 'Sign in again to open messages.' :
        response.status === 413 && action === 'upload-file' ? 'The attachment is too large. Choose a smaller file.' :
        response.status === 429 ? 'Too many requests. Wait a moment and try again.' :
        typeof value?.error === 'string' ? value.error : 'Messages could not sync.'
      );
      failure.status = response.status;
      throw failure;
    }
    if (!value || typeof value !== 'object') throw new Error('The server reply could not be read.');
    return value;
  }
  return { request, recoveryActions, reconnect, retry };
}
