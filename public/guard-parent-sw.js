// Online family data and commands are never put in an offline cache.
const validId = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);
const sequence = value => typeof value === 'string' && /^\d{1,19}$/.test(value) ? value : '0';
const count = value => Number.isSafeInteger(value) && value >= 0 ? Math.min(value, 9999) : 0;
const validAccount = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(value);
const recent = value => Number.isFinite(value) && value <= Date.now() + 60000 && Date.now() - value < 86400000;
const previewText = (value, limit) => {
  if (typeof value !== 'string') return '';
  const chars = Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim());
  return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join('');
};
const replyJobs = new Map();
function replyDraft(data) {
  return validAccount(data?.accountUserId) && validId(data?.studentId) && validId(data?.replyId) && recent(data.createdAt) &&
    typeof data.pendingReply === 'string' && data.pendingReply.trim() && data.pendingReply.length <= 10000;
}
async function openColoring(data) {
  if (!validAccount(data.accountUserId)) return;
  const requestId = validId(data.requestId) ? data.requestId : 'review';
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const dashboard = tabs.find(client => {
    const url = new URL(client.url);
    return url.origin === self.location.origin && /^\/(?:guard\/)?dashboard\/?$/.test(url.pathname);
  });
  if (!dashboard) return self.clients.openWindow('/dashboard/?coloring=' + requestId);
  try { await dashboard.focus(); } catch { /* Still deliver to a background dashboard. */ }
  dashboard.postMessage({ type: 'bodeeguard-open-coloring', requestId, accountUserId: data.accountUserId });
}
async function openConversation(data) {
  const studentId = validId(data?.studentId) ? data.studentId : '';
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const existing = tabs.find(client => { const url = new URL(client.url); return url.origin === self.location.origin && /^\/(?:guard\/)?dashboard\/?$/.test(url.pathname); });
  if (existing) {
    try { await existing.focus(); } catch { /* Still route the reply if the browser refuses foreground focus. */ }
    existing.postMessage({ type: 'bodeeguard-open-messages', studentId });
    if (replyDraft(data)) existing.postMessage({ type: 'bodeeguard-reply-draft', draft: data });
  } else await self.clients.openWindow('/dashboard/' + (studentId ? '?conversation=' + studentId : '') + '#messages' + (studentId ? '/' + studentId : ''));
}
async function sendReply(data) {
  if (!replyDraft(data)) return openConversation(data);
  if (replyJobs.has(data.replyId)) return replyJobs.get(data.replyId);
  const job = (async () => {
    try {
      if (data.pendingReply.length > 2000) throw Error('Reply too long');
      const response = await fetch('/guard/dashboard/notification-reply/', { method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
        signal: AbortSignal.timeout(12000), headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountUserId: data.accountUserId, studentId: data.studentId, id: data.replyId, body: data.pendingReply, sequence: data.sequence }) });
      const receipt = await response.json();
      if (!response.ok || receipt.saved !== true || receipt.id !== data.replyId || receipt.studentId !== data.studentId) throw Error('Reply not confirmed');
      await syncReplyRead(data, receipt.read);
      await self.registration.showNotification('BodeeGuard', { body: 'Reply sent.', tag: 'bodeeguard-reply-' + data.replyId,
        icon: '/guard-icons/bodeeguard-parent-192.png', data: { studentId: data.studentId } });
      for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage({ type: 'bodeeguard-message-hint' });
    } catch {
      // Keep only the parent's explicitly typed reply in this local notification,
      // with a 24-hour retry window. Expired drafts are cleared on app resume.
      // Never put private drafts in URLs or the offline cache.
      await self.registration.showNotification('BodeeGuard — reply needs attention', {
        body: 'Sending was not confirmed. Open BodeeGuard to sign in or review your reply, or retry the same message.',
        tag: 'bodeeguard-reply-' + data.replyId, icon: '/guard-icons/bodeeguard-parent-192.png',
        actions: [{ action: 'open', title: 'Open & review' }, { action: 'retry', title: 'Retry reply' }], data
      });
    }
  })();
  replyJobs.set(data.replyId, job);
  try { await job; } finally { replyJobs.delete(data.replyId); }
}
async function badge(value) {
  try { if(value)await self.navigator?.setAppBadge?.(value);else await self.navigator?.clearAppBadge?.(); } catch { /* Optional OS support. */ }
}
// Read receipts come from the authenticated reply route. Keep later incoming
// alerts and every unconfirmed reply draft; refresh open dashboards from the API.
async function syncReplyRead(data, read) {
  if (!read || read.studentId !== data.studentId || sequence(read.throughSequence) !== sequence(data.sequence) || !Array.isArray(read.unread)) return;
  await badge(read.unread.reduce((sum, item) => sum + count(item?.count), 0));
  for (const alert of await self.registration.getNotifications()) {
    if (!alert.data?.pendingReply && alert.data?.studentId === data.studentId && BigInt(sequence(alert.data.sequence)) <= BigInt(sequence(read.throughSequence))) alert.close();
  }
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch { /* Empty pushes still display an alert. */ }
  if (data.type === 'coloring-review') {
    const { pending, children, accountUserId, group } = data;
    if (!validAccount(accountUserId) || typeof group !== 'string' || !/^[a-f0-9]{20}$/.test(group) ||
        !Number.isSafeInteger(pending) || pending < 1 || !Number.isSafeInteger(children) || children < 1 || children > pending) return;
    const requestId = pending === 1 && validId(data.requestId) ? data.requestId : 'review';
    const body = pending === 1 ? 'One request is ready for your review.' :
      pending + ' requests' + (children > 1 ? ' from ' + children + ' children' : '') + ' are ready for your review.';
    event.waitUntil(self.registration.showNotification('BodeeGuard · Coloring Studio', {
      body, icon: '/guard-icons/bodeeguard-parent-192.png', tag: 'bodeeguard-coloring-' + group,
      renotify: false, data: { type: 'coloring-review', accountUserId, requestId }
    }));
    return;
  }
  if(data.type==='school-check-in' && /^\d{4}-\d{2}-\d{2}$/.test(data.schoolDate||'')) {
    event.waitUntil(self.registration.showNotification('BodeeGuard · Noon school check-in',{
      body:'Some school activity or lesson tracking needs checking. Open your dashboard for details.',
      icon:'/guard-icons/bodeeguard-parent-192.png',tag:'bodeeguard-school-check-in-'+data.schoolDate,
      renotify:false,data:{type:'school-check-in'}
    })); return;
  }
  const studentId = validId(data.studentId) ? data.studentId : '';
  const unread = count(data.unread), test = data.type === 'test';
  const replyId = !test && studentId && validAccount(data.accountUserId) ? self.crypto?.randomUUID?.() : undefined;
  // Only the server's opt-in preview field is displayed; do not retain it in data.
  const studentName = !test && data.type === 'message' && studentId && validAccount(data.accountUserId) ? previewText(data.preview?.studentName,80) : '';
  const message = studentName ? previewText(data.preview?.message,160) : '';
  event.waitUntil(Promise.all([
    self.registration.showNotification(studentName && message ? studentName + ' · BodeeGuard' : 'BodeeGuard', {
      body: test ? 'Notifications are working on this device.' : studentName && message ? message : data.document === true ? 'Your child sent a document for review or printing. Tap to open the submission in Messages.' : unread > 1 ? unread + ' unread messages from your child. Tap to open Messages.' : 'New message from your child. Tap to open Messages.',
      icon: '/guard-icons/bodeeguard-parent-192.png',
      tag: test ? 'bodeeguard-test' : 'bodeeguard-messages' + (studentId ? '-' + studentId : ''),
      renotify: true,
      actions: replyId ? [{ action: 'reply', type: 'text', title: 'Send reply', placeholder: 'Type, then choose Send reply' }, { action: 'open', title: 'Reply in app' }] : [],
      data: {studentId,sequence:sequence(data.sequence),...(replyId ? { accountUserId: data.accountUserId, replyId, createdAt: Date.now() } : {})},
    }),
    test ? Promise.resolve() : badge(count(data.totalUnread)),
    (async()=>{for(const client of await self.clients.matchAll({type:'window'}))client.postMessage({type:'bodeeguard-message-hint'});})(),
  ]));
});
self.addEventListener('message', event => {
  // Only a same-origin parent page may clear this device's alerts.
  let url;
  try { url = new URL(event.source?.url); } catch { return; }
  if(url.origin !== self.location.origin || !/^\/(?:guard\/)?(?:dashboard|account)\/?$/.test(url.pathname))return;
  const data=event.data;
  if(!data || !['bodeeguard-notifications-stop','bodeeguard-notifications-unread','bodeeguard-conversation-read','bodeeguard-replies-resume','bodeeguard-reply-complete'].includes(data.type))return;
  event.waitUntil((async()=>{
    if (data.type === 'bodeeguard-replies-resume' || data.type === 'bodeeguard-reply-complete') {
      if (!validAccount(data.accountUserId)) return;
      for (const alert of await self.registration.getNotifications()) {
        if (!alert.data?.pendingReply) continue;
        if (!recent(alert.data.createdAt)) { alert.close(); continue; }
        if (alert.data.accountUserId !== data.accountUserId) continue;
        if (data.type === 'bodeeguard-reply-complete') { if (alert.data.replyId === data.replyId) alert.close(); }
        else if (replyDraft(alert.data)) event.source.postMessage({ type: 'bodeeguard-reply-draft', draft: alert.data });
      }
      if (data.type === 'bodeeguard-reply-complete') {
        await syncReplyRead(data, data.read);
        for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage({ type: 'bodeeguard-message-hint' });
      }
      return;
    }
    if(data.type==='bodeeguard-notifications-stop')await forgetDevice().catch(()=>{});
    if(data.type==='bodeeguard-conversation-read' && !validId(data.studentId))return;
    await badge(data.type==='bodeeguard-notifications-stop'?0:count(data.totalUnread));
    if(data.type==='bodeeguard-notifications-unread')return;
    const notifications=await self.registration.getNotifications();
    for(const alert of notifications){
      if(!alert.tag.startsWith('bodeeguard-'))continue;
      if(data.type==='bodeeguard-notifications-stop' || !alert.data?.pendingReply && alert.data?.studentId===data.studentId &&
          BigInt(sequence(alert.data?.sequence))<=BigInt(sequence(data.throughSequence)))alert.close();
    }
  })());
});
// The only cached item is non-content device metadata. The scoped, HttpOnly
// repair cookie never enters Cache Storage. Healthy events do zero network I/O.
const recoveryTag='bodeeguard-alert-repair-v1';
const recoverySlot='/_local-parent-device-id';
async function savedDevice(){
  if(!self.caches)return null;
  const saved=await self.caches.match(recoverySlot,{cacheName:recoveryTag});
  return saved?await saved.json():null;
}
async function forgetDevice(){
  await self.caches?.delete(recoveryTag);
  try{await self.registration.periodicSync?.unregister(recoveryTag);}catch{/* Browser-managed. */}
}
async function addressHash(subscription){
  const bytes=await self.crypto.subtle.digest('SHA-256',new TextEncoder().encode(subscription.endpoint));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
async function repairInWorker(){
  if(!self.navigator?.locks?.request)return;
  return self.navigator.locks.request('bodeeguard-parent-push',async()=>{
    const saved=await savedDevice();
    if(!saved)return;
    if(!/^[a-f0-9]{64}$/.test(saved.deviceId)||!/^[A-Za-z0-9_-]{87}$/.test(saved.publicKey)||
       !(saved.reconnectUntil>Date.now())||self.Notification?.permission!=='granted')return forgetDevice();
    const manager=self.registration.pushManager;
    const current=await manager.getSubscription();
    if(current&&await addressHash(current)===saved.deviceId)return;
    const key=Uint8Array.from(atob(saved.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    const options={userVisibleOnly:true,applicationServerKey:key};
    const allowed=async()=>self.Notification?.permission==='granted'&&(await savedDevice())?.deviceId===saved.deviceId;
    if(await manager.permissionState(options)!=='granted'||!await allowed())return;
    const sub=current||await manager.subscribe(options);
    const actual=new Uint8Array(sub.options?.applicationServerKey||[]);
    if(actual.length!==key.length||!actual.every((byte,i)=>byte===key[i]))return;
    const nextId=await addressHash(sub);
    if(nextId===saved.deviceId||!await allowed())return;
    const res=await fetch('/guard/dashboard/notification-reconnect/',{
      method:'POST',cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(16000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify({deviceId:saved.deviceId,subscription:sub.toJSON()})
    });
    if(!await allowed())return;
    if([400,401,403,404,409,410].includes(res.status)){
      await forgetDevice();
      if(!current)await sub.unsubscribe().catch(()=>{});
      return;
    }
    if(!res.ok)throw Error('Notification repair delayed');
    const result=await res.json();
    if(result.enabled!==true||result.deviceId!==nextId||!await allowed())return;
    const store=await self.caches.open(recoveryTag);
    await store.put(recoverySlot,new Response(JSON.stringify({...saved,deviceId:nextId})));
  });
}
async function tryRepair(){
  try{await repairInWorker();}
  catch{
    // One-shot Background Sync needs a live client on some Chrome versions.
    try{await self.registration.sync?.register(recoveryTag);}catch{/* Next app visit or periodic event. */}
  }
}
self.addEventListener('sync',event=>{
  if(event.tag===recoveryTag)event.waitUntil(repairInWorker());
});
self.addEventListener('periodicsync',event=>{
  if(event.tag===recoveryTag)event.waitUntil(tryRepair());
});
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil((async()=>{
    await tryRepair();
    for(const client of await self.clients.matchAll({type:'window'})){
      const url=new URL(client.url);
      if(url.origin===self.location.origin)client.postMessage({type:'bodeeguard-notifications-attention'});
    }
  })());
});
self.addEventListener('notificationclick', event => {
  const data = event.notification.data || {};
  if (data.type === 'coloring-review') {
    event.notification.close();
    event.waitUntil(openColoring(data));
    return;
  }
  if(data.type==='school-check-in') {
    event.notification.close();event.waitUntil(self.clients.openWindow('/dashboard/#overview'));return;
  }
  if (event.action === 'reply' && typeof event.reply === 'string' && event.reply.trim()) {
    event.notification.close();
    event.waitUntil(sendReply({ ...data, pendingReply: event.reply.trim() }));
  } else if (event.action === 'retry' && replyDraft(data)) {
    event.notification.close(); event.waitUntil(sendReply(data));
  } else {
    // Leave a failed reply available during a cold launch or sign-in redirect.
    if (!data.pendingReply) event.notification.close();
    event.waitUntil(openConversation(data));
  }
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== 'GET' || event.request.mode !== 'navigate') return;
  if (url.pathname !== '/' && !/^\/(?:guard\/)?(?:dashboard|account|sign-in)(?:\/|$)/.test(url.pathname)) return;
  event.respondWith(fetch(event.request, { cache: 'no-store' }).catch(() => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BodeeGuard</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;background:#080b18;color:#f8fafc;font:16px system-ui;padding:24px}h1{font-size:26px}p{color:#a1aec4}a{color:#a5b4fc;padding:16px 0}</style></head><body><h1>You’re offline</h1><p>Reconnect to use your parent dashboard.</p><a href="/dashboard/" target="_top">Try again</a></body></html>`, {
    status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'" }
  })));
});
