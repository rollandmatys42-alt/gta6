import "@/styles/vicehub-fullwidth.css";
import GtaArt from "@/components/GtaArt";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { refreshNewsIfStale } from "@/lib/news-refresh";
import "@/styles/fan-theme.css";
import "@/styles/fan-pages.css";
import "@/styles/vicehub-cinematic-pages.css";
import "@/styles/fan-admin.css";
import "@/styles/fan-admin-fix.css";
import "@/styles/pwa-notifications.css";
import "@/styles/fan-home.css";
import "@/styles/client-workspace.css";
import "@/styles/vicehub-page-refresh.css";
import { useAuth } from "@/lib/AuthContext";
import { useLocale, setSiteLocale, translate } from "@/lib/i18n";
import { getMyNotifications, getPushNotificationConfig, savePushSubscription } from "@/lib/server-fns";
import "@/styles/vicehub-2026-redesign.css";
import "@/styles/vicehub-header-nav.css";

const links = [["/", "nav.home"], ["/news", "nav.news"]];
const workspaceLinks = [
  ["/dashboard", "⌂", "overview"],
  ["/library", "▤", "library"],
  ["/messages", "✉", "messages"],
  ["/notifications", "✦", "dispatch"],
  ["/subscription", "◈", "subscription"],
];
const libraryLabels = { en: "Clip library", fr: "Bibliothèque de clips", es: "Biblioteca de clips", pt: "Biblioteca de clips", it: "Libreria di clip", de: "Clip-Bibliothek" };


function decodeVapidKey(value){
  const padded=value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4);
  const raw=atob(padded);return Uint8Array.from(raw,char=>char.charCodeAt(0));
}
export function DispatchIndicator({isAuthenticated,settingsOnly=false,onNavigate}) {
  const locale=useLocale(),{user}=useAuth(),fr=locale==="fr";
  const [unread,setUnread]=useState(0);
  const [permission,setPermission]=useState(typeof Notification==="undefined"?"unsupported":Notification.permission);
  const [pushAvailable,setPushAvailable]=useState(false);
  const [pushMessage,setPushMessage]=useState("");
  const newestId=useRef(null);
  useEffect(()=>{
    if(!isAuthenticated){setUnread(0);newestId.current=null;return;}
    let active=true,busy=false;setUnread(0);newestId.current=null;
    getPushNotificationConfig().then(config=>{if(active)setPushAvailable(!!config.available);}).catch(()=>{});
    const load=()=>{if(settingsOnly||busy)return;busy=true;return getMyNotifications().then(rows=>{
      if(!active)return;
      const ordered=[...(rows||[])].sort((a,b)=>new Date(b.created_date||0)-new Date(a.created_date||0));
      setUnread(ordered.filter(n=>!n.read_at).length);
      const newest=ordered[0];
      if(newestId.current!==null && newest && newest.id!==newestId.current && typeof Notification!=="undefined" && Notification.permission==="granted"){
        const notice={title:newest.title||"VICEHUB update",body:newest.body||"A new update is available.",data:{url:newest.target_url||"/notifications"},tag:"vicehub-"+newest.id};
        if("serviceWorker" in navigator)navigator.serviceWorker.ready.then(reg=>reg.showNotification(notice.title,notice)).catch(()=>{});
        else new Notification(notice.title,{body:notice.body});
      }
      newestId.current=newest?.id || "__none__";
    }).catch(()=>{}).finally(()=>{busy=false;});};
    load();
    const timer=window.setInterval(load,30000);
    const onFocus=()=>load();
    window.addEventListener("focus",onFocus);window.addEventListener("vicehub:notifications-changed",onFocus);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",onFocus);window.removeEventListener("vicehub:notifications-changed",onFocus);};
  },[isAuthenticated,user?.id,settingsOnly]);
  if(!isAuthenticated)return null;
  const enable=async()=>{
    try{
      if(typeof Notification==="undefined")throw new Error("Browser notifications are not supported.");
      const granted=await Notification.requestPermission();
      setPermission(granted);
      if(granted!=="granted")return;
      const config=await getPushNotificationConfig();
      if(!config.available||!config.publicKey){setPushMessage("Browser alerts are enabled while VICEHUB is open. Background push awaits server VAPID keys.");return;}
      if(!("serviceWorker" in navigator)||!("PushManager" in window))throw new Error("Background push is not supported by this browser.");
      const registration=await navigator.serviceWorker.ready;
      let subscription=await registration.pushManager.getSubscription();
      if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeVapidKey(config.publicKey)});
      const payload=subscription.toJSON();
      if(!payload.endpoint||!payload.keys?.p256dh||!payload.keys?.auth)throw new Error("The browser returned an incomplete push subscription.");
      await savePushSubscription({data:{endpoint:payload.endpoint,p256dh:payload.keys.p256dh,auth:payload.keys.auth,expirationTime:payload.expirationTime||undefined}});
      setPushMessage("Background push alerts enabled on this device.");
    }catch(error){setPushMessage(error?.message||"Push alerts could not be enabled.");}
  };
  if(settingsOnly)return <div className="vh-not-push-setting"><button type="button" onClick={enable} disabled={permission==="denied"||permission==="unsupported"}>{fr?"Activer les alertes sur cet appareil":"Enable alerts on this device"}</button><small>{permission==="denied"?(fr?"Autorisations bloquées dans le navigateur.":"Permission blocked in browser settings."):permission==="unsupported"?(fr?"Alertes navigateur indisponibles.":"Browser alerts unavailable."):permission==="granted"?(fr?"Permission accordée.":"Permission granted."):(fr?"Alertes facultatives.":"Optional alerts.")}</small>{pushMessage&&<small role="status">{pushMessage}</small>}</div>;
  return <span className="vh-notification-control"><Link to="/notifications" onClick={onNavigate} className="vh-notification-dispatch" aria-label={(fr?"Notifications":"Notifications")+(unread?" ("+unread+(fr?" non lues":" unread")+")":"")} title={fr?"Notifications":"Notifications"}><span className="vh-notification-mark vh-art-notification" aria-hidden="true"><GtaArt kind="notification" size={48}/></span>{unread>0&&<b className="vh-notification-count">{unread>99?"99+":unread}</b>}</Link></span>;
}

function PwaInstallButton() {
  const [prompt,setPrompt]=useState(null),[installed,setInstalled]=useState(false),[message,setMessage]=useState("");
  useEffect(()=>{
    const standalone=window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;
    setInstalled(standalone);
    const capture=e=>{e.preventDefault();setPrompt(e);};
    const done=()=>{setInstalled(true);setPrompt(null);setMessage("");};
    window.addEventListener("beforeinstallprompt",capture);
    window.addEventListener("appinstalled",done);
    return()=>{window.removeEventListener("beforeinstallprompt",capture);window.removeEventListener("appinstalled",done);};
  },[]);
  if(installed)return null;
  const install=async()=>{
    if(prompt){prompt.prompt();const result=await prompt.userChoice;setPrompt(null);if(result?.outcome!=="accepted")setMessage("You can install VICEHUB later from your browser menu.");return;}
    setMessage(/iphone|ipad|ipod/i.test(navigator.userAgent)?"On iPhone: tap Share, then Add to Home Screen.":"Open your browser menu and choose Install app or Add to Home Screen.");
  };
  return <span className="vh-pwa-install-wrap"><button type="button" className="vh-pwa-install" onClick={install}>↓ INSTALL APP</button>{message&&<span className="vh-pwa-install-message" role="status">{message}</span>}</span>;
}

function HeaderIcon({name,size=17}){const shapes={menu:<><path d="M4 6h16M4 12h16M4 18h16"/></>,close:<path d="m6 6 12 12M18 6 6 18"/>,globe:<><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>,chevron:<path d="m6 9 6 6 6-6"/>,user:<><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></>,logout:<><path d="M10 17l5-5-5-5M15 12H3M15 3h5v18h-5"/></>,arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>};return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;}

export function UnifiedViceHeader({member=false}){const locale=useLocale(),{isAuthenticated,user,logout}=useAuth(),[open,setOpen]=useState(false);const authenticated=!!(isAuthenticated||user);const close=()=>setOpen(false);const label=key=>translate(locale,key);return <header className="vh-public-header" data-header-version="8">
        <style>{`
.vh-public-header{position:sticky;top:0;z-index:90;width:100%;box-sizing:border-box;background:linear-gradient(110deg,#140d20,#251332 70%,#30143c);border-bottom:1px solid #ffffff20;color:#fff;box-shadow:0 5px 24px #09051133}
.vh-public-header .vh-header-wrap{display:grid;grid-template-columns:minmax(190px,1fr) auto minmax(190px,1fr);align-items:center;gap:clamp(14px,2vw,32px);width:100%;max-width:1800px;min-height:76px;padding:12px clamp(18px,3vw,48px);margin:auto;box-sizing:border-box}
.vh-public-header .vh-header-logo{display:inline-flex;align-items:center;gap:11px;width:max-content;max-width:100%;text-decoration:none;color:#fff!important}
.vh-public-header .vh-header-mark{width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:12px;background:linear-gradient(145deg,#ffd07c,#ff91c5 70%,#a35ae7);box-shadow:0 5px 20px #ff91c526;color:#190b27;font:1000 21px/1 system-ui;letter-spacing:-2px}
.vh-public-header .vh-header-wordmark{display:grid;gap:4px;font:900 23px/1 system-ui;letter-spacing:2px;color:#fff}
.vh-public-header .vh-header-wordmark b{color:#ffca73}.vh-public-header .vh-header-wordmark small{font:650 8px/1.2 system-ui;letter-spacing:1.7px;color:#c9b5d2;white-space:nowrap}
.vh-public-header .vh-header-menu{display:contents}.vh-public-header .vh-header-links{display:flex;align-items:center;gap:4px;justify-content:center;min-width:0}
.vh-public-header .vh-header-link{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:0 14px;border-radius:8px;color:#d9ccdf!important;font:700 13px/1.2 system-ui;white-space:nowrap;text-decoration:none;transition:background .18s,color .18s}
.vh-public-header .vh-header-link:hover{background:#ffffff0b;color:white!important}.vh-public-header .vh-header-link.active{color:#ffcb83!important;background:#ffffff09}.vh-public-header .vh-header-link.active:after{content:"";position:absolute;bottom:3px;left:14px;right:14px;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffcb83,#ff87be)}
.vh-public-header .vh-header-actions{display:flex;align-items:center;justify-content:flex-end;gap:9px;min-width:0}
.vh-public-header .vh-header-tools{position:relative}.vh-public-header .vh-header-tools summary{display:flex;align-items:center;gap:5px;justify-content:center;list-style:none;cursor:pointer;min-height:44px;padding:0 9px;border-radius:9px;color:#dfd1e5;font:650 12px system-ui}
.vh-public-header summary::-webkit-details-marker{display:none}.vh-public-header .vh-header-tools summary:hover,.vh-public-header .vh-header-tools[open] summary{background:#ffffff12;color:#fff}
.vh-public-header .vh-header-tools-panel{position:absolute;right:0;top:calc(100% + 10px);width:235px;padding:12px;display:grid;gap:10px;border:1px solid #a674b45c;border-radius:12px;background:#241632;box-shadow:0 12px 36px #0007;z-index:95;color:#fff}
.vh-public-header .vh-header-tools-panel label{display:grid;gap:6px;font:650 11px system-ui;color:#decde6}.vh-public-header .vh-header-language{width:100%;height:42px;border:1px solid #ffffff24;border-radius:7px;padding:0 10px;background:#180e24;color:#fff!important;font:700 13px system-ui}
.vh-public-header .vh-header-tools-panel .vh-pwa-install-wrap,.vh-public-header .vh-header-tools-panel .vh-pwa-install{width:100%}.vh-public-header .vh-header-tools-panel .vh-pwa-install{box-sizing:border-box;min-height:40px;background:#ffffff09;color:#f2d6ed;border-color:#ffffff26;text-align:center;font-size:10px}
.vh-public-header .vh-header-tools-panel .vh-pwa-install-message{position:static;width:auto;margin-top:6px;box-shadow:none}.vh-public-header .vh-header-tools-panel .vh-pwa-install-wrap{display:grid}
.vh-public-header .vh-header-actions .vh-notification-control{display:inline-flex;align-items:center;gap:3px;flex:none}.vh-public-header .vh-header-actions .vh-notification-dispatch{width:40px!important;height:40px!important;min-width:40px;border-radius:10px!important;background:#ffffff07!important;border:1px solid #ffffff22!important;display:grid!important;place-items:center;position:relative}.vh-public-header .vh-header-actions .vh-notification-mark{width:29px!important;height:29px!important}.vh-public-header .vh-header-actions .vh-notification-mark svg{width:100%;height:100%}.vh-public-header .vh-header-actions .vh-notification-enable{width:22px!important;height:22px!important;background:#ffffff14!important;color:#ffca73!important;border:1px solid #ffffff20!important;font-size:11px!important}
.vh-public-header .vh-header-cta,.vh-public-header .vh-header-signin,.vh-public-header .vh-header-signout{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;box-sizing:border-box;border-radius:9px;padding:0 14px;text-decoration:none;white-space:nowrap;font:750 13px/1.2 system-ui;cursor:pointer}.vh-public-header .vh-header-cta{background:linear-gradient(115deg,#ffd07c,#f995c5);color:#1b1025!important;border:1px solid #ffca8377;box-shadow:0 4px 16px #ff91c517}.vh-public-header .vh-header-signin,.vh-public-header .vh-header-signout{color:#e7d8ed!important;background:#ffffff08;border:1px solid #ffffff24}.vh-public-header .vh-header-signout{padding:0 10px}.vh-public-header .vh-header-signout svg{flex:none}.vh-public-header .vh-header-cta:hover{filter:brightness(1.07)}.vh-public-header .vh-header-signin:hover,.vh-public-header .vh-header-signout:hover{background:#ffffff13}.vh-public-header .vh-header-toggle{display:none}
.vh-public-header :is(a,button,summary,select):focus-visible{outline:2px solid #ffca73;outline-offset:3px}
@media(min-width:1101px) and (max-width:1350px){.vh-public-header .vh-header-wrap{grid-template-columns:auto 1fr auto;gap:12px;padding-inline:18px}.vh-public-header .vh-header-link{padding-inline:10px;font-size:12px}.vh-public-header .vh-header-actions{gap:5px}.vh-public-header .vh-header-wordmark{font-size:20px;letter-spacing:1.5px}.vh-public-header .vh-header-signout span{display:none}}
@media(max-width:1100px){.vh-public-header .vh-header-wrap{grid-template-columns:1fr auto;min-height:68px;gap:12px;padding:10px 18px}.vh-public-header .vh-header-toggle{display:grid;place-items:center;width:44px;height:44px;border:1px solid #ffffff2b;border-radius:9px;color:#fff;background:#ffffff09;cursor:pointer}.vh-public-header .vh-header-menu{display:none;position:absolute;left:0;right:0;top:100%;padding:14px 18px 20px;background:#1d112a;border-bottom:1px solid #ffffff26;box-shadow:0 14px 28px #0006;max-height:calc(100dvh - 70px);overflow-y:auto}.vh-public-header .vh-header-menu.is-open{display:grid;gap:16px}.vh-public-header .vh-header-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.vh-public-header .vh-header-link{justify-content:flex-start;padding-inline:14px;background:#ffffff06;border:1px solid #ffffff12}.vh-public-header .vh-header-link.active:after{bottom:4px;left:14px;right:auto;width:25px}.vh-public-header .vh-header-actions{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:8px;border-top:1px solid #ffffff1c;padding-top:15px}.vh-public-header .vh-header-tools{position:static;flex:1 1 100%}.vh-public-header .vh-header-tools summary{justify-content:space-between;background:#ffffff08;padding-inline:12px}.vh-public-header .vh-header-tools-panel{position:static;width:auto;margin-top:8px;box-shadow:none;background:#ffffff05}.vh-public-header .vh-header-cta,.vh-public-header .vh-header-signin,.vh-public-header .vh-header-signout{flex:1 1 auto}.vh-public-header .vh-header-actions .vh-notification-control{order:-1}}
@media(max-width:480px){.vh-public-header .vh-header-wrap{min-height:64px;padding:9px 13px}.vh-public-header .vh-header-mark{width:39px;height:39px;border-radius:10px;font-size:19px}.vh-public-header .vh-header-wordmark{font-size:20px;letter-spacing:1.4px}.vh-public-header .vh-header-wordmark small{font-size:7px;letter-spacing:1.1px}.vh-public-header .vh-header-menu{padding-inline:13px}.vh-public-header .vh-header-link{font-size:13px}}
@media(prefers-reduced-motion:reduce){.vh-public-header *{transition:none!important}}
.vh-public-header{background:linear-gradient(105deg,#11091b,#240b39 60%,#391748);border-bottom:1px solid #d18dc34d;box-shadow:0 8px 28px #11071b55}.vh-public-header .vh-header-wrap{min-height:84px;grid-template-columns:minmax(205px,1fr) auto minmax(205px,1fr)}.vh-public-header .vh-header-logo{gap:13px}.vh-public-header .vh-header-mark{background:linear-gradient(150deg,#ffd07c,#ff80b9 65%,#9454dc);border-radius:10px;width:47px;height:47px;letter-spacing:-1px}.vh-public-header .vh-header-links{border:1px solid #ffffff17;border-radius:12px;background:#0e071b45;padding:4px;gap:2px}.vh-public-header .vh-header-link{font-size:14px;min-height:46px}.vh-public-header .vh-header-link.active{background:#f7b2db16}.vh-public-header .vh-header-cta:has(.vh-gta-art){background:#ffffff0b!important;color:#fff!important;padding:4px 12px 4px 6px;border:1px solid #ffca7366}.vh-public-header .vh-header-cta:has(.vh-gta-art):hover{background:#ffffff17!important}.vh-notification-control .vh-notification-dispatch:has(.vh-art-notification){width:48px!important;height:48px!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;display:grid!important;place-items:center;overflow:visible!important;position:relative!important}.vh-notification-control .vh-art-notification{display:block!important;width:46px!important;height:46px!important;flex:none!important;background:transparent!important;border:0!important}.vh-notification-control .vh-art-notification img{width:46px!important;height:46px!important;object-fit:contain!important}.vh-notification-control .vh-notification-count{position:absolute!important;right:-3px!important;top:-2px!important;z-index:2!important;min-width:19px!important;height:19px!important;display:grid!important;place-items:center!important;border:2px solid #1d102e!important;border-radius:20px!important;background:#f14770!important;color:white!important;font:800 10px system-ui!important}.vh-public-header .vh-header-actions{gap:12px}.vh-public-header .vh-header-signout{border-color:transparent;background:transparent}.vh-public-header .vh-header-tools summary{border:1px solid #ffffff20;background:#ffffff06}@media(min-width:1101px) and (max-width:1350px){.vh-public-header .vh-header-wrap{grid-template-columns:auto 1fr auto;gap:9px}.vh-public-header .vh-header-link{font-size:12px;padding-inline:9px}.vh-public-header .vh-header-actions{gap:5px}}@media(max-width:1100px){.vh-public-header .vh-header-wrap{grid-template-columns:1fr auto;min-height:68px}.vh-public-header .vh-header-links{background:none;border:0;padding:0;gap:8px}.vh-public-header .vh-header-actions{gap:8px}}@media(max-width:480px){.vh-public-header .vh-header-wrap{min-height:64px}.vh-public-header .vh-header-mark{width:40px;height:40px}}
.vh-public-header .vh-header-wrap{max-width:none!important;min-height:76px!important;padding-inline:clamp(14px,2.4vw,42px)!important}.vh-public-header{position:sticky!important;top:0!important;z-index:100!important;background:linear-gradient(105deg,#11091b,#240b39 60%,#391748)!important}.vh-public-header .vh-header-links{gap:2px}.vh-public-header .vh-header-link{padding-inline:11px}.vh-public-header .vh-header-actions{gap:8px}.vh-public-header .vh-header-mark{width:44px;height:44px}.vh-public-header .vh-header-wordmark{font-size:22px}@media(max-width:1100px){.vh-public-header .vh-header-wrap{min-height:68px!important}.vh-public-header .vh-header-menu{top:100%}}@media(max-width:480px){.vh-public-header .vh-header-wrap{min-height:64px!important}.vh-public-header .vh-header-mark{width:39px;height:39px}}`}</style>
        <div className="vh-header-wrap">
          <Link to="/" className="vh-header-logo" onClick={close} aria-label="VICEHUB — Home"><span className="vh-header-mark" aria-hidden="true">VH</span><span className="vh-header-wordmark"><span>VICE<b>HUB</b></span><small>SHORT-FORM VIDEO CLIPS</small></span></Link>
          <button type="button" className="vh-header-toggle" aria-label={locale==="fr"?"Menu de navigation":"Navigation menu"} aria-expanded={open} aria-controls="vh-public-navigation" onClick={()=>setOpen(v=>!v)}>{open?<HeaderIcon name="close"/>:<HeaderIcon name="menu"/>}</button>
          <div id="vh-public-navigation" className={"vh-header-menu"+(open?" is-open":"")} onKeyDown={e=>{if(e.key==="Escape"){close();e.currentTarget.querySelector("details")?.removeAttribute("open");}}}>
            <nav className="vh-header-links" aria-label={locale==="fr"?"Navigation principale":"Main navigation"}>
              {(member?[["/dashboard","dashboard"],["/news","nav.news"]]:links).map(([href,key])=><Link key={href} to={href} className="vh-header-link" activeProps={{className:"vh-header-link active"}} activeOptions={{exact:href==="/"||href==="/dashboard"}} onClick={close}>{href==="/news"?<><GtaArt kind="news" size={28}/>{locale==="fr"?"Actualités":"News"}</>:key==="dashboard"?(locale==="fr"?"Dashboard":"Dashboard"):label(key)}</Link>)}
              <Link to="/library" className="vh-header-link" activeProps={{className:"vh-header-link active"}} onClick={close}><GtaArt kind="library" size={32}/>{locale==="fr"?"Vidéos":"Videos"}</Link>
              {member?<Link to="/downloads" className="vh-header-link" activeProps={{className:"vh-header-link active"}} onClick={close}>{locale==="fr"?"Téléchargements":"Downloads"}</Link>:<Link to="/pricing" className="vh-header-link" activeProps={{className:"vh-header-link active"}} onClick={close}>{locale==="fr"?"Tarifs":"Pricing"}</Link>}
            </nav>
            <div className="vh-header-actions">
              <DispatchIndicator isAuthenticated={authenticated} onNavigate={close}/>
              <details className="vh-header-tools"><summary aria-label={locale==="fr"?"Langue et installation":"Language and app installation"}><HeaderIcon name="globe"/><span>{locale.toUpperCase()}</span><HeaderIcon name="chevron" size={13}/></summary><div className="vh-header-tools-panel"><label>{locale==="fr"?"Langue":"Language"}<select className="vh-header-language" aria-label="Language" value={locale} onChange={e=>{setSiteLocale(e.target.value);e.currentTarget.closest("details")?.removeAttribute("open");}}><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option><option value="pt">Português</option><option value="it">Italiano</option><option value="de">Deutsch</option></select></label><PwaInstallButton/></div></details>
              {authenticated?<><Link to={member?"/subscription":"/dashboard"} className="vh-header-cta" onClick={close}><GtaArt kind="profile" size={33}/>{member?(locale==="fr"?"Mon profil":"My profile"):(locale==="fr"?"Mon compte":"My account")}</Link><button type="button" className="vh-header-signout" aria-label={locale==="fr"?"Déconnexion":"Sign out"} title={locale==="fr"?"Déconnexion":"Sign out"} onClick={()=>{close();logout();}}><HeaderIcon name="logout"/><span>{locale==="fr"?"Déconnexion":"Sign out"}</span></button></>:<><Link to="/sign-in" className="vh-header-signin" onClick={close}>{locale==="fr"?"Connexion":"Sign in"}</Link><Link to="/register" className="vh-header-cta" onClick={close}>{locale==="fr"?"Commencer gratuitement":"Join free"}<HeaderIcon name="arrow"/></Link></>}
            </div>
          </div>
        </div>
      </header>;}

export default function SiteFrame({ children, eyebrow = "VICEHUB / SHORT-FORM CLIP LIBRARY", workspace = false, activeKey = "", customHome = false }) {
  useEffect(() => { refreshNewsIfStale().catch(() => {}); }, []);
  const locale = useLocale();
  const { isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const label = key => key === "nav.library" ? (libraryLabels[locale] || libraryLabels.en) : translate(locale, key);
  const tx = key => translate(locale, key);
  const close = () => setOpen(false);
  const activeLabel = workspaceLinks.find(([, , key]) => key === activeKey);
  return <div className={"platform-shell fh-shell" + (workspace ? " vh-workspace-mode" : "") + (customHome ? " vh-home-v3" : "")}>
    {workspace ? <>
      <aside className="vh-workspace-sidebar">
        <Link to="/dashboard" className="vh-workspace-brand"><span className="vh-workspace-mark">VI</span><span>VICE<b>HUB</b><small>MEMBER WORKSPACE</small></span></Link>
        <div className="vh-workspace-caption">MEMBER NAVIGATION</div>
        <nav className="vh-workspace-nav" aria-label="Member workspace navigation">
          {workspaceLinks.map(([href, icon, key]) => <Link key={href} to={href} className={activeKey === key ? "active" : ""} aria-current={activeKey === key ? "page" : undefined}>
            <span className="vh-workspace-icon">{icon}</span><span>{key === "dispatch" ? "DISPATCHES" : key === "subscription" ? "MY SUBSCRIPTION" : tx("dashboard.nav." + key)}</span>
          </Link>)}
        </nav>
        <div className="vh-workspace-sidebar-bottom">
          <Link to="/" className="vh-workspace-public">↗ {tx("nav.home")}</Link>
          <button type="button" onClick={logout}>↪ {tx("dashboard.signout")}</button>
        </div>
      </aside>
      <div className="vh-workspace-content">
        <header className="vh-workspace-topbar">
          <div><small>VICEHUB / MEMBER AREA</small><b>{activeLabel ? tx("dashboard.nav." + activeLabel[2]) : "Member dashboard"}</b></div>
          <div className="vh-workspace-actions"><DispatchIndicator isAuthenticated={isAuthenticated}/><PwaInstallButton/>
            <label><span className="sr-only">Language</span><select aria-label="Language" value={locale} onChange={e => setSiteLocale(e.target.value)}><option value="en">EN</option><option value="fr">FR</option><option value="es">ES</option><option value="pt">PT</option><option value="it">IT</option><option value="de">DE</option></select></label>
            <Link to="/dashboard" className="vh-workspace-account">MY DASHBOARD ↗</Link>
          </div>
        </header>
        <main className="platform-main vh-workspace-page"><div className="eyebrow">{eyebrow}</div>{children}</main>
      </div>
    </> : <>
      <UnifiedViceHeader/>
      <main className="platform-main"><div className="eyebrow">{eyebrow}</div>{children}</main>
      <footer className="fh-footer">
        <div className="fh-footer-grid">
          <div><div className="fh-brand-text">VICE<b>HUB</b></div><p>Curated short-form video clips across topics, languages and markets. Preview and download according to your membership.</p></div>
          <div><h4>Explore</h4><Link to="/library">Video library</Link><Link to="/news">News</Link><Link to="/creators">Creators</Link><Link to="/community">Community</Link><Link to="/marketplace">Marketplace</Link></div>
          <div><h4>Account</h4><Link to="/dashboard">My account</Link><Link to="/messages">Messages</Link><Link to="/subscription">Membership</Link></div>
          <div><h4>Legal</h4><Link to="/terms">{translate(locale, "footer.terms")}</Link><Link to="/privacy">{translate(locale, "footer.privacy")}</Link><Link to="/copyright">{translate(locale, "footer.copyright")}</Link><Link to="/cookies">Cookies</Link><Link to="/refunds">Refunds</Link><Link to="/contact">Contact</Link></div>
        </div>
        <div className="fh-footer-bottom"><span>{translate(locale, "footer.independent")}</span><small>{translate(locale, "footer.disclaimer")}</small></div>
        <div style={{borderTop:"1px solid rgba(255,255,255,.12)",padding:"16px 20px",textAlign:"center",fontSize:12,lineHeight:1.7,color:"inherit",overflowWrap:"anywhere"}}>
          <strong>© 2026 VICEHUB · DROPEAT LTD</strong><br/>
          {locale==="fr"?"Société immatriculée en Angleterre et au Pays de Galles · N° 17557731":"Registered in England and Wales · Company No. 17557731"}<br/>
          {locale==="fr"?"Siège social : ":"Registered office: "}71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom<br/>
          <a href="mailto:contact@dropeat.co.uk" style={{color:"inherit",textDecoration:"underline"}}>contact@dropeat.co.uk</a>{" · "}<Link to="/legal-notice" style={{color:"inherit",textDecoration:"underline"}}>{locale==="fr"?"Mentions légales":"Legal notice"}</Link>
        </div>
      </footer>
    </>}
  </div>;
}
