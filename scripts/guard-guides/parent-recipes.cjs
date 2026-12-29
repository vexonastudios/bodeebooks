'use strict';

const tap = (selector, label, text, find) => ({selector, label, text, find});
const look = (selector, label, text) => ({selector, label, text, observe:true});
const fill = (selector, type, text) => ({selector, type, text});
const set = (selector, value, text) => ({selector, value, text});
const done = (selector, label, text) => ({selector, label, text, result:true});
const more = tap('[data-mobile-tab=mobile-more]', 'More', 'In your dashboard,<br>tap <strong>More</strong>.');
const section = (id, label, text) => tap('[data-more-item="'+id+'"]', label, text);
const calendar = [more,section('calendar','Calendar','Scroll down and open<br><strong>Calendar / Schedule</strong>.')];
const editorSave = tap('#cloud-editor-form [type=submit]', 'Save', 'Check the dates.<br>Tap <strong>Save</strong>.');
const chores = [more,section('chores','Chores','Scroll down to<br><strong>Chores & Routines</strong>.')];
const review = [...chores,tap('.chore-tab[data-view=pending]','Review','Tap <strong>Review</strong> to see what<br>children have checked off.')];
const rewards = [more,section('economy','Rewards','Scroll down to<br><strong>Coins & rewards</strong>.')];
const purchases = [...rewards,tap('[data-rewards=purchases]','Purchases','Open <strong>Purchases</strong>.<br>Check the child and reward.')];

function guide(id, category, title, action, steps) {
  return {id, category, title, action, steps, fixture:'parent'};
}
function gift(all) {
  return guide(all?'gift-family':'gift-child','Rewards',all?'Give coins to every child':'Give coins to one child','gift',[
    ...rewards,
    ...(all ? [look('.gift-mode','All children','Under <strong>Gift coins</strong>, keep<br><strong>All children</strong> selected.')] : [
      tap('.gift-mode label:last-child','Choose children','Under <strong>Gift coins</strong>, tap<br><strong>Choose children</strong>.'),
      tap('#gift-children label','Mia','Select the child.<br>Here we choose <strong>Mia</strong>.','Mia'),
    ]),
    tap('#reward-gift [data-coins="25"]','25','Choose the amount.<br>Here it’s <strong>25 coins</strong> each.'),
    fill('#gift-message','Thanks for helping!','Write a <strong>personal note</strong><br>if you’d like.'),
    tap('#reward-gift [type=submit]','Review gift','Tap <strong>Review gift</strong>.<br>Nothing has been sent yet.'),
    look('#gift-review',all?'75 coins total':'25 coins total','Check the <strong>names</strong> and<br>the <strong>total coins</strong>.'),
    tap('#gift-send','Send','Ready? Tap <strong>Send</strong><br>just once.'),
    done('#gift-status.is-success',all?'3 children':'Mia','Check the <strong>sent</strong> notice<br>for the right recipients.'),
  ]);
}
module.exports = [
  guide('download-code','Computer setup','Get the Windows download code','download',[
    more,section('computer-setup','Set up a child computer','Tap <strong>Set up a child computer</strong>.<br>Finish family setup if asked.'),
    tap('#parent-download-code button','Create download code','Find <strong>Child app & setup</strong>.<br>Tap <strong>Create download code</strong>.'),
    look('#parent-download-code [role=status] .installAddress','guard.bodeebooks.com/install','On the <strong>child’s Windows PC</strong>,<br>open the address shown.'),
    look('#parent-download-code .installCode','DEMO','Type <strong>your code</strong> on that PC.<br>It lasts 30 minutes.'),
    done('#parent-download-code [role=status] p:last-child','Run the installer','Download and run setup.<br>Leave the <strong>pairing code</strong> open.'),
  ]),
  guide('approve-computer','Computer setup','Approve a new computer','pair',[
    more,section('approve-computer','Approve a computer','Leave the child app open.<br>Tap <strong>Approve a computer</strong>.'),
    fill('#userCode','DEMO-CODE','Type the <strong>pairing code</strong><br>shown in the child app.'),
    tap('.activationForm button','Approve child computer','Tap <strong>Approve child computer</strong><br>on your phone.'),
    done('.activationForm a','Choose which child','Next, choose the child and<br>save the <strong>recovery code</strong>.'),
  ]),
  guide('assign-computer','Computer setup','Assign a PC to a child','assign',[
    tap('.cloud-computer-setup summary','Computer setup','In <strong>Controls</strong>, scroll down<br>to <strong>Computer setup</strong>.'),
    set('.cloud-student-assignment select','student-two','Check the computer name.<br>Choose the <strong>student</strong>.'),
    tap('.cloud-assignment-actions .btn-primary','Save student','Tap <strong>Save student</strong>.<br>Keep the child app online.'),
    done('.cloud-assignment-status','Confirmed on this computer: Noah','Look for <strong>Confirmed</strong><br>and the correct child.'),
  ]),
  guide('school-hours','School schedules','Set weekly school hours','hours',[
    ...calendar,
    tap('#edit-school-schedule','Set school dates','Tap <strong>Set school dates<br>& hours</strong> to start.'),
    look('.school-hours-form .school-hours-toggle','Use these school','Check that <strong>Use these school<br>days and hours</strong> is on.'),
    tap('.school-hours-days label','Fri','Check school days.<br>Here we <strong>deselect Friday</strong>.','Fri'),
    set('.school-hours-form [name=start]','09:00','Choose the <strong>start time</strong>.<br>Here it’s 9 AM.'),
    set('.school-hours-form [name=end]','14:00','Choose the <strong>end time</strong>.<br>Here it’s 2 PM.'),
    tap('#cloud-calendar-settings-fields .btn-primary','Save','Check your time zone.<br>Tap <strong>Save & turn on calendar</strong>.'),
    done('#cloud-school-schedule-summary','09:00','Check the <strong>days and hours</strong><br>in the schedule summary.'),
  ]),
  guide('day-off','School schedules','Give the family a day off','day',[
    ...calendar,
    tap('#add-day-exception','one-day','Tap <strong>Add one-day exception</strong><br>for a single day.'),
    set('#cloud-editor [name=date]','2027-03-15','Pick the <strong>date</strong> you want off.'),
    look('#cloud-editor [name=mode]','No school','Leave <strong>No school</strong> selected.<br>Other weeks stay the same.'),
    {...editorSave,text:'Check the date.<br>Tap <strong>Save</strong>.'},
    done('.cloud-calendar-row','No school','Find <strong>No school</strong> beside<br>the date you chose.'),
  ]),
  guide('school-break','School schedules','Schedule a vacation','vacation',[
    ...calendar,
    tap('#add-school-break','vacation','Choose <strong>Add vacation<br>or holiday</strong>.'),
    fill('#cloud-editor [name=label]','Spring break','Give the break a <strong>name</strong>.'),
    set('#cloud-editor [name=start]','2027-03-15','Choose the <strong>first day off</strong>.'),
    set('#cloud-editor [name=end]','2027-03-19','Choose the <strong>last day off</strong>.<br>This day is included.'),
    editorSave,
    done('.cloud-calendar-row','Spring break','Check the <strong>break dates</strong><br>in the calendar list.'),
  ]),
  guide('enable-chores','Chores','Turn on Chores & Routines','settings',[
    more,section('settings','Settings','Scroll down and open<br><strong>Settings</strong>.'),
    tap('.chore-settings .btn-primary','Use Chores','Find <strong>Chores & Routines</strong>.<br>Tap <strong>Use Chores & Routines</strong>.'),
    tap('.chore-settings button','Open chores','Tap <strong>Open chores</strong> to start.','Open chores'),
    done('.chore-toolbar .btn-primary','Add chore','Now you can <strong>add a chore</strong><br>for your children.'),
  ]),
  guide('add-chore','Chores','Assign a recurring chore','create',[
    ...chores,
    tap('.chore-toolbar .btn-primary','Add chore','Tap <strong>Add chore</strong>.'),
    tap('.chore-dialog button','Create a custom chore','Choose <strong>Create a custom<br>chore</strong> for your own task.','Create a custom chore'),
    fill('.chore-dialog input[type=text]','Set the table','Enter a <strong>short chore name</strong>.'),
    tap('.chore-child-choices label','Mia','Choose <strong>who does it</strong>.','Mia'),
    tap('.chore-weekdays label','Mon','Pick repeat days.<br>Here we choose <strong>Monday</strong>.','Mon'),
    set('.chore-dialog input[type=time]','17:00','Choose when it’s <strong>available</strong>.<br>Here it’s 5 PM.'),
    look('.chore-choice-grid:not(.chore-child-choices)','Games','Check which <strong>rewards pause</strong><br>until the chore is done.'),
    {...look('.chore-dialog label.chore-check','Parent approval required','Review <strong>coins and approval</strong><br>before assigning.'),find:'Parent approval required'},
    tap('.chore-dialog .chore-dialog-actions .btn-primary','Assign chore','Tap <strong>Assign chore</strong>.'),
    tap('.chore-tab[data-view=schedule]','Schedule','After you see <strong>Saved</strong>,<br>tap <strong>Schedule</strong>.'),
    done('.chore-list .chore-schedule','Mon','Check the <strong>next Monday</strong><br>and the start time.'),
  ]),
  guide('approve-chore','Chores','Approve a completed chore','approve',[
    ...review,
    tap('.chore-list button','Approve','Check the child and task.<br>Tap <strong>Approve</strong> when done.','Approve'),
    done('.chore-feedback','Saved','Look for <strong>Saved</strong>. The task<br>leaves the review list.'),
  ]),
  guide('return-chore','Chores','Send a chore back with a note','return',[
    ...review,
    tap('.chore-list button','Send back','If work is unfinished,<br>choose <strong>Send back</strong>.','Send back'),
    fill('.chore-dialog textarea','Please add forks too.','Tell your child <strong>what’s left</strong><br>to finish.'),
    tap('.chore-dialog .btn-primary','Confirm','Check your note.<br>Tap <strong>Confirm</strong>.'),
    done('.chore-feedback','Saved','The child can <strong>finish it</strong><br>and check it off again.'),
  ]),
  gift(true),gift(false),
  guide('add-reward','Rewards','Add a reward to the store','catalog',[
    ...rewards,
    tap('[data-rewards=store]','Store','Choose <strong>Store</strong>.'),
    tap('#reward-catalog-add','Add Reward','Tap <strong>Add Reward</strong>.'),
    fill('#reward-catalog-name','Family movie night','Give the reward a <strong>name</strong>.'),
    fill('#reward-catalog-description','Choose a movie for us.','Explain what your child<br>will <strong>get to do</strong>.'),
    look('#reward-catalog-type','privilege','Keep <strong>Family privilege</strong><br>for a reward you give.'),
    set('#reward-catalog-price','75','Set the <strong>coin cost</strong>.<br>Here it’s 75 coins.'),
    look('#reward-catalog-limit','1','Check the <strong>daily limit</strong><br>for each child.'),
    tap('#reward-catalog-save','Save Reward','Leave the reward active.<br>Tap <strong>Save Reward</strong>.'),
    {...done('.reward-admin-card','IN STORE','Find your new reward<br>and check its <strong>price</strong>.'),find:'Family movie night'},
  ]),
  guide('fulfill-reward','Rewards','Mark a reward fulfilled','fulfill',[
    ...purchases,
    tap('.purchase-row button','Mark fulfilled','Once you give the reward,<br>tap <strong>Mark fulfilled</strong>.','Mark fulfilled'),
    done('.purchase-state','fulfilled','Check that the purchase<br>says <strong>fulfilled</strong>.'),
  ]),
  guide('refund-reward','Rewards','Refund a reward purchase','refund',[
    ...purchases,
    tap('.purchase-row button','Refund coins','If you can’t give the reward,<br>tap <strong>Refund coins</strong>.','Refund coins'),
    done('.purchase-state','refunded','Check that the purchase<br>says <strong>refunded</strong>.'),
  ]),
];
