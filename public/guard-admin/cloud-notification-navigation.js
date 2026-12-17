import { setupMessageUnread } from './cloud-message-unread.js';
export function setupNotificationNavigation({ messaging, navigate, getStudents, coloringStudio }) {
  setupMessageUnread(messaging);
  let pending = null, review = null, ready = false;
  const open = () => {
    if (ready && review && coloringStudio) {
      const id = review;
      review = null;
      coloringStudio.openReview(id);
      window.parent.postMessage({ type: 'bodeeguard-coloring-opened', requestId: id }, location.origin);
      return;
    }
    if (pending === null) return;
    if (pending && !getStudents().some(student => student.id === pending)) return;
    navigate('messages'); if (pending) messaging.openStudent(pending, { focusReply: true });
    window.parent.postMessage({ type: 'bodeeguard-message-opened' }, location.origin);
    pending = null;
  };
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === 'bodeeguard-open-coloring') {
      const id = event.data.requestId;
      if (typeof id !== 'string' || (id !== 'review' && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))) return;
      pending = null; review = id; open(); return;
    }
    if (event.data?.type !== 'bodeeguard-open-messages') return;
    if (event.data.studentId && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(event.data.studentId)) return;
    review = null; pending = event.data.studentId || ''; open();
  });
  for (const tab of ['messages', 'settings']) {
    const heading = document.querySelector(`#tab-${tab} h1`);
    if (!heading) continue;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'btn btn-secondary';
    button.ariaLabel = 'Message notifications'; button.title = 'Message notifications';
    button.innerHTML = '<i data-lucide="bell" aria-hidden="true"></i> Message notifications';
    // A tail call here can lose the sending frame on WebKit taps.
    button.addEventListener('click', () => {
      window.parent.postMessage({ type: 'bodeeguard-phone-notifications' }, location.origin);
    });
    const actions = document.querySelector(`#tab-${tab} .settings-header-actions`);
    if (actions) actions.append(button); else heading.after(button);
  }
  window.parent.postMessage({ type: 'bodeeguard-messages-ready' }, location.origin);
  return { update() { ready = true; open(); } };
}
