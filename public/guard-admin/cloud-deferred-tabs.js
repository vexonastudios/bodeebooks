// The selected tab changes synchronously so Android Back and keyboard navigation
// still work while the first download is pending. Never finish a stale visit.
export function createDeferredTabs({ features, mounted }) {
  const controllers = new Map();
  const broken = new Set();
  let active, visit = 0, waiting;

  function clearWaiting() {
    if (!waiting) return;
    waiting.panel.removeAttribute('aria-busy');
    waiting.panel.removeAttribute('data-loading-panel');
    waiting.status.remove();
    waiting = null;
  }

  function select(id, target, configure) {
    const ticket = ++visit;
    clearWaiting();
    if (active && active !== id) controllers.get(active)?.setActive?.(false);
    active = id;
    const feature = features[id];
    if (!feature) return configure?.();
    const panel = document.getElementById('tab-' + id);
    const activate = controller => {
      configure?.();
      controller.setActive?.(true, target);
    };
    if (!broken.has(id) && controllers.has(id)) return activate(controllers.get(id));

    const status = document.createElement('div');
    status.className = 'cloud-panel cloud-panel-status';
    status.setAttribute('role', 'status');
    status.textContent = 'Opening ' + (panel.getAttribute('aria-label') || 'this page') + '…';
    panel.dataset.loadingPanel = '';
    panel.setAttribute('aria-busy', 'true');
    panel.prepend(status);
    waiting = { panel, status };
    function showSetupError() {
      panel.removeAttribute('aria-busy');
      panel.dataset.loadingPanel = '';
      status.textContent = 'This page couldn’t open. Save your other edits and reopen the dashboard.';
      panel.prepend(status);
      waiting = { panel, status };
    }
    if (broken.has(id)) return showSetupError();
    feature().then(create => {
      if (ticket !== visit) return;
      mountForm(panel);
      const controller = create();
      clearWaiting();
      controllers.set(id, controller);
      mounted(id, panel);
      if (ticket === visit) activate(controller);
    }, () => {
      if (ticket !== visit) return;
      panel.removeAttribute('aria-busy');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn btn-secondary';
      retry.textContent = 'Try again';
      retry.onclick = () => { if (ticket === visit) select(id, target, configure); };
      status.replaceChildren('This page couldn’t load. Check your connection and try again. If it keeps happening, save your other edits and reopen the dashboard. ', retry);
    }).catch(error => {
      // A broken initializer can have attached handlers already. Don't run it
      // twice or silently reload a page containing unsaved work.
      console.error('Dashboard section failed to open', id, error?.name);
      broken.add(id);
      if (ticket === visit) showSetupError();
    });
  }

  return { select, get: id => controllers.get(id) };
}

export function mountForm(panel) {
  const template = panel?.querySelector(':scope > template[data-dashboard-panel]');
  if (template) template.replaceWith(template.content);
}
