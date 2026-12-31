'use strict';
// Fixed examples only. No question text, selectors or child records from the network.
const tap = (selector,label,text) => ({selector,label,text});
const set = (selector,value,text) => ({selector,value,text});
const done = (selector,label,text) => ({selector,label,text,result:true});
const open = (tab,name) => [
  tap('[data-mobile-tab=mobile-more]','More','On your phone, tap <strong>More</strong>.'),
  tap('[data-more-item="'+tab+'"]',name,'Open <strong>'+name+'</strong>.'),
];
const media = category => [
  tap('[data-mobile-tab=mobile-add]','Add media','On your phone, tap <strong>Add media</strong>.'),
  tap('[data-media-kind='+category.toLowerCase()+'] .mobile-media-library','View library',
    'Under <strong>'+(category==='Videos'?'Free-time videos':category)+'</strong>,<br>tap <strong>View library and playlists</strong>.'),
];
function plan(id,category,title,steps,kind) {
  return {id,category,title,steps,kind,fixture:'draft'};
}
function hours(kind,category) {
  return plan(kind+'-hours',category,'Set family '+kind+' hours',[
    ...media(category),
    ...(kind==='video'?[tap('.video-hours summary','Video hours','Tap <strong>Video hours</strong><br>to see the family schedule.')]:[]),
    {selector:'#'+kind+'-enabled',observe:true,text:'Check that <strong>'+category+'</strong> is on.<br>These hours apply to everyone.'},
    set('#'+kind+'-start-time','14:00','Choose a <strong>start time</strong>.<br>Here we choose 2 PM.'),
    set('#'+kind+'-end-time','18:00','Set the <strong>end time</strong>.<br>Here we choose 6 PM.'),
    tap('#save-'+kind+'-settings-btn','Save','Review both times.<br>Tap <strong>Save</strong>.'),
    done('#'+kind+'-settings-saved','Saved','Look for <strong>Saved</strong>.<br>Daily limits still apply.'),
  ],kind);
}
function limit(kind,category,tab,prefix) {
  const book=kind==='audiobook';
  return plan((book?'book':kind)+'-limit',category,'Set a daily '+kind+' limit',[
    ...media(category),
    kind==='video'
      ? set('.video-section-picker select','vsett','In <strong>View</strong>, choose<br><strong>Per-Student Settings</strong>.')
      : tap(tab,'Per-Student Settings','Choose <strong>Per-Student Settings</strong>.'),
    set(book?'#ab-settings-student':prefix+'-student-sel','student-demo','Choose <strong>one child</strong>.<br>Here we choose Mia.'),
    set(book?'#ab-max-minutes':prefix+'-max-min','45','Set the <strong>daily minutes</strong>.<br>Here we choose 45.'),
    tap(book?'#ab-save-student':prefix+'-save-btn','Save','Check the schoolwork rule.<br>Tap <strong>Save</strong>.'),
    done(book?'#ab-settings-status':prefix+'-saved','saved','Look for <strong>Saved</strong>.<br>Other children keep their limits.'),
  ],kind);
}
module.exports = [
  hours('music','Music'),hours('video','Videos'),
  limit('music','Music','[data-stab=msett]','#msett'),
  limit('video','Videos',null,'#vsett'),
  limit('audiobook','Audiobooks','[data-abtab=ab-settings]'),
  plan('coin-balance','Rewards','Correct a coin balance',[
    ...open('economy','Rewards'),
    {selector:'.wallet-row .wallet-balance',label:'125',observe:true,text:'Find your child and check<br>the <strong>current balance</strong>.'},
    tap('button[aria-label="Adjust coins for Mia"]','Adjust','Tap <strong>Adjust</strong> next to the child.'),
    set('#cloud-editor [name=amount]','-5','Enter the <strong>change</strong>.<br>Here −5 takes away five coins.'),
    {selector:'#cloud-editor [name=reason]',type:'Duplicate bonus',text:'Add a short <strong>reason</strong>.'},
    tap('#cloud-editor-form [type=submit]','Save','Review the amount and name.<br>Tap <strong>Save</strong>.'),
    done('.wallet-row .wallet-balance','120','Check the <strong>new balance</strong>.<br>125 minus 5 leaves 120.'),
  ]),
  plan('workflow-term-dates','School schedules','Set the first and last school days',[
    ...open('calendar','Calendar'),
    tap('#edit-school-schedule','Edit dates','Open <strong>Edit dates, hours<br>& coins</strong>.'),
    set('.school-hours-form [name=termStart]','2027-09-01','Pick the <strong>first day of school</strong>.'),
    set('.school-hours-form [name=termEndMode]','date','Under Last day of school,<br>select <strong>Choose a date</strong>.'),
    set('.school-hours-form [name=termEnd]','2028-05-31','Select the <strong>last day</strong>.'),
    tap('#cloud-calendar-settings-fields .btn-primary','Save','Check the days and hours.<br>Tap <strong>Save</strong>.'),
    done('#cloud-school-term-summary','2028','Check <strong>both dates</strong><br>in the schedule summary.'),
  ]),
];
