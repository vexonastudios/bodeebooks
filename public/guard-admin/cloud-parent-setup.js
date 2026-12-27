import { artworkCollection } from './cloud-starter-gallery.js';
import { inlineSchoolHours } from './cloud-school-hours-form.js';
import { setupChildGuide } from './cloud-child-setup.js';
import { decorateSetup, inlineChildren, inlineSchool, lockControls, setupSections } from './cloud-setup-controls.js';
const learning = [
  ['music','Music','Listen to music you approve.'],['videos','Videos','Watch entertainment you approve.'],
  ['typing','Typing School','Keyboard lessons and speed tests.'],['logic','Logic Lab','Reasoning puzzles.'],['words','Confused Words','Practice commonly mixed-up words.'],
  ['geography','Geography','Maps and capital memory.'],['spelling','Spelling','Weekly words and science terms.','spelling'],
  ['vocabulary','Vocabulary','Learn and review word meanings.','vocabulary'],['poems','Poem Memorization','Practice and record poems.','poems'],['quizzes','Quizzes','Quizzes you assign.','quizzes'],
  ['reading','Reading Log','Track books and reading.'],['notebook','Notebook','Writing saved on the child’s computer.'],['spanish','Spanish','Built-in language practice.'],['piano','Piano','Play and record locally.'],
  ['art-studio','Art Studio','Drawing saved on the child’s computer.'],['worksheets','Worksheets','Print from your approved library.','worksheets'],['learning-videos','Learning Videos','Watch your approved lessons.','learning-videos'],
  ['math-coach','Math Coach','Show the help screen. Set parent permission and limits in Math Coach.','math-coach'],['coloring-studio','Coloring Studio','Show the studio. Set generation permission and limits in Coloring Studio.','coloring-studio']
];
const tour = [
  ['overview','Controls','See connected computers and current activity.'],['messages','Messages','Send a note, image or voice message.'],['screenshots','Screenshots','Request a screenshot when you need one. Unkept images expire after three days.'],
  ['students','Students','Add children and choose their school.'],['subjects','Activity library','Add and edit school websites, activities and offline work.'],['grades','Papers','Review work and save grades.'],
  ['calendar','Calendar / Schedule','Set school hours, days off and vacations.'],['math-coach','Math Coach','Approve access and set question limits.'],['learning-videos','Learning videos','Review and arrange your lesson library.'],
  ['spelling','Spelling','Set weekly words.'],['vocabulary','Vocabulary','Choose word lists.'],['poems','Poems','Assign poems and review recordings.'],['quizzes','Quizzes','Create and assign quizzes.'],['worksheets','Worksheets','Approve, upload and organize printable pages.'],
  ['music','Music','Review your approved music.'],['videos','Free-time videos','Review your approved entertainment.'],['audiobooks','Audiobooks','Manage the listening library.'],['family-games','Family Games','Choose when children can play together.'],
  ['documents','Documents','Manage family files.'],['coloring-studio','Coloring Studio','Set image generation limits and review shared pages.'],['reports','Reports','Review study time and practice results.'],['browsing','Browsing Activity','Review reported school browsing.'],['economy','Economy','Choose rewards and coin settings.'],['apps','App Launcher','Manage allowed apps.'],['settings','Settings','Revisit setup and family settings.']
];
const titles = ['Your children','School','Calendar & school hours','Daily activities','Learning tools','Starter content','Parent controls','Ready'];
function node(tag, text = '', className = '') { const result = document.createElement(tag); result.textContent = text; result.className = className; return result; }
export function setupParentGuide({ endpoint, getSnapshot, navigate, mutate }) {
  const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = '/guard-admin/cloud-parent-setup.css'; document.head.append(style);const hoursStyle=document.createElement('link');hoursStyle.rel='stylesheet';hoursStyle.href='/guard-admin/cloud-school-hours.css';document.head.append(hoursStyle);const galleryStyle=document.createElement('link');galleryStyle.rel='stylesheet';galleryStyle.href='/guard-admin/cloud-starter-gallery.css';document.head.append(galleryStyle);
  const dialog = node('dialog', '', 'parent-setup-dialog'); dialog.setAttribute('aria-labelledby','parent-setup-title');
  const form = node('div','','setup-frame'), header = node('header'), heading = node('h2','Set up your family'), progress = node('p','','setup-progress'); heading.id='parent-setup-title';
  const body = node('div','','setup-body'), error = node('p','','setup-error'), footer = node('footer'); error.setAttribute('role','alert');
  const back = action('Back', () => move(-1)), later = action('Save and close', () => saveAndClose()), next = action('Next', () => move(1),'btn btn-primary');
  header.append(progress,heading); footer.append(later,back,next); form.append(header,body,error,footer); form.onsubmit = event => event.preventDefault(); dialog.append(form); document.body.append(dialog);
  let state = null, loading = false, loaded = false, busy = false, previousFocus;
  let pendingFields=[];
  const sections=setupSections({dialog,body,footer,navigate});
  const childGuide = setupChildGuide({ request, getSnapshot, learning, navigate, mutate, onSaved: child => {
    if (state) { state.children ||= []; const index=state.children.findIndex(row=>row.id===child.studentId); const row={id:child.studentId,completed:child.completed}; if(index<0)state.children.push(row);else state.children[index]=row; }
    renderChildren();
    if(dialog.open&&state?.step===7)render();
  }});
  const launch = action('Setup guide', () => open(), 'btn btn-secondary'); launch.id='parent-setup-guide'; document.querySelector('#tab-settings .tab-header')?.append(launch);
  const settings = document.getElementById('tab-settings'); const panel = node('section','','cloud-panel');
  panel.append(node('h2','Family defaults'),node('p','Choose the starting settings for all children. Each child can have different choices.'),action('Open setup guide',()=>open(0),'btn btn-primary'),action('Activity switches',()=>open(3)),action('Starter content',()=>open(5)));
  const childPanel=node('div');panel.append(childPanel);
  settings?.querySelector('.tab-header')?.after(panel);
  dialog.addEventListener('cancel',event=>{event.preventDefault();void saveAndClose();});
  dialog.addEventListener('close',()=>{body.querySelectorAll('iframe').forEach(frame=>frame.remove());previousFocus?.focus();});
  function action(label, callback, className='btn btn-secondary') { const button=node('button',label,className); button.type='button'; button.onclick=()=>void callback(); return button; }
  async function request(action, data={}) {
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
    const value=await response.json();if(!response.ok)throw Error(value.error||'Setup could not be saved.');return value;
  }
  async function open(step) {
    if(loading||busy||childGuide.isOpen()||dialog.open)return; loading=true;launch.disabled=true;
    try { state=await request('get-setup');if(Number.isInteger(step))state.step=step;previousFocus=document.activeElement;render();dialog.showModal(); }
    catch(failure){launch.title=failure.message;launch.textContent='Retry setup guide';}
    finally{loading=false;launch.disabled=false;}
  }
  async function persist() {
    busy=true;error.textContent='';progress.textContent='Saving your choices…';
    let unlock=()=>{};
    try{for(const save of pendingFields)await save();unlock=lockControls(form);state=await request('save-setup',{...state,guideVersion:2,catalogVersion:state.catalog.version});renderChildren();launch.textContent=state.completed?'Setup guide':'Continue setup';decorateSetup(panel);return true;}
    catch(failure){error.textContent=failure.message;return false;}
    finally{busy=false;progress.textContent=`Step ${state.step+1} of ${titles.length}`;unlock();back.disabled=state.step===0;decorateSetup(dialog);}
  }
  async function saveAndClose(){if(busy)return;if(await persist())dialog.close();}
  async function move(direction){if(busy)return;const before=state.step;
    if(direction===1&&before===7){
      // Finish every child within this family flow, preserving personal choices.
      // Partial saves can be retried without resetting a completed child.
      busy=true;error.textContent='';const unlock=lockControls(form);
      try{
        for(const child of (getSnapshot()?.students||[]).filter(row=>!row.archived_at)){
          if(state.children?.some(saved=>saved.id===child.id&&saved.completed))continue;
          const choices=await request('get-child-setup',{studentId:child.id});
          if(!choices.completed)await request('save-child-setup',{...choices,step:3,completed:true});
          state.children ||= [];const saved=state.children.find(row=>row.id===child.id);
          if(saved)saved.completed=true;else state.children.push({id:child.id,completed:true});
        }
      }catch(failure){error.textContent=failure.message;return;}
      finally{busy=false;unlock();}
      const wasComplete=state.completed;state.completed=true;
      if(await persist())dialog.close();else state.completed=wasComplete;return;
    }
    state.step=Math.max(0,Math.min(7,state.step+direction));if(await persist())render();else {state.step=before;progress.textContent=`Step ${before+1} of ${titles.length}`;back.disabled=before===0;}
  }
  async function showSection(tab, callback){if(busy||!await persist())return;try{if(callback)callback();else sections.open(tab);}catch(failure){error.textContent=failure.message;}}
  function link(label,tab,callback){return action(label,()=>showSection(tab,callback),'btn btn-secondary setup-section-link');}
  function text(copy){body.append(node('p',copy,'setup-copy'));}
  function toggle(id,title,copy,tab){const row=node('label','','setup-choice'),input=document.createElement('input');input.type='checkbox';
    if(!(id in state.features))state.features[id]=true;
    input.checked=state.features[id];input.onchange=()=>{state.features[id]=input.checked;};
    const content=node('span');content.append(node('strong',title),node('small',copy));row.append(input,content);body.append(row);
    if(tab)body.append(link(`Set up ${title}`,tab));
  }
  function render(){dialog.classList.toggle('setup-calendar-step',state.step===2);pendingFields=[];body.replaceChildren();error.textContent='';heading.textContent=titles[state.step];progress.textContent=`Step ${state.step+1} of ${titles.length}`;back.disabled=state.step===0;next.textContent=state.step===7?'Finish setup':'Save and next';
    const snapshot=getSnapshot(),children=(snapshot?.students||[]).filter(child=>!child.archived_at);
    if(state.step===0){text('Add all your children here. We’ll set them up together.');
      pendingFields.push(inlineChildren({host:body,getSnapshot,mutate,onError:failure=>{error.textContent=failure.message;}}));
      const account=node('a','Download the child app','btn btn-secondary');account.href='/guard/account/';account.target='_blank';account.rel='noopener';body.append(account);
    }else if(state.step===1){text('Abeka, BJU, another website, or no online school. Choose separately for each child.');
      children.forEach(student=>pendingFields.push(inlineSchool({host:body,student,getSnapshot,mutate,onError:failure=>{error.textContent=failure.message;}})));
      if(!children.length)body.append(action('Add a child first',()=>move(-1)));
      body.append(link('Manage activities & websites','subjects'));
    }else if(state.step===2){text('Set the calendar for your family. These settings apply to all children.');
      pendingFields.push(inlineSchoolHours({host:body,getSnapshot,mutate}));
      body.append(link('View calendar & add days off','calendar'));
    }else if(state.step===3){text('Choose the default for all children. You can change it for each child later. The questions are built in.');
      toggle('verse','Daily Verse','A Bible verse and question each day.');toggle('riddle','Brain Teaser','A daily thinking challenge.');
      body.append(node('h3','Track chores and routines in BodeeGuard?'));
      text('Assign chores, approve completed work, and optionally require them before games and videos. You can skip this if your family uses another chore system.');
      let choreChoice=state.chores?.chosen?state.chores.enabled:null,choreRequest=null;
      for(const [value,label]of [[true,'Use Chores & Routines'],[false,'Skip for now']]){const row=node('label','','setup-choice'),input=node('input');input.type='radio';input.name='setup-chores';input.checked=choreChoice===value;input.onchange=()=>{choreChoice=value;choreRequest=null;};row.append(input,node('span',label));body.append(row);}
      pendingFields.push(async()=>{
        if(choreChoice===null)throw Error('Choose Use Chores & Routines or Skip for now.');
        if(state.chores?.chosen&&state.chores.enabled===choreChoice)return;
        choreRequest ||= {operation:'settings',requestId:crypto.randomUUID(),revision:state.chores?.revision||0,enabled:choreChoice};
        const saved=await request('chores',choreRequest);state.chores={enabled:saved.enabled,revision:saved.revision,chosen:true};choreRequest=null;
        window.dispatchEvent(new Event('cloud-chores-setting-saved'));
      });
    }else if(state.step===4){text('Choose family defaults. A child’s personal choices take priority. Assignments and limits still apply.');learning.forEach(([id,title,copy,tab])=>toggle(id,title,copy,tab));
    }else if(state.step===5){text('Approve items for your family library. In child setup, choose which ones each child can use.');
      for(const collection of state.catalog.collections){const section=node('section','','setup-collection');section.append(node('h3',collection.title));
        if(!collection.items.length){section.append(node('p','No starter collection published yet.','setup-copy'));body.append(section);continue;}
        const details=node('details'),summary=node('summary',`Preview ${collection.items.length} items`);details.append(summary);
        const selected=new Set(state.contentChoices[collection.id]?.decision==='approved'?state.contentChoices[collection.id].items:collection.items.map(item=>item.id));
        if(collection.id==='artwork')artworkCollection({section,items:collection.items,selected,onChange:()=>{if(state.contentChoices.artwork?.decision==='approved')state.contentChoices.artwork.items=[...selected];},request});
        else collection.items.forEach(item=>{const card=node('div','','setup-preview'),label=node('label','','setup-item'),check=node('input');check.type='checkbox';check.checked=selected.has(item.id);check.onchange=()=>{check.checked?selected.add(item.id):selected.delete(item.id);if(state.contentChoices[collection.id]?.decision==='approved')state.contentChoices[collection.id].items=[...selected];};
          label.append(check,node('strong',item.title));card.append(label,node('p',item.description||''));
          const previewHost=node('div'),previewButton=action(item.youtubeId?'Play preview':'View page',async()=>{
            if(previewHost.childElementCount){previewHost.replaceChildren();previewButton.textContent=item.youtubeId?'Play preview':'View page';return;}
            previewButton.disabled=true;
            try{if(item.youtubeId){const frame=node('iframe');frame.title=item.title;frame.sandbox='allow-scripts allow-same-origin';frame.allow='autoplay; encrypted-media; fullscreen';frame.src=`/guard-admin/cloud-learning-player.html#${new URLSearchParams({video:item.youtubeId,start:'0'})}`;previewHost.append(frame);}
              else{const file=await request('preview-starter',{itemId:item.id});if(!card.isConnected)return;const img=node('img');img.alt=item.title;img.src=`data:${file.mime};base64,${file.data}`;previewHost.append(img);}previewButton.textContent='Close preview';
            }catch(failure){error.textContent=failure.message;}finally{previewButton.disabled=false;}
          });card.append(previewButton,previewHost);details.append(card);
        });if(collection.id!=='artwork')section.append(details);
        details.addEventListener('toggle',()=>{if(!details.open)details.querySelectorAll('iframe').forEach(frame=>frame.remove());});
        for(const [decision,label]of [['approved','Approve this collection'],['declined','Skip this collection']]){const row=node('label','','setup-choice'),input=document.createElement('input');input.type='radio';input.name=`starter-${collection.id}`;input.checked=state.contentChoices[collection.id]?.decision===decision;
          input.onchange=()=>{state.contentChoices[collection.id]={decision,version:state.catalog.version,items:decision==='approved'?[...selected]:[]};};row.append(input,node('span',label));section.append(row);}
        body.append(section);
      }
    }else if(state.step===6){text('Use one Parent password for every child. It also works offline.');
      body.append(link(snapshot?.parentPassword?.configured?'Change Parent password':'Set Parent password','settings',()=>document.querySelector('#family-parent-password button')?.click()));
      for(const [tab,title,copy]of [['messages','Messages','Your notes pop up while children work.'],['screenshots','Screenshots','Take one on demand. Unkept screenshots expire after three days.'],['economy','Rewards','Choose coin rewards and spending options.'],['math-coach','AI limits','Decide whether Math Coach is available and set its daily limit.'],['coloring-studio','Image generation','Set render limits and sharing approval.']]){const row=node('div','','setup-child');row.append(node('strong',title),node('p',copy),link('Show me',tab));body.append(row);}
    }else{text('Review all your children, then finish once. Keep the family settings or personalize any child.');
      for(const child of children){const row=node('div','','setup-child setup-family-review');
        const school=({abeka:'Abeka Academy',bju:'BJU Press',none:'No online school',custom:'Custom school'})[child.main_school?.provider]||'School can be chosen later';
        row.append(node('strong',child.name),node('p',`${child.grade?`Grade ${child.grade} · `:''}${school}`),
          action('Review child choices',()=>childGuide.open(child.id,1)));
        body.append(row);
      }
      body.append(node('h3','Your choices'));
      body.append(node('p',`${Object.values(state.features).filter(Boolean).length} activities on · ${Object.values(state.contentChoices).filter(choice=>choice.decision==='approved').length} starter collections approved`));
      const details=node('details'),summary=node('summary','Tour every dashboard section');details.append(summary);
      for(const [tab,title,copy]of tour){if(!document.querySelector(`.nav-item[data-tab="${tab}"]`))continue;const row=node('div','','setup-tour-row');row.append(node('strong',title),node('p',copy),link('Show me',tab));details.append(row);}body.append(details);
    }
    body.scrollTop=0;decorateSetup(dialog);
  }
  function renderChildren(){
    childPanel.replaceChildren(node('h3','Child setup'));
    for(const child of (getSnapshot()?.students||[]).filter(row=>!row.archived_at)){
      const completed=state?.children?.some(row=>row.id===child.id&&row.completed),row=node('div','','setup-child');
      row.append(node('strong',child.name),node('span',completed?'Setup complete':'Uses family defaults until you personalize them'),action(completed?'Edit child choices':'Set up child',()=>openChild(child.id)));
      childPanel.append(row);
    }
    decorateSetup(panel);
  }
  async function openChild(studentId){if(loading||busy||dialog.open||childGuide.isOpen())return;await childGuide.open(studentId);}
  return { openChild, afterAssignment: renderChildren, async startOnce(){renderChildren();if(loaded||loading||!getSnapshot())return;loaded=true;loading=true;
    try{state=await request('get-setup');renderChildren();if(!state.completed){previousFocus=document.activeElement;render();dialog.showModal();launch.textContent='Continue setup';}}
    catch{launch.textContent='Open setup guide';}finally{loading=false;}
  } };
}
