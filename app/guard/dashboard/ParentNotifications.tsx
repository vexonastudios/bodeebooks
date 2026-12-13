"use client";
import { useAuth } from "@clerk/nextjs";
import { Bell, BellOff, Send, X, Smartphone, Save, AlertTriangle, Check, ChevronDown, CircleHelp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createParentNotifications, defaultNotificationLabel, stopParentPhoneNotifications } from "./parent-notifications-client.js";
import { createConversationPresence } from "./conversation-presence.js";
import styles from "./workspace.module.css";
import NotificationReply, { type NotificationDraft } from "./NotificationReply";
type Device={id:string;label:string;messagePreview?:boolean;revokedAt:string|null;revokedReason?:string|null;lastAcceptedAt:string|null;lastFailure:string|null};
type Unread={studentId:string;count:number;sequence:string};
const validId=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);
export default function ParentNotifications() {
  const { userId,isLoaded,sessionId }=useAuth(),previousUser=useRef<string|null>(null);
  const client=useRef<ReturnType<typeof createParentNotifications>|null>(null),dialog=useRef<HTMLDialogElement>(null);
  const [open,setOpen]=useState(false),[dismissed,setDismissed]=useState(''),[label,setLabel]=useState('This device');
  const [replies,setReplies]=useState<NotificationDraft[]>([]);
  const [state,setState]=useState({supported:false,desktopApp:false,windows:false,ready:false,permission:'default',setupDismissed:false,enabled:false,busy:true,message:'',iosInstall:false,attention:'',devices:[] as Device[],unread:[] as Unread[],deviceId:null as string|null,schoolCheckIn:{enabled:false},emailBackup:{enabled:false,available:false}});
  useEffect(()=>{if(open)dialog.current?.showModal();},[open]);
  useEffect(()=>{
    if(!isLoaded)return;
    if(previousUser.current&&!userId)void stopParentPhoneNotifications({userId:previousUser.current}).catch(()=>{});
    previousUser.current=userId||null;
  },[isLoaded,userId]);
  useEffect(()=>{
    if(!isLoaded||!userId)return;
    void Promise.resolve().then(()=>setLabel(defaultNotificationLabel()));
    const frame=()=>document.querySelector<HTMLIFrameElement>('iframe[title="BodeeGuard Parent Dashboard"]')?.contentWindow;
    const query = new URLSearchParams(location.search).get('conversation');
    const coloring = new URLSearchParams(location.search).get('coloring');
    let pendingReview = !validId(query) && (coloring === 'review' || validId(coloring)) ? coloring : null;
    const sendReview = () => {
      if (pendingReview) frame()?.postMessage({ type:'bodeeguard-open-coloring', requestId:pendingReview }, location.origin);
    };
    let unread:Unread[]=[],pendingMessage:string|null=validId(query)?query:null,checkingUnread=false,checkAgain=false;
    const reading=new Set<string>();
    const sendUnread=()=>{
      frame()?.postMessage({type:'bodeeguard-unread',items:unread},location.origin);
      navigator.serviceWorker?.controller?.postMessage({type:'bodeeguard-notifications-unread',totalUnread:unread.reduce((sum,item)=>sum+item.count,0)});
    };
    let notificationEnabled=false,lastView=0;
    const askView=()=>frame()?.postMessage({type:'bodeeguard-conversation-view-request'},location.origin);
    const controller=createParentNotifications({userId,sessionId,onChange:value=>{
      setState(value);if(value.unread!==unread){unread=value.unread;sendUnread();}
      if(value.enabled!==notificationEnabled){notificationEnabled=value.enabled;presence?.refresh();askView();}
    }});client.current=controller;
    const presence=createConversationPresence({
      send:(studentId,viewId)=>{askView();return controller.view(studentId,viewId);},
      isVisible:()=>!document.hidden&&document.documentElement?.dataset.parentIdle!=='true'&&document.hasFocus()&&Date.now()-lastView<25000
    });
    const refreshUnread=async()=>{
      if(checkingUnread){checkAgain=true;return;}checkingUnread=true;
      try{await controller.refreshUnread();}catch{/* Keep the last counts while offline. */}
      finally{checkingUnread=false;if(checkAgain){checkAgain=false;void refreshUnread();}}
    };
    const request=(event:MessageEvent)=>{
      if(event.origin!==location.origin||event.source!==frame())return;
      if(event.data?.type==='bodeeguard-messages-ready'){
        sendReview();
        askView();sendUnread();if(pendingMessage!==null)frame()?.postMessage({type:'bodeeguard-open-messages',studentId:pendingMessage},location.origin);
        navigator.serviceWorker?.controller?.postMessage({type:'bodeeguard-replies-resume',accountUserId:userId});
      }
      if(event.data?.type==='bodeeguard-conversation-view'&&(event.data.studentId===null||validId(event.data.studentId))){lastView=Date.now();presence?.set(event.data.studentId);}
      if(event.data?.type==='bodeeguard-message-opened')pendingMessage=null;
      if(event.data?.type==='bodeeguard-coloring-opened' && pendingReview && event.data.requestId===pendingReview){
        pendingReview=null;
        const url=new URL(location.href);
        url.searchParams.delete('coloring');
        window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
      }
      if(event.data?.type==='bodeeguard-message-hint')void refreshUnread();
      if(event.data?.type==='bodeeguard-conversation-read'&&validId(event.data.studentId)&&validId(event.data.messageId)&&!document.hidden&&document.documentElement?.dataset.parentIdle!=='true'){
        const key=event.data.studentId+event.data.messageId;if(reading.has(key))return;reading.add(key);
        void controller.read(event.data.studentId,event.data.messageId).then(result=>{
          if(result)navigator.serviceWorker?.controller?.postMessage({type:'bodeeguard-conversation-read',studentId:result.studentId,throughSequence:result.throughSequence,totalUnread:result.unread.reduce((sum:number,item:Unread)=>sum+item.count,0)});
        }).catch(()=>reading.delete(key));
      }
      if(event.data?.type==='bodeeguard-phone-notifications'){setOpen(true);void controller.load();}
    };
    const notification=(event:MessageEvent)=>{
      if(event.source!==navigator.serviceWorker?.controller)return;
      if(event.data?.type==='bodeeguard-open-coloring'){
        const {requestId,accountUserId}=event.data;
        if(accountUserId!==userId || (requestId!=='review'&&!validId(requestId)))return;
        pendingMessage=null;pendingReview=requestId;
        const url=new URL(location.href);
        url.searchParams.delete('conversation');
        url.searchParams.delete('setup');
        url.searchParams.set('coloring',requestId);
        window.history.replaceState(window.history.state,'',url.pathname+url.search);
        sendReview();
        return;
      }
      if(event.data?.type==='bodeeguard-message-hint'){void refreshUnread();return;}
      if(event.data?.type==='bodeeguard-reply-draft'){
        const draft=event.data.draft;
        if(draft?.accountUserId===userId&&validId(draft.studentId)&&validId(draft.replyId)&&Number.isFinite(draft.createdAt)&&Date.now()-draft.createdAt<86400000&&typeof draft.pendingReply==='string'&&draft.pendingReply.length<=10000){
          setReplies(items=>items.some(item=>item.replyId===draft.replyId)?items:[...items,draft]);
        }
        return;
      }
      if(event.data?.type==='bodeeguard-notifications-attention'){void controller.load();return;}
      if(event.data?.type!=='bodeeguard-open-messages')return;
      pendingMessage=validId(event.data.studentId)?event.data.studentId:'';
      // A warm notification must survive reauthentication just like a cold launch.
      const destination = new URL(window.location.href);
      pendingReview=null;destination.searchParams.delete('coloring');
      if (pendingMessage) destination.searchParams.set('conversation', pendingMessage);
      else destination.searchParams.delete('conversation');
      destination.hash = 'messages' + (pendingMessage ? '/' + pendingMessage : '');
      window.history.replaceState(window.history.state, '', destination.pathname + destination.search + destination.hash);
      frame()?.postMessage({type:'bodeeguard-open-messages',studentId:pendingMessage},location.origin);
    };
    const visible=(event?:Event)=>{
      presence?.refresh();
      // Remember a connection restored in the background. The controller
      // waits until the dashboard is visible before making a request.
      if(!document.hidden||event?.type==='online')void controller.renew(event?.type==='online').catch(()=>{});
      if(document.hidden)return;
      askView();
      navigator.serviceWorker?.controller?.postMessage({type:'bodeeguard-replies-resume',accountUserId:userId});
    };
    const activity=()=>{presence?.refresh();if(document.documentElement?.dataset.parentIdle!=='true')askView();};
    document.addEventListener('bodeeguard-parent-activity',activity);
    const hidden=()=>presence?.set(null);
    const blur=()=>presence?.refresh();
    window.addEventListener('offline',controller.offline);
    window.addEventListener('message',request);document.addEventListener('visibilitychange',visible);window.addEventListener('online',visible);
    window.addEventListener('focus',visible);window.addEventListener('blur',blur);
    window.addEventListener('pagehide',hidden);window.addEventListener('pageshow',visible);
    navigator.serviceWorker?.addEventListener('message',notification);visible();sendReview();
    return()=>{window.removeEventListener('offline',controller.offline);document.removeEventListener('bodeeguard-parent-activity',activity);presence?.dispose();controller.dispose();client.current=null;window.removeEventListener('message',request);document.removeEventListener('visibilitychange',visible);window.removeEventListener('online',visible);window.removeEventListener('focus',visible);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',hidden);window.removeEventListener('pageshow',visible);navigator.serviceWorker?.removeEventListener('message',notification);};
  },[isLoaded,userId,sessionId]);
  const openSettings=()=>{setOpen(true);void client.current?.load();};
  const enableHere=()=>void client.current?.enable(label).then(()=>setOpen(true));
  const suggestSetup=state.desktopApp&&state.supported&&state.ready&&!state.enabled&&!state.busy&&!state.setupDismissed&&state.permission!=='denied'&&!state.attention;
  const reply = replies.find(item=>item.accountUserId===userId);
  const active=state.devices.filter(device=>!device.revokedAt);
  const currentDevice=active.find(device=>device.id===state.deviceId);
  const interrupted=state.devices.filter(device=>device.revokedAt&&device.revokedReason==='expired');
  const closeSettings=()=>setOpen(false);
  return <>
    {reply&&<NotificationReply key={reply.replyId} draft={reply} done={()=>setReplies(items=>items.filter(item=>item.replyId!==reply.replyId))} />}
    {!open&&suggestSetup&&<aside className={styles.notificationSetup} aria-label="Desktop message notifications">
      <Bell size={22} aria-hidden="true"/><div><strong>Get alerts from your kids</strong><span>Get messages and Coloring Studio requests on this computer.</span></div>
      <button type="button" onClick={enableHere}>Enable notifications</button>
      <button type="button" onClick={()=>client.current?.dismissSetup()}>Not now</button>
    </aside>}
    {!open&&state.attention&&dismissed!==state.attention&&<aside className={styles.notificationWarning} role="status">
      <AlertTriangle size={20} aria-hidden="true"/><span>{state.attention}</span><button type="button" onClick={openSettings}>Review</button>
      <button type="button" aria-label="Dismiss notification reminder" onClick={()=>setDismissed(state.attention)}><X size={18}/></button>
    </aside>}
    {open&&<dialog ref={dialog} className={[styles.installBackdrop,styles.alertBackdrop].join(' ')} aria-labelledby="phone-notifications-title" onCancel={event=>{if(state.busy)event.preventDefault();else closeSettings();}}>
      <section className={[styles.installCard,styles.notificationCard,styles.alertPanel].join(' ')}>
        <header className={styles.alertHeader}>
          <Bell size={24} aria-hidden="true"/>
          <h2 id="phone-notifications-title">Message notifications</h2>
          <button type="button" aria-label="Close notification settings" disabled={state.busy} onClick={closeSettings}><X size={20}/></button>
        </header>
        <div className={styles.alertBody}>
          {state.attention&&<p className={styles.notificationAttention} role="alert">{state.attention}</p>}
          {state.iosInstall?<p>Add BodeeGuard to your Home Screen and open it there to enable alerts.</p>
            :!state.supported?<p>For alerts, use Chrome or Edge on a computer, Chrome on Android, or the Home Screen app on iPhone.</p>
            :state.enabled?<label className={styles.alertSwitch}>
              <span>Messages &amp; Coloring Studio<small id="alert-device">{currentDevice?.label||'On for this device'}</small></span>
              <input type="checkbox" role="switch" aria-label="Messages and Coloring Studio alerts on this device" aria-describedby="alert-device" checked disabled={state.busy} onChange={()=>void client.current?.disable()}/>
            </label>
            :<div className={styles.alertEnable}>
              <p>Get messages and grouped Coloring Studio requests here.</p>
              <label className={styles.notificationLabel}>Device name<input maxLength={60} value={label} onChange={event=>setLabel(event.target.value)} autoComplete="off"/></label>
              <button type="button" disabled={state.busy||!state.ready||!label.trim()} onClick={enableHere}><Bell size={17} aria-hidden="true"/>Enable notifications</button>
            </div>}
          {state.enabled&&<label className={[styles.alertSwitch,styles.notificationPreview].join(' ')}>
            <span>Message previews<small id="alert-preview">Show names and messages, even on the lock screen.</small></span>
            <input type="checkbox" role="switch" aria-label="Message previews" aria-describedby="alert-preview" checked={currentDevice?.messagePreview===true} disabled={state.busy} onChange={event=>void client.current?.setPreview(event.target.checked)}/>
          </label>}
          <label className={[styles.alertSwitch,styles.notificationPreview].join(' ')} data-school-check-in>
            <span>Noon school check-in<small id="alert-check-in">On school days, alert me to low activity, offline computers or missing lesson updates.{!state.enabled&&' Enable notifications here to receive it on this device.'}</small></span>
            <input type="checkbox" role="switch" aria-label="Noon school check-in" aria-describedby="alert-check-in" checked={state.schoolCheckIn.enabled} disabled={state.busy||!state.ready} onChange={event=>void client.current?.setSchoolCheckIn(event.target.checked)}/>
          </label>
          {(state.emailBackup.available||state.emailBackup.enabled)&&<label className={styles.alertSwitch}>
            <span>Backup email<small>After 10 minutes, email me if a message is unread and no device accepted the alert. No names or message text. At most once an hour, even with alerts off.</small></span>
            <input type="checkbox" role="switch" aria-label="Backup email" checked={state.emailBackup.enabled} disabled={state.busy} onChange={event=>void client.current?.setEmailBackup(event.target.checked)}/>
          </label>}
          <details className={styles.alertDetails}>
            <summary><Smartphone size={19} aria-hidden="true"/>Manage devices<span className={styles.alertCount}>{active.length} active</span><ChevronDown size={18} aria-hidden="true"/></summary>
            <div className={styles.notificationDevices}>
              {active.map(device=><form key={device.id} className={styles.notificationDevice} onSubmit={event=>{
                event.preventDefault();
                const name=String(new FormData(event.currentTarget).get('label')||'').trim();
                if(name&&name!==device.label)void client.current?.rename(device.id,name);
              }}>
                <label className={styles.notificationLabel}>{device.id===state.deviceId?'This device':'Device name'}<input name="label" defaultValue={device.label} maxLength={60} required pattern=".*\S.*" aria-label={'Name for '+device.label}/></label>
                <small>{device.lastFailure?'Recent delivery needs attention':device.lastAcceptedAt?'Last alert accepted '+new Date(device.lastAcceptedAt).toLocaleString():'No alert accepted yet'}</small>
                <div className={styles.notificationActions}>
                  <button type="submit" disabled={state.busy}><Save size={16} aria-hidden="true"/>Save name</button>
                  {device.id!==state.deviceId&&<button type="button" disabled={state.busy} onClick={()=>void client.current?.revoke(device.id)}><BellOff size={16} aria-hidden="true"/>Turn off device</button>}
                </div>
              </form>)}
              {!active.length&&<p>No devices are receiving alerts.</p>}
              {interrupted.length>0&&<details className={styles.alertDetails}>
                <summary>Disconnected devices ({interrupted.length})<ChevronDown size={18} aria-hidden="true"/></summary>
                <p>These devices can reconnect automatically. Turn off a lost or unused device to prevent this.</p>
                {interrupted.map(device=><div key={device.id} className={styles.notificationDevice}>
                  <strong>{device.label}</strong>
                  <small>Disconnected {new Date(device.revokedAt!).toLocaleString()}</small>
                  <button type="button" disabled={state.busy} onClick={()=>void client.current?.revoke(device.id)}><BellOff size={16} aria-hidden="true"/>Turn off device</button>
                </div>)}
              </details>}
            </div>
          </details>
          <details className={styles.alertDetails}>
            <summary><CircleHelp size={19} aria-hidden="true"/>Notification help<ChevronDown size={18} aria-hidden="true"/></summary>
            <div className={styles.alertHelp}>
              <strong>If the test alert does not appear</strong>
              <p>Allow notifications for guard.bodeebooks.com on each device. Check Focus or Do not disturb. Your browser decides when alerts can arrive with the dashboard closed.</p>
              {state.windows&&<section aria-label="Windows notification settings">
                <a className={styles.notificationSettingsLink} href="ms-settings:notifications">Open Windows notification settings</a>
                <p>Turn on Notifications at the top and allow banners for BodeeGuard or your browser. You can also go to Settings → System → Notifications.</p>
                <a href="https://support.microsoft.com/en-us/windows/experience/notifications-and-do-not-disturb-in-windows" target="_blank" rel="noopener noreferrer">Windows notification help</a>
              </section>}
              <strong>Replying to messages</strong>
              <p>{state.windows&&'Choose Send reply in a Windows alert, or Reply in app to use Enter. '}Tap a message to open the conversation. Replies require your parent sign-in. Test alerts have no reply button.</p>
              <strong>School check-ins</strong>
              <p>Check-ins follow your school calendar and time zone. This setting applies to all your devices with alerts enabled.</p>
              <p>Tap a Coloring Studio alert to review requests. Names, ideas and pictures stay off the lock screen.</p>
            </div>
          </details>
        </div>
        <footer className={styles.alertFooter}>
          <p role="status" aria-live="polite">{state.busy?'Updating…':state.message||'Alert settings save automatically.'}</p>
          <div className={styles.notificationActions}>
            {state.enabled&&<button type="button" className={styles.testAlert} disabled={state.busy} onClick={()=>void client.current?.test()}><Send size={17} aria-hidden="true"/>Send test notification</button>}
            <button type="button" className={styles.alertDone} disabled={state.busy} onClick={closeSettings}><Check size={18} aria-hidden="true"/>Done</button>
          </div>
        </footer>
      </section>
    </dialog>}
  </>;
}
