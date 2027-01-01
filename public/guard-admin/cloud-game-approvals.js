import { FAMILY_GAME_PREVIEWS } from './cloud-games-catalog.js';

// Settings use the draft choices. A family review uses each child's own saved
// choices, never the first child's schedule or a household-wide wildcard.
export function pendingApprovals(room, children = room.children, draft) {
  return FAMILY_GAME_PREVIEWS.flatMap(({id:gameKey,name}) => {
    const digest = room.licenseDigests?.[gameKey];
    if (!digest) return [];
    const targets = children.filter(child => {
      const settings = draft || child.settings;
      return settings.enabled && !settings.blockedGames?.includes(gameKey) && child.acceptedGameTerms?.[gameKey] !== digest;
    });
    return targets.length ? [{gameKey,name,digest,targets}] : [];
  });
}

async function loadTerms(request, room) {
  const response = await request('license', {operation:'review-all'});
  const texts = new Map();
  for (const [key,digest] of Object.entries(room.licenseDigests || {})) {
    const row = response?.agreements?.find(entry => entry.gameKey === key);
    if (!row || row.digest !== digest || typeof row.terms !== 'string' || !row.terms.trim()) {
      throw Error('The Windows terms changed. Close and refresh Family Game Room.');
    }
    texts.set(key,row.terms);
  }
  return texts;
}

function termsDetails(node, group, texts) {
  const details = node('details','','game-terms-details');
  const terms = node('div',texts.get(group.gameKey),'game-license-text');
  terms.tabIndex = 0;
  details.append(node('summary',group.name + ' terms'),terms);
  return details;
}

export function setupWindowsApproval({room, targets, form, body, footer, save, saveLabel, request, node, button}) {
  const panel = node('section','','game-terms-panel');
  const notice = node('div','','game-terms-notice');
  const summary = node('span');
  const review = button('Review terms',() => {
    panel.scrollIntoView({block:'center'});
    panel.querySelector('summary,button')?.focus({preventScroll:true});
  });
  notice.append(summary,review);
  footer.prepend(notice);
  body.append(panel);
  let texts, loading = false, failure, groups = [], previous = '';
  function update() {
    const enabled = form.elements.enabled.checked;
    const blockedGames = [...form.querySelectorAll('[name=game]:not(:checked)')].map(box=>box.value);
    groups = pendingApprovals(room,targets,{enabled,blockedGames});
    const key = groups.map(group=>group.gameKey).join(',');
    panel.hidden = notice.hidden = !groups.length;
    save.disabled = !!groups.length && !texts;
    save.textContent = groups.length ? 'Save & approve' : saveLabel;
    if (!groups.length) { previous = ''; return; }
    summary.textContent = texts
      ? 'By saving, I accept the Windows terms for ' + groups.map(g=>g.name).join(', ') + '.'
      : failure || 'Loading Windows terms…';
    if (previous === key) return;
    previous = key;
    panel.replaceChildren(node('h4','Windows game approval'));
    if (!texts) {
      if (failure) panel.append(node('p',failure), button('Retry',load));
      else { panel.append(node('p','Loading terms…')); void load(); }
      return;
    }
    panel.append(node('p','These children can install the games and get updates under the same terms.','cloud-note'));
    for (const group of groups) {
      panel.append(termsDetails(node,group,texts),node('p',group.targets.map(c=>c.name).join(', '),'game-terms-children'));
    }
  }
  async function load() {
    if (loading) return;
    loading = true;
    failure = '';
    try { texts = await loadTerms(request,room); }
    catch (error) { failure = error.message || 'Could not load Windows terms.'; }
    finally {
      loading = false;
      previous = '';
      if (form.isConnected && !form.querySelector('[name=enabled]').disabled) update();
    }
  }
  form.addEventListener('change',event => {
    if (['game','enabled'].includes(event.target.name)) update();
  });
  update();
  return () => {
    update();
    if (save.disabled) return null;
    const byChild = new Map();
    for (const group of groups) {
      for (const child of group.targets) {
        if (!byChild.has(child.id)) byChild.set(child.id,{accepted:true,digests:{}});
        byChild.get(child.id).digests[group.gameKey] = group.digest;
      }
    }
    return byChild;
  };
}

export async function familyReview({room, request, dialog, current, node, button, finish}) {
  const groups = pendingApprovals(room);
  const header = node('header');
  const close = button('Close',()=>dialog.close(),false,'x');
  const body = node('div','','game-license-body');
  const status = node('p','Loading Windows terms…','cloud-note');
  status.setAttribute('role','status');
  const footer = node('footer');
  header.append(node('h3','Approve Windows games'),close);
  dialog.setAttribute('aria-label','Approve Windows games');
  dialog.append(header,body,status,footer);
  let saving = false;
  dialog.addEventListener('cancel',event=>{ if (saving) event.preventDefault(); });
  dialog.showModal();
  try {
    const terms = await loadTerms(request,room);
    if (!current()) return;
    status.textContent = '';
    body.append(node('p','Only games you’ve already allowed are listed. Schedules, blocked games and time limits stay the same.','cloud-note'));
    const choices = [];
    const save = button('Approve all',commit,false,'check');
    save.classList.add('btn-primary');
    footer.append(node('small','By approving, I accept the Windows terms for the selected games and children.'),save);
    for (const group of groups) {
      const section = node('section','','game-terms-panel');
      const fieldset = node('fieldset');
      const all = node('input');
      all.type = 'checkbox';
      all.checked = true;
      const everyone = node('label');
      everyone.append(all,node('strong','All listed children'));
      fieldset.append(node('legend',group.name),everyone);
      const members = group.targets.map(child=>{
        const box = node('input');
        box.type = 'checkbox';
        box.checked = true;
        const row = node('label');
        row.append(box,node('span',child.name));
        fieldset.append(row);
        return {box,id:child.id};
      });
      choices.push({gameKey:group.gameKey,digest:group.digest,members});
      fieldset.addEventListener('change',event=>{
        if (event.target === all) for (const member of members) member.box.checked = all.checked;
        const count = members.filter(m=>m.box.checked).length;
        all.checked = count === members.length;
        all.indeterminate = count > 0 && !all.checked;
        save.disabled = !choices.some(c=>c.members.some(m=>m.box.checked));
        save.textContent = choices.every(c=>c.members.every(m=>m.box.checked)) ? 'Approve all' : 'Approve selected';
        status.textContent = '';
      });
      section.append(fieldset,termsDetails(node,group,terms));
      body.append(section);
    }
    async function commit() {
      if (saving || !current()) return;
      const approvals = choices.map(({gameKey,digest,members})=>({
        gameKey,digest,studentIds:members.filter(m=>m.box.checked).map(m=>m.id)
      })).filter(row=>row.studentIds.length);
      if (!approvals.length) return;
      saving = save.disabled = close.disabled = true;
      body.querySelectorAll('fieldset').forEach(field=>{field.disabled=true;});
      status.textContent = 'Saving approvals…';
      try {
        const result = await request('license',{operation:'accept-all',accepted:true,approvals});
        if (!current()) return;
        if (result?.saved !== true) throw Error('The save was not confirmed.');
        finish(approvals);
        footer.replaceChildren();
        status.textContent = '';
        body.replaceChildren(node('h4','Windows games approved','game-license-success'));
        for (const item of approvals) {
          const group = groups.find(g=>g.gameKey===item.gameKey);
          body.append(node('strong',group.name),node('p',group.targets.filter(c=>item.studentIds.includes(c.id)).map(c=>c.name).join(', ')));
        }
        body.append(node('p','Children can choose Play in the updated Windows app.','cloud-note'));
        dialog.scrollTop = 0;
        close.focus();
      } catch (error) {
        if (!current()) return;
        const conflict = [404,409].includes(error.status);
        status.textContent = conflict ? 'Choices or terms changed. Close and refresh to review them.' : 'Could not confirm the save. Retry your selection.';
        save.disabled = conflict;
        body.querySelectorAll('fieldset').forEach(field=>{field.disabled=conflict;});
        status.scrollIntoView({block:'center'});
      } finally { saving = close.disabled = false; }
    }
  } catch (error) {
    if (current()) status.textContent = error.message || 'Could not load Windows terms. Close and try again.';
  }
}
