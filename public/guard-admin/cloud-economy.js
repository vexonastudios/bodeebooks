import { setupChallengeSettings } from './cloud-challenges.js?v=20261007-opening1';
/* global document, fetch, AbortSignal, crypto, window, structuredClone */
const esc = value => String(value ?? '').replace(/[&<>'"]/g, character => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' })[character]);
const mediaLabels = { music:'Music', video:'Videos', audiobook:'Audiobooks', family_game:'Family Games' };
const mediaIcons = { music:'music', video:'video', audiobook:'headphones', family_game:'gamepad-2' };
export function setupCloudEconomy({ endpoint, mutate, editor, field, node, button }) {
  const challenges = setupChallengeSettings({endpoint,mutate});
  const el = id => document.getElementById(id), modal = el('reward-catalog-modal');
  let active = false, generation = 0, loading = false, data = null, editing = null, editId = null, saving = false, offset = 0;
  function close() { modal.classList.remove('active'); modal.setAttribute('aria-hidden', 'true'); editing = null; }
  function fields() {
    const time = el('reward-catalog-type').value === 'time'; el('reward-time-fields').hidden = !time;
    el('reward-type-help').textContent = time ? 'Music, videos, audiobooks and Family Games support extra time. Unused time stays saved. Your access rules still apply.' : 'Coins are deducted when requested. Mark it fulfilled when ready, or refund the coins.';
  }
  function open(item = null) {
    if (saving) return;
    editing = item; editId = crypto.randomUUID();
    const values = { icon: item?.icon || '🎁', name: item?.name || '', description: item?.description || '', type: item?.type || 'privilege', price: item?.price || 100,
      media: item?.media_type || 'family_game', minutes: item?.time_minutes || 15, limit: item?.daily_limit || 1, order: item?.display_order ?? 100 };
    for (const [key, value] of Object.entries(values)) el(`reward-catalog-${key}`).value = value;
    el('reward-catalog-active').checked = item ? item.active : true; el('reward-catalog-type').disabled = !!item;
    el('reward-catalog-modal-title').textContent = item ? 'Edit Reward' : 'Add Reward'; el('reward-catalog-error').textContent = '';
    fields(); modal.classList.add('active'); modal.setAttribute('aria-hidden', 'false'); el('reward-catalog-name').focus();
  }
  function catalogCommand(item, visibility = item.active) {
    return { kind: 'catalog', itemId: item.id, revision: item.revision, name: item.name, description: item.description, icon: item.icon, type: item.type,
      price: item.price, mediaType: item.media_type, minutes: item.time_minutes, dailyLimit: item.daily_limit, order: item.display_order, active: visibility };
  }
  function adjust(row, kind) {
    const requestId = crypto.randomUUID();
    editor(kind === 'opening-wallet' ? `Reconcile ${row.name}’s opening balance` : `Adjust ${row.name}’s coins`, [
      node('p', '', kind === 'opening-wallet' ? `Enter the old Admin balance before these new cloud earnings: ${row.wallet.cloudEarned}. This opening balance is recorded once.` : `Current balance: ${row.wallet.balance}. Positive numbers add coins; negative numbers subtract them.`),
      field(kind === 'opening-wallet' ? 'Opening balance from old Admin' : 'Coins to add or subtract', 'amount', kind === 'opening-wallet' ? '' : 0, { type: 'number' }),
      ...(kind === 'opening-wallet' ? [field('Total earned in old Admin', 'totalEarned', '', { type: 'number' })] : [field('Reason', 'reason', '')])
    ], async form => {
      const values = kind === 'opening-wallet' ? { action: 'reading-command', kind, studentId: row.studentId, id: requestId, balance: Number(form.get('amount')), totalEarned: Number(form.get('totalEarned')) }
        : { action: 'store-command', kind: 'adjust', studentId: row.studentId, id: requestId, revision: row.wallet.revision, amount: Number(form.get('amount')), reason: form.get('reason') };
      await mutate(values.action, values); await load();
    });
  }
  async function perform(input) {
    try { await mutate('store-command', input); await load(); }
    catch (error) { el('cloud-economy-status').textContent = error.message; }
  }
  let earningsSelected = '', earningsDirty = false, earningsSaving = false, earningsRetry = null;
  function renderEarnings(value) {
    const root = el('cloud-economy-earnings');
    if (!root || !value.earnings) return;
    const earnings = value.earnings, children = value.balances;
    if (!children.some(child => child.studentId === earningsSelected)) earningsSelected = '';
    root.replaceChildren();
    const choice = node('select', 'admin-select'); choice.id = 'economy-earning-child';
    for (const child of [{studentId:'', name:'Family default'}, ...children]) {
      const option = node('option', '', child.name); option.value = child.studentId; choice.append(option);
    }
    choice.value = earningsSelected;
    const choiceLabel = node('label', '', 'Reward settings for'); choiceLabel.htmlFor = choice.id;
    root.append(choiceLabel, choice);
    const form = node('form', 'cloud-earnings-form');
    const settings = earnings.settings.children[earningsSelected] || earnings.settings.school;
    function input(label, name, type, value) {
      const wrap = node('label', 'cloud-earnings-field', label), control = node('input');
      control.name = name; control.type = type;
      if (type === 'checkbox') control.checked = value; else control.value = value;
      if (type === 'number') { control.min = '0'; control.max = '10000'; control.step = '1'; }
      if (type !== 'checkbox') control.required = true;
      wrap.append(control); form.append(wrap); return control;
    }
    const inherit = earningsSelected ? input('Use family settings', 'inherit', 'checkbox', !earnings.settings.children[earningsSelected]) : null;
    const coins = input('Coins for completing school', 'coins', 'number', settings.coins);
    const enabled = input('Add a finish-by bonus', 'bonusEnabled', 'checkbox', settings.bonusEnabled);
    const deadline = input('Finish by', 'finishBy', 'time', settings.finishBy);
    const bonus = input('Bonus coins', 'bonusCoins', 'number', settings.bonusCoins);
    const hint = node('p', 'settings-hint', `Bonuses require online confirmation by the deadline (${earnings.timeZone}). A missed bonus never reduces school coins.`);
    hint.classList.add('cloud-earnings-wide'); form.append(hint);
    form.append(node('p', 'settings-hint cloud-earnings-wide', 'Changes apply to unpaid days only.'));
    const status = node('p', 'cloud-earnings-status'); status.setAttribute('role','status');
    const save = node('button', 'btn btn-primary', 'Save school rewards'); save.type = 'submit';
    function disabled() {
      coins.disabled = enabled.disabled = !!inherit?.checked || earningsSaving;
      deadline.disabled = bonus.disabled = !!inherit?.checked || !enabled.checked || earningsSaving;
      deadline.parentElement.hidden = bonus.parentElement.hidden = hint.hidden = !enabled.checked;
      if (inherit) inherit.disabled = earningsSaving;
      choice.disabled = earningsSaving; save.disabled = earningsSaving;
    }
    inherit?.addEventListener('change', () => {
      if (inherit.checked) { coins.value = earnings.settings.school.coins; enabled.checked = earnings.settings.school.bonusEnabled; deadline.value = earnings.settings.school.finishBy; bonus.value = earnings.settings.school.bonusCoins; }
      disabled();
    });
    enabled.addEventListener('change', disabled);
    form.addEventListener('input', () => { earningsDirty = true; status.textContent = 'Unsaved changes'; });
    choice.addEventListener('change', () => { earningsSelected = choice.value; earningsDirty = false; renderEarnings(value); });
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (earningsSaving || !active) return;
      const config = structuredClone(earnings.settings);
      const updated = { coins: Number(coins.value), bonusEnabled: enabled.checked, bonusCoins: Number(bonus.value), finishBy: deadline.value };
      if (!earningsSelected) config.school = updated;
      else if (inherit.checked) delete config.children[earningsSelected];
      else config.children[earningsSelected] = updated;
      const body = {kind:'earnings',revision:earnings.revision,settings:config}, key = JSON.stringify(body);
      if (earningsRetry?.key !== key) earningsRetry = {key,id:crypto.randomUUID()};
      earningsSaving = true; disabled(); status.textContent = 'Saving…';
      try {
        const saved = await mutate('store-command', {...body,id:earningsRetry.id});
        value.earnings = {...earnings,...saved.earnings}; earningsDirty = false; earningsRetry = null;
        earningsSaving = false; renderEarnings(value);
        el('cloud-economy-earnings').querySelector('[role=status]').textContent = 'School rewards saved.';
      } catch (error) { status.textContent = `${error.message} Your changes remain here.`; }
      finally { earningsSaving = false; disabled(); }
    });
    form.append(save, status); root.append(form); disabled();
    el('cloud-economy-automatic').replaceChildren(...earnings.automaticRewards.map(row => {
      const line = node('div','cloud-panel'); line.append(node('strong','',row.name),node('p','settings-hint',row.detail)); return line;
    }));
    el('cloud-economy-school-history').replaceChildren(...earnings.history.map(row => {
      const child = children.find(child => child.studentId === row.student_id), line = node('div','cloud-panel');
      line.append(node('strong','',`${child?.name || 'Archived student'} · ${row.date} · ${row.base_coins + row.bonus_coins} coins`),
        node('p','settings-hint',`${row.base_coins} for school + ${row.bonus_coins} bonus · Confirmed ${new Date(row.confirmed_at).toLocaleTimeString([], {timeZone:row.time_zone,hour:'numeric',minute:'2-digit'})} (${row.time_zone})`)); return line;
    }));
    if (!earnings.history.length) el('cloud-economy-school-history').append(node('p','settings-hint','Payments appear here when a child finishes their required schoolwork.'));
  }
  const tab = el('tab-economy'), gift = el('reward-gift');
  const amount = el('gift-amount'), recipients = el('gift-children'), note = el('gift-status');
  const message = el('gift-message');
  const review = gift.querySelector('[type=submit]'), fieldsGroup = gift.querySelector('fieldset');
  const send = el('gift-send'), edit = el('gift-edit');
  let reviewed = null;
  const countLabel = n => n === 1 ? '1 child' : n + ' children';
  const coinsLabel = n => n.toLocaleString() + (n === 1 ? ' coin' : ' coins');
  let gifting = false, retryGift = null, currentView = 'balances';
  const challengeGroup = el('reward-challenges');
  challengeGroup.append(el('cloud-learning-challenges-settings'));
  function syncChallenges() { challenges.setActive(active && currentView === 'earnings' && challengeGroup.open); }
  challengeGroup.addEventListener('toggle', syncChallenges);
  for (const view of tab.querySelectorAll('[data-rewards]')) {
    view.addEventListener('click', () => {
      if (view.dataset.rewards === currentView) return;
      currentView = view.dataset.rewards;
      for (const control of tab.querySelectorAll('[data-rewards]')) control.setAttribute('aria-pressed', String(control === view));
      for (const panel of tab.querySelectorAll('[data-reward-view]')) panel.hidden = panel.dataset.rewardView !== currentView;
      syncChallenges();
    });
  }
  function targets() {
    const selected = new Set([...recipients.querySelectorAll(':checked')].map(input => input.value));
    return (data?.balances || []).filter(row => gift.elements.group.value === 'all' || selected.has(row.studentId));
  }
  function giftSelection(rows) {
    return JSON.stringify([amount.valueAsNumber, rows.map(row => [row.studentId,row.name])]);
  }
  function previewGift() {
    const rows = targets(), everyone = gift.elements.group.value === 'all', n = rows.length, each = amount.valueAsNumber;
    if (reviewed && !gifting && reviewed !== giftSelection(rows)) {
      reviewed = null;
      note.className = 'is-error';
      note.textContent = 'Your selection changed. Please review the gift again.';
    }
    const reviewing = reviewed !== null;
    fieldsGroup.hidden = review.hidden = el('gift-preview').hidden = reviewing;
    el('gift-review').hidden = el('gift-actions').hidden = !reviewing;
    recipients.hidden = everyone;
    message.disabled = fieldsGroup.disabled = !active || gifting || !data?.balances.length;
    for (const preset of gift.querySelectorAll('[data-coins]')) preset.setAttribute('aria-pressed', String(+preset.dataset.coins === each));
    review.disabled = fieldsGroup.disabled || !n || !amount.validity.valid || !Number.isInteger(each);
    send.disabled = !reviewing || review.disabled;
    edit.disabled = gifting;
    send.querySelector('span').textContent = gifting ? 'Sending…' : 'Send to ' + countLabel(n);
    el('gift-preview').textContent = !data ? '' : !data.balances.length ? 'Add a child to start gifting.' :
      !n ? 'Choose at least one child.' : !amount.value ? 'Choose an amount for each child.' :
      !amount.validity.valid ? 'Enter a whole number from 1 to 100,000,000.' :
      countLabel(n) + ' × ' + coinsLabel(each) + ' = ' + coinsLabel(n * each) + ' total';
  }
  function changedGift() { note.textContent = ''; previewGift(); }
  gift.addEventListener('input', changedGift);
  for (const preset of gift.querySelectorAll('[data-coins]')) preset.addEventListener('click', () => {
    amount.value = preset.dataset.coins; changedGift();
  });
  gift.addEventListener('submit', event => {
    event.preventDefault();
    previewGift();
    if (review.disabled || reviewed) return;
    const rows = targets(), each = amount.valueAsNumber;
    reviewed = giftSelection(rows);
    el('gift-review-names').textContent = rows.map(row => row.name).join(', ');
    el('gift-review-total').textContent = coinsLabel(rows.length * each) + ' total';
    el('gift-review-each').textContent = countLabel(rows.length) + ' × ' + coinsLabel(each);
    changedGift();
    el('gift-review-title').focus();
  });
  edit.addEventListener('click', () => {
    reviewed = null;
    changedGift();
    amount.focus();
  });
  send.addEventListener('click', async () => {
    previewGift();
    if (send.disabled || gifting || !active) return;
    const rows = targets(), each = amount.valueAsNumber;
    const reason = message.value.trim();
    const input = {kind:'gift', studentIds:rows.map(row => row.studentId).sort(), amount:each, ...(reason ? {reason} : {})};
    const key = JSON.stringify(input);
    const names = rows.map(row => row.name).join(', ');
    if (retryGift?.key !== key) retryGift = {key, id:crypto.randomUUID()};
    const id = retryGift.id;
    gifting = true; note.textContent = ''; previewGift();
    try {
      const result = await mutate('store-command', {...input,id}, {notify:false});
      if (!result.saved || result.id !== id || result.gifts?.length !== rows.length) throw new Error('Gift could not be confirmed.');
      reviewed = retryGift = null; amount.value = ''; message.value = '';
      if (!active) return;
      note.className = 'is-success';
      note.textContent = '✓ Sent ' + coinsLabel(each) + (rows.length > 1 ? ' each to ' + countLabel(rows.length) : ' to ' + names) + '.';
      // Use the receipt immediately. Never replace a newer wallet with a replayed receipt.
      for (const entry of result.gifts) {
        const child = data?.balances.find(row => row.studentId === entry.studentId);
        if (child && child.wallet.revision < entry.wallet.revision) child.wallet = entry.wallet;
      }
      if (data) renderWallets(data);
    } catch (error) {
      note.className = 'is-error';
      note.textContent = error.message + ' You can retry the same gift safely.';
    } finally {
      gifting = false; previewGift();
      if (active && currentView === 'balances' && note.textContent) note.focus();
    }
  });
  function renderWallets(value) {
    const selected = new Set([...recipients.querySelectorAll(':checked')].map(input => input.value));
    el('gift-count').textContent = '(' + value.balances.length + ')';
    recipients.replaceChildren(...value.balances.map(row => {
      const label = node('label'), check = node('input');
      check.type = 'checkbox'; check.value = row.studentId; check.checked = selected.has(row.studentId);
      label.append(check,node('span','',row.name)); return label;
    }));
    previewGift();
    const list = el('econ-balances'), previous = el('wallet-import');
    previous.querySelector('div').replaceChildren(); previous.hidden = true;
    list.replaceChildren();
    if (!value.balances.length) list.append(node('p', 'settings-hint', 'No children yet. Add a child in Students.'));
    for (const row of value.balances) {
      const line = node('div','wallet-row'), info = node('div','wallet-child');
      const avatar = node('span','wallet-avatar',Array.from(row.name)[0]?.toUpperCase());
      avatar.setAttribute('aria-hidden','true');
      info.append(node('strong','',row.name),node('small','',row.wallet.totalEarned.toLocaleString() + ' earned in total'));
      const balance = node('span','wallet-balance',coinsLabel(row.wallet.balance));
      const adjustButton = button('Adjust', () => adjust(row,'adjust'));
      adjustButton.setAttribute('aria-label','Adjust coins for ' + row.name);
      line.append(avatar,info,balance,adjustButton); list.append(line);
      if (!row.wallet.initialized) {
        previous.hidden = false;
        const importRow = node('div','wallet-previous');
        importRow.append(node('strong','',row.name),button('Add previous balance', () => adjust(row,'opening-wallet')));
        previous.querySelector('div').append(importRow);
      }
    }
  }
  function render(value) {
    if (!earningsDirty) renderEarnings(value);
    renderWallets(value);
    const catalog = el('reward-catalog-list');
    catalog.innerHTML = value.items.map(item => `<article class="reward-admin-card${item.active ? '' : ' is-hidden'}" data-media="${esc(item.media_type || 'custom')}"><div class="reward-admin-icon"><i data-lucide="${mediaIcons[item.media_type] || 'gift'}" aria-hidden="true"></i></div><div class="reward-admin-main"><div class="reward-admin-title-row"><strong>${esc(item.name)}</strong><span class="reward-admin-pill ${item.active ? 'is-live' : 'is-hidden'}">${item.active ? 'IN STORE' : 'HIDDEN'}</span></div><div class="reward-admin-price"><i data-lucide="coins" aria-hidden="true"></i> ${item.price.toLocaleString()} <small>coins</small></div><div class="reward-admin-description">${esc(item.description)}</div><div class="reward-admin-meta">${item.type === 'time' ? `<span class="reward-admin-pill">${item.time_minutes} minutes · ${esc(mediaLabels[item.media_type] || item.media_type)}</span>` : `<span class="reward-admin-pill">${esc(item.type)}</span>`}<span class="reward-admin-pill">${item.daily_limit} per child / day</span></div><div class="reward-admin-actions"><button class="btn btn-secondary" data-reward-edit="${esc(item.id)}"><i data-lucide="pencil" aria-hidden="true"></i> Edit reward</button><button class="btn btn-secondary" data-reward-toggle="${esc(item.id)}"><i data-lucide="${item.active ? 'eye-off' : 'eye'}" aria-hidden="true"></i> ${item.active ? 'Hide' : 'Show in Store'}</button></div></div></article>`).join('') || '<p class="settings-hint">No rewards yet. Select Add Reward to create one.</p>';
    for (const control of catalog.querySelectorAll('[data-reward-edit]')) control.addEventListener('click', () => open(value.items.find(item => item.id === control.dataset.rewardEdit)));
    for (const control of catalog.querySelectorAll('[data-reward-toggle]')) {
      const item = value.items.find(item => item.id === control.dataset.rewardToggle), requestId = crypto.randomUUID();
      control.addEventListener('click', () => perform({ id: requestId, ...catalogCommand(item, !item.active) }));
    }
    const select = el('econ-purchase-sel'), selected = select.value;
    select.replaceChildren(...[{ studentId: '', name: 'All children' }, ...value.balances].map(row => { const option = node('option', '', row.name); option.value = row.studentId; return option; }));
    select.value = value.balances.some(row => row.studentId === selected) ? selected : '';
    const purchases = el('econ-purchases'); purchases.replaceChildren();
    const page = value.redemptions.slice(0,50);
    const pending = el('reward-pending'), count = page.filter(row => row.status === 'pending').length;
    pending.hidden = !count; pending.textContent = count;
    pending.title = count + ' pending on this page';
    for (const record of page) {
      const row = node('div', 'purchase-row'), student = value.balances.find(child => child.studentId === record.student_id);
      const details = node('div');
      details.append(node('strong', '', (student?.name || 'Archived student') + ' · ' + record.item.name),
        node('p', '', coinsLabel(record.coins_spent) + ' · ' + new Date(record.purchased_at).toLocaleString()));
      row.append(details,node('span','purchase-state',record.status === 'pending' ? 'Needs review' : record.status));
      if (record.status === 'pending') for (const kind of ['fulfill','refund']) {
        const id = crypto.randomUUID(); row.append(button(kind === 'fulfill' ? 'Mark fulfilled' : 'Refund coins', () => perform({ id, kind, redemptionId: record.id, revision: record.revision })));
      }
      purchases.append(row);
    }
    if (!value.redemptions.length) purchases.append(node('p', '', 'No rewards purchased yet.'));
    if (offset) purchases.append(button('Newer redemptions', () => { offset = Math.max(0, offset - 50); void load(); }));
    if (value.redemptions.length > 50) purchases.append(button('Older redemptions', () => { offset += 50; void load(); }));
    window.lucide?.createIcons();
  }
  async function load() {
    if (!active || loading || earningsSaving) return;
    const epoch = generation, studentId = el('econ-purchase-sel').value;
    loading = true; el('cloud-economy-refresh').disabled = true; el('reward-catalog-add').disabled = true;
    el('cloud-economy-status').textContent = 'Loading balances and rewards…';
    try {
      const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'list-store', studentId: studentId || null, offset }) });
      const value = await response.json(); if (!response.ok) throw new Error(value.error || 'Economy could not connect.');
      if (!active || generation !== epoch) return;
      data = value; render(value); el('cloud-economy-status').textContent = `Updated ${new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}`;
    } catch (error) { if (active && generation === epoch) { el('cloud-economy-status').textContent = `${error.name === 'TimeoutError' ? 'Loading took too long.' : error.message} Use Refresh to try again.${data ? ' Showing the last loaded values.' : ''}`; } }
    finally { loading = false; el('cloud-economy-refresh').disabled = false; el('reward-catalog-add').disabled = !data; if (active && generation !== epoch) void load(); }
  }
  el('reward-catalog-add').addEventListener('click', () => open());
  for (const id of ['reward-catalog-close','reward-catalog-cancel']) el(id).addEventListener('click', close);
  el('reward-catalog-type').addEventListener('change', fields);
  el('reward-catalog-form').addEventListener('submit', async event => {
    event.preventDefault(); if (saving || !active) return;
    const itemId = editing?.id || (editing = { id: crypto.randomUUID(), revision: 0 }).id;
    const input = { id: editId, itemId, revision: editing.revision, kind: 'catalog', type: el('reward-catalog-type').value,
      name: el('reward-catalog-name').value, description: el('reward-catalog-description').value, icon: el('reward-catalog-icon').value,
      price: Number(el('reward-catalog-price').value), mediaType: el('reward-catalog-media').value, minutes: Number(el('reward-catalog-minutes').value),
      dailyLimit: Number(el('reward-catalog-limit').value), order: Number(el('reward-catalog-order').value), active: el('reward-catalog-active').checked };
    saving = true; el('reward-catalog-save').disabled = true;
    try { await mutate('store-command', input); close(); await load(); }
    catch (error) { el('reward-catalog-error').textContent = error.message; }
    finally { saving = false; el('reward-catalog-save').disabled = false; }
  });
  el('cloud-economy-refresh').addEventListener('click', load);
  el('econ-purchase-sel').addEventListener('change', () => { offset = 0; generation++; void load(); });
  return {
    update() {
      challenges.update();
      if (active && !gifting && !saving && !earningsSaving && !earningsDirty && !modal.classList.contains('active')) void load();
    },
    setActive(value) {
      active = value; generation++;
      syncChallenges();
      if (active) void load();
      else { close(); data = null; reviewed = null; note.textContent = ''; gift.reset(); recipients.replaceChildren(); previewGift(); }
    }
  };
}
