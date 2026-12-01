import {getAdminPayoutAlerts} from "@/lib/affiliate-fns";
import {useEffect,useState} from "react";
import {useLocation} from "@tanstack/react-router";
import {LayoutDashboard,Film,ShoppingBag,Upload,HardDrive,Users,Settings,ArrowUpRight,LogOut,Menu,X,ShieldCheck,ChartNoAxesCombined,Newspaper,Package,Layers,Search,PanelLeftClose,PanelLeftOpen,Wallet,FileText,Bell,Star,Flag,Bot,Globe,LifeBuoy,SlidersHorizontal} from "lucide-react";
import {useAuth} from "@/lib/AuthContext";
import AdminCommandCenter from "@/components/AdminCommandCenter";
import AdminModuleWorkspace from "@/components/AdminModuleWorkspace";
import "@/styles/admin-module-suite.css";
import GtaArt from "@/components/GtaArt";
import "@/styles/admin-portal.css";
import "@/styles/admin-usability.css";
import "@/styles/admin-control-room.css";
import "@/styles/admin-readable-v3.css";
import "@/styles/admin-command-center.css";
const moduleLink=k=>"/admin?legacy=1&module="+encodeURIComponent(k);
const groups=[
 ["Pilotage",[
  ["/admin","Vue d’ensemble",LayoutDashboard],["/admin-analytics","Audience & analyses",ChartNoAxesCombined],[moduleLink("Subscribers"),"Abonnés & comptes",Users],[moduleLink("Finance"),"Finances & factures",Wallet],["/admin/affiliates","Parrainages & versements",Users]]],
 ["Médiathèque",[
  ["/admin/video-library","Bibliothèque interne",Film],["/admin-digital-products","Catalogue & packs",Package],["/admin/import","Importer des vidéos",Upload],["/admin/storage","Stockages vidéo",HardDrive],[moduleLink("Video Intelligence"),"Performances vidéo",ChartNoAxesCombined]]],
 ["Commerce",[
  ["/admin-pricing","Tarifs & abonnements",SlidersHorizontal],["/admin/shop","Boutique",ShoppingBag],["/admin/shop/operations","Opérations boutique",FileText],[moduleLink("Plans"),"Configuration des offres",Settings]]],
 ["Éditorial & communauté",[
  ["/admin-newsroom","Actualités",Newspaper],[moduleLink("News"),"Rédaction & publications",Newspaper],[moduleLink("Sources"),"Sources éditoriales",Globe],[moduleLink("CMS"),"Pages du site",FileText],[moduleLink("Creators"),"Profils créateurs",Users],[moduleLink("Reviews"),"Avis",Star],[moduleLink("Reports"),"Signalements",Flag]]],
 ["Parrainage détaillé",[["/admin/affiliates?tab=payouts","Demandes de versement",Wallet],["/admin/affiliates?tab=ledger","Registre des commissions",FileText],["/admin/affiliates?tab=adjustments","Ajustements & remboursements",Wallet],["/admin/affiliates?tab=profiles","Parrains",Users]]],
 ["Gestion commerciale",[["/admin/shop/operations?tab=Coupons","Codes promotionnels",ShoppingBag],["/admin/shop/operations?tab=Returns","Retours clients",Package],["/admin/shop/operations?tab=Invoices","Factures boutique",FileText],["/admin/shop/operations?tab=Reports","Rapports boutique",ChartNoAxesCombined],["/admin/shop/operations?tab=Emails","E-mails transactionnels",Bell]]],
 ["Contrôle & conformité",[["/admin/operations?tab=overview","Pilotage opérationnel",Settings],["/admin/operations?tab=settings","Paramètres du site",SlidersHorizontal],["/admin/operations?tab=support","Affectation des tickets",LifeBuoy],["/admin/operations?tab=privacy","Confidentialité & RGPD",ShieldCheck],["/admin/operations?tab=notifications","Suivi des notifications",Bell],["/admin/operations?tab=seo","Audit SEO",Search],["/admin/operations?tab=system","Santé des services",Settings],["/admin/operations?tab=staff","Personnel & accès",Users],["/admin/operations?tab=audit","Journal d’activité",FileText]]],
 ["Administration",[
  ["/admin-support","Assistance clients",LifeBuoy],["/admin/operations","Opérations & journal",Settings],[moduleLink("AI agents"),"Agents IA",Bot],["/admin?legacy=1","Console historique",Layers]]]];
function normalize(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
export default function AdminPortal({children}){
 const {pathname,searchStr}=useLocation(),{user,logout}=useAuth(),[open,setOpen]=useState(false),[collapsed,setCollapsed]=useState(false),[query,setQuery]=useState(""),[payout,setPayout]=useState(null),[payoutError,setPayoutError]=useState(false);
 const isAdminPath=pathname==="/admin"||pathname.startsWith("/admin/")||pathname.startsWith("/admin-"),allowed=isAdminPath&&user?.role==="admin",params=new URLSearchParams(searchStr||""),legacy=pathname==="/admin"&&params.get("legacy")==="1",active=(!legacy&&["/admin/operations","/admin/affiliates","/admin/shop/operations"].includes(pathname)&&params.get("tab")&&groups.some(g=>g[1].some(([href])=>href===pathname+"?tab="+encodeURIComponent(params.get("tab")))))?pathname+"?tab="+encodeURIComponent(params.get("tab")):legacy?(params.get("module")?moduleLink(params.get("module")):"/admin?legacy=1"):pathname==="/admin/shop/operations"?pathname:pathname.startsWith("/admin/shop/")?"/admin/shop":pathname;
 useEffect(()=>{setOpen(false);setQuery("");},[pathname,searchStr]);
 useEffect(()=>{if(!allowed)return;let live=true,busy=false;const load=async()=>{if(busy)return;busy=true;try{const result=await getAdminPayoutAlerts();if(live){setPayout(result);setPayoutError(false);}}catch{if(live)setPayoutError(true);}finally{busy=false;}};load();const timer=setInterval(()=>{if(document.visibilityState==="visible")load();},30000);window.addEventListener("focus",load);return()=>{live=false;clearInterval(timer);window.removeEventListener("focus",load);};},[allowed,user?.id]);
 useEffect(()=>{if(!open)return;const key=e=>{if(e.key==="Escape")setOpen(false);};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[open]);
 if(!allowed)return children;
 const filtered=groups.map(([title,links])=>[title,links.filter(([,label])=>normalize(title+" "+label).includes(normalize(query)))]).filter(([,links])=>links.length);
 const pageTitle=groups.flatMap(g=>g[1]).find(([href])=>href===active)?.[1]||"Module de gestion";
 return <div className={"ap-shell ap-v2 ap-v3 vh-admin-v5"+(collapsed?" ap-collapsed":"")+(legacy?" ap-legacy":"")} data-admin-version="7">
 <header className="ap-bar"><div className="ap-bar-inner"><a href="/admin" className="ap-brand"><img src="/icons/vicehub-tab-v4.svg" alt="" width="45" height="45"/><div>VICE<b>HUB</b><small>ADMINISTRATION / CONTROL ROOM</small></div></a><div className="vh-admin-headlabel"><ShieldCheck size={17}/> Espace administrateur</div><div className="ap-account"><a className="vh-admin-payout-bell" href="/admin/affiliates" title="Versements et demandes de paiement" aria-label={payoutError?"État des demandes indisponible":(payout?String(payout.count)+(payout.partial?" ou plus":"")+" demandes à traiter":"Demandes de paiement")}><GtaArt kind="notification" size={38}/>{payout?.count>0&&<b>{payout.partial?"≥":""}{payout.count}</b>}{payoutError&&<b>!</b>}</a><button type="button" className="ap-collapse" onClick={()=>setCollapsed(v=>!v)} aria-label={collapsed?"Développer la navigation":"Réduire la navigation"} aria-expanded={!collapsed}>{collapsed?<PanelLeftOpen size={20}/>:<PanelLeftClose size={20}/>}</button><a href="/" title="Voir le site" aria-label="Voir le site"><ArrowUpRight size={20}/></a><button type="button" title="Déconnexion" aria-label="Déconnexion" onClick={logout}><LogOut size={18}/></button><button type="button" className="ap-menu" onClick={()=>setOpen(v=>!v)} aria-label={open?"Fermer le menu":"Ouvrir le menu"} aria-expanded={open} aria-controls="ap-navigation">{open?<X/>:<Menu/>}</button></div></div></header>
 {open&&<button type="button" className="ap-menu-backdrop" aria-label="Fermer le menu" onClick={()=>setOpen(false)}/>}
 <div className="ap-layout"><aside className={"ap-side"+(open?" ap-side-open":"")}><nav id="ap-navigation" aria-label="Administration"><div className="vh-admin-user"><GtaArt kind="profile" size={42}/><div><strong>Administrateur</strong><small>{user?.email||""}</small></div></div><label className="ap-module-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un module" aria-label="Rechercher un module"/></label>{!filtered.length&&<p className="ap-no-module">Aucun module trouvé.</p>}{filtered.map(([title,links])=><div key={title}><h2>{title}</h2>{links.map(([href,label,Icon])=><a key={href} href={href} aria-current={href===active?"page":undefined} title={label} aria-label={label} onClick={()=>setOpen(false)}><Icon size={19}/><span>{label}</span>{href==="/admin/affiliates"&&payout?.count>0&&<small className="vh-admin-nav-count">{payout.partial?"≥":""}{payout.count}</small>}</a>)}</div>)}</nav></aside>
 <div className="ap-body" id="admin-content"><div className="ap-location"><a href="/admin">Administration</a><span>/</span><b>{pageTitle}</b><a className="ap-public-link" href="/">Site public <ArrowUpRight size={13}/></a></div>
 {payout?.count>0&&<a className="vh-admin-alert-banner" href="/admin/affiliates" role="status"><Bell size={20}/><span><strong>Versements à traiter : {payout.partial?"≥ ":""}{payout.count}</strong><small>{payout.newCount} nouvelle(s) demande(s) dans le relevé</small></span><ArrowUpRight size={18}/></a>}
 {pathname==="/admin"&&!legacy?<AdminCommandCenter payout={payout} payoutError={payoutError}/>:<AdminModuleWorkspace key={active} path={active} title={pageTitle}>{children}</AdminModuleWorkspace>}</div></div></div>;
}
