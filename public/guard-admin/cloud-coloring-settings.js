export function createColoringSettings({ root, getOverview, node, icon, heading, button, statusNode, call, checkbox }) {
  function number(label, value, min, max) {
    const wrap = node('label', '', 'cloud-coloring-field'), input = node('input', '', 'admin-input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.required = true;
    input.value = String(value);
    wrap.append(node('span', label), input);
    return { wrap, input };
  }
  function saveForm(form, save, status, input, onSaved) {
    save.type = 'submit';
    form.onsubmit = async event => {
      event.preventDefault();
      if (save.disabled) return;
      const inputs = [...form.querySelectorAll('input')];
      inputs.forEach(field => { field.disabled = true; });
      save.disabled = true;
      status.textContent = 'Saving…';
      status.dataset.error = 'false';
      try {
        const result = await call(input());
        if (!form.isConnected) return;
        onSaved(result.settings);
        status.textContent = 'Saved.';
      } catch (error) {
        status.textContent = error.message;
        status.dataset.error = 'true';
      } finally {
        inputs.forEach(field => { field.disabled = false; });
        save.disabled = false;
      }
    };
  }
  function childSummary() {
    const total = getOverview().students.length;
    const enabled = getOverview().students.filter(student => student.settings.enabled).length;
    return total ? total === 1 ? 'Page creation is ' + (enabled ? 'on' : 'off') : enabled + ' of ' + total + ' enabled' : 'Set up page creation';
  }
  function studentCard(student) {
    const panel = node('details', '', 'cloud-coloring-child');
    panel.open = getOverview().students.length === 1;
    const head = node('summary', '', 'cloud-coloring-student-head');
    const avatar = node('span', student.name.slice(0, 1).toUpperCase(), 'cloud-coloring-avatar');
    avatar.setAttribute('aria-hidden', 'true');
    const identity = node('span', '', 'cloud-coloring-identity');
    const summary = node('span', '', 'cloud-coloring-muted');
    const chevron = icon('chevron-down');
    identity.append(node('strong', student.name), summary);
    head.append(avatar, identity, chevron);
    const card = node('form', '', 'cloud-panel cloud-coloring-card');
    card.setAttribute('aria-label', student.name + ' Coloring Studio settings');
    const save = button('Save settings', 'save'), status = statusNode();
    const controls = {
      enabled: checkbox('Create pages', student.settings.enabled),
      daily: number('Pages per day', student.settings.daily_limit, 1, 10),
      custom: checkbox('Type ideas', student.settings.custom_prompts_enabled),
      people: checkbox('Include people', student.settings.allow_people),
      promptReview: checkbox('Typed ideas', student.settings.require_parent_approval),
      imageReview: checkbox('Finished pictures', student.settings.require_image_approval),
    };
    const row = (key, glyph) => {
      const { wrap, input } = controls[key];
      input.name = key;
      wrap.prepend(icon(glyph));
      return wrap;
    };
    const permissions = node('fieldset');
    permissions.append(heading('legend', 'Page settings', 'user-round'), row('enabled', 'image-plus'),
      row('daily', 'calendar-days'), row('custom', 'pencil-line'), row('people', 'users'));
    const approvals = node('fieldset', '', 'cloud-coloring-approvals');
    const hint = node('p', '', 'cloud-coloring-path');
    approvals.append(heading('legend', 'I approve', 'shield-check'), row('promptReview', 'lightbulb'),
      row('imageReview', 'image'), hint);
    card.append(permissions, approvals, save, status);
    panel.append(head, card);
    const payload = () => ({ action: 'coloring-student-settings', studentId: student.id,
      enabled: controls.enabled.input.checked, daily_limit: Number(controls.daily.input.value),
      custom_prompts_enabled: controls.custom.input.checked, allow_people: controls.people.input.checked,
      require_parent_approval: controls.promptReview.input.checked, require_image_approval: controls.imageReview.input.checked });
    const update = () => {
      const value = payload();
      const dirty = Object.keys(student.settings).some(key => key in value && student.settings[key] !== value[key]);
      const typed = value.custom_prompts_enabled && value.require_parent_approval;
      const picture = value.require_image_approval;
      const review = typed && picture ? 'Review ideas & pictures' : typed ? 'Review ideas' : picture ? 'Review pictures' : 'Auto after checks';
      controls.promptReview.wrap.hidden = !value.custom_prompts_enabled;
      summary.textContent = dirty ? 'Unsaved changes' : value.enabled
        ? student.used_today + ' of ' + value.daily_limit + ' today · ' + review : 'Saved pages only';
      head.dataset.dirty = String(dirty);
      hint.textContent = !value.enabled ? 'Only saved pages are available.'
        : typed && picture ? 'Built-in ideas skip the first approval.'
        : typed ? 'Checked pictures appear automatically.'
        : picture ? 'You review each picture before it appears.'
        : 'Pictures appear after automatic safety checks.';
    };
    card.oninput = () => { status.textContent = ''; update(); };
    update();
    saveForm(card, save, status, payload, value => {
      student.settings = value;
      update();
      root.querySelector('.cloud-coloring-child-summary').textContent = childSummary();
    });
    return panel;
  }
  function globalCard() {
    const card = node('form', '', 'cloud-panel cloud-coloring-budget');
    card.setAttribute('aria-label', 'Family sharing & rendering limits');
    const settings = getOverview().global_settings;
    const daily = number('Daily render limit', settings.family_daily_limit, 1, 30);
    const monthly = number('Monthly render limit', settings.family_monthly_limit, 1, 500);
    const reuse = checkbox('Reuse approved pages without another render', settings.reuse_matching_pages);
    const share = checkbox('Automatically share new pages with all my children', settings.auto_share_with_family);
    share.input.name = 'auto_share_with_family';
    const status = statusNode(), save = button('Save family settings', 'save', true);
    const head = node('div', '', 'cloud-coloring-section-head'), remaining = node('div', '', 'cloud-coloring-remaining');
    remaining.append(node('span', getOverview().generation_remaining.today + ' left today'), node('span', getOverview().generation_remaining.month + ' left this month'));
    head.append(heading('h2', 'Family sharing & rendering limits', 'gauge'), remaining);
    const fields = node('div', '', 'cloud-coloring-budget-fields');
    fields.append(daily.wrap, monthly.wrap, reuse.wrap, save);
    const sharing = node('div', '', 'cloud-coloring-sharing-setting');
    sharing.append(share.wrap, node('p', 'When review is required, pages are shared only after you approve the image. Otherwise, they are shared when ready. Applies to future pages; existing pages keep their current sharing.', 'cloud-coloring-muted'));
    card.append(head, sharing, fields, status);
    saveForm(card, save, status, () => ({ action: 'coloring-global-settings', family_daily_limit: Number(daily.input.value), family_monthly_limit: Number(monthly.input.value), reuse_matching_pages: reuse.input.checked, auto_share_with_family: share.input.checked }), value => {
        getOverview().global_settings = value;
        remaining.replaceChildren(node('span', value.family_daily_limit + ' per day'), node('span', value.family_monthly_limit + ' per month'));
      });
    return card;
  }

  return { childSummary, studentCard, globalCard };
}
