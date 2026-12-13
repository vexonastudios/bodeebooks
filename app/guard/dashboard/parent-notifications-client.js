const markerKey = 'bodeeguard-phone-notifications';
const stopKey = 'bodeeguard-notifications-stopped';
const validDevice = id => typeof id==='string' && /^[a-f0-9]{64}$/.test(id);
const stopVersion = browser => {try{return browser.localStorage.getItem(stopKey)||null;}catch{return 'unavailable';}};
const stopped = browser => Boolean(stopVersion(browser));
const locked = (browser,work) => browser.navigator.locks?.request
  ? browser.navigator.locks.request('bodeeguard-parent-push',work) : work();
const recoveryTag = 'bodeeguard-alert-repair-v1';
const recoverySlot = '/_local-parent-device-id';
async function forgetRecovery(browser) {
  try {
    await browser.caches?.delete(recoveryTag);
    const worker=await browser.navigator.serviceWorker?.getRegistration?.();
    await worker?.periodicSync?.unregister(recoveryTag);
  } catch { /* Browser storage or scheduling can be disabled. */ }
}
async function queueRecovery(browser) {
  if(stopped(browser)||!savedMarker(browser)?.deviceId)return;
  try {
    const worker=await browser.navigator.serviceWorker?.getRegistration?.();
    await worker?.sync?.register(recoveryTag);
  } catch { /* The visible dashboard will retry on reconnect. */ }
}
function blockRecovery(browser) {
  // Set this before any await. Other tabs and in-flight status reads must
  // not restore this installation during sign-out, even if the API is offline.
  try {browser.localStorage.setItem(stopKey,crypto.randomUUID());} catch { /* Storage unavailable. */ }
  clearMarker(browser);
  void forgetRecovery(browser);
}
const reminderKey = 'bodeeguard-notification-reminder';
export async function notificationRequest(operation, subscription, accountUserId, details = {}) {
  const response = await fetch('/guard/dashboard/bridge/', { method:'POST', cache:'no-store', credentials:'same-origin',
    signal:AbortSignal.timeout(12000), keepalive:operation==='view'&&details.studentId===null, headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'phone-notifications',operation,accountUserId,...details,...(subscription?{subscription}:{})}) });
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Notifications could not be updated. Try again.');
  return data;
}
const savedMarker = browser => {try{return JSON.parse(browser.localStorage.getItem(markerKey)||'null');}catch{return null;}};
const clearMarker = browser => {try{browser.localStorage.removeItem(markerKey);}catch{/* Optional reminder. */}};
async function registration(browser) {
  let timer;
  try{return await Promise.race([browser.navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Please reopen BodeeGuard and try again.')),8000);})]);}
  finally{clearTimeout(timer);}
}
export async function stopParentPhoneNotifications({browser=window,userId=savedMarker(browser)?.userId,request=notificationRequest}={}) {
  const previous=savedMarker(browser);
  if(previous && previous.userId!==userId)return;
  blockRecovery(browser);
  return locked(browser,()=>stopRegistration(browser,userId,request,previous));
}
async function stopRegistration(browser,userId,request,previous) {
  await forgetRecovery(browser);
  if(!browser.navigator.serviceWorker)return;
  const worker=await browser.navigator.serviceWorker.getRegistration?.();
  const sub=await worker?.pushManager?.getSubscription();
  if(sub){
    const json=sub.toJSON();
    // Both paths are attempted: the browser can invalidate an endpoint while the API is offline.
    const results=await Promise.allSettled([sub.unsubscribe(),userId?request('unsubscribe',json,userId):Promise.resolve()]);
    const stoppedLocally=results[0].status==='fulfilled'&&results[0].value===true;
    const stoppedOnServer=Boolean(userId)&&results[1].status==='fulfilled';
    if(!stoppedLocally&&!stoppedOnServer)throw Error('Could not stop this device’s alerts. Turn off notifications in browser settings.');
  } else if(userId&&validDevice(previous?.deviceId)) {
    // Chrome can discard its endpoint before the parent signs out.
    await request('revoke',null,userId,{deviceId:previous.deviceId}).catch(()=>{});
  }
  browser.navigator.serviceWorker.controller?.postMessage({type:'bodeeguard-notifications-stop'});
}
export function defaultNotificationLabel(browser=window) {
  const ua=browser.navigator.userAgent;
  return /iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android phone':/Windows/.test(ua)?/Edg\//.test(ua)?'Windows · Edge':/Chrome\//.test(ua)?'Windows · Chrome':'Windows browser':/Mac/.test(ua)?'Mac browser':'Parent device';
}
/** @param {{userId:string,sessionId?:string|null,browser?:Window,request?:typeof notificationRequest,onChange?:(value:any)=>void}} options */
export function createParentNotifications({userId,sessionId,browser=window,request=notificationRequest,onChange=()=>{}}) {
  const nav=browser.navigator,ios=/iPhone|iPad|iPod/.test(nav.userAgent)||nav.platform==='MacIntel'&&nav.maxTouchPoints>1;
  const standalone=browser.matchMedia('(display-mode: standalone)').matches||nav.standalone;
  const supported=Boolean(browser.Notification&&browser.PushManager&&nav.serviceWorker&&(!ios||standalone));
  const desktopApp=Boolean(standalone&&!ios&&!/Android/.test(nav.userAgent));
  let reminder=null;try{reminder=JSON.parse(browser.localStorage.getItem(reminderKey)||'null');}catch{/* Optional reminder. */}
  let state={supported,desktopApp,windows:/Windows/.test(nav.userAgent)&&!ios,ready:false,permission:browser.Notification?.permission||'default',setupDismissed:Boolean(reminder?.userId===userId&&reminder.until>Date.now()),enabled:false,busy:false,message:'',iosInstall:Boolean(ios&&!standalone),attention:'',devices:[],unread:[],deviceId:null,schoolCheckIn:{enabled:false},emailBackup:{enabled:false,available:false}};
  let publicKey=null,canRepair=false,pending=false,disposed=false,lastCheck=0,lastRepair=0,recheck=false;
  let checkedAddress=null,reconnectUntil=0;
  // Bind opt-in to the login, without persisting the login identifier.
  const login=sessionId ? crypto.subtle.digest('SHA-256',new TextEncoder().encode(sessionId))
    .then(hash=>Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')) : Promise.resolve(null);
  const marker=()=>savedMarker(browser);
  const initialMarker=marker();
  const publish=value=>{state={...state,...value};if(!disposed)onChange(state);};
  const call=(operation,sub,details={})=>{if(disposed)throw Error('The parent account changed. Reopen notification settings.');return request(operation,sub,userId,details);};
  async function armRecovery(deviceId) {
    if(!browser.caches||!validDevice(deviceId)||!publicKey||!(reconnectUntil>Date.now())||
        stopped(browser)||marker()?.deviceId!==deviceId||disposed)return;
    try {
      // The worker needs only the address hash and public VAPID key.
      // Authentication stays in a path-restricted HttpOnly cookie.
      const store=await browser.caches.open(recoveryTag);
      if(stopped(browser)||disposed)return;
      await store.put(recoverySlot,new Response(JSON.stringify({deviceId,publicKey,reconnectUntil})));
      if(!standalone||stopped(browser)||disposed)return;
      const worker=await registration(browser),periodic=worker.periodicSync;
      if(!periodic||!nav.permissions||stopped(browser)||disposed)return;
      const access=await nav.permissions.query({name:'periodic-background-sync'});
      if(access.state==='granted'&&!(await periodic.getTags()).includes(recoveryTag)&&!stopped(browser))
        await periodic.register(recoveryTag,{minInterval:86400000});
    } catch { /* Optional. Never request another permission in the background. */ }
  }
  async function saveMarker(deviceId,renewed=Date.now()) {
    const session=await login;
    if(disposed||stopped(browser))return;
    try{browser.localStorage.setItem(markerKey,JSON.stringify({userId,deviceId,renewed,session}));}catch{/* Browser permission remains available. */}
    await armRecovery(deviceId);
  }
  function update(data) {
    if(data.reconnectUntil)reconnectUntil=data.reconnectUntil;
    if(data.emailBackup)publish({emailBackup:data.emailBackup});
    publish({...('schoolCheckIn' in data?{schoolCheckIn:data.schoolCheckIn}:{}),...('devices' in data?{devices:data.devices}:{}),...('unread' in data?{unread:data.unread}:{}),...('deviceId' in data?{deviceId:data.deviceId}: {})});
  }
  async function run(work) {
    if(pending||disposed)return;
    pending=true;publish({busy:true,message:''});
    try{await work();}catch(error){publish({message:error.message||'Please try again.',...(desktopApp?{attention:'Notification settings could not be confirmed. Open settings to check this computer.'}:{})});}
    finally{pending=false;publish({busy:false});}
  }
  function matchingKey(sub) {
    const expected=Uint8Array.from(browser.atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    const actual=sub?.options?.applicationServerKey?new Uint8Array(sub.options.applicationServerKey):null;
    return {expected,matches:Boolean(actual&&actual.length===expected.length&&actual.every((v,i)=>v===expected[i]))};
  }
  async function status(sub) {
    const data=await call('status',sub?.toJSON());update(data);
    canRepair=data.canRepair===true;
    publicKey=data.supported&&/^[A-Za-z0-9_-]{87}$/.test(data.publicKey)?data.publicKey:null;
    publish({ready:Boolean(publicKey)});
    return data.devices?.find(item=>item.id===data.deviceId);
  }
  async function repair(worker,sub,stored,device) {
    const manager=worker.pushManager;
    const allowed=()=>!disposed&&!stopped(browser)&&!browser.document.hidden&&
      browser.Notification.permission==='granted'&&marker()?.userId===userId&&marker()?.deviceId===stored.deviceId;
    if(!allowed())return;
    publish({enabled:false,attention:'',deviceId:null});
    // A failed attempt may trigger pushsubscriptionchange itself. Bound retries
    // and keep the original consent marker until the replacement is confirmed.
    if(Date.now()-lastRepair<60000){
      publish({attention:'Alerts need to reconnect. Try Enable notifications in settings.'});return;
    }
    lastRepair=Date.now();
    try {
      if(sub&&(device?.revokedAt||!matchingKey(sub).matches)){
        await sub.unsubscribe();
        sub=null;
      }
      if(!allowed())return;
      // A browser-rotated subscription is already usable. Never discard it
      // solely because the server has only seen the previous endpoint.
      const options={userVisibleOnly:true,applicationServerKey:matchingKey(null).expected};
      if(!sub&&manager.permissionState&&await manager.permissionState(options)!=='granted')throw Error('Browser confirmation required');
      if(!allowed())return;
      const replacement=sub||await manager.subscribe(options);
      if(!allowed())return;
      const result=await call('repair',replacement.toJSON(),{deviceId:stored.deviceId});
      if(!allowed())return;
      if(!result.enabled||!validDevice(result.deviceId)||result.deviceId===stored.deviceId||
          !result.devices?.some(item=>item.id===result.deviceId&&!item.revokedAt))throw Error('Unconfirmed replacement');
      update(result);
      await saveMarker(result.deviceId);
      checkedAddress=replacement.endpoint;
      lastRepair=0;
      publish({enabled:true,attention:'',message:'Notifications reconnected on this device.'});
    } catch {
      if(!allowed())return;
      void queueRecovery(browser);
      publish({enabled:false,attention:'Alerts could not reconnect. Review notification settings to try again.'});
    }
  }
  async function check(force=false) {
    if(force)recheck=true;
    if(browser.document.hidden||pending||disposed)return;
    if(!supported){
      if(force||Date.now()-lastCheck>=300000){lastCheck=Date.now();await run(async()=>update(await call('unread')));}
      return;
    }
    const worker=await registration(browser);
    if(pending||disposed||browser.document.hidden)return;
    await locked(browser,async()=>{
      if(pending||disposed||browser.document.hidden)return;
      const sub=await worker.pushManager.getSubscription(),session=await login,stored=marker();
      if(disposed)return;
      if(stored&&(stored.userId!==userId||stored.session&&stored.session!==session)){
        // On a new login, invalidate the former login's opt-in. An older
        // tab waking up later must leave the new parent's enrollment alone.
        if(stored.userId===initialMarker?.userId&&stored.session===initialMarker?.session){
          blockRecovery(browser);
          if(sub)await sub.unsubscribe();
        }
        publish({enabled:false,attention:'',deviceId:null});return;
      }
      const permission=browser.Notification.permission,permitted=permission==='granted';
      publish({permission});
      if(stored&&!permitted){
        blockRecovery(browser);
        publish({enabled:false,deviceId:null,attention:'Notifications are blocked. Allow alerts in your browser or device settings, then reconnect here.'});
      }
      // Chrome may lose or rotate the subscription without a worker event.
      // Only bypass the focus throttle when a connected address changed.
      if(!recheck&&Date.now()-lastCheck<300000&&!(stored&&state.enabled&&(!sub||sub.endpoint!==checkedAddress)))return;
      lastCheck=Date.now();recheck=false;
      await run(async()=>{
        const device=await status(sub);
        if(disposed)return;
        if(stopped(browser)){
          publish({enabled:false,deviceId:null,attention:permission==='denied'?'Notifications are blocked. Allow alerts in your browser or device settings, then reconnect here.':''});
          return;
        }
        if(!publicKey){publish({enabled:false,attention:stored?'Notification delivery is unavailable. Your messages are still saved.':'',message:'Message notifications are not available right now.'});return;}
        const prior=stored&&validDevice(stored.deviceId)?state.devices.find(item=>item.id===stored.deviceId):null;
        const removed=[prior,device].find(item=>item?.revokedAt&&['remote','off'].includes(item.revokedReason));
        if(stored&&removed){
          blockRecovery(browser);
          if(sub)await sub.unsubscribe();
          publish({enabled:false,deviceId:null,attention:removed.revokedReason==='remote'?'Alerts on this device were turned off remotely.':''});return;
        }
        const active=sub&&permitted&&device&&!device.revokedAt&&matchingKey(sub).matches;
        if(active){
          // Covers both a lost local marker and a lost server reply after
          // rotation. The server verified ownership of this exact endpoint.
          if(!stored||stored.deviceId!==device.id||Date.now()-stored.renewed>=86400000){
            const result=await call('renew',sub.toJSON());update(result);
            await saveMarker(result.deviceId);
          }else if(stored.session!==session)await saveMarker(device.id,stored.renewed);
          else await armRecovery(device.id);
          if(disposed||stopped(browser))return;
          checkedAddress=sub.endpoint;
          publish({enabled:true,attention:device.lastFailure==='permanent'||device.lastFailure==='exhausted'?'Recent alerts could not be delivered. Use Send test notification to check this device.':''});
          return;
        }
        if(!stored){
          if(sub&&(!device||device.revokedAt))await sub.unsubscribe();
          publish({enabled:false,attention:permission==='denied'&&desktopApp?'Notifications are blocked for this computer. Allow BodeeGuard in your browser settings, then reconnect here.':''});return;
        }
        if(permitted&&canRepair&&prior&&(!prior.revokedAt||prior.revokedReason==='expired')&&(!device||device.id===prior.id)){
          await repair(worker,sub,stored,device);return;
        }
        publish({enabled:false,deviceId:null,attention:'Notifications need attention. Enable alerts again on this device.'});
      });
    });
  }
  return {
    state:()=>state,
    dismissSetup(){
      try{browser.localStorage.setItem(reminderKey,JSON.stringify({userId,until:Date.now()+7*86400000}));}catch{/* Optional reminder. */}
      publish({setupDismissed:true});
    },
    load:()=>check(true).catch(error=>publish({busy:false,message:error.message||'Reopen BodeeGuard and try again.',attention:marker()||desktopApp?'This device needs attention. Reopen notification settings to reconnect.':''})),
    renew(online=false){
      if(online)lastRepair=0;
      return check(online&&Boolean(marker())).catch(error=>publish({busy:false,message:error.message||'Reopen BodeeGuard and try again.',attention:marker()||desktopApp?'This device needs attention. Reopen notification settings to reconnect.':''}));
    },
    enable(label=defaultNotificationLabel(browser)) {
      if(!supported||pending||disposed||!publicKey)return Promise.resolve();
      const before=stopVersion(browser);
      const permission=browser.Notification.requestPermission(); // Must be in the parent's click.
      return run(async()=>{
        const resultPermission=await permission;publish({permission:resultPermission});
        if(resultPermission!=='granted'){publish({message:'Allow BodeeGuard notifications in your browser or device settings to receive alerts.'});return;}
        await locked(browser,async()=>{
          // A sign-out in another tab while permission was open takes precedence.
          if(disposed||stopVersion(browser)!==before)return;
          if(before==='unavailable')throw Error('Allow site storage to enable notifications on this device.');
          browser.localStorage.removeItem(stopKey);
          const manager=(await registration(browser)).pushManager;let sub=await manager.getSubscription();
          if(disposed||stopped(browser))return;
          if(sub&&(!state.enabled||marker()?.userId!==userId||!matchingKey(sub).matches)){await sub.unsubscribe();sub=null;}
          sub=sub||await manager.subscribe({userVisibleOnly:true,applicationServerKey:matchingKey(null).expected});
          if(disposed||stopped(browser))return;
          const result=await call('subscribe',sub.toJSON(),{label});update(result);await saveMarker(result.deviceId);
          if(disposed||stopped(browser))return;
          checkedAddress=sub.endpoint;
          lastRepair=0;
          publish({enabled:true,attention:'',message:'Message notifications are on for this device.'});
        });
      });
    },
    disable(){this.dismissSetup();return run(async()=>{await stopParentPhoneNotifications({browser,userId,request});publish({enabled:false,attention:'',deviceId:null,message:'Message notifications are off for this device.'});try{update(await call('devices'));}catch{/* Local removal succeeded even while offline. */}});},
    revoke(deviceId){return run(async()=>{
      update(await call('revoke',null,{deviceId}));
      if(deviceId===state.deviceId||deviceId===marker()?.deviceId){await stopParentPhoneNotifications({browser,userId,request});publish({enabled:false,deviceId:null,attention:''});}
      publish({message:'Alerts are off for that device. It cannot reconnect automatically.'});
    });},
    rename(deviceId,label){return run(async()=>{update(await call('rename',null,{deviceId,label}));publish({message:'Device name saved.'});});},
    offline(){if(!disposed)void queueRecovery(browser);},
    setEmailBackup(enabled){return run(async()=>{
      update(await call('email-backup',null,{enabled}));
      publish({message:state.emailBackup.enabled?'Backup email is on.':'Backup email is off.'});
    });},
    setSchoolCheckIn(enabled){return run(async()=>{
      update(await call('school-check-in',null,{enabled}));
      publish({message:enabled?'Noon school check-ins are on. Alerts use your school calendar and time zone.':'Noon school check-ins are off.'});
    });},
    setPreview(messagePreview){return run(async()=>{
      if(!state.enabled||!state.deviceId||marker()?.userId!==userId)throw Error('Enable notifications on this device first.');
      update(await call('preview',null,{deviceId:state.deviceId,messagePreview}));
      publish({message:messagePreview?'Child names and message previews are on for this device.':'Message previews are off for this device.'});
    });},
    async test(){
      let failed=null;
      await run(async()=>{
        if(marker()?.userId!==userId)throw Error('Enable notifications on this device first.');
        const sub=await(await registration(browser)).pushManager.getSubscription();
        if(!sub){failed='The test could not be delivered.';return;}
        try{await call('test',sub.toJSON());}
        catch(error){failed=error.message||'The test could not be delivered.';return;}
        publish({message:'Test accepted by the notification service. Check your device for the alert.'});
      });
      // A test can be the first delivery that reports expiry. Ask the server
      // before replacing anything, and never send a second test on our own.
      if(failed&&!disposed&&!stopped(browser)){
        const previous=marker()?.deviceId;
        await this.load();
        if(state.enabled&&!state.message)publish({message:failed});
        if(state.enabled&&marker()?.deviceId!==previous)publish({message:'Notifications reconnected. Send another test to check this device.'});
      }
    },
    async refreshUnread(){if(disposed||browser.document.hidden)return;update(await call('unread'));},
    async read(studentId,messageId){if(disposed||browser.document.hidden)return;const result=await call('read',null,{studentId,messageId});update(result);return result;},
    async view(studentId,viewId){
      // Presence cannot enroll a device or change another parent's registration.
      const stored=marker(),deviceId=state.deviceId||stored?.deviceId;
      if(!state.enabled||stored?.userId!==userId||!/^[a-f0-9]{64}$/.test(deviceId||'')||disposed&&studentId!==null)return false;
      // A queued final clear can finish after React disposes the old account.
      // The API still authenticates this captured account and its own device.
      await request('view',null,userId,{deviceId,viewId,studentId});return true;
    },
    dispose(){disposed=true;},
  };
}
