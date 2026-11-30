import {useEffect,useRef,useState} from "react";
const accounts=["RockstarGames","RockstarSupport","PlayStation","Xbox","RockstarINTEL","GTABase","GTASeries","GTABOOM","TezFunz2","videotech_","GameRoll_","GTASixInfo","NateTheHate2"];
const communities=["GTA6","GamingLeaksAndRumours","rockstar","GTA"];
let widgetsPromise;
function loadWidgets(){
 if(typeof window==="undefined")return Promise.reject(Error("Browser required"));
 if(window.twttr?.widgets?.createTimeline)return Promise.resolve(window.twttr.widgets);
 if(widgetsPromise)return widgetsPromise;
 widgetsPromise=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("X unavailable")),12000);
  const fail=()=>{clearTimeout(timer);reject(Error("X unavailable"))};
  const ready=()=>{if(window.twttr?.ready)window.twttr.ready(t=>{clearTimeout(timer);t.widgets?.createTimeline?resolve(t.widgets):fail()});else fail()};
  let script=document.querySelector('script[src="https://platform.twitter.com/widgets.js"]');
  if(!script){script=document.createElement("script");script.src="https://platform.twitter.com/widgets.js";script.async=true;script.addEventListener("load",ready,{once:true});script.addEventListener("error",fail,{once:true});document.head.appendChild(script)}else if(window.twttr?.ready){ready()}else{script.addEventListener("load",ready,{once:true});script.addEventListener("error",fail,{once:true})}
 }).catch(e=>{widgetsPromise=null;throw e});
 return widgetsPromise;
}
export default function NewsSocialWatch({fr=false}){
 const t=(en,f)=>fr?f:en,[account,setAccount]=useState(accounts[0]),[active,setActive]=useState(false),[status,setStatus]=useState(""),host=useRef(null);
 useEffect(()=>{if(!active||!host.current)return;let cancelled=false;const node=host.current;node.replaceChildren();setStatus("loading");loadWidgets().then(w=>{if(cancelled)return;return w.createTimeline({sourceType:"profile",screenName:account},node,{height:480,theme:"dark",dnt:true,lang:fr?"fr":"en",chrome:"nofooter"}).then(el=>{if(!cancelled)setStatus(el?"ready":"error")})}).catch(()=>{if(!cancelled)setStatus("error")});return()=>{cancelled=true;node.replaceChildren()}},[active,account,fr]);
 return <section className="ed-social-watch" aria-label={t("Social news watch","Veille des réseaux")}>
 <header><small>VICEHUB / SOCIAL WATCH</small><h2>{t("Follow the sources","Suivre les sources")}</h2><p>{t("Public accounts and communities. Posts are not automatically verified.","Comptes publics et communautés. Les publications ne sont pas automatiquement vérifiées.")}</p></header>
 <div className="ed-social-controls"><label>{t("X profile","Profil X")}<select value={account} onChange={e=>setAccount(e.target.value)}>{accounts.map(name=><option key={name} value={name}>@{name}</option>)}</select></label><a href={"https://x.com/"+account} target="_blank" rel="noopener noreferrer">{t("Open on X","Ouvrir sur X")} ↗</a><button type="button" onClick={()=>setActive(v=>!v)}>{active?t("Close feed","Fermer le flux"):t("Load public X feed","Charger le flux public X")}</button></div>
 {active&&<div className="ed-social-frame"><p className="ed-social-note">{t("External X widget; availability depends on X and your browser settings.","Widget externe X ; disponibilité selon X et les paramètres du navigateur.")}</p><div ref={host}/>{status==="loading"&&<p role="status">{t("Loading feed…","Chargement du flux…")}</p>}{status==="error"&&<p role="status">{t("Feed unavailable. Open the profile directly on X.","Flux indisponible. Ouvre directement le profil sur X.")}</p>}</div>}
 <div className="ed-social-links">{communities.map(name=><a key={name} href={"https://www.reddit.com/r/"+name+"/new/"} target="_blank" rel="noopener noreferrer">r/{name} ↗</a>)}</div>
 </section>;
}
