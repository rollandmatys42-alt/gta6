import { Link } from "@tanstack/react-router";
import { House, Film, ShoppingBag, Bell, UserRound, LogOut, ArrowUpRight, Menu, X, Users, Gift, Download, Headset, TrendingUp } from "lucide-react";
import { useState } from "react";
import {DispatchIndicator} from "@/components/SiteFrame";
import { useAuth } from "@/lib/AuthContext";
import { useLocale } from "@/lib/i18n";
import "@/styles/vice-club.css";

export function useClubCopy(){const locale=useLocale();return {locale,t:(en,fr)=>locale==="fr"?fr:en};}
export default function ViceClubShell({children,active="home",unread=0}){
 const {user,logout}=useAuth(),{t}=useClubCopy();const [open,setOpen]=useState(false);
 const name=user?.full_name||user?.name||user?.email?.split("@")[0]||"Creator";
 const nav=[["/dashboard",House,t("Home","Accueil"),"home"],["/library",Film,t("Videos","Vidéos"),"library"],["/downloads",Download,t("Downloads","Téléchargements"),"downloads"]];
 return <div className="vc-shell"><style>{`.vc-nav .vc-mobile-signout{display:none}.vc-nav.vc-open .vc-mobile-signout{display:flex;align-items:center;gap:10px;min-height:44px;padding:10px 12px;background:transparent;color:inherit;border:0;cursor:pointer;font:inherit}.vc-main:has(.vh-member-full-hero){padding-bottom:0!important}`}</style>
 <header className="vc-header"><div className="vc-header-inner"><Link to="/" className="vc-brand" aria-label={t("VICEHUB home","Accueil VICEHUB")} onClick={()=>setOpen(false)}><span className="vc-logo">V<span>H</span></span><span>VICE<b>HUB</b><small>CREATOR CLUB</small></span></Link>
 <nav className={"vc-nav "+(open?"vc-open":"")} aria-label={t("Member navigation","Navigation membre")}>{nav.map(([href,Icon,label,key])=><Link key={key} to={href} className={active===key?"vc-active":""} aria-current={active===key?"page":undefined} onClick={()=>setOpen(false)}><Icon size={19}/><span>{label}</span></Link>)}<button type="button" className="vc-mobile-signout" onClick={()=>{setOpen(false);logout();}}><LogOut size={19}/><span>{t("Sign out","Déconnexion")}</span></button></nav>
 <div className="vc-head-actions"><DispatchIndicator isAuthenticated={!!user}/><Link to="/subscription" className="vc-avatar" title={t("My profile","Mon profil")+" · "+name} aria-label={t("My profile","Mon profil")}>{name.slice(0,1).toUpperCase()}</Link><button className="vc-icon-button vc-logout-desktop" onClick={logout} title={t("Sign out","Déconnexion")} aria-label={t("Sign out","Déconnexion")}><LogOut size={19}/></button><button className="vc-icon-button vc-mobile-menu" onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-label={t("Menu","Menu")}>{open?<X/>:<Menu/>}</button></div></div></header>
 <main className="vc-main">{children}</main>
 {active!=="home"&&<footer className="vc-footer"><span>VICEHUB · {t("Independent fan community","Communauté indépendante de fans")}</span><div><Link to="/community"><Users size={15}/>{t("Community","Communauté")}</Link><Link to="/">{t("Public site","Site public")} <ArrowUpRight size={14}/></Link><button onClick={logout}>{t("Sign out","Déconnexion")}</button></div></footer>}
 </div>;
}
