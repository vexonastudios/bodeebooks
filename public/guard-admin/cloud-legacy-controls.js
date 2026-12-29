// One lock per transfer panel. An action can replace its buttons before
// its final request finishes, so new controls must inherit the lock too.
export function createTransferControls(root, status) {
  let busy = false;

  function freeze() {
    for (const control of root.querySelectorAll('button,select')) {
      control.disabled = busy || control.dataset.permanentDisabled === 'true';
    }
  }

  async function run(action) {
    if (busy) return;
    busy = true;
    freeze();
    try {
      await action();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      freeze();
    }
  }

  function button(label, action) {
    const element = root.ownerDocument.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.className = 'btn btn-secondary';
    element.disabled = busy;
    element.onclick = () => run(action);
    return element;
  }

  return { button, freeze, run, isBusy: () => busy };
}
