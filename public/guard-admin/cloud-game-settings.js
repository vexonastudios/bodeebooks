import { setupWindowsApproval } from './cloud-game-approvals.js';
import { FAMILY_GAME_PREVIEWS } from './cloud-games-catalog.js';

export function createGameSettings({
  request, getRoom, isFresh, setEditing, node, icons, heading, button, status, formArea, preview, refresh, gameMessage,
}) {
  function openSettings(children, gameKey) {
    const targets = structuredClone(Array.isArray(children) ? children : [children]);
    if (!targets.length) return;
    const group = Array.isArray(children), child = targets[0], date = getRoom().date;
    const remaining = new Map(targets.map(target => [target.id,target]));
    let draft = null, saving = false, approvals;
    setEditing(true); formArea.replaceChildren();
    const opener = document.activeElement;
    const dialog = node('dialog', '', 'cloud-game-dialog cloud-game-editor');
    const title = group ? 'Family Games — all children' : child.name + ' — Family Games';
    dialog.setAttribute('aria-label', title);
    const form = node('form', '', 'cloud-game-settings');
    const top = node('header', '', 'cloud-game-settings-header');
    const close = button('Close', () => dialog.close(), false, 'x'); close.setAttribute('aria-label','Close game settings');
    const titleHeading = heading('h3', title, 'sliders-horizontal'); titleHeading.tabIndex = -1; titleHeading.autofocus = true;
    top.append(titleHeading,close);
    const body = node('div', '', 'cloud-game-settings-body');
    if (group) body.append(node('p', targets.length + ' children: ' + targets.map(c => c.name).join(', '), 'cloud-game-settings-targets'),
      node('p', 'Starts with ' + child.name + '’s settings. Saving applies every choice below to all ' + targets.length + ' children. You can still edit each child separately.', 'cloud-note'));
    const fields = node('div', '', 'cloud-game-settings-grid'); body.append(fields);
    const field = (label, name, type, value) => {
      const wrap = node('label', label, type === 'checkbox' ? 'cloud-game-check' : 'cloud-game-field'), input = document.createElement('input'); input.name = name; input.type = type;
      if (type === 'checkbox') input.checked = value; else input.value = value;
      if (type === 'checkbox') wrap.prepend(input); else wrap.append(input); fields.append(wrap); return input;
    };
    field('Enable family games', 'enabled', 'checkbox', child.settings.enabled);
    const gameChoices=node('fieldset','','cloud-game-choices');
    gameChoices.append(node('legend',group?'Games all children may play':'Games this child may play'),
      node('p','Uncheck a game to hide and block it. Game hours and school rules still apply.','cloud-note'));
    const availableGames=[['bodee-bikes','Bodee Bikes','BMX racing · 2–12 players · Private family races'],['tabletop-chess','Chess','Strategy board game'],['tabletop-connect-four','Connect Four','Four-in-a-row board game'],['tabletop-checkers','Checkers','Classic board game'],['tabletop-fleet-battle','Fleet Battle','Battleship-style board game'],...FAMILY_GAME_PREVIEWS.map(game=>[game.id,game.name,game.description])];
    // A parent coming from App Launcher should see this game beside the
    // master switch, even on a short phone screen. Use the same saved value.
    let requested = null;
    for (const [key,name,description] of availableGames) {
      const item = node('div','','cloud-game-choice'), label = node('label','','cloud-game-check');
      const copy = node('span'), check = document.createElement('input');
      check.type = 'checkbox'; check.name = 'game'; check.value = key;
      check.checked = !(child.settings.blockedGames || []).includes(key);
      copy.append(node('strong', key === gameKey ? 'Allow ' + name : name));
      if (key !== gameKey) copy.append(node('small',description,'cloud-note'));
      label.append(check,copy); item.append(label);
      if (FAMILY_GAME_PREVIEWS.some(game => game.id === key)) {
        const show = button('Preview', () => preview(key,show), false, 'eye');
        show.setAttribute('aria-label','Preview ' + name); item.append(show);
      }
      if (key === gameKey) {
        requested = check;
        fields.append(item);
        gameChoices.querySelector('legend').textContent = 'Other games this child may play';
      } else gameChoices.append(item);
    }
    body.append(gameChoices);
    const minutes = field('Daily minutes (0–240)', 'dailyMinutes', 'number', child.settings.dailyMinutes); minutes.min = '0'; minutes.max = '240'; minutes.required = true;
    field('Finish required schoolwork first', 'requireSchool', 'checkbox', child.settings.requireSchool);
    field('Bypass schoolwork today only', 'unlock', 'checkbox', child.settings.unlockDate === date);
    const opens = field('Opens', 'start', 'time', child.settings.start); opens.required = true;
    const ends = field('Closes (blank means midnight)', 'end', 'time', child.settings.end === '24:00' ? '' : child.settings.end);
    const days = node('fieldset'); days.append(node('legend','Allowed days'));
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach((day,index) => { const label = node('label', day), check = document.createElement('input'); check.type = 'checkbox'; check.name = 'day'; check.value = index; check.checked = child.settings.days.includes(index); label.prepend(check); days.append(label); });
    const dayPresets = node('div', '', 'cloud-game-day-presets');
    for (const [label,values] of [['Every day',[0,1,2,3,4,5,6]],['Weekdays',[1,2,3,4,5]],['Weekends',[0,6]]]) dayPresets.append(button(label, () => {
      days.querySelectorAll('input').forEach(input => { input.checked = values.includes(Number(input.value)); });
    }));
    body.append(days,dayPresets,node('p', 'Hours use ' + getRoom().timeZone + '. These choices also update Daily Plan. A schoolwork bypass lasts today only; time limits, allowed hours and chores still apply.', 'cloud-note'));
    const saveLabel = group ? 'Save for all ' + targets.length + ' children' : 'Save settings';
    const save = button(saveLabel, () => {}, false, 'save'); save.classList.add('btn-primary'); save.type = 'submit';
    const cancel = button('Cancel', () => dialog.close());
    const review = button('Review latest settings', async () => { dialog.close(); await refresh(); if (isFresh()) openSettings(group ? getRoom().children : getRoom().children.find(c => c.id === child.id) || [], gameKey); }); review.hidden = true;
    const actions = node('div', '', 'cloud-game-actions'); actions.append(cancel,review,save);
    const message = node('p', '', 'cloud-game-settings-feedback'); message.setAttribute('role','status'); message.setAttribute('aria-live','polite');
    const footer = node('footer', '', 'cloud-game-settings-footer'); footer.append(message,actions);
    form.append(top,body,footer);
    const collectApprovals = setupWindowsApproval({room:getRoom(), targets, form, body, footer, save, saveLabel, request, node, button});
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (saving) return;
      if (!draft) {
        approvals = collectApprovals();
        if (!approvals) return;
        const values = new FormData(form);
        draft = { enabled:values.has('enabled'), requireSchool:values.has('requireSchool'), dailyMinutes:Number(values.get('dailyMinutes')), start:values.get('start'), end:values.get('end') || '24:00', days:values.getAll('day').map(Number), unlockDate:values.has('unlock') ? date : null, blockedGames:availableGames.map(([key])=>key).filter(key=>!values.getAll('game').includes(key)) };
        if (!draft.days.length || draft.start >= draft.end) {
          message.textContent = !draft.days.length ? 'Choose at least one allowed day.' : 'Choose a closing time after the opening time, or leave it blank for midnight.';
          message.dataset.state = 'error'; (!draft.days.length ? days.querySelector('input') : ends).focus(); draft = null; return;
        }
      }
      saving = true; save.disabled = cancel.disabled = close.disabled = true;
      body.querySelectorAll('input,button').forEach(control => { control.disabled = true; });
      message.dataset.state = ''; const errors = []; let conflict = false;
      for (const target of remaining.values()) {
        message.textContent = 'Saving ' + target.name + '…';
        try {
          const windowsApproval = approvals.get(target.id);
          const receipt = await request('settings', {studentId:target.id,revision:target.revision,expectedSettings:target.settings,settings:draft,
            ...(windowsApproval ? {windowsApproval} : {})});
          if (windowsApproval && receipt?.approvalSaved !== true) throw Object.assign(Error('Approval was not confirmed.'),{status:409});
          if (receipt?.saved !== true) throw new Error('The save was not confirmed. Please retry.');
          remaining.delete(target.id);
        } catch (error) { errors.push(target.name + ': ' + gameMessage(error)); conflict ||= error.status === 409; }
      }
      saving = false; cancel.disabled = close.disabled = false;
      if (!remaining.size) {
        dialog.close(); await refresh();
        status.textContent = group ? 'Settings saved for all ' + targets.length + ' children.' : 'Settings saved for ' + child.name + '.';
      } else {
        message.dataset.state = 'error';
        message.textContent = (group ? (targets.length - remaining.size) + ' of ' + targets.length + ' saved. ' : '') + errors.join(' ') + (conflict ? ' Review the latest settings before trying again.' : ' Retry keeps these choices and only saves children still waiting.');
        save.textContent = group ? 'Retry remaining (' + remaining.size + ')' : 'Retry save'; save.disabled = conflict;
        cancel.textContent = 'Close'; review.hidden = !conflict;
      }
    });
    dialog.append(form); formArea.append(dialog); icons(); dialog.showModal();
    requested?.focus({preventScroll:true});
    dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
    dialog.addEventListener('close', () => { dialog.remove(); const editing = !!formArea.querySelector('dialog[open]'); setEditing(editing); if (!editing && opener?.isConnected) opener.focus({preventScroll:true}); });
  }
  function openExtraTime(child) {
    setEditing(true); formArea.replaceChildren();
    const opener = document.activeElement;
    const dialog = node('dialog', '', 'cloud-game-dialog'); dialog.setAttribute('aria-label', `Extra game time for ${child.name}`);
    const panel = node('div', '', 'cloud-game-settings');
    panel.append(heading('h3', `Extra game time for ${child.name}`, 'clock-3'),
      node('p', `Choose extra minutes for today (${getRoom().date}). This does not change ${child.name}’s regular daily limit or bypass school, chore, or game-hour rules.`, 'cloud-note'));
    const actions = node('div', '', 'cloud-game-actions');
    const message = node('p'); message.setAttribute('role', 'status');
    let pendingGrant = null;
    for (const minutes of [15,30,60]) {
      const grant = button(`+${minutes} minutes`, async () => {
        if (!pendingGrant || pendingGrant.minutes !== minutes) pendingGrant = {requestId:crypto.randomUUID(),studentId:child.id,minutes};
        [...actions.querySelectorAll('button')].forEach(control => { control.disabled = true; });
        message.textContent = 'Saving extra game time…';
        try {
          await request('add-time', pendingGrant);
          pendingGrant = null; dialog.close(); await refresh();
        } catch (error) {
          message.textContent = `${error.message} Retry the same amount if the response was interrupted.`;
          if (error.status >= 400 && error.status < 500 && ![408,429].includes(error.status)) pendingGrant = null;
        } finally { [...actions.querySelectorAll('button')].forEach(control => { control.disabled = false; }); }
      }, false, 'clock-plus');
      actions.append(grant);
    }
    actions.append(button('Cancel', () => dialog.close(), false, 'x'));
    panel.append(actions, message); dialog.append(panel); formArea.append(dialog); icons(); dialog.showModal();
    dialog.addEventListener('close', () => { setEditing(false); formArea.replaceChildren(); opener?.focus({preventScroll:true}); });
  }

  return { openSettings, openExtraTime };
}
