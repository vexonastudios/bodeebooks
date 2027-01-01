'use strict';

const tap = (selector,label,text,find) => ({selector,label,text,find});
const look = (selector,label,text) => ({selector,label,text,observe:true});
const done = (selector,label,text) => ({selector,label,text,result:true});
const set = (selector,value,text) => ({selector,value,text});
const more = tap('[data-mobile-tab=mobile-add]','Add media','On your phone, tap<br><strong>Add media</strong>.');
const libraries = [
  {kind:'video',name:'video',category:'Videos',label:'Free-time videos',url:'video-yt-url',lookup:'video-lookup-btn',field:'#video-recipients',approve:'video-screened-input',save:'video-add-btn',title:'River wildlife'},
  {kind:'music',name:'song',category:'Music',label:'Music',url:'music-yt-url',lookup:'music-lookup-btn',field:'#music-preview-recipients',approve:'music-screened-input',save:'music-add-btn',title:'Morning melody'},
  {kind:'audiobook',name:'audiobook',category:'Audiobooks',label:'Audiobooks',url:'ab-youtube-url',lookup:'ab-lookup',field:'#ab-preview-recipients',approve:'ab-screened',save:'ab-add',title:'The little seed'},
];
const recipe = (id,category,title,action,steps,kind) => ({id,category,title,action,steps,kind,fixture:'media'});
function mediaGuides({kind,name,category,label,url,lookup,field,approve,save,title}) {
  const video = kind==='video', song = kind==='music';
  const card = '[data-media-kind='+category.toLowerCase()+'] ';
  const start = [more,tap(card+'.mobile-media-open',label,'Choose <strong>'+label+'</strong>.' )];
  const paste = type=>({selector:'#'+url,type,text:type.includes('\n')?'Paste your <strong>YouTube links</strong>,<br>one per line.':'Paste the <strong>YouTube link</strong><br>for your '+name+'.'});
  const select = prefix=>tap(prefix+' input[value="student-demo"]','student-demo','Check <strong>who gets it</strong>.<br>Here we pick Mia.');
  const first='https://youtu.be/DEMO_media1';
  const choices='.media-choose';
  const guides=[
    recipe('add-'+kind,category,'Add '+(name==='audiobook'?'an ':'a ')+name+' for one child','single',[
      ...start,paste(first),
      tap('#'+lookup,video?'Review video':song?'Review links':'Look Up',video?'Tap <strong>Review video</strong>.':song?'Tap <strong>Review links</strong>.':'Tap <strong>Look Up</strong>.'),
      look(video?'#video-title-input':song?'#music-title-input':'#ab-title',title,'Check the <strong>title</strong>.<br>Preview it before sharing.'),
      select(field),
      tap('#'+approve,'','Check the <strong>approval box</strong><br>only after reviewing it.'),
      tap('#'+save,'Add for Mia','Check the name and tap<br><strong>Add for Mia</strong>.'),
      done(video?'.video-result':song?'#music-preview + .media-add-feedback':'#ab-preview + .media-add-feedback','Mia','Look for <strong>Added for Mia</strong>.<br>Her time limits still apply.'),
    ],kind),
    recipe('share-'+kind,category,'Share '+(song?'a saved song':video?'a saved video':'a saved audiobook'),'share',[
      more,tap(card+'.mobile-media-library','View library','Under <strong>'+label+'</strong>,<br>tap <strong>View library and playlists</strong>.'),
      ...(song?[
        tap('[data-stab=mplay]','Individual songs','Choose <strong>Individual songs</strong>.'),
        set('#playlist-student-sel','student-demo','Choose a child.<br>Here we choose <strong>Mia</strong>.'),
        tap('#playlist-available-list .music-choose-children','Choose children','Find the song, then tap<br><strong>Choose children</strong>.'),
        look('#media-children .media-children-list label','Mia','Check <strong>Mia</strong> is selected.'),
        tap('#media-children-save','Add for 1 child','Tap <strong>Add for 1 child</strong>.'),
        done('#playlist-assigned-list > div',title,'Find the song in<br><strong>Mia’s playlist</strong>.'),
      ]:[
      look('#tab-'+category.toLowerCase()+' .media-title-row',title,'Find the <strong>approved '+name+'</strong><br>you want to share.'),
      tap(choices,'Choose children','Tap <strong>Choose children</strong>.'),
      select('#media-children'),
      tap('#media-children-save','Add for 1 child','Tap <strong>Add for 1 child</strong>.'),
      tap(choices,'Choose children','To verify access, reopen<br><strong>Choose children</strong>.'),
      done('#media-children .media-children-list label','Already added','Look for <strong>Already added</strong><br>beside Mia’s name.'),
      ]),
    ],kind)
  ];
  if(video||song) guides.push(recipe(video?'bulk-videos':'bulk-music',category,'Import several '+name+'s at once','bulk',[
    ...start,paste(first+'\nhttps://youtu.be/DEMO_media2'),
    tap('#'+lookup,'Review links','Tap <strong>Review links</strong>.'),
    look(video?'#video-batch article a':'#music-batch-library .music-batch-status a','Preview','Preview <strong>each '+name+'</strong>.<br>Check all titles before sharing.'),
    ...(video?[tap('#video-batch > div:not(.video-list) > label input','','Approve only the <strong>selected<br>videos</strong> you reviewed.')]:[]),
    tap((video?'#video-batch fieldset':'#music-batch-audience')+' input[value="student-demo"]','student-demo','Pick the children for the<br><strong>entire list</strong>. Here we pick Mia.'),
    tap((video?'#video-batch fieldset':'#music-batch-audience')+' input[value="student-two"]','student-two','Choose <strong>Noah</strong> too.<br>Check both names.'),
    tap(video?'#video-batch .btn-primary':'#music-batch-save',video?'Add & share 2':'Approve 2 songs',video?'Tap <strong>Add & share 2 videos</strong>.':'Tap <strong>Approve 2 songs<br>for 2 children</strong>.'),
    done(video?'#video-batch [role=status]':'#music-batch-library [role=status]',video?'2 added and shared':'2 songs ready','Check both '+name+'s succeeded<br>before leaving the page.'),
  ],kind));
  return guides;
}
const games=[
  tap('[data-mobile-tab=mobile-more]','More','On your phone, tap <strong>More</strong>.'),
  tap('[data-more-item=family-games]','Family Game','Open <strong>Family Games</strong>.'),
];
const access=[...games,tap('.cloud-game-person[data-student-id="student-demo"] button','Access & game time','By the child’s name, tap<br><strong>Access & game time</strong>.','Access & game time')];
const save=[
  tap('.cloud-game-settings-footer [type=submit]','Save settings','Review the changes.<br>Tap <strong>Save settings</strong>.'),
  done('.cloud-game-status','Settings saved for Mia','Look for <strong>Settings saved</strong><br>and the right child.'),
];
const game=(id,title,steps)=>recipe('game-'+id,'Family Games',title,id,steps,'games');
module.exports=[
  ...libraries.flatMap(mediaGuides),
  game('limit','Set a daily game time limit',[
    ...access,
    set('.cloud-game-settings [name=dailyMinutes]','45','Set <strong>Daily minutes</strong>.<br>Here we choose 45 minutes.'),
    look('.cloud-game-settings [name=requireSchool]','','Keep <strong>schoolwork first</strong><br>if you want that rule.'),
    ...save,
  ]),
  game('hours','Choose game days and hours',[
    ...access,
    set('.cloud-game-settings [name=start]','14:00','Set <strong>Opens</strong>.<br>Here it’s 2 PM.'),
    set('.cloud-game-settings [name=end]','17:00','Set <strong>Closes</strong>.<br>Here it’s 5 PM.'),
    tap('.cloud-game-settings button','Weekends','Pick allowed days.<br>Here we choose <strong>Weekends</strong>.','Weekends'),
    ...save,
  ]),
  game('choices','Choose which games a child can play',[
    ...access,
    look('.cloud-game-settings [name=enabled]','','Check that <strong>Enable family<br>games</strong> is on.'),
    tap('.cloud-game-settings [value=bodee-bikes]','','Check <strong>Bodee Bikes</strong> to allow it.<br>Uncheck to block a game.'),
    tap('.game-terms-notice button','Review terms','Tap <strong>Review terms</strong> to see<br>the Windows games included.'),
    tap('.game-terms-details summary','terms','Open the terms for each game.<br>This example uses sample text.'),
    tap('.cloud-game-settings-footer [type=submit]','Save & approve','If you agree, tap<br><strong>Save & approve</strong>.'),
    save[1],
  ]),
  game('approval','Approve Windows games for the family',[
    ...games,
    tap('.game-approve-family','Approve Windows games','Tap <strong>Approve Windows games</strong><br>under Family game access.'),
    look('.game-family-review fieldset label','All listed','Review the children for each game.<br>Uncheck anyone to leave out.'),
    tap('.game-family-review summary','terms','Open each game’s terms.<br>This example uses sample text.'),
    look('.game-family-review .game-license-text','Sample','Read the terms before<br>approving the selected children.'),
    tap('.game-family-review footer button','Approve all','If you agree, tap <strong>Approve all</strong>.<br>Time limits stay the same.'),
    done('.game-license-success','Windows games approved','Look for <strong>Windows games approved</strong>.<br>Children can choose Play.'),
  ]),
];
