import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import SiteFrame from "@/components/SiteFrame";
import GtaArt from "@/components/GtaArt";
import { verifyCreatorCheckoutReturn } from "@/lib/creator-partner-fns";
import { useLocale } from "@/lib/i18n";
import { money } from "@/lib/regional-pricing";
import { CheckCircle2, LoaderCircle, ShieldCheck, ArrowRight, LayoutDashboard, CreditCard, Film, FileText, RefreshCw, Layers, Crown, AlertCircle, Zap, LockKeyhole } from "lucide-react";
import "@/styles/membership-premium.css";

export const Route = createFileRoute("/subscription/success")({
  ssr: false,
  head: () => ({ meta: [{ title: "Membership confirmed — VICEHUB" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: SubscriptionSuccessPage,
});

function SubscriptionSuccessPage() {
  const fr=useLocale()==="fr", t=(a,b)=>fr?b:a;
  const [status, setStatus] = useState("confirming");
  const [retry,setRetry]=useState(0);
  const [membership, setMembership] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    if (!sessionId) { setStatus("error"); setError("The Stripe checkout reference is missing."); return; }
    let timer, attempts=0;
    const poll=async()=>{try{const result=await verifyCreatorCheckoutReturn({data:{sessionId}});if(!active)return;if(result?.status==="active"){setMembership(result);setStatus("confirmed");return;}if(++attempts<12){timer=setTimeout(poll,2500);return;}setStatus("error");setError("Payment confirmation is pending. Check your membership before trying again.");}catch(err){if(active){setError(err?.message||"We could not confirm the Stripe payment.");setStatus("error");}}};
    poll();
    return () => { active=false;clearTimeout(timer); };
  }, [retry]);
  const active=status==="confirmed";
  const pending=status==="confirming";
  const planName=({starter:"Starter",pro:"Creator Pro",premium:"Elite"})[membership?.tierCode]||membership?.tierCode||"";
  const retryCheck=()=>{setError("");setStatus("confirming");setRetry(n=>n+1)};
  return <SiteFrame eyebrow=""><section className="vh-membership-stage vh-ms-v4 vh-ms-confirmation"><div className="vh-ms-wrap">
    <div className="vh-ms-top"><div className="vh-ms-kicker"><strong>VICE<em>HUB</em></strong> / {t("Creator membership","Abonnement créateur")}</div></div>
    <header className="vh-ms-head"><h1>{active?t("Membership","Abonnement"):pending?t("Confirming your","Confirmation de ton"):t("Payment","Paiement")} <em>{active?t("confirmed","confirmé"):pending?t("membership","abonnement"):t("verification","à vérifier")}</em></h1><p><Zap size={20}/>{active?t("Your creator membership is active. Welcome to the Hub!","Ton abonnement créateur est actif. Bienvenue dans le Hub !"):t("We verify your payment securely with Stripe before activating access.","Nous vérifions ton paiement avec Stripe avant d’activer l’accès.")}</p></header>
    <div className="vh-ms-grid"><section className="vh-ms-panel vh-ms-success" aria-live="polite"><div className="vh-ms-success-icon">{active?<CheckCircle2 size={58}/>:pending?<LoaderCircle size={52} className="vh-ms-loading"/>:<AlertCircle size={52}/>}</div>
      {active?<><GtaArt kind="creator" size={84}/><h2>{t("Welcome to VICEHUB","Bienvenue sur VICEHUB")}</h2><span className="vh-ms-pill"><Crown size={16}/>{t("Creator membership active","Abonnement créateur actif")}</span><p>{t("Thank you for your purchase! Your plan is active and your download allowance is ready.","Merci pour ton achat ! Ton abonnement est actif et ton quota est disponible.")}</p><div className="vh-ms-meta"><div><small>{t("Your plan","Ton offre")}</small><b>{planName}</b></div><div><small>{t("Monthly amount","Montant mensuel")}</small><b>{money(membership?.priceCents||0,membership?.currency||"USD")}</b></div><div><small>{t("Access","Accès")}</small><b className="vh-ms-active">{t("Active","Actif")}</b></div></div></>:pending?<><h2>{t("Checking your payment","Vérification du paiement")}</h2><p>{t("Please keep this page open. Your membership will be ready once Stripe and your account confirm the payment.","Garde cette page ouverte. Ton abonnement sera disponible après confirmation Stripe et de ton compte.")}</p></>:<><h2>{t("Confirmation pending","Confirmation en attente")}</h2><p className="vh-ms-alert" role="alert">{error}</p><p>{t("If your card was charged, do not pay again. Contact support with your checkout reference.","Si ta carte a été débitée, ne paie pas à nouveau. Contacte l’assistance avec ta référence de paiement.")}</p><button className="vh-ms-action secondary" type="button" onClick={retryCheck}><RefreshCw size={18}/>{t("Check again","Vérifier à nouveau")}</button></>}
    </section><section className="vh-ms-panel"><h2><span className="vh-ms-emblem"><GtaArt kind="library" size={52}/></span>{active?t("Your membership includes","Ton abonnement comprend"):t("Your next steps","Tes prochaines étapes")}</h2>
    <div className="vh-ms-row"><Film size={23}/><div><b>{t("Full catalogue access","Accès au catalogue complet")}</b><small>{t("Explore the creator video library after confirmation.","Explore la bibliothèque après confirmation.")}</small></div></div>
    <div className="vh-ms-row"><Layers size={23}/><div><b>{t("Monthly video allowance","Quota vidéo mensuel")}</b><small>{t("See your remaining downloads in your dashboard.","Consulte tes téléchargements restants dans ton tableau de bord.")}</small></div></div>
    <div className="vh-ms-row"><CreditCard size={23}/><div><b>{t("Billing portal","Portail de facturation")}</b><small>{t("Manage your payment details and membership.","Gère tes moyens de paiement et ton abonnement.")}</small></div></div>
    <div className="vh-ms-row"><FileText size={23}/><div><b>{t("Invoice history","Historique des factures")}</b><small>{t("Find your invoices in your account.","Retrouve tes factures dans ton compte.")}</small></div></div>
    <div className="vh-ms-row"><RefreshCw size={23}/><div><b>{t("Cancel anytime","Résiliation à tout moment")}</b></div></div>
    <a className="vh-ms-action" href="/dashboard"><LayoutDashboard size={20}/>{active?t("Go to dashboard","Accéder au tableau de bord"):t("Check my account","Consulter mon compte")}<ArrowRight size={18}/></a>
    {active&&<a className="vh-ms-action secondary" href="/subscription"><CreditCard size={19}/>{t("Manage billing","Gérer la facturation")}</a>}
    {!active&&<a className="vh-ms-action secondary" href="/contact">{t("Contact support","Contacter l’assistance")}</a>}</section></div>
    {active&&<div className="vh-ms-trust"><span><CheckCircle2 size={22}/>{t("Thank you for joining VICEHUB!","Merci d’avoir rejoint VICEHUB !")}</span><span>{t("Your next clip starts here.","Ton prochain clip commence ici.")}</span></div>}
    <div className="vh-ms-trust"><span><ShieldCheck size={22}/>{t("Payment secured by Stripe","Paiement sécurisé par Stripe")}</span><span><LockKeyhole size={18}/>{t("Encrypted payment","Paiement chiffré")}</span><span><Zap size={18}/>{t("Access after confirmation","Accès après confirmation")}</span><span><RefreshCw size={18}/>{t("Cancel anytime","Résiliation à tout moment")}</span></div>
  </div></section></SiteFrame>;
}
