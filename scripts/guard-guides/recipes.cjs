/* eslint-disable @typescript-eslint/no-require-imports -- Shared with the recorder and build check. */
'use strict';
// A tap is recorded only after both its label and hit target match.
const card = '[data-student-id="student-demo"] ';
const controls = { selector: card+'.mobile-card-toggle', label:'Controls', text:'Under your child’s name,<br>tap <strong>Controls</strong>.' };
const done = (selector,label,text) => ({selector,label,text,result:true});
const success = card+'.cloud-action-inline[data-state=success]';
const minutes = (type,title,row,unit) => ({
  id:'extra-'+type+'-time', category:'Extra time', title, kind:type, action:type==='games'?'game-add-time':'media',
  steps:[
    controls,
    {selector:card+'[data-media='+type+'] summary',label:'Time',text:'Find <strong>'+row+'</strong>.<br>Tap <strong>+ Time</strong> on that row.'},
    {selector:card+'[data-media='+type+'] .monitor-media-time-popover button:nth-of-type(2)',label:'+30 minutes',text:'Choose the extra time.<br>Here we tap <strong>+30 minutes</strong>.'},
    done(success,'30 '+unit+' minutes added for Mia','Check the <strong>saved</strong> notice.<br>Regular hours still apply.'),
  ],
});
const messages = {selector:'[data-mobile-tab=messages]',label:'Messages',text:'At the bottom of Overview,<br>tap <strong>Messages</strong>.'};
const send = [
  {selector:'#messages-reply-input', type:'Lunch is ready!',text:'Write your message.<br>For example, <strong>Lunch is ready!</strong>'},
  {selector:'#messages-reply-btn',label:'Send',text:'Check who will get it.<br>Tap the <strong>send arrow</strong> once.'},
  done('#messages-thread-content .cloud-message.parent','Lunch is ready!','Find your <strong>sent message</strong><br>in the conversation.'),
];
module.exports = [
  ...require('./parent-recipes.cjs'),
  ...require('./media-recipes.cjs'),
  minutes('games','Add game time for one child','Family Game Room','game'),
  {id:'all-game-time',category:'Extra time',title:'Give everyone more game time',action:'assistant-game-time-approve',steps:[
    {selector:'#parent-assistant-launcher',label:'Parent Assistant',text:'Open <strong>Ask BodeeGuard</strong><br>on your dashboard.'},
    {selector:'#parent-assistant-input',type:'Add 30 minutes of game time for all the kids',text:'Say or type <strong>how much time</strong><br>and <strong>who gets it</strong>.'},
    {selector:'#parent-assistant-send',text:'Tap the <strong>arrow</strong> to review.<br>Nothing is saved yet.'},
    {selector:'.assistant-confirmation button.btn-primary',label:'Yes, add 30 minutes',text:'Check the time and kids.<br>Tap <strong>Yes, add</strong> to confirm.'},
    done('.assistant-confirmation button.btn-primary','Saved','Look for <strong>Saved</strong>.<br>Usual game hours still apply.'),
  ]},
  minutes('video','Give more video time today','Video','video'),
  minutes('music','Give more music time today','Music','music'),
  minutes('audiobook','Add audiobook time today','Audiobooks','audiobooks'),
  {id:'unlock-games',category:'Quick Unlock',title:'Unlock Family Game Room today',action:'computer-command',steps:[
    {selector:card+'.monitor-quick-unlock',label:'Quick Unlock',text:'Beside your child’s name,<br>tap <strong>Quick Unlock</strong>.'},
    {selector:'.cloud-quick-choice',find:'Family Game Room',label:'Unlock today',text:'Tap <strong>Family Game Room</strong>.<br>This saves right away.'},
    done('#cloud-quick-unlock-dialog .cloud-action-inline[data-state=success]','Family Game Room unlocked today','This lasts <strong>until tonight</strong>.<br>Time limits still apply.'),
  ]},
  {id:'unlock-music',category:'Quick Unlock',title:'Unlock music until tonight',action:'media',kind:'music',steps:[
    controls,
    {selector:card+'[data-media=music] .monitor-media-main',label:'Unlock Music',text:'Tap <strong>Unlock Music</strong>.<br>It saves right away.'},
    done(success,'Music unlocked for Mia','Music is <strong>unlocked today</strong>.<br>Daily limits still apply.'),
  ]},
  {id:'message-child',category:'Messages',title:'Send a private message',action:'send-message',steps:[
    messages, {selector:'#messages-student-list [data-student-id="student-demo"]',label:'Mia',text:'Choose <strong>one child</strong> to open<br>your private conversation.'},...send,
  ]},
  {id:'message-family',category:'Messages',title:'Message the whole family',action:'send-shared-message',steps:[
    messages, {selector:'#messages-tab-groups',label:'Groups',text:'At the top of Messages,<br>choose <strong>Groups</strong>.'},
    {selector:'.cloud-family-conversation-link',label:'Family conversation',text:'Tap <strong>Family conversation</strong>.<br>Everyone can read this chat.'},...send,
  ]},
  {id:'message-group',category:'Messages',title:'Message selected children',action:'send-shared-message',steps:[
    messages, {selector:'#messages-tab-groups',label:'Groups',text:'At the top of Messages,<br>choose <strong>Groups</strong>.'},
    {selector:'#messages-all-kids',label:'New group message',text:'Tap <strong>New group message</strong><br>to choose who gets it.'},
    {selector:'.cloud-group-chip',find:'Ben',label:'Ben',text:'Everyone starts selected.<br>Tap a name to <strong>leave it out</strong>.'},...send,
  ]},
];
