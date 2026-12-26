// Starter tasks are suggestions only; parents review every assignment.
export const CHORE_CATEGORIES = Object.freeze([["care","Personal care"],["home","Bedroom & home"],["kitchen","Kitchen"],["laundry","Laundry"],["outdoors","Pets & outdoors"],["routines","Daily routines"]]);
export const CHORE_LIBRARY = Object.freeze([
  Object.freeze({"id":"teeth-morning","category":"care","title":"Brush teeth (morning)","icon":"brush","instructions":"Brush your teeth, rinse your toothbrush, and leave the sink tidy.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"teeth-evening","category":"care","title":"Brush teeth (evening)","icon":"brush","instructions":"Brush your teeth before bed, rinse your toothbrush, and leave the sink tidy.","days":[0,1,2,3,4,5,6],"startTime":"19:00","dueTime":"20:30","coins":5}),
  Object.freeze({"id":"wash-face","category":"care","title":"Wash face","icon":"droplets","instructions":"Wash and dry your face, then hang up your towel.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"comb-hair","category":"care","title":"Comb or brush hair","icon":"sparkles","instructions":"Comb or brush your hair and put your hair supplies away.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"get-dressed","category":"care","title":"Get dressed","icon":"shirt","instructions":"Put on clean clothes and place pajamas where they belong.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"bath-shower","category":"care","title":"Take a bath or shower","icon":"bath","instructions":"Follow your family bath or shower routine and put clothes and towels away.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"pajamas","category":"care","title":"Get ready for bed","icon":"moon","instructions":"Put on pajamas and place dirty clothes in the laundry basket.","days":[0,1,2,3,4,5,6],"startTime":"19:00","dueTime":"20:30","coins":5}),
  Object.freeze({"id":"make-bed","category":"home","title":"Make the bed","icon":"bed-double","instructions":"Straighten the sheets and blanket, then arrange your pillow.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:30","coins":5}),
  Object.freeze({"id":"put-away-toys","category":"home","title":"Put away toys","icon":"blocks","instructions":"Return toys and games to their places and leave the floor clear.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"tidy-bedroom","category":"home","title":"Tidy bedroom","icon":"house","instructions":"Put belongings away, clear the floor, and check under the bed.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"clear-desk","category":"home","title":"Clear the desk","icon":"pencil-ruler","instructions":"Put pencils, papers, books, and supplies in their places.","days":[1,2,3,4,5],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"vacuum-floor","category":"home","title":"Sweep or vacuum the floor","icon":"brush-cleaning","instructions":"Pick up loose items, sweep or vacuum the agreed area, and put the supplies away.","days":[6],"startTime":"","dueTime":null,"coins":20}),
  Object.freeze({"id":"dust-surfaces","category":"home","title":"Dust shelves and surfaces","icon":"sparkles","instructions":"Dust the agreed shelves and surfaces using the supplies your parent chose.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"put-away-shoes","category":"home","title":"Put away shoes","icon":"footprints","instructions":"Pair up shoes and put them on the rack or in the agreed place.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"set-table","category":"kitchen","title":"Set the table","icon":"utensils","instructions":"Set out the plates, cups, napkins, and utensils needed for the meal.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"clear-table","category":"kitchen","title":"Clear the table","icon":"utensils-crossed","instructions":"Bring dishes to the kitchen and put away items left on the table.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"wipe-table","category":"kitchen","title":"Wipe the table","icon":"spray-can","instructions":"Wipe the tabletop with the supplies your parent chose and leave it dry.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"wash-dishes","category":"kitchen","title":"Wash the dishes","icon":"cooking-pot","instructions":"Wash the dishes assigned to you, rinse them, and tidy the sink.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":20}),
  Object.freeze({"id":"load-dishwasher","category":"kitchen","title":"Load the dishwasher","icon":"layout-grid","instructions":"Load the dishes your parent assigned and leave the counter tidy.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"unload-dishwasher","category":"kitchen","title":"Unload the dishwasher","icon":"archive-restore","instructions":"Put clean dishes in their places. Leave sharp or hard-to-reach items for a parent.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"take-out-trash","category":"kitchen","title":"Take out the trash","icon":"trash-2","instructions":"Empty the agreed trash bins, put the bags in the outdoor bin, and replace liners.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"sort-recycling","category":"kitchen","title":"Sort the recycling","icon":"recycle","instructions":"Sort the agreed recyclable items and take them to the recycling bin.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"collect-laundry","category":"laundry","title":"Collect dirty laundry","icon":"shirt","instructions":"Bring dirty clothes and towels to the laundry basket.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"sort-laundry","category":"laundry","title":"Sort the laundry","icon":"list-filter","instructions":"Sort clothes into the groups your parent showed you.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"move-laundry","category":"laundry","title":"Move laundry to the dryer","icon":"washing-machine","instructions":"Move the load your parent approved to the dryer or drying rack.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"fold-laundry","category":"laundry","title":"Fold clean laundry","icon":"layers","instructions":"Fold the clean clothes or towels assigned to you.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"put-away-laundry","category":"laundry","title":"Put away clean laundry","icon":"archive","instructions":"Empty your clean laundry basket by putting clothes in the right drawers or closet.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"feed-pet","category":"outdoors","title":"Feed the pet","icon":"paw-print","instructions":"Give your pet the food and amount your parent has shown you.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"pet-water","category":"outdoors","title":"Give the pet fresh water","icon":"droplets","instructions":"Refresh the water bowl and wipe up any spills.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"walk-dog","category":"outdoors","title":"Walk the dog","icon":"dog","instructions":"Follow the route and dog-walking plan agreed with your parent.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":20}),
  Object.freeze({"id":"pet-area","category":"outdoors","title":"Tidy the pet area","icon":"paw-print","instructions":"Tidy your pet's toys, bedding, and agreed supplies.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"water-plants","category":"outdoors","title":"Water the plants","icon":"sprout","instructions":"Water only the plants your parent has chosen, using the agreed amount.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"yard-toys","category":"outdoors","title":"Put away outdoor toys","icon":"fence","instructions":"Return outdoor toys and play equipment to their places.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"bring-bins","category":"outdoors","title":"Bring in the trash bins","icon":"trash-2","instructions":"Return empty trash and recycling bins to their usual places.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"pack-backpack","category":"routines","title":"Pack the school bag","icon":"backpack","instructions":"Pack the books, papers, and supplies needed for the next school day.","days":[1,2,3,4,5],"startTime":"18:00","dueTime":"20:00","coins":10}),
  Object.freeze({"id":"unpack-backpack","category":"routines","title":"Unpack the school bag","icon":"backpack","instructions":"Take out papers for your parent and put books and supplies away.","days":[1,2,3,4,5],"startTime":"15:00","dueTime":"17:00","coins":5}),
  Object.freeze({"id":"empty-lunchbox","category":"routines","title":"Empty the lunch box","icon":"sandwich","instructions":"Empty leftovers and containers, then place washable items by the sink.","days":[1,2,3,4,5],"startTime":"15:00","dueTime":"17:00","coins":5}),
  Object.freeze({"id":"reading","category":"routines","title":"Read for 20 minutes","icon":"book-open","instructions":"Choose a book agreed with your parent and read for 20 minutes.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"coat-away","category":"routines","title":"Hang up coat and bag","icon":"shirt","instructions":"Hang your coat and bag in their places and leave the entryway clear.","days":[1,2,3,4,5],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"water-bottle","category":"routines","title":"Fill the water bottle","icon":"glass-water","instructions":"Rinse your water bottle, refill it, and put it with your daily supplies.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
]);
export function chorePresetDefinition(preset,date) {
  return {title:preset.title,instructions:preset.instructions,startDate:date,endDate:null,days:[...preset.days],startTime:preset.startTime,dueTime:preset.dueTime,coins:preset.coins,missedCoins:0,targets:[],blockFrom:'start',approvalRequired:true};
}

const node = (tag, text = '', cls = '') => { const el=document.createElement(tag);el.textContent=text;el.className=cls;return el; };
const icon = name => {const el=node('i','','chore-icon');el.dataset.lucide=name;el.setAttribute('aria-hidden','true');return el;};
const paintIcons = () => window.lucide?.createIcons();
const buttonIcons = {'Add chore':'plus','Temporary chore exception':'key-round','Refresh':'refresh-cw','Retry saved change':'rotate-cw','Refresh without retrying':'refresh-cw','Open chores':'arrow-right','Open Settings':'settings','Approve':'check','Mark done':'check','Mark completed early':'check-check','Send back':'undo-2','Excuse':'calendar-check','Excuse & refund':'calendar-check','Edit':'pencil','Stop assigning':'archive','Refund only':'undo-2','Cancel':'x'};
const button = (label, action, cls='btn btn-secondary', glyph=buttonIcons[label]) => {const el=node('button','',cls);if(glyph)el.append(icon(glyph));el.append(node('span',label));el.type='button';el.onclick=()=>void action();return el;};
const section = (form,title,glyph,copy='') => {const el=node('fieldset','','chore-form-section'),heading=node('legend',title);heading.prepend(icon(glyph));el.append(heading);if(copy)el.append(node('p',copy,'chore-help'));form.append(el);return el;};
const targets = [['videos','Videos'],['games','Games & reward websites'],['music','Music'],['audiobooks','Audiobooks']];
const names = {submitted:'Waiting for approval',upcoming:'Upcoming',overdue:'Overdue',returned:'Please try again',open:'To do',approved:'Done',excused:'Excused',finished:'Schedule finished'};

const coinLabel=count=>`${count} coin${Number(count)===1?'':'s'}`;
function timeLabel(value){
  const [hour,minutes]=value.split(':');
  return `${Number(hour)%12||12}:${minutes} ${Number(hour)<12?'AM':'PM'}`;
}
function prettyNote(note){
  return note?.replace(/^Excused through (\d{4}-\d{2}-\d{2})\.$/,(_,date)=>`Excused through ${dayLabel(date)}.`);
}
function dayLabel(date,weekday=false){
  // Calendar days already use the family's time zone. Don't shift them on a travelling parent's phone.
  return new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:weekday?'short':undefined,month:'short',day:'numeric',year:'numeric'});
}
// Preview only. The service evaluates the schedule and all deductions under the household lock.
function nextDateThrough(row,today){
  const def=row.nextDefinition||row.definition;
  const next=new Date(row.date+'T12:00:00Z');
  next.setUTCDate(next.getUTCDate()+1);
  const first=new Date(def.startDate+'T12:00:00Z');
  if(first>next)next.setTime(first.getTime());
  for(let i=0;i<7;i++){
    const day=next.toISOString().slice(0,10);
    if(day>today||def.endDate&&day>def.endDate)return null;
    if(def.days.length?def.days.includes(next.getUTCDay()):day===def.startDate)return day;
    next.setUTCDate(next.getUTCDate()+1);
  }
  return null;
}

export function setupCloudChores({endpoint,navigate}) {
  const root=document.getElementById('tab-chores');if(!root)return {setActive(){},refresh(){}};
  const css=node('link');css.rel='stylesheet';css.href='/guard-admin/cloud-chores.css?v=20261212-refunds';document.head.append(css);
  let data=null,saving=false,reading=false,readVersion=0,view='today',request=null,lastRead=0,active=false,lastChildren=[];
  const status=node('div','','chore-status');status.setAttribute('role','status');
  const tools=node('div','','chore-actions chore-toolbar'),tabs=node('div','','chore-tabs'),list=node('div','','chore-list');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Chore views');
  const settings=node('section','','cloud-panel chore-settings'),choice=node('p');
  const toggle=button('Set up chores',()=>data?.enabled?disable():change({operation:'settings',revision:data?.revision||0,enabled:true}),'btn btn-primary');
  const settingsTitle=node('h2','Chores & Routines');settingsTitle.prepend(icon('list-checks'));
  settings.append(settingsTitle,choice,toggle,button('Open chores',()=>navigate('chores')));
  document.querySelector('#tab-settings .tab-header')?.after(settings);
  const summary=button('Chores & Routines',()=>navigate('chores'),'cloud-panel chore-summary');summary.hidden=true;
  document.querySelector('#overview-grid')?.before(summary);
  const refresh=button('Refresh',()=>{if(!request){notice();return load(true);}},'btn btn-secondary chore-refresh');
  refresh.title='Refresh chores';
  const retry=button('Retry saved change',()=>change(request));
  const discard=button('Refresh without retrying',()=>{request=null;notice();return load(true);});
  const exceptionButton=button('Allow a break',()=>exception(),'btn btn-secondary','key-round');
  exceptionButton.title='Allow a temporary chore exception';
  tools.append(button('Add chore',()=>library(),'btn btn-primary'),exceptionButton,refresh);
  for(const [id,label,glyph] of [['today','Today','sun'],['pending','Review','clipboard-check'],['schedule','Schedule','calendar-days'],['history','History','history']]){
    const tab=button(label,()=>{view=id;render();},'btn chore-tab',glyph);tab.dataset.view=id;tabs.append(tab);
  }
  const header=node('header','','chore-header'),heading=node('div','','chore-heading'),intro=node('div'),dateLine=node('p','','chore-description');
  intro.append(node('h1','Chores & Routines'),dateLine);heading.append(intro);
  header.append(heading,tools);
  const childFilter=node('select','','admin-input chore-filter');
  childFilter.setAttribute('aria-label','Show chores for');
  childFilter.onchange=()=>render();
  const controls=node('div','','chore-controls');controls.append(tabs,childFilter);
  const feedback=node('div','','chore-feedback'),dismiss=button('Dismiss',()=>notice(),'btn btn-secondary chore-dismiss','x');
  feedback.append(status,dismiss,retry,discard);feedback.hidden=true;
  root.replaceChildren(header,controls,feedback,list);paintIcons();
  const nav=document.querySelector('.sidebar [data-tab="chores"]');
  function updateCards(){
    for(const card of document.querySelectorAll('.monitor-card[data-student-id]')){
      let badge=card.querySelector('.chore-child-summary');
      if(!data?.enabled){badge?.remove();continue;}
      const rows=data.items.filter(r=>r.studentId===card.dataset.studentId&&r.date&&r.date<=data.date);
      const waiting=rows.filter(r=>r.status==='submitted').length;
      if(!badge){badge=button('',()=>navigate('chores'),'btn btn-secondary chore-child-summary');card.querySelector('.monitor-primary-actions')?.after(badge);}
      badge.textContent=`Chores: ${rows.length} remaining${waiting?` · ${waiting} awaiting approval`:''}`;
    }
  }
  function showVisibility(){
    const enabled=data?.enabled===true;
    if(nav)nav.hidden=!enabled;summary.hidden=!enabled;tools.hidden=controls.hidden=!enabled;
    choice.textContent=enabled?'Chores are on for your family. School completion and its coins stay separate.':'Optional: assign chores, reward completion, and require chores before entertainment. Chores are currently off.';
    toggle.replaceChildren(icon(enabled?'toggle-right':'toggle-left'),node('span',enabled?'Turn chores off':'Use Chores & Routines'));
    const mobile=document.querySelector('#tab-mobile-more .chore-mobile-entry');
    if(mobile)mobile.hidden=!enabled;
    window.dispatchEvent(new CustomEvent('cloud-chores-updated',{detail:{enabled}}));
  }
  function render(){
    if(!data)return;showVisibility();updateCards();list.replaceChildren();
    dateLine.textContent=`${dayLabel(data.date,true)} · ${data.timeZone.replaceAll('_',' ')}`;
    const selected=childFilter.value;
    childFilter.hidden=data.students.length<2;
    childFilter.replaceChildren(new Option('All children',''),...data.students.map(student=>new Option(student.name,student.id)));
    if(data.students.some(student=>student.id===selected))childFilter.value=selected;
    const matches=row=>!childFilter.value||row.studentId===childFilter.value;
    const waiting=data.items.filter(row=>matches(row)&&row.status==='submitted').length;
    const review=tabs.querySelector('[data-view=pending]');
    review.querySelector('span').textContent=waiting?`Review (${waiting})`:'Review';
    review.setAttribute('aria-label',`Review chores, ${waiting} waiting for approval`);
    const summaryText=`Chores · ${data.items.filter(r=>r.status==='submitted').length} waiting for approval · ${data.items.filter(r=>r.blocking).length} requiring attention`;
    summary.setAttribute('aria-label',summaryText);summary.title=summaryText;
    summary.replaceChildren(icon('list-checks'),node('span',summaryText,'chore-summary-copy'),node('span','Chores','mobile-overview-shortcut-label cloud-mobile-only'),icon('chevron-right'));
    for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.view===view));
    if(!data.enabled){emptyState('Start a routine that works for your family','Enable Chores & Routines in Settings to get started.','list-checks',button('Open Settings',()=>navigate('settings')));paintIcons();return;}
    const old=(data.computers||[]).filter(c=>c.studentId&&c.protocol!==1);
    if(old.length){const warning=node('aside','','chore-warning'),copy=node('div');copy.append(node('strong','Some computers need an update'),node('p',`${old.map(c=>c.name).join(', ')}. These computers have not confirmed support for pausing entertainment.`));warning.append(icon('triangle-alert'),copy);list.append(warning);}
    const rows=view==='history'?data.history.filter(r=>matches(r)&&['approved','excused'].includes(r.status)):data.items.filter(r=>matches(r)&&(view==='schedule'&&!r.repeat||view==='pending'&&r.status==='submitted'||view==='today'&&r.date&&r.date<=data.date));
    if(view==='today')rows.sort((a,b)=>b.date.localeCompare(a.date));
    if(!rows.length){const content={today:['No chores to do today','See future chores in Schedule or past dates in History.','list-checks'],pending:['All caught up','Nothing is waiting for approval. Chores your children check off will appear here.','clipboard-check'],schedule:['Make room for a new routine','No chores scheduled. Add a one-time task or a chore that repeats each week.','calendar-days'],history:['Every little job adds up','Completed and excused chores will appear here.','history']}[view];emptyState(...content,...(['today','schedule'].includes(view)?[button('Add chore',()=>library(),'btn btn-primary')]:[]));}
    for(const row of rows){
      const card=node('article','','cloud-panel chore-card'),def=row.definition,child=data.students.find(s=>s.id===row.studentId)?.name||'Child';
      card.dataset.status=row.status;
      const top=node('div','','chore-card-top'),person=node('div','','chore-person'),avatar=node('span',child.slice(0,1).toUpperCase(),'chore-avatar'),state=node('span',names[row.status]||row.status,'chore-state');avatar.setAttribute('aria-hidden','true');person.append(avatar,node('span',child));state.prepend(icon(({submitted:'clock-3',upcoming:'calendar-clock',overdue:'circle-alert',returned:'undo-2',approved:'circle-check',excused:'calendar-check',finished:'calendar-check'})[row.status]||'circle'));top.append(person,state);
      const schedule=node('p',row.date?`${view==='today'?row.date===data.date?'Today · ':'Earlier · ':''}${dayLabel(row.date,true)} · ${timeLabel(def.startTime)}${def.dueTime?' – '+timeLabel(def.dueTime):''}`:'Finished','chore-schedule');
      schedule.prepend(icon('clock-3'));
      const reward=node('div','','chore-reward'),refundable=row.penaltyAmount>0&&!row.penaltyRefunded;
      if(def.coins&&row.status!=='excused'&&row.status!=='finished'){
        const earned=node('span',`+${coinLabel(def.coins)} ${row.status==='approved'?'earned':'when done'}`);
        earned.prepend(icon('coins'));reward.append(earned);
      }
      if(row.penaltyAssessed){
        const text=row.penaltyRefunded&&row.penaltyAmount>0?`${coinLabel(row.penaltyAmount)} refunded`:refundable?`−${coinLabel(row.penaltyAmount)} deducted`:'No coins deducted';
        reward.append(node('small',text,row.penaltyRefunded?'refunded':refundable?'deducted':''));
      }else if(def.missedCoins&&view!=='history'&&row.date&&!row.repeat&&!row.overdue&&!row.delayedReview&&!['submitted','returned'].includes(row.status)){
        reward.append(node('small',`Up to −${def.missedCoins} if missed`));
      }
      const choreTitle=node('h2',def.title,'chore-card-title');choreTitle.prepend(icon(CHORE_LIBRARY.find(p=>p.title.toLocaleLowerCase()===def.title.toLocaleLowerCase())?.icon||'list-checks'));
      card.append(top,choreTitle,schedule,reward);
      if(row.delayedReview&&view!=='history')card.append(node('p','The computer recorded an on-time check-off that arrived late. Approve to confirm and return any missed-chore deduction.','chore-note'));
      if(def.instructions)card.append(node('p',def.instructions,'chore-instructions'));if(row.note)card.append(node('p',prettyNote(row.note),'chore-note'));
      if(view!=='history'&&row.date&&def.targets.length){const restriction=node('p',`${def.targets.map(t=>targets.find(v=>v[0]===t)?.[1]).join(', ')} pause at ${timeLabel(def.blockFrom==='due'?def.dueTime:def.startTime)} until ${def.approvalRequired?'approved':'done'}.`,'chore-restriction');restriction.prepend(icon('lock-keyhole'));card.append(restriction);}
      if(row.nextDefinition)card.append(node('p','Future changes are saved. The current chore keeps its original requirements.'));
      const actions=node('div','','chore-actions'),more=node('div','','chore-actions chore-more');
      const decide=(operation,note,reviewedDate)=>change({operation,reviewedDate,id:row.id,date:row.date,revision:row.revision,...(note?{note}:{})});
      if(view!=='history'){
        if(row.available||row.date===data.date){
          const early=!row.available;
          actions.append(button(row.status==='submitted'?'Approve':early?'Mark completed early':'Mark done',()=>early?
            noteDialog('Mark chore completed early',`Confirm ${child} finished “${def.title}” before its scheduled start. This awards ${def.coins} coins now and clears this occurrence.`,()=>decide('approve')):
            decide('approve'),'btn btn-primary'));
          if(row.status==='submitted')actions.append(button('Send back',()=>noteDialog('Send chore back','Explain what still needs doing.',note=>decide('return',note))));
          if(row.available){
            const excuse=button(refundable?'Excuse & refund':'Excuse',()=>excuseDialog(row,child,decide));
            (row.status==='submitted'?more:actions).append(excuse);
          }
        }
        if(row.date&&!row.repeat)more.append(button('Edit',()=>editor(row)));
        if(!row.repeat)more.append(button('Stop assigning',()=>noteDialog('Stop this chore','This removes unfinished restrictions and stops future repeats. Earned coins stay unchanged.',()=>decide('archive'))));
      }
      if(refundable){
        const copy=`Return ${coinLabel(row.penaltyAmount)} to ${child} for ${dayLabel(row.date)}? This keeps the chore’s status unchanged.`;
        const refund=button('Refund only',()=>{
          const {el,form}=dialog('Refund only');
          form.append(node('p',copy));finishDialog(el,form,()=>change({operation:'refund',id:row.id,date:row.date}),'Refund coins');
        });
        if(view==='history')actions.append(refund);else more.prepend(refund);
      }
      if(more.childElementCount){
        const menu=button('More',()=>{more.hidden=!more.hidden;menu.setAttribute('aria-expanded',String(!more.hidden));},'btn btn-secondary chore-menu','ellipsis');
        more.hidden=true;menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label',`More options for ${child} · ${def.title}`);
        top.append(menu);
      }
      card.append(actions,more);list.append(card);
    }
    paintIcons();
  }
  function emptyState(title,copy,glyph,action){const empty=node('section','','chore-empty'),art=node('div','','chore-empty-icon');art.append(icon(glyph));empty.append(art,node('h2',title),node('p',copy));if(action)empty.append(action);list.append(empty);}
  function notice(title='',detail='',kind='success'){
    feedback.hidden=!title;
    feedback.dataset.kind=kind;
    status.replaceChildren();
    if(title)status.append(node('strong',title));
    if(detail)status.append(node('p',detail));
    retry.hidden=discard.hidden=!request;dismiss.hidden=!!request;
    if(!title||!active)return;
    requestAnimationFrame(()=>{
      if(!active||feedback.hidden||document.querySelector('.chore-dialog[open]'))return;
      const bounds=feedback.getBoundingClientRect();
      if(bounds.top<90||bounds.bottom>window.innerHeight-90)feedback.scrollIntoView({block:'center'});
    });
  }
  function receipt(input,previous){
    const isExcuse=['excuse','excuse-through-today','excuse-before-today'].includes(input.operation);
    if(!isExcuse&&input.operation!=='refund')return notice('Saved.');
    const sameDate=r=>r.id===input.id&&r.date===input.date;
    const current=data.items.find(r=>r.id===input.id&&!r.repeat);
    const saved=data.history.find(sameDate)||data.items.find(sameDate);
    const child=data.students.find(s=>s.id===(saved||previous)?.studentId)?.name||'Child';
    const date=dayLabel(input.date);
    const details=[];
    if(isExcuse&&saved?.status!=='excused')return notice('Check History for this date.',`${child} · ${date}`);
    if(saved?.penaltyRefunded&&saved.penaltyAmount>0){
      details.push(`${coinLabel(saved.penaltyAmount)} ${previous?.penaltyRefunded?'already ':''}refunded for ${date}.`);
    }else if(input.operation==='refund'||previous?.penaltyAmount>0){
      details.push(`Check the deduction for ${date} in History.`);
    }
    if(isExcuse&&current?.date&&current.date>input.date){
      const next=dayLabel(current.date);
      if(current.penaltyAmount>0&&!current.penaltyRefunded){
        details.push(`${next} is also overdue. ${coinLabel(current.penaltyAmount)} ${Number(current.penaltyAmount)===1?'was':'were'} deducted separately.`);
      }else details.push(`Next chore on ${next}${current.status==='overdue'?' (overdue)':''}.`);
    }
    const through=['excuse-before-today','excuse-through-today'].includes(input.operation);
    const outcome=through?(prettyNote(saved.note)||'Excused through today.'):isExcuse?`${date} excused.`:'Chore unchanged.';
    notice(`${child} · ${saved?.definition?.title||previous?.definition?.title||'Chore'} · ${outcome}`,details.join(' '));
  }
  async function call(input){
    const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'chores',...input}),signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok)throw Object.assign(Error(result.error||'Chores could not be loaded.'),{status:response.status});
    return result;
  }
  async function load(force=false){
    if(saving||reading||request||!force&&Date.now()-lastRead<(data?.enabled?30000:300000))return;
    const version=++readVersion;
    reading=refresh.disabled=toggle.disabled=true;
    try{
      const result=await call({operation:'list'});
      if(version!==readVersion)return;
      data=result;lastRead=Date.now();render();
      if(['conflict','load-error'].includes(feedback.dataset.kind))notice();
    }catch(error){
      if(version===readVersion)notice('Could not refresh chores.',error.message,'load-error');
    }finally{
      if(version===readVersion)reading=refresh.disabled=toggle.disabled=false;
    }
  }
  async function change(input){
    if(!input||saving)return false;
    if(request&&input!==request){
      notice('A change is waiting for confirmation.','Retry or refresh before making another change.','error');
      return false;
    }
    // Invalidate a slow background read. It cannot swallow a tap or replace a newer write response.
    ++readVersion;reading=false;
    request=request||{...input,requestId:crypto.randomUUID()};
    const sent=request;
    const previous=[...(data?.items||[]),...(data?.history||[])].find(r=>r.id===sent.id&&r.date===sent.date);
    saving=retry.disabled=discard.disabled=refresh.disabled=toggle.disabled=true;
    root.setAttribute('aria-busy','true');list.inert=true;
    try{
      data=await call(sent);request=null;lastRead=Date.now();
      render();receipt(sent,previous);return true;
    }catch(error){
      // Keep the exact request ID on an unknown result so retry cannot pay twice.
      if(error.status>=400&&error.status<500&&error.status!==408)request=null;
      if(error.status===409){
        notice('Chore changed. Refresh to see the latest dates.',error.message,'conflict');
      }else notice(request?'Save not confirmed.':'Could not save.',error.message,'error');
      return false;
    }finally{
      saving=retry.disabled=discard.disabled=toggle.disabled=false;refresh.disabled=!!request;
      root.removeAttribute('aria-busy');list.inert=false;
    }
  }
  function excuseDialog(row,child,decide){
    const refund=row.penaltyAmount>0&&!row.penaltyRefunded;
    const {el,form}=dialog(refund?'Excuse & refund':'Excuse chore');
    el.classList.add('chore-excuse');
    const date=dayLabel(row.date),today=data.date,next=row.repeat?null:nextDateThrough(row,today);
    form.append(node('strong',`${child} · ${row.definition.title}`,'chore-excuse-name'));
    form.append(node('p',refund?`Return ${coinLabel(row.penaltyAmount)} to ${child} for ${date}.`:`Excuse ${date} without awarding completion coins.`));
    let earlier,through;
    const awaiting=data.items.filter(r=>r.id===row.id&&r.repeat&&['submitted','returned'].includes(r.status));
    const canClearEarlier=next && next<today && !awaiting.some(r=>r.date<today);
    if(next && (canClearEarlier || !awaiting.length)){
      const group=node('fieldset','','chore-scopes');
      group.append(node('legend','Which dates?'));form.append(group);
      const option=(title,copy,checked)=>{
        const label=node('label'),radio=node('input'),text=node('span');
        radio.type='radio';radio.name='scope';radio.checked=checked;
        text.append(node('strong',title),node('small',copy));label.append(radio,text);group.append(label);
        return radio;
      };
      option(`${date} only`,'Keep other dates. Catching up won’t trigger a new deduction for an overdue date.',true);
      if(canClearEarlier)earlier=option('Earlier dates only','Excuse unfinished dates before today. Keep today’s work and any completed dates.',false);
      if(!awaiting.length)through=option(`Through today, ${dayLabel(today)}`,'Excuse all unfinished dates through today, including today. Completed work and future dates stay saved.',false);
    }
    finishDialog(el,form,async()=>{
      if(data.date!==today)throw Error('The day changed. Cancel and review the dates again.');
      if(earlier||through)form.querySelector('fieldset').disabled=true;
      try{return await decide(earlier?.checked?'excuse-before-today':through?.checked?'excuse-through-today':'excuse',undefined,today);}
      finally{if(earlier||through)form.querySelector('fieldset').disabled=false;}
    },'Confirm');
  }
  function dialog(title){const el=node('dialog','','chore-dialog'),form=node('form'),heading=node('h2',title);heading.id='chore-dialog-'+crypto.randomUUID();heading.prepend(icon('list-checks'));el.setAttribute('aria-labelledby',heading.id);form.append(heading);el.append(form);document.body.append(el);el.addEventListener('close',()=>el.remove());return {el,form};}
  function field(form,label,type,value){const wrap=node('label',label),input=node(type==='textarea'?'textarea':type==='select'?'select':'input');if(input.tagName==='INPUT')input.type=type;input.className='admin-input';if(type!=='select')input.value=value??'';wrap.append(input);form.append(wrap);return input;}
  function check(form,label,value){const wrap=node('label','','chore-check'),input=node('input');input.type='checkbox';input.checked=value;wrap.append(input,node('span',label));form.append(wrap);return input;}
  function finishDialog(el,form,save,label='Save',onAnother=null){
    const error=node('p','','chore-form-error');error.setAttribute('role','alert');const actions=node('div','','chore-actions chore-dialog-actions'),submit=node('button','','btn btn-primary');submit.append(icon(label==='Save'?'check':'check-check'),node('span',label));submit.type='submit';const cancel=button('Cancel',()=>el.close()),another=onAnother?node('button','Save & add another','btn btn-secondary chore-save-another'):null;if(another)another.type='submit';actions.append(cancel,submit,...(another?[another]:[]));form.append(error,actions);
    let saving=false;el.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    form.onsubmit=async event=>{
      event.preventDefault();if(saving)return;
      saving=true;submit.disabled=cancel.disabled=true;if(another)another.disabled=true;
      const addAnother=another&&event.submitter===another;
      try{
        if(await save()){el.close();if(addAnother)onAnother();}
        else if(request||feedback.dataset.kind==='conflict')el.close();
        else error.textContent=status.innerText;
      }catch(failure){error.textContent=failure.message;}
      finally{saving=false;submit.disabled=cancel.disabled=false;if(another)another.disabled=false;}
    };
    paintIcons();el.showModal();
  }
  function noteDialog(title,copy,save){const {el,form}=dialog(title);form.append(node('p',copy));const note=field(form,'Note (optional)','textarea','');note.maxLength=300;finishDialog(el,form,()=>save(note.value),'Confirm');}
  function disable(){noteDialog('Turn chores off','Chore restrictions stop when each computer receives the update. Assignments, history and earned coins stay saved.',()=>change({operation:'settings',revision:data.revision,enabled:false}));}
  function library(){
    if(!data?.enabled)return;
    const {el,form}=dialog('Choose a chore or routine');el.classList.add('chore-library-dialog');
    form.append(node('p','Pick a task, choose the children, then review the schedule and coins before assigning.','chore-library-intro'));
    const top=node('div','','chore-library-tools');
    top.append(button('Create a custom chore',()=>{el.close();editor();},'btn btn-secondary','pencil'),button('Close',()=>el.close(),'btn btn-secondary','x'));form.append(top);
    const search=field(form,'Find a chore or routine','search','');search.placeholder='Try teeth, dishes, laundry…';search.autocomplete='off';search.setAttribute('aria-controls','chore-library-results');
    const filters=node('div','','chore-library-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Chore categories');
    let category='all';const grid=node('div','','chore-library-grid');grid.id='chore-library-results';
    const count=node('p','','chore-library-count');count.setAttribute('role','status');
    for(const [id,label] of [['all','All tasks'],...CHORE_CATEGORIES]){
      const filter=button(label,()=>{category=id;renderLibrary();},'chore-library-filter',null);filter.dataset.category=id;filters.append(filter);
    }
    form.append(filters,count,grid);form.onsubmit=event=>event.preventDefault();
    function renderLibrary(){
      const query=search.value.trim().toLocaleLowerCase();
      const visible=CHORE_LIBRARY.filter(p=>(category==='all'||p.category===category)&&[p.title,p.instructions,CHORE_CATEGORIES.find(c=>c[0]===p.category)[1]].join(' ').toLocaleLowerCase().includes(query));
      for(const filter of filters.children)filter.setAttribute('aria-pressed',String(filter.dataset.category===category));
      count.textContent=visible.length+' '+(visible.length===1?'task':'tasks')+' to choose from';grid.replaceChildren();
      for(const preset of visible){
        const tile=button('',()=>{el.close();editor(null,preset);},'chore-library-tile',null),art=node('span','','chore-library-art');
        tile.dataset.presetId=preset.id;tile.dataset.category=preset.category;tile.setAttribute('aria-label','Set up '+preset.title);
        art.append(icon(preset.icon));
        const repeat=preset.days.length===7?'Every day':preset.days.length===5?'Weekdays':'Weekly';
        const timeLabel=value=>new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(new Date('2000-01-01T'+value+':00'));
        const suggestedTime=preset.startTime?'Suggested: '+timeLabel(preset.startTime)+(preset.dueTime?' – '+timeLabel(preset.dueTime):''):'Choose a time';
        tile.replaceChildren(art,node('strong',preset.title),node('span',repeat+' · '+preset.coins+' coins','chore-library-meta'),node('span',suggestedTime,'chore-library-meta'));grid.append(tile);
      }
      if(!visible.length){const empty=node('div','','chore-library-empty');empty.append(icon('search'),node('strong','No matching tasks'),node('p','Try another search or create a custom chore.'));grid.append(empty);}
      paintIcons();
    }
    search.oninput=renderLibrary;renderLibrary();el.showModal();
  }
  function editor(row=null,preset=null){
    if(!data?.enabled)return;const {el,form}=dialog(row?'Edit chore':preset?'Set up '+preset.title:'Add custom chore'),def=row?.nextDefinition||row?.definition||(preset?chorePresetDefinition(preset,data.date):null);
    if(preset){const chosen=node('div','','chore-template-selected');chosen.append(icon(preset.icon),node('p','Suggested details are filled in below. Change anything to suit your family.'));form.append(chosen);}
    const details=section(form,'The chore','list-checks');
    const title=field(details,'Chore','text',def?.title||'');title.required=true;title.maxLength=100;title.placeholder='e.g. Clear the dinner table';
    const instructions=field(details,'Instructions (optional)','textarea',def?.instructions||'');instructions.maxLength=1000;
    let scope;if(row){scope=field(form,'Apply changes to','select');scope.append(new Option('Future repeats after the current chore','future'));if(row.status!=='submitted')scope.append(new Option('Current unfinished chore and future repeats','current'));form.append(node('p','Submitted work keeps its original reward and approval rule. Current edits can immediately change restrictions.'));}
    const children=[];if(!row){const people=section(form,'Who does this chore?','users'),choices=node('div','','chore-choice-grid chore-child-choices');people.append(choices);for(const child of data.students)children.push([child.id,check(choices,child.name,lastChildren.includes(child.id))]);}
    const timing=section(form,'When it happens','calendar-days',`Times follow your family time zone: ${data.timeZone}.`);
    const dates=node('div','','chore-fields');timing.append(dates);
    const start=field(dates,'Start date','date',def?.startDate||data.date);start.required=true;
    const end=field(dates,'Last date (optional)','date',def?.endDate||'');
    timing.append(node('p','Repeat on these weekdays, or leave all unchecked for a one-time chore.','chore-help'));
    const days=node('div','','chore-weekdays');timing.append(days);const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=>check(days,d,def?.days.includes(i)||false));
    const times=node('div','','chore-fields');timing.append(times);const from=field(times,'Available at','time',def?.startTime??''),due=field(times,'Due at (optional)','time',def?.dueTime??'');from.required=true;
    if(!row)timing.append(node('p',preset?.startTime?'Suggested times are filled in. Adjust them for your family.':'No suggested time for this task. Choose when it becomes available; a due time is optional.','chore-help'));
    timing.append(node('p','BodeeGuard reminds the child 5 minutes before the start time. If the chore is still unchecked, it reminds them again 5 minutes after the due time, or 1 hour after the start when there is no due time.','chore-help'));
    const access=section(form,'Entertainment access','lock-keyhole','Select the rewards to pause until this chore is resolved. School and messaging stay available.');
    const rewardChoices=node('div','','chore-choice-grid');access.append(rewardChoices);const rewards=targets.map(([id,label])=>[id,check(rewardChoices,label,def?def.targets.includes(id):['videos','games'].includes(id))]);
    const block=field(access,'Pause selected rewards starting at','select');block.append(new Option('Chore start time','start'),new Option('Due time','due'));block.value=def?.blockFrom||'start';
    access.append(node('p','Rewards remain paused after the deadline until this chore is resolved. Leave every reward unchecked for a chore that only earns coins.','chore-help'));
    const earning=section(form,'Coins & approval','coins');
    const coins=field(earning,'Coins for completion','number',def?.coins??20);coins.min='0';coins.max='10000';coins.required=true;
    const missedCoins=field(earning,'Coins to deduct if not checked off by the deadline (optional)','number',def?.missedCoins??0);missedCoins.min='0';missedCoins.max='10000';missedCoins.required=true;
    earning.append(node('p','0 means no deduction. A missed check-in can be charged once after the due time. Catching up on old repeats won’t trigger new deductions. The balance never goes below zero, and you can refund a deduction.','chore-help'));
    const approval=check(earning,'Parent approval required',def?.approvalRequired??true);
    finishDialog(el,form,async()=>{const selected=children.filter(([,c])=>c.checked).map(([id])=>id);if(!row&&!selected.length)throw Error('Choose at least one child for this chore.');if(Number(missedCoins.value)>0&&!due.value)throw Error('Set a due time to deduct coins for a missed check-in.');const saved=await change({operation:row?'edit':'create',...(row?{id:row.id,revision:row.revision,editScope:scope.value}:{studentIds:selected}),definition:{title:title.value,instructions:instructions.value,startDate:start.value,endDate:end.value||null,days:weekdays.flatMap((c,i)=>c.checked?[i]:[]),startTime:from.value,dueTime:due.value||null,blockFrom:block.value,targets:rewards.filter(([,c])=>c.checked).map(([id])=>id),coins:Number(coins.value),missedCoins:Number(missedCoins.value),approvalRequired:approval.checked}});if(saved&&!row)lastChildren=selected;return saved;},row?'Save changes':'Assign chore',row?null:()=>library());
  }
  function exception(){if(!data?.enabled)return;const {el,form}=dialog('Temporary chore exception');form.append(node('p','Allow selected entertainment despite chores. Chores remain unfinished and no coins are awarded. School, time budgets and other parent locks still apply.'));
    const child=field(form,'Child','select');for(const s of data.students)child.append(new Option(s.name,s.id));
    const rewards=targets.map(([id,label])=>[id,check(form,label,['videos','games'].includes(id))]);
    const minutes=field(form,'Minutes (0 cancels the exception)','number',30);minutes.min='0';minutes.max='120';minutes.required=true;
    finishDialog(el,form,()=>change({operation:'exception',studentId:child.value,minutes:Number(minutes.value),targets:rewards.filter(([,c])=>c.checked).map(([id])=>id)}));
  }
  window.addEventListener('cloud-chores-setting-saved',()=>void load(true));
  return {setActive(value){active=value;if(value)void load(true);},refresh(force=false){updateCards();return load(force||active);}};
}
