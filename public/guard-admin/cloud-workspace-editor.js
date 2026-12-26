export function createWorkspaceEditor({ byId, node, canEdit, isSaving }) {
  let editorSave = null;

  function field(label, name, value = '', { type = 'text', required = true, maxLength = 80 } = {}) {
    const wrapper = node('label', '', label);
    const input = node('input', 'admin-input');
    input.name = name; input.value = value; input.type = type; input.required = required; input.maxLength = maxLength;
    wrapper.append(input);
    return wrapper;
  }
  function selectField(label, name, choices, value) {
    const wrapper = node('label', '', label); const select = node('select', 'admin-input'); select.name = name;
    for (const choice of choices) { const option = node('option', '', choice.label); option.value = choice.value; select.append(option); }
    select.value = value; wrapper.append(select); return wrapper;
  }
  function editor(title, fields, save) {
    if (!canEdit()) return;
    byId('cloud-editor').classList.remove('cloud-hours-editor', 'cloud-profile-photo-editor');
    byId('cloud-editor-title').textContent = title;
    byId('cloud-editor-fields').replaceChildren(...fields);
    byId('cloud-editor-error').textContent = '';
    editorSave = save;
    byId('cloud-editor').showModal();
    byId('cloud-editor').scrollTop = 0;
  }

  byId('cloud-editor-cancel').addEventListener('click', () => byId('cloud-editor').close());
  byId('cloud-editor-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!editorSave || isSaving()) return;
    const submit = event.currentTarget.querySelector('[type="submit"]');
    submit.disabled = true;
    try { await editorSave(new FormData(event.currentTarget)); byId('cloud-editor').close(); }
    catch (error) { byId('cloud-editor-error').textContent = error.message; }
    finally { submit.disabled = false; }
  });

  return { field, selectField, editor };
}
