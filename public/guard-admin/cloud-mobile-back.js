// A single trail for the phone workspace, including when embedded in the
// installed dashboard. Only a depth and a view flag go into browser history.
// Keep scroll positions, element references and form contents in this document.
export function setupMobileBack({ navigate, messaging }) {
  const mobile = matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1180px)');
  const main = document.querySelector('#admin-dashboard .main-content');
  const messages = document.getElementById('tab-messages');
  const home = { tab: 'overview' };
  let tab = 'overview', trail = [home], entries = [home], index = 0;
  let moving = false, restoring = false;
  const top = () => trail[trail.length - 1];

  // On-screen Back, Cancel and Done must consume their own entries. A new
  // tap can arrive before history.go finishes, so reconcile again on popstate.
  function sync() {
    if (moving || restoring) return;
    try {
      let common = 0;
      while (common < trail.length && common <= index && entries[common] === trail[common]) common++;
      if (common <= index) {
        moving = true;
        history.go(common - index - 1);
        return;
      }
      while (index + 1 < trail.length) {
        const next = trail[index + 1];
        history.pushState({ bodeeDepth: index + 1, bodeeThread: !!next.thread }, '');
        index++;
        entries.length = index;
        entries.push(next);
      }
    } catch {
      // A restricted webview may reject history writes. Leave its UI usable.
      moving = false;
    }
  }

  // Monitoring rebuilds cards when devices check in. Resolve the current
  // toggle by its local target, rather than retaining a stale button.
  const cardToggle = id => document.getElementById(id)?.closest('.monitor-card')?.querySelector('.mobile-card-toggle');
  document.addEventListener('click', event => {
    const toggle = event.target.closest?.('.mobile-card-toggle');
    if (!toggle || !mobile.matches || restoring || tab !== 'overview') return;
    const card = toggle.getAttribute('aria-controls');
    trail = trail.filter(step => step.card !== card);
    if (toggle.getAttribute('aria-expanded') === 'true') trail.push({ tab, card });
    sync();
  });

  function threadChanged() {
    if (!mobile.matches || restoring || tab !== 'messages') return;
    const open = messages.dataset.messageView === 'thread';
    if (open && !trail.some(step => step.thread)) trail.push({ tab, thread: true });
    if (!open && top().thread) trail.pop();
    sync();
  }

  function visit(id) {
    tab = id;
    if (!mobile.matches || restoring) return;
    if (top().tab !== id) {
      const found = trail.findIndex(step => step.tab === id && !step.layer);
      if (found < 0) trail.push({ tab });
      else {
        trail.length = found + 1;
        // A shortcut can return to an earlier page. Its expanded controls
        // are still visible, so Back must still collapse them before exit.
        if (id === 'overview') {
          for (const toggle of main.querySelectorAll('.mobile-card-toggle[aria-expanded="true"]')) {
            const card = toggle.getAttribute('aria-controls');
            trail.push(entries.find(step => step.card === card) || { tab, card });
          }
        }
        if (top().scroll !== undefined) main.scrollTop = top().scroll;
      }
    }
    threadChanged();
    sync();
  }

  // Use the existing close controls and cancel handlers, including their
  // busy/unsaved guards. Never submit a form or activate a confirmation.
  const panels = new Map([
    ['parent-assistant-drawer', '#parent-assistant-close'],
    ['spelling-list-modal', '#spelling-list-cancel'],
    ['vocabulary-list-modal', '#vocabulary-list-cancel'],
    ['poem-modal', '#poem-close'],
    ['reward-catalog-modal', '#reward-catalog-cancel'],
    ['youtube-search-modal', '[data-yts-close]']
  ]);
  const isOpen = el => el.isConnected && (el.localName === 'dialog' ? el.open :
    el.classList.contains(el.id === 'parent-assistant-drawer' ? 'open' : 'active'));

  function dismiss(el) {
    if (el.localName === 'dialog') {
      if (el.requestClose) el.requestClose();
      else if (el.dispatchEvent(new Event('cancel', { cancelable: true }))) el.close();
    } else {
      el.querySelector(panels.get(el.id))?.click();
    }
  }

  function layersChanged(changes) {
    if (!mobile.matches || restoring) return;
    trail = trail.filter(step => !step.layer || isOpen(step.layer));
    for (const { target } of changes) {
      if (target.localName !== 'dialog' && !panels.has(target.id)) continue;
      if (isOpen(target) && !trail.some(step => step.layer === target)) trail.push({ tab, layer: target });
    }
    sync();
  }
  const layers = new MutationObserver(layersChanged);
  layers.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  // Observe class changes only on the legacy panels, not the live dashboard.
  const watchPanel = panel => layers.observe(panel, { attributes: true, attributeFilter: ['class'] });
  for (const id of panels.keys()) {
    const panel = document.getElementById(id);
    if (panel) watchPanel(panel);
  }
  // Search is created lazily. Some preview dialogs are removed without close().
  new MutationObserver(changes => {
    for (const change of changes) for (const node of change.addedNodes) {
      if (node.id === 'youtube-search-modal') { watchPanel(node); layersChanged([{ target: node }]); }
    }
    if (top().layer && !top().layer.isConnected) layersChanged([]);
  }).observe(document.body, { childList: true });
  new MutationObserver(threadChanged).observe(messages, { attributes: true, attributeFilter: ['data-message-view'] });

  window.addEventListener('popstate', event => {
    const depth = event.state?.bodeeDepth ?? 0;
    if (!Number.isInteger(depth) || !entries[depth]) return;
    index = depth;
    if (moving) {
      moving = false;
      sync();
      return;
    }
    if (!mobile.matches) return;
    restoring = true;
    try {
      while (trail.length > depth + 1) {
        const { layer, card } = top();
        if (card) {
          const toggle = cardToggle(card);
          if (toggle?.getAttribute('aria-expanded') === 'true') toggle.click();
        }
        if (!layer) { trail.pop(); continue; }
        if (isOpen(layer)) dismiss(layer);
        if (isOpen(layer)) return; // A save in progress vetoed dismissal.
        trail.pop();
      }
      // Forward can restore a page or conversation, never a stale confirmation.
      if (entries[depth].layer && !isOpen(entries[depth].layer)) return;
      trail = entries.slice(0, depth + 1);
      const target = top();
      if (target.tab !== tab) navigate(target.tab);
      if (tab === 'messages') messaging.restoreThread(trail.some(step => step.thread));
      if (target.card) {
        const toggle = cardToggle(target.card);
        if (toggle?.getAttribute('aria-expanded') === 'false') toggle.click();
      }
      if (!target.layer && !target.thread && target.scroll !== undefined) main.scrollTop = target.scroll;
    } finally {
      restoring = false;
      sync();
    }
  });
  mobile.addEventListener('change', () => {
    trail = [home];
    if (mobile.matches) visit(tab);
    else sync();
  });
  return {
    leaving() { if (mobile.matches && !restoring) top().scroll = main.scrollTop; },
    visit,
    previousTab() { return mobile.matches ? trail.at(-2)?.tab : undefined; }
  };
}
