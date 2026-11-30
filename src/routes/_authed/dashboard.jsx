import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import ViceClubShell from "@/components/ViceClubShell";
import { getMyAccount, refreshMySubscription, listPublishedVideosPage, createStripePortalSession, getMyNotifications, markNotificationRead, getFreeSamplePack } from "@/lib/server-fns";
import { getMyAffiliateDashboard, startAffiliatePayoutOnboarding, requestAffiliatePayout } from "@/lib/affiliate-fns";
import { downloadCleanVideo } from "@/lib/video-download";
import { listCatalog, issueCatalogTicket, catalogHighlights } from "@/lib/catalog-fns";
import { HomeRail } from "@/components/HomePolish";
import NewsIllustration from "@/components/NewsIllustration";
import { getLiveNews } from "@/lib/newswire-fns";
import ProtectedPreview from "@/components/ProtectedPreview";
import VideoBadges from "@/components/VideoBadges";
import { ArrowRight, Download, Film, Play, Users, Gift, Wallet, Clock, CheckCircle2, RefreshCw } from "lucide-react";
import { getCreatorAccount } from "@/lib/creator-partner-fns";
import { useLocale } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import "@/styles/client-dashboard.css";
import "@/styles/vicehub-growth.css";
import "@/styles/vicehub-2026-redesign.css";
import "@/styles/creator-dashboard-v2.css";

export const Route = createFileRoute("/_authed/dashboard")({
  ssr: false,
  head: () => ({ meta: [{ title: "Member Dashboard — VICEHUB" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: DashboardPage,
});

const localeMap = { en: "en-GB", fr: "fr-FR", es: "es-ES", pt: "pt-PT", it: "it-IT", de: "de-DE" };
const dateLabel = (value, locale) => value ? new Date(value).toLocaleDateString(localeMap[locale] || "en-GB", { day: "numeric", month: "short" }) : "LATEST";
const videoThumbnail = video => video?.thumbnail_url || video?.thumbnailUrl || video?.poster_url || video?.posterUrl || video?.cover_image_url || video?.coverImageUrl || video?.image_url || video?.preview_image_url || video?.previewImageUrl || "https://www.rockstargames.com/VI/_next/static/media/Vice_City_27.0d2e~w_r93hmh.jpg?akim=1&imdensity=1&imwidth=1920";

function MemberTopTen({items,fr,account,onAccountChange}) {
  const t=(en,f)=>fr?f:en;
  const [modal,setModal]=useState(null),dialog=useRef(null),seq=useRef(0);
  const close=()=>{seq.current++;setModal(null);};
  const [busy,setBusy]=useState(""),[notice,setNotice]=useState(null),downloadLock=useRef(false);
  const blocked=a=>account?.tier==="free"&&!a.is_free_sample?"plan":account&&Number(account.downloadsRemaining)<=0?"quota":"";
  const download=async a=>{
    if(downloadLock.current)return;
    downloadLock.current=true;setBusy(a.id);setNotice(null);
    try{
      const result=await issueCatalogTicket({data:{assetId:a.id,mode:"download",locale:fr?"fr":"en"}});
      if(!result?.url)throw new Error(t("Download unavailable.","Téléchargement indisponible."));
      const link=document.createElement("a");link.href=result.url;link.download="";link.referrerPolicy="no-referrer";document.body.appendChild(link);link.click();link.remove();
      setNotice({id:a.id,error:false,text:t("Download authorised. Check your browser downloads.","Téléchargement autorisé. Vérifie les téléchargements de ton navigateur.")});
    }catch(e){setNotice({id:a.id,error:true,text:e.message||t("Download unavailable.","Téléchargement indisponible.")});}
    finally{try{onAccountChange(await getCreatorAccount());}catch{}downloadLock.current=false;setBusy("");}
  };
  const downloadAction=a=>{const reason=blocked(a);return <div className="vh-ranked-download-actions">
    {reason==="plan"?<Link className="vh-ranked-download vh-ranked-upgrade" to="/pricing">{t("Upgrade to download","Augmenter mon abonnement")}</Link>:<button type="button" className="vh-ranked-download" disabled={!!busy||reason==="quota"} onClick={()=>download(a)}><Download size={16}/>{busy===a.id?t("Preparing…","Préparation…"):reason==="quota"?t("Quota reached","Quota atteint"):t("Download","Télécharger")}</button>}
    {reason==="quota"&&<Link className="vh-ranked-quota-link" to={account?.tier==="free"?"/pricing":"/subscription"}>{t("View membership","Voir mon abonnement")}</Link>}
    {notice?.id===a.id&&<small className="vh-ranked-download-notice" role={notice.error?"alert":"status"}>{notice.text}</small>}
  </div>;};
  const open=async a=>{const n=++seq.current;setModal({a,status:"loading"});try{const r=await issueCatalogTicket({data:{assetId:a.id,mode:"preview",locale:fr?"fr":"en"}});if(!r?.url)throw new Error(t("Preview unavailable","Aperçu indisponible"));if(seq.current===n)setModal({a,status:"play",url:r.url});}catch(e){if(seq.current===n)setModal({a,status:"error",error:e.message||t("Preview unavailable","Aperçu indisponible")});}};
  const showing=!!modal;
  useEffect(()=>{if(!showing)return;const el=dialog.current,old=document.body.style.overflow;if(el&&!el.open)el.showModal();document.body.style.overflow="hidden";return()=>{el?.close();document.body.style.overflow=old;};},[showing]);
  const suggestions=items.some(a=>!(Number(a.download_count)>0));
  return <section className="lc-section hp-video-section hp-home-top hp-collection-rank" aria-label={t("Top 10 videos","Top 10 des vidéos")}><header className="lc-head"><div><small className="lc-kicker">VICEHUB / TOP 10</small><h2>{t("Top 10 most downloaded","Top 10 des vidéos les plus téléchargées")}</h2><p>{suggestions?t("Most downloaded first, followed by catalogue recommendations.","Les plus téléchargées en premier, puis des suggestions du catalogue."):t("The clips creators actually download most.","Les clips les plus téléchargés par les créateurs.")}</p></div><Link className="lc-link" to="/library">{t("See all","Tout voir")} <ArrowRight size={16}/></Link></header>
  <p className="vh-ranked-swipe">{t("Swipe to see all 10 videos →","Glisse pour voir les 10 vidéos →")}</p>
  {items.length?<HomeRail fr={fr} label="Top 10" className="hp-video-rail hp-rank-rail">{items.map((a,i)=><article className="hp-video-tile vh-ranked-card" key={a.id}><span className={"hp-rank"+(i===9?" vh-two-digit":"")} aria-hidden="true">{i+1}</span><button type="button" onClick={()=>open(a)} className="hp-video-cover vh-ranked-preview-button" aria-label={t("Watch preview: ","Voir l’aperçu : ")+a.title}>{a.thumbnail_url?<img src={a.thumbnail_url} alt="" loading="lazy" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src=videoThumbnail({});}}/>:<Film size={30}/>}<span className="hp-tile-play"><Play fill="currentColor" size={19}/></span><VideoBadges a={a} t={t} kind="rank" rank={Number(a.download_count)>0?i+1:undefined}/><strong>{a.title}</strong></button><small>{Number(a.download_count)>0?Number(a.download_count).toLocaleString(fr?"fr-FR":"en-GB")+" "+t("downloads","téléchargements"):t("Suggested · no downloads yet","Suggestion · aucun téléchargement")}</small>{downloadAction(a)}</article>)}</HomeRail>:<p>{t("No published clips available yet.","Aucune vidéo publiée disponible.")}</p>}
  {modal&&<dialog ref={dialog} className="hp-home-preview" aria-labelledby="vh-member-preview-title" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}><div className="hp-home-preview-body"><button type="button" className="hp-home-close" onClick={close} aria-label={t("Close","Fermer")}>×</button><h2 id="vh-member-preview-title">{modal.a.title}</h2>{modal.status==="loading"&&<p role="status">{t("Preparing preview…","Préparation de l’aperçu…")}</p>}{modal.status==="play"&&<ProtectedPreview src={modal.url} onError={()=>setModal(m=>m?{...m,status:"error",error:t("Playback unavailable. Try again.","Lecture indisponible. Réessaie.")}:null)}/>}{modal.status==="error"&&<><p role="alert">{modal.error}</p><button type="button" className="lc-btn lc-secondary" onClick={()=>open(modal.a)}>{t("Retry","Réessayer")}</button></>}{downloadAction(modal.a)}<Link className="lc-btn lc-primary" to="/library">{t("Explore the library","Explorer la bibliothèque")} <ArrowRight size={16}/></Link></div></dialog>}</section>;
}

function MemberPersonalStats({account,referral,fr,onRefresh}) {
  const t=(en,f)=>fr?f:en;
  const [currency,setCurrency]=useState("GBP"),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const balances=referral?.balances?.[currency];
  const money=n=>balances?new Intl.NumberFormat(fr?"fr-FR":"en-GB",{style:"currency",currency}).format(Number(n||0)/100):"—";
  const number=n=>n==null?"—":Number(n).toLocaleString(fr?"fr-FR":"en-GB");
  const refresh=async()=>{if(busy)return;setBusy(true);setNotice("");try{await onRefresh();}catch{setNotice(t("Some data could not be refreshed. Try again.","Certaines données n’ont pas pu être actualisées. Réessaie."));}finally{setBusy(false);}};
  const cards=[
    {icon:Download,label:t("Downloads used this month","Téléchargements utilisés ce mois"),value:number(account?.downloadsUsed),detail:account?t("Monthly allowance: ","Quota mensuel : ")+number(account.downloadsLimit):"",to:"/downloads"},
    {icon:Film,label:t("Downloads remaining","Téléchargements restants"),value:number(account?.downloadsRemaining),detail:account?.planName||"",to:"/subscription"},
    {icon:Users,label:t("Paying referrals","Filleuls payants"),value:number(referral?.referralCount),detail:t("Recorded eligible referrals","Parrainages éligibles enregistrés"),to:"/affiliate"},
    {icon:Gift,label:t("Bonus downloads this month","Vidéos bonus ce mois"),value:number(account?.bonusDownloads),detail:t("Referral rewards included in your quota","Bonus de parrainage inclus dans ton quota"),to:"/affiliate"},
    {icon:Wallet,label:t("Net recorded commissions","Commissions nettes enregistrées"),value:money(Number(balances?.earnedCents||0)-Number(balances?.reversedCents||0)),detail:t("After reversals · all time","Après annulations · cumul"),to:"/affiliate"},
    {icon:Wallet,label:t("Available commission balance","Commissions disponibles"),value:money(balances?.availableCents),detail:t("Subject to payout conditions","Sous réserve des conditions de versement"),to:"/affiliate"},
    {icon:Clock,label:t("Pending validation","En attente de validation"),value:money(balances?.pendingCents),detail:t("Not yet available","Pas encore disponibles"),to:"/affiliate"},
    {icon:CheckCircle2,label:t("Transferred to Stripe","Transféré vers Stripe"),value:money(balances?.paidCents),detail:t("Recorded transfers · all time","Transferts enregistrés · cumul"),to:"/affiliate"}
  ];
  return <section className="vh-personal-stats" aria-labelledby="vh-personal-stats-title">
    <header className="vh-ps-head"><div><small>VICEHUB / CREATOR INSIGHTS</small><h2 id="vh-personal-stats-title">{t("Your activity & earnings","Ton activité et tes gains")}</h2><p>{t("Your actual downloads, referrals and commission balances in one place.","Tes téléchargements, filleuls et soldes de commissions réels, au même endroit.")}</p></div><div className="vh-ps-controls"><label>{t("Currency","Devise")} <select value={currency} onChange={e=>setCurrency(e.target.value)}>{["GBP","EUR","USD"].map(cur=><option key={cur} value={cur}>{cur}</option>)}</select></label><button type="button" disabled={busy} onClick={refresh}><RefreshCw size={16}/>{busy?t("Refreshing…","Actualisation…"):t("Refresh","Actualiser")}</button></div></header>
    {notice&&<p className="vh-ps-message" role="status">{notice}</p>}
    <div className="vh-ps-grid">{cards.map(({icon:Icon,label,value,detail,to})=><Link key={label} to={to} className="vh-ps-card"><span className="vh-ps-card-top"><Icon size={21}/><ArrowRight size={15}/></span><small>{label}</small><strong>{value}</strong><p>{detail}</p></Link>)}</div>
    <div className="vh-ps-bottom"><p>{t("Balances are shown separately by currency. Download usage reflects authorised requests, not proof that files were saved.","Les soldes sont séparés par devise. Le quota utilisé correspond aux demandes autorisées, pas à la preuve d’un fichier enregistré.")}</p><Link to="/affiliate">{t("Manage referrals & payouts","Gérer mes parrainages et versements")} <ArrowRight size={16}/></Link></div>
  </section>;
}

function DashboardPage() {
  const { user, logout } = useAuth();
  const locale = useLocale();
  const [account, setAccount] = useState(null);
  const [videos, setVideos] = useState([]);
  const [news, setNews] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyVideo, setBusyVideo] = useState("");
  const [billingBusy, setBillingBusy] = useState(false);
  const [referral, setReferral] = useState(null);
  const [samplePack, setSamplePack] = useState(null);
  const [heroClips, setHeroClips] = useState([]);
  const [heroLoading, setHeroLoading] = useState(true);
  const [heroError, setHeroError] = useState("");
  const [heroAccount, setHeroAccount] = useState(null);
  const [heroBusy, setHeroBusy] = useState("");
  const [rankedClips, setRankedClips] = useState([]);
  const [rankingLoading, setRankingLoading] = useState(true);
  const [rankingError, setRankingError] = useState(false);
  const [rankingRetry, setRankingRetry] = useState(0);
  const [referralBusy, setReferralBusy] = useState(false);
  const [referralNotice, setReferralNotice] = useState("");
  const [payoutCurrency, setPayoutCurrency] = useState("GBP");
  const [payoutCountry, setPayoutCountry] = useState("GB");

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      
      const [accountResult, videoResult, newsResult, notificationResult, sampleResult] = await Promise.allSettled([
        getMyAccount(),
        listPublishedVideosPage({ data: { offset: 0, limit: 6 } }),
        getLiveNews({ data: { locale, offset: 0, limit: 4 } }),
        getMyNotifications(),
        getFreeSamplePack(),
      ]);
      if (accountResult.status === "fulfilled") setAccount(accountResult.value);
      else setError(accountResult.reason?.message || "Account information could not be loaded.");
      if (videoResult.status === "fulfilled") setVideos(videoResult.value?.videos || []);
      else setVideos([]);
      if (newsResult.status === "fulfilled") setNews(Array.isArray(newsResult.value) ? newsResult.value : []);
      else setNews([]);
      if (notificationResult.status === "fulfilled") setNotifications(Array.isArray(notificationResult.value) ? notificationResult.value.slice(0, 6) : []);
      else setNotifications([]);
      if (sampleResult.status === "fulfilled") setSamplePack(sampleResult.value);
      else setSamplePack(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); refreshMySubscription().then(() => getMyAccount()).then(setAccount).catch(() => {}); }, [locale]);
  useEffect(() => { getMyAffiliateDashboard().then(setReferral).catch(err => setReferralNotice(err?.message || "Affiliate dashboard is unavailable.")); }, []);

  
  const used = Number(account?.downloadsUsed || 0);
  const limit = Number(account?.downloadsLimit || 0);
  const remaining = Number(account?.downloadsRemaining || 0);
  const percent = limit ? Math.min(100, Math.round(used / limit * 100)) : 0;
  const planName = account?.planName || (account?.tier === "free" ? "Free member" : "Membership");
  const newest = useMemo(() => [...videos].sort((a,b) => new Date(b.published_at || 0) - new Date(a.published_at || 0)), [videos]);

  const loadHeroClips = async () => {
    setHeroLoading(true);
    setHeroError("");
    const [clips, entitlement] = await Promise.allSettled([
      listCatalog({data:{freeOnly:true,type:"source",query:"",sort:"new",offset:0,limit:12}}),
      getCreatorAccount(),
    ]);
    if (clips.status === "fulfilled") setHeroClips((clips.value?.items || []).filter(v=>v.is_free_sample&&!v.is_test_product&&v.asset_type==="source").slice(0,3));
    else setHeroError(clips.reason?.message || "Free videos could not be loaded.");
    if (entitlement.status === "fulfilled") setHeroAccount(entitlement.value);
    setHeroLoading(false);
  };
  useEffect(() => { if (user?.id) loadHeroClips(); }, [user?.id]);
  const downloadHeroClip = async video => {
    if (heroBusy) return;
    setHeroBusy(video.id);
    setHeroError("");
    try {
      const result = await issueCatalogTicket({data:{assetId:video.id,mode:"download",locale:locale==="fr"?"fr":"en"}});
      if (!result?.url) throw new Error("Download unavailable.");
      const link=document.createElement("a");
      link.href=result.url;
      link.download="";
      link.referrerPolicy="no-referrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      getCreatorAccount().then(setHeroAccount).catch(()=>{});
    } catch (err) { setHeroError(err?.message || "Download unavailable."); }
    finally { setHeroBusy(""); }
  };

  useEffect(() => {
    let live=true;
    setRankingLoading(true);
    setRankingError(false);
    Promise.allSettled([catalogHighlights(),listCatalog({data:{type:"source",query:"",sort:"popular",offset:0,limit:36}})]).then(([high,listing])=>{
      if(!live)return;
      if(high.status==="rejected"&&listing.status==="rejected"){setRankingError(true);return;}
      const candidates=[...(high.status==="fulfilled"?high.value?.popular||[]:[]),...(listing.status==="fulfilled"?listing.value?.items||[]:[])].filter(v=>v?.id&&v.asset_type==="source"&&!v.is_test_product);
      candidates.sort((a,b)=>Number(b.download_count||0)-Number(a.download_count||0));
      const seen=new Set();
      setRankedClips(candidates.filter(v=>{const key=String(v.title||v.id).normalize("NFKC").toLowerCase().replace(/\s*\(\d+\)\s*$/,"").trim();if(seen.has(key))return false;seen.add(key);return true;}).slice(0,10));
    }).catch(()=>{if(live)setRankingError(true);}).finally(()=>{if(live)setRankingLoading(false);});
    return ()=>{live=false;};
  }, [rankingRetry]);

  const openNotification = async item => {
    if (!item.read_at) { try { await markNotificationRead({ data: { notificationId: item.id } }); setNotifications(current => current.map(n => n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n)); } catch {} }
    if (item.target_url) window.location.assign(item.target_url);
  };

  const manageBilling = async () => {
    setBillingBusy(true);
    setError("");
    try { const result = await createStripePortalSession(); window.location.assign(result.url); }
    catch (err) { setError(err?.message || "Billing portal could not be opened."); setBillingBusy(false); }
  };

  const download = async video => {
    setBusyVideo(video.id);
    setError("");
    try {
      await downloadCleanVideo({
        videoId: video.id,
        title: video.title,
        onProgress: () => {},
      });
      getFreeSamplePack().then(setSamplePack).catch(() => {});
      getMyAccount().then(setAccount).catch(() => {});
    } catch (err) {
      setError(err?.message || "This download could not be authorised.");
    } finally {
      setBusyVideo("");
    }
  };

  return <ViceClubShell active="home">
    <div className="member-home vh-creator-dashboard">


      {error && <div className="member-alert" role="alert">{error}</div>}









      <style>{`.vc-shell:has(.vh-member-full-hero){container-type:inline-size}.vc-main:has(.vh-member-full-hero){padding-top:0!important}.vh-creator-dashboard:has(.vh-member-full-hero){padding-top:0!important}.vh-creator-dashboard .vh-member-full-hero{box-sizing:border-box;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;gap:clamp(42px,10vh,140px);min-height:calc(100svh - 90px);width:100cqw;max-width:none!important;margin-inline:calc((100% - 100cqw)/2);padding:clamp(28px,4vw,72px) clamp(24px,4vw,76px) clamp(22px,3vw,46px);border:0;border-radius:0;overflow:hidden;background-color:#342044;background-image:linear-gradient(0deg,rgba(13,8,24,.97) 0%,rgba(13,8,24,.65) 20%,transparent 52%),linear-gradient(90deg,rgba(13,8,24,.68) 0%,rgba(13,8,24,.18) 45%,transparent 75%),url("https://www.rockstargames.com/VI/_next/static/media/Jason_Lucia_Rooftop_landscape.0c6p5do~-8~7..jpg?akim=1&imdensity=1&imwidth=3840");background-size:cover;background-position:center 40%;color:#fff}.vh-creator-dashboard .vh-member-full-hero .vh-creator-intro{background:transparent;border:0;padding:0;align-items:flex-start;gap:20px;flex-wrap:wrap}.vh-member-full-hero .vh-creator-intro h1{color:#fff!important;font-size:clamp(36px,5vw,76px)!important;line-height:1.04;max-width:min(55vw,850px);overflow-wrap:anywhere;text-shadow:0 3px 22px #12081e}.vh-member-full-hero .vh-creator-intro span{color:#ffe5ef!important;text-shadow:0 2px 12px #201025}.vh-member-full-hero .vh-creator-intro p{color:#fff!important;font-size:clamp(15px,1.6vw,20px);text-shadow:0 2px 10px #201025}.vh-member-full-hero .vh-creator-intro>a{background:linear-gradient(110deg,#ffc15a,#ff79b3);color:#1a1024!important;align-self:flex-start;white-space:normal}.vh-creator-dashboard .vh-member-full-hero .member-free-sample{width:100%;margin:0;padding:0;background:transparent;border:0;border-radius:0;box-shadow:none}.vh-member-full-hero .member-free-sample-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}.vh-member-full-hero .member-free-sample h2{color:#fff!important;font-size:clamp(22px,2.4vw,38px)!important;text-shadow:0 2px 12px #13091d}.vh-member-full-hero .member-free-sample h2 em{color:#ff9ad0!important}.vh-member-full-hero .member-free-sample-head p{color:#f0e7f2!important;font-size:12px}.vh-member-full-hero .member-free-sample-count{background:#1b0f2dbb;color:#fff!important;flex-shrink:0}.vh-creator-dashboard .vh-member-full-hero .member-free-sample-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(12px,1.5vw,24px);width:100%;margin:0}.vh-creator-dashboard .vh-member-full-hero .member-free-sample-item{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-end;min-height:clamp(160px,15vw,280px);aspect-ratio:16/8;overflow:hidden;border:1px solid #ffffff55;border-radius:8px;background:#181222;color:#fff;box-shadow:0 10px 28px #0005}.vh-creator-dashboard .vh-member-full-hero .member-free-sample-image{position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto;z-index:-2}.vh-member-full-hero .member-free-sample-item:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,#10091bf5,rgba(16,9,27,.65) 40%,transparent 90%);pointer-events:none}.vh-member-full-hero .member-free-sample-item>div:last-child{padding:clamp(12px,1.6vw,24px);display:flex;flex-direction:column;align-items:flex-start;gap:6px}.vh-member-full-hero .member-free-sample-item b{color:#fff!important;font-size:clamp(14px,1.4vw,22px);line-height:1.15;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.vh-member-full-hero .member-free-sample-item small{color:#fff!important;text-shadow:0 1px 4px #000}.vh-member-full-hero .member-free-sample-item p{display:none}.vh-member-full-hero .member-free-sample-item button{background:#ffbd60!important;color:#21122c!important;border-radius:5px;min-height:36px;padding:8px 12px;font-size:11px!important;font-weight:800}.vh-member-full-hero .member-free-sample-item button:disabled{opacity:.65;cursor:not-allowed}.vh-member-full-hero .vh-hero-placeholder{display:flex;flex-direction:column;justify-content:flex-end;gap:8px;aspect-ratio:16/8;padding:clamp(12px,1.6vw,24px);border:1px solid #ffffff55;border-radius:8px;background:linear-gradient(145deg,#432561bb,#17112af2);color:#fff}.vh-member-full-hero .vh-hero-placeholder span{color:#ffb5d9;font-size:11px;font-weight:800;letter-spacing:.12em}.vh-member-full-hero .vh-hero-placeholder b{font-size:clamp(14px,1.4vw,22px)}.vh-member-full-hero .member-free-sample-empty{margin-top:10px;padding:0;border:0;background:transparent;color:#eee1ef!important;font-size:12px}.vh-member-full-hero .member-free-sample-empty button{color:#fff;background:#5a365f;border:1px solid #ad7fae;border-radius:6px;padding:6px 12px}@media(max-width:760px){.vh-creator-dashboard .vh-member-full-hero{padding:24px 18px;min-height:calc(100svh - 70px);gap:64px;background-position:65% center}.vh-member-full-hero .vh-creator-intro h1{max-width:100%}.vh-member-full-hero .vh-creator-intro>a{align-self:flex-start}.vh-creator-dashboard .vh-member-full-hero .member-free-sample-grid{grid-template-columns:repeat(3,minmax(210px,76%));overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px;scrollbar-width:thin}.vh-member-full-hero .member-free-sample-item,.vh-member-full-hero .vh-hero-placeholder{scroll-snap-align:start}.vh-member-full-hero .member-free-sample-head p{font-size:11px}.vh-member-full-hero .member-free-sample-count{max-width:64px}}.vh-creator-dashboard .vh-member-full-hero .vh-creator-intro{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,350px);align-items:start;gap:clamp(20px,3vw,48px)}.vh-hero-welcome{min-width:0}.vh-member-full-hero .vh-hero-welcome h1{max-width:100%}.vh-member-full-hero .vh-hero-library{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:18px;padding:10px 18px;border:1px solid #ffffff85;border-radius:8px;background:#160c2980;color:#fff!important;font-weight:750}.vh-member-full-hero .vh-hero-membership{box-sizing:border-box;min-width:0;width:100%;padding:clamp(16px,2vw,24px);border:1px solid #f3b4d878;border-radius:16px;background:linear-gradient(135deg,#251433eb,#130e24ef);box-shadow:0 12px 32px #0004;color:#fff;display:flex;flex-direction:column;gap:10px}.vh-member-full-hero .vh-hero-membership-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.vh-member-full-hero .vh-hero-membership-top small{font-size:10px;letter-spacing:.12em;font-weight:800;color:#ffc4e2}.vh-member-full-hero .vh-hero-membership .vh-hero-plan-status{color:#fff!important;background:#ffffff15;border:1px solid #ffffff45;border-radius:999px;padding:3px 8px;font-size:9px;font-weight:800;letter-spacing:.04em;text-shadow:none}.vh-member-full-hero .vh-hero-membership h2{color:#fff!important;font-size:clamp(24px,2.6vw,38px)!important;line-height:1.12;margin:0;overflow-wrap:anywhere}.vh-member-full-hero .vh-hero-allowance{display:flex;align-items:baseline;gap:5px;flex-wrap:wrap}.vh-member-full-hero .vh-hero-allowance strong{font-size:30px;font-weight:900;color:#fff;line-height:1}.vh-member-full-hero .vh-hero-allowance span{font-size:12px;color:#eee0f2!important;letter-spacing:0;font-weight:500;text-shadow:none}.vh-member-full-hero .vh-hero-quota{height:6px;border-radius:99px;background:#ffffff24;overflow:hidden}.vh-member-full-hero .vh-hero-quota i{display:block;height:100%;background:linear-gradient(90deg,#ffbc62,#ff81ba);border-radius:99px}.vh-member-full-hero .vh-hero-membership p{font-size:13px!important;line-height:1.45;color:#f2e5f2!important;margin:0;text-shadow:none}.vh-member-full-hero .vh-hero-upgrade{display:flex;align-items:center;justify-content:center;width:100%;min-height:46px;padding:10px 12px;border:0;border-radius:8px;background:linear-gradient(110deg,#ffcf73,#ff83c1);color:#211126!important;font-size:14px;font-weight:850;text-align:center;white-space:normal}.vh-member-full-hero .vh-hero-upgrade:disabled{opacity:.65;cursor:not-allowed}.vh-member-full-hero .member-free-sample-item button{min-height:44px}@media(min-width:761px) and (max-width:1100px){.vh-creator-dashboard .vh-member-full-hero{padding:28px 26px;gap:clamp(30px,6vh,72px);background-position:58% center}.vh-creator-dashboard .vh-member-full-hero .vh-creator-intro{grid-template-columns:minmax(0,1fr) minmax(240px,34%);gap:18px}.vh-member-full-hero .vh-creator-intro h1{font-size:clamp(34px,5.5vw,54px)!important}.vh-creator-dashboard .vh-member-full-hero .member-free-sample-item{min-height:180px;aspect-ratio:auto}.vh-member-full-hero .member-free-sample-item>div:last-child{padding:12px}.vh-member-full-hero .member-free-sample-item button{width:100%;font-size:10px!important;white-space:normal}}@media(max-width:760px){.vh-creator-dashboard .vh-member-full-hero{padding:24px 16px;gap:28px;min-height:calc(100svh - 70px);background-position:64% top;background-size:auto 100%,auto 100%,auto 100%;background-image:linear-gradient(0deg,#140d24 0%,#140d24e8 38%,#140d2455 80%,#140d2470 100%),linear-gradient(90deg,#140d2470,transparent),url("https://www.rockstargames.com/VI/_next/static/media/Jason_Lucia_Rooftop_landscape.0c6p5do~-8~7..jpg?akim=1&imdensity=1&imwidth=1920")}.vh-creator-dashboard .vh-member-full-hero .vh-creator-intro{grid-template-columns:minmax(0,1fr);gap:18px}.vh-member-full-hero .vh-creator-intro h1{font-size:clamp(32px,9vw,49px)!important}.vh-member-full-hero .vh-hero-membership{padding:16px}.vh-member-full-hero .vh-hero-library{margin-top:12px}.vh-creator-dashboard .vh-member-full-hero .member-free-sample-grid{grid-template-columns:repeat(3,minmax(215px,82%));overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-inline:contain;padding-bottom:10px;gap:12px}.vh-creator-dashboard .vh-member-full-hero .member-free-sample-item{min-height:170px;aspect-ratio:16/10}.vh-member-full-hero .member-free-sample-item button{font-size:11px!important;white-space:normal}.vh-member-full-hero .member-free-sample-head{align-items:flex-start}.vh-member-full-hero .member-free-sample-count{max-width:none;width:60px;height:60px;min-width:60px}.vh-member-full-hero .member-free-sample-head p{font-size:12px!important}.vh-member-full-hero .vh-hero-swipe{display:block;color:#ebdeee;font-size:11px;margin:5px 0 10px}}@media(min-width:761px){.vh-member-full-hero .vh-hero-swipe{display:none}}`}</style>
      <style>{`.vh-creator-dashboard .vh-member-feature-stack{display:flex;flex-direction:column;gap:0;min-width:0;width:100%;max-width:100%}.vh-member-feature-stack>.vh-member-full-hero,.vh-member-feature-stack>.vh-member-ranked{margin-block:0!important;border-radius:0!important}.vh-creator-dashboard .vh-member-latest-news{box-sizing:border-box;width:100cqw;max-width:none!important;margin-inline:calc((100% - 100cqw)/2);margin-block:0;padding:clamp(24px,3.2vw,48px) clamp(24px,4vw,76px);background:linear-gradient(110deg,#23142f,#1d0030 70%,#350054);color:#fff;min-width:0}.vh-member-news-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:22px}.vh-member-news-head small{color:#ffbc24;font-size:11px;font-weight:850;letter-spacing:.12em}.vh-member-news-head h2{color:#fff!important;font:800 clamp(24px,2.55vw,38px)/1.15 system-ui;margin:5px 0!important}.vh-member-news-head p{color:#ead8ef!important;font-size:13px}.vh-member-news-all{display:inline-flex;align-items:center;gap:6px;color:#ffd1b0!important;font-size:13px;font-weight:750;white-space:nowrap;min-height:44px}.vh-member-news-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}.vh-member-news-card{min-width:0;display:flex;flex-direction:column;background:#241830;border:1px solid #ffffff26;border-radius:9px;overflow:hidden;color:#fff!important;text-decoration:none;transition:border-color .2s}.vh-member-news-card:hover{border-color:#ff84cf}.vh-member-news-art{aspect-ratio:16/9;background:#35213e;overflow:hidden}.vh-member-news-art:empty{display:none}.vh-member-news-copy{padding:16px;display:flex;flex-direction:column;gap:10px;flex:1;min-width:0}.vh-member-news-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:10px;color:#d9c9e1}.vh-member-news-meta span{color:#ffca9b;font-weight:800;letter-spacing:.04em}.vh-member-news-copy h3{color:#fff!important;font:780 clamp(15px,1.4vw,21px)/1.25 system-ui;overflow-wrap:anywhere}.vh-member-news-copy p{color:#dacfe2!important;font-size:12px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.vh-member-news-byline{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding-top:6px}.vh-member-news-byline small{min-width:0;overflow-wrap:anywhere;color:#d7c9df;font-size:10px}.vh-member-news-byline b{color:#ffca9b;font-size:12px;display:flex;gap:4px;align-items:center;flex-shrink:0}.vh-member-news-empty{color:#ead8ef!important;padding:20px 0}@media(max-width:1100px){.vh-creator-dashboard .vh-member-latest-news{padding:26px 22px}.vh-member-news-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}}@media(max-width:730px){.vh-creator-dashboard .vh-member-latest-news{padding:20px 14px}.vh-member-news-head{flex-wrap:wrap;gap:8px;margin-bottom:12px}.vh-member-news-head h2{font-size:23px}.vh-member-news-grid{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(220px,82%);overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-inline:contain;padding-bottom:10px;gap:12px}.vh-member-news-card{scroll-snap-align:start}.vh-member-news-copy{padding:13px}.vh-member-news-copy h3{font-size:16px}}@media(prefers-reduced-motion:reduce){.vh-member-news-card{transition:none}}`}</style>
      <div className="vh-member-feature-stack">
      <section className="vh-member-full-hero" aria-label="Creator welcome and free videos">
        <header className="vh-creator-intro">
          <div className="vh-hero-welcome"><span>VICEHUB / CREATOR HQ</span><h1>Welcome back, {user?.full_name || user?.name || user?.email?.split("@")[0] || "creator"}.</h1><p>Your next drop starts here.</p><Link className="vh-hero-library" to="/library">Explore library ↗</Link></div>
          <aside className="vh-hero-membership" aria-label="Your current membership">
            <div className="vh-hero-membership-top"><small>YOUR MEMBERSHIP</small>{heroAccount&&<span className="vh-hero-plan-status">{heroAccount.tier==="free"?"FREE ACCESS":heroAccount.subscriptionStatus==="active"?"ACTIVE":String(heroAccount.subscriptionStatus||"MEMBERSHIP").replaceAll("_"," ").toUpperCase()}</span>}</div>
            <h2>{heroAccount?.planName || (heroLoading?"Loading…":"Membership unavailable")}</h2>
            {heroAccount&&<><div className="vh-hero-allowance"><strong>{heroAccount.downloadsRemaining}</strong><span> / {heroAccount.downloadsLimit} downloads left this month</span></div><div className="vh-hero-quota" role="progressbar" aria-label="Monthly downloads used" aria-valuemin={0} aria-valuemax={Math.max(1,Number(heroAccount.downloadsLimit)||0)} aria-valuenow={Math.min(Math.max(1,Number(heroAccount.downloadsLimit)||0),Math.max(0,Number(heroAccount.downloadsUsed)||0))}><i style={{width:Math.min(100,Math.max(0,100*Number(heroAccount.downloadsUsed||0)/Math.max(1,Number(heroAccount.downloadsLimit)||0)))+"%"}}/></div></>}
            {heroAccount?.tier==="free"?<><p>Unlock the full video library and a larger monthly download allowance.</p><Link to="/pricing" className="vh-hero-upgrade">Upgrade your plan ↗</Link></>:heroAccount?.tier==="starter"||heroAccount?.tier==="pro"?<><p>Get more monthly downloads with {heroAccount.tier==="starter"?"Creator Pro":"Elite"}.</p>{heroAccount.hasBillingCustomer?<button type="button" className="vh-hero-upgrade" disabled={billingBusy} onClick={manageBilling}>{billingBusy?"Opening billing…":"Manage / upgrade plan ↗"}</button>:<Link to="/subscription" className="vh-hero-upgrade">Manage / upgrade plan ↗</Link>}</>:heroAccount?.tier==="premium"?<><p>You're on the highest VICEHUB membership.</p><Link to="/subscription" className="vh-hero-upgrade">Manage membership ↗</Link></>:<Link to="/subscription" className="vh-hero-upgrade">View membership ↗</Link>}
          </aside>
        </header>
      <section className="member-free-sample">
        <div className="member-free-sample-head"><div><span className="member-section-kicker">VICEHUB / FREE DISCOVERY</span><h2>YOUR 3 FREE <em>VIDEOS.</em></h2><p>Explore this month's free discovery selection. Downloads use your existing membership allowance.</p></div><span className="member-free-sample-count">{heroAccount?.tier==="free"?Math.min(3,Math.max(0,heroAccount.downloadsRemaining)):heroClips.length}<small>{heroAccount?.tier==="free"?"/ 3 LEFT":" FREE CLIPS"}</small></span></div>
        <p className="vh-hero-swipe">Swipe to see all three videos →</p>
        <div className="member-free-sample-grid">{[0,1,2].map(index=>{const video=heroClips[index];return video?<article className="member-free-sample-item" key={video.id}><div className="member-free-sample-image"><img src={videoThumbnail(video)} alt={video.title ? `${video.title} thumbnail` : "GTA VI video thumbnail"} loading="eager" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src="https://www.rockstargames.com/VI/_next/static/media/Jason_Lucia_Rooftop_landscape.0c6p5do~-8~7..jpg?akim=1&imdensity=1&imwidth=1920";}}/></div><div><small>FREE · {video.category} · {(video.language||"en").toUpperCase()}</small><b>{video.title}</b><p>{video.description}</p><button type="button" disabled={!!heroBusy||heroAccount?.downloadsRemaining===0} onClick={()=>downloadHeroClip(video)}>{heroBusy===video.id?"PREPARING…":heroAccount?.downloadsRemaining===0?"MONTHLY LIMIT REACHED":"DOWNLOAD FREE VIDEO ↓"}</button></div></article>:<article className="vh-hero-placeholder" key={"empty-"+index}><span>0{index+1} / FREE VIDEO</span><b>{heroLoading?"Loading…":"Not available yet"}</b></article>})}</div>
        {heroError&&<div className="member-free-sample-empty" role="alert">{heroError} <button type="button" onClick={loadHeroClips}>Retry</button></div>}
        {!heroLoading&&!heroError&&heroClips.length===0&&<div className="member-free-sample-empty" role="status">No free discovery clips available. <button type="button" onClick={loadHeroClips}>Retry</button></div>}
      </section>
      </section>
      <div className="vh-member-ranked lc">
        <style>{`.vh-creator-dashboard .vh-member-ranked{box-sizing:border-box;min-width:0;width:100cqw;max-width:none!important;margin-inline:calc((100% - 100cqw)/2);padding:clamp(22px,3.2vw,48px) clamp(24px,4vw,76px);border-radius:0;background:linear-gradient(105deg,#350054,#1d0030 65%,#23142f);color:#fff;overflow:hidden}.vh-member-ranked .hp-home-top{padding:0!important;margin:0!important;background:none!important;border:0}.vh-member-ranked .lc-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin:0 0 22px}.vh-member-ranked .lc-head h2{color:#fff!important;font:800 clamp(24px,2.55vw,38px)/1.15 system-ui;letter-spacing:-.8px;margin:5px 0}.vh-member-ranked .lc-head .lc-kicker{color:#ffbc24!important;font-size:11px;letter-spacing:.12em;font-weight:850}.vh-member-ranked .lc-head p{color:#ead8ef!important;font-size:13px}.vh-member-ranked .lc-link{display:inline-flex;gap:5px;align-items:center;color:#ffd1b0!important;white-space:nowrap;font-size:12px;font-weight:750}.vh-member-ranked .hp-rank-rail .hp-rail{display:grid;grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:calc((100% - 36px)/2.5);gap:18px;padding:12px 3px 15px;align-items:start;scroll-snap-type:x proximity;overflow-x:auto}.vh-member-ranked .hp-home-top .hp-video-tile{display:grid;position:relative;isolation:isolate;container-type:inline-size;grid-template-columns:minmax(0,34fr) minmax(0,66fr);gap:8px 0;align-items:start;text-align:left;padding:0!important;min-width:0;border:0;background:none;overflow:visible;color:#fff}.vh-member-ranked .hp-home-top .hp-video-tile>.hp-rank{position:relative!important;inset:auto!important;grid-column:1;grid-row:1;align-self:stretch;width:100%!important;height:auto!important;display:flex;align-items:center;justify-content:center;z-index:1;font-family:"Barlow Condensed","Arial Narrow",Impact,sans-serif;font-size:clamp(48px,32cqi,138px)!important;font-weight:900;line-height:1!important;letter-spacing:0!important;-webkit-text-stroke:1.6px #ff84cf!important;color:#350054!important;text-shadow:0 2px 12px #ff2b9038;user-select:none;transform:none!important}.vh-member-ranked .hp-home-top .hp-video-cover{grid-column:2;grid-row:1;width:100%;aspect-ratio:2/3;max-height:310px;border-radius:5px;position:relative;z-index:2;background:#1d0030;box-shadow:0 6px 16px #1d003044}.vh-member-ranked .hp-home-top .hp-video-cover img{object-fit:cover;object-position:center}.vh-member-ranked .hp-home-top .hp-video-cover strong{color:#fff!important;font-size:13px;line-height:1.2;bottom:10px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.vh-member-ranked .hp-home-top .hp-video-tile>small{grid-column:2;grid-row:2;line-height:1.35;font-size:11px;color:#ead8ef;padding:0 2px}.vh-member-ranked .hp-home-top .hp-video-tile:hover .hp-video-cover,.vh-member-ranked .hp-home-top .hp-video-tile:focus-visible .hp-video-cover{box-shadow:0 0 0 2px #ff4cb9,0 8px 22px #1d003088}.vh-member-ranked .hp-rail-arrow{top:40%;background:#1d0030eb;color:#fff!important;border-color:#ff4cb977}.vh-member-ranked .vh-rank-motion-tools{display:flex;justify-content:flex-end;align-items:center;padding:3px 2px}.vh-member-ranked .vh-rank-motion-tools button{display:inline-flex;align-items:center;gap:5px;min-height:34px;padding:6px 10px;color:#ffbc24!important;background:#350054;border:1px solid #c045b688;border-radius:6px;font-size:11px}.vh-member-ranked .hp-home-preview h2{color:#fff!important}.vh-member-ranked .hp-home-preview p{color:#e4d7e5!important}.vh-member-ranked .vh-ranking-state{color:#fff;display:flex;align-items:center;gap:12px;min-height:80px}.vh-member-ranked .vh-ranking-state button{background:#59336a;color:#fff!important;border:1px solid #b57db5;border-radius:6px;padding:8px 12px}@media(max-width:730px){.vh-creator-dashboard .vh-member-ranked{padding:16px 12px}.vh-member-ranked .lc-head{align-items:flex-start;gap:8px;margin-bottom:10px}.vh-member-ranked .lc-head h2{font-size:23px}.vh-member-ranked .lc-head p{font-size:11px}.vh-member-ranked .hp-rank-rail .hp-rail{grid-auto-columns:clamp(172px,54vw,255px);gap:12px;padding-top:7px}.vh-member-ranked .hp-home-top .hp-video-tile>.hp-rank{font-size:clamp(44px,31cqi,90px)!important;-webkit-text-stroke-width:1.5px!important}.vh-member-ranked .hp-home-top .hp-video-cover strong{font-size:11px;left:6px;right:6px}.vh-member-ranked .hp-home-top .hp-video-tile>small{font-size:10px}}@media(prefers-reduced-motion:reduce){.vh-member-ranked .hp-rail{scroll-behavior:auto!important}}.vh-member-ranked .hp-home-top .hp-video-tile{grid-template-columns:minmax(0,38fr) minmax(0,62fr)}.vh-member-ranked .hp-home-top .hp-video-tile>.hp-rank{font-size:clamp(46px,31cqi,145px)!important}.vh-member-ranked .hp-home-top .hp-video-tile>.hp-rank.vh-two-digit{font-size:clamp(32px,21cqi,100px)!important;letter-spacing:-.06em!important}.vh-member-ranked .hp-home-top .hp-video-cover{aspect-ratio:2/3;max-height:none}.vh-member-ranked .hp-rank-rail .hp-rail{grid-auto-columns:clamp(220px,calc((100% - 72px)/4.3),360px);gap:18px}.vh-member-ranked .hp-home-top .hp-video-tile>small{font-size:12px}.vh-member-ranked .hp-home-preview{color:#fff}.vh-member-ranked .hp-home-close{color:#fff!important}.vh-member-ranked .vh-rank-motion-tools button{min-height:44px}.vh-member-ranked .hp-rail-arrow{min-height:48px;width:44px}.vh-member-ranked .vh-ranked-swipe{display:none}@media(min-width:731px) and (max-width:1100px){.vh-creator-dashboard .vh-member-ranked{padding:26px 22px}.vh-member-ranked .hp-rank-rail .hp-rail{grid-auto-columns:clamp(220px,calc((100% - 36px)/2.8),310px);gap:14px}}@media(max-width:730px){.vh-creator-dashboard .vh-member-ranked{padding:20px 14px}.vh-member-ranked .hp-rank-rail .hp-rail{grid-auto-columns:clamp(180px,65vw,270px);gap:12px;scroll-snap-type:x mandatory;overscroll-behavior-inline:contain}.vh-member-ranked .hp-home-top .hp-video-tile>.hp-rank{font-size:clamp(44px,31cqi,100px)!important}.vh-member-ranked .hp-home-top .hp-video-tile>.hp-rank.vh-two-digit{font-size:clamp(30px,21cqi,70px)!important}.vh-member-ranked .lc-head{flex-wrap:wrap}.vh-member-ranked .lc-link{min-height:44px}.vh-member-ranked .vh-ranked-swipe{display:block;font-size:11px;color:#ead8ef!important;margin:0 0 6px}.vh-member-ranked .hp-home-preview{max-height:88dvh;width:calc(100vw - 24px)}.vh-member-ranked .hp-home-close{width:44px;height:44px}}.vh-member-ranked .vh-ranked-preview-button{padding:0;border:0;cursor:pointer;display:grid;place-items:center;color:#fff}.vh-member-ranked .vh-ranked-download-actions{grid-column:1/-1;display:flex;flex-direction:column;gap:5px;min-width:0}.vh-member-ranked .vh-ranked-download{box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:7px;width:100%;min-height:44px;padding:9px 8px;border:1px solid #ffba6c;border-radius:7px;background:linear-gradient(110deg,#ffca73,#ff83c1);color:#211126!important;font-size:12px;font-weight:850;text-align:center;white-space:normal;line-height:1.3}.vh-member-ranked .vh-ranked-download:disabled{background:#47384f;border-color:#78627e;color:#e2d2e6!important;cursor:not-allowed;opacity:1}.vh-member-ranked .vh-ranked-upgrade{background:#350054;color:#ffd0eb!important;border-color:#ff84cf}.vh-member-ranked .vh-ranked-quota-link{color:#ffca9b!important;font-size:11px;text-align:center;min-height:26px}.vh-member-ranked .vh-ranked-download-notice{color:#f6e0f1!important;font-size:11px;line-height:1.35;overflow-wrap:anywhere}.vh-member-ranked .hp-home-preview .vh-ranked-download-actions{grid-column:auto}.vh-member-ranked .hp-home-preview .vh-ranked-download{min-height:46px}@media(max-width:730px){.vh-member-ranked .vh-ranked-download{min-height:46px;font-size:11px}.vh-member-ranked .vh-ranked-download-notice{font-size:10px}}`}</style>
        {rankingLoading||rankingError?<div className="vh-ranking-state" role="status">{rankingLoading?(locale==="fr"?"Chargement du Top 10…":"Loading Top 10…"):(locale==="fr"?"Classement indisponible.":"Ranking unavailable.")}{rankingError&&<button type="button" onClick={()=>setRankingRetry(n=>n+1)}>{locale==="fr"?"Réessayer":"Retry"}</button>}</div>:<MemberTopTen items={rankedClips} fr={locale==="fr"} account={heroAccount} onAccountChange={setHeroAccount}/>}
      </div>
      <section className="vh-member-latest-news" aria-labelledby="vh-member-news-title">
        <header className="vh-member-news-head"><div><small>VICEHUB / NEWSROOM</small><h2 id="vh-member-news-title">{locale==="fr"?"Dernières informations GTA VI":"Latest GTA VI news"}</h2><p>{locale==="fr"?"Les dernières actualités publiées par VICEHUB, avec leurs sources.":"The latest stories from VICEHUB, with their sources."}</p></div><Link to="/news" className="vh-member-news-all">{locale==="fr"?"Toutes les actualités":"All news"} <ArrowRight size={17}/></Link></header>
        {news.length?<div className="vh-member-news-grid">{news.slice(0,4).map((item,index)=><a className="vh-member-news-card" href={item.slug?"/news/"+encodeURIComponent(item.slug):"/news"} key={item.id||index}>
          {item.image_url&&<div className="vh-member-news-art"><NewsIllustration article={item}/></div>}
          <div className="vh-member-news-copy"><div className="vh-member-news-meta"><span>{String(item.confidence||item.source_type||"news").toUpperCase()}</span><time dateTime={item.published_at}>{dateLabel(item.published_at,locale)}</time></div><h3>{item.title}</h3><p>{item.summary}</p><div className="vh-member-news-byline"><small>{item.source_name||"VICEHUB News"}</small><b>{locale==="fr"?"Lire":"Read"} <ArrowRight size={15}/></b></div></div>
        </a>)}</div>:<p className="vh-member-news-empty" role="status">{loading?(locale==="fr"?"Chargement des actualités…":"Loading the latest news…"):(locale==="fr"?"Aucune actualité disponible actuellement.":"No news available at the moment.")}</p>}
      </section>
      <style>{`.vh-creator-dashboard .vh-personal-stats{box-sizing:border-box;width:100cqw;max-width:none!important;margin-inline:calc((100% - 100cqw)/2);margin-block:0!important;min-width:0;padding:clamp(24px,3.2vw,48px) clamp(24px,4vw,76px);background:linear-gradient(120deg,#1d0030,#281638 65%,#350054);color:#fff}.vh-personal-stats .vh-ps-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin-bottom:22px}.vh-ps-head small{color:#ffbc24;font-size:11px;font-weight:850;letter-spacing:.12em}.vh-personal-stats h2{color:#fff!important;font:800 clamp(24px,2.55vw,38px)/1.15 system-ui;margin:5px 0!important}.vh-personal-stats p{color:#e2d6eb!important;font-size:13px;line-height:1.5}.vh-ps-controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap;flex-shrink:0}.vh-ps-controls label{display:flex;align-items:center;gap:7px;color:#e9dced;font-size:12px}.vh-ps-controls select,.vh-ps-controls button{min-height:44px;padding:8px 12px;border:1px solid #a77aa7;border-radius:7px;background:#382244;color:#fff!important;font-size:12px}.vh-ps-controls button{display:flex;align-items:center;gap:6px;cursor:pointer}.vh-ps-controls button:disabled{opacity:.6}.vh-ps-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.vh-ps-card{display:flex;flex-direction:column;gap:9px;min-width:0;padding:clamp(14px,1.7vw,24px);background:#24182f;border:1px solid #ffffff30;border-radius:10px;color:#fff!important;text-decoration:none;transition:border-color .2s}.vh-ps-card:hover{border-color:#ff84cf}.vh-ps-card-top{display:flex;align-items:center;justify-content:space-between;color:#ffb0d5}.vh-ps-card small{font-size:12px;color:#e2d6eb;font-weight:650}.vh-ps-card strong{font:850 clamp(23px,2.8vw,42px)/1.12 system-ui;color:#fff;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.vh-ps-card p{font-size:11px;line-height:1.4;margin-top:auto}.vh-ps-bottom{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:18px;flex-wrap:wrap}.vh-ps-bottom p{font-size:11px;max-width:720px}.vh-ps-bottom a{display:flex;align-items:center;gap:6px;color:#ffca9b!important;font-weight:750;font-size:13px;min-height:44px}.vh-ps-message{margin-bottom:12px!important}@media(max-width:1100px){.vh-creator-dashboard .vh-personal-stats{padding:26px 22px}.vh-ps-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:730px){.vh-creator-dashboard .vh-personal-stats{padding:20px 14px}.vh-personal-stats .vh-ps-head{align-items:flex-start;flex-direction:column;gap:12px}.vh-ps-grid{gap:9px}.vh-ps-card{padding:12px;gap:7px}.vh-ps-card strong{font-size:clamp(19px,5vw,30px)}.vh-ps-card small{font-size:11px}.vh-ps-card p{font-size:10px}.vh-ps-bottom{gap:8px}}@media(max-width:350px){.vh-ps-grid{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){.vh-ps-card{transition:none}}`}</style>
      <MemberPersonalStats account={heroAccount} referral={referral} fr={locale==="fr"} onRefresh={async()=>{const [a,r]=await Promise.allSettled([getCreatorAccount(),getMyAffiliateDashboard()]);if(a.status==="fulfilled")setHeroAccount(a.value);if(r.status==="fulfilled")setReferral(r.value);if(a.status==="rejected"||r.status==="rejected")throw Error("Refresh failed");}}/>
      </div>
      <section className="member-section">
        <header className="member-section-head"><div><span className="member-section-kicker">THE DROP ZONE / JUST RELEASED</span><h2>NEW VIDEOS <em>TO DOWNLOAD.</em></h2><p>Only published, rights-verified videos appear here.</p></div><Link to="/library">VIEW ALL VIDEOS ↗</Link></header>
        {loading && !videos.length ? <div className="member-empty">LOADING THE LATEST DROPS…</div> : newest.length ? <div className="member-video-grid">
          {newest.slice(0,6).map((video,index)=><article className="member-video-card" key={video.id}>
            <Link to="/library" className="member-video-image"><img src={videoThumbnail(video)} alt={video.title ? `${video.title} thumbnail` : "GTA VI video thumbnail"} loading="lazy" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src="https://www.rockstargames.com/VI/_next/static/media/Jason_Lucia_Rooftop_landscape.0c6p5do~-8~7..jpg?akim=1&imdensity=1&imwidth=1920";}}/><i>{String(index+1).padStart(2,"0")}</i><small>{video.category || "GTA VI VIDEO"}</small></Link>
            <div className="member-video-info"><h3>{video.title}</h3><p>{video.creator_name || "VICEHUB"} · {dateLabel(video.published_at,locale)}</p><button type="button" onClick={()=>download(video)} disabled={busyVideo===video.id}>{busyVideo===video.id ? "PREPARING…" : "↓ DOWNLOAD"}</button></div>
          </article>)}
        </div> : <div className="member-empty"><b>NO NEW VIDEO DROPS YET</b><p>When our team publishes a verified video, it will appear here automatically.</p><Link to="/library">OPEN THE VIDEO LIBRARY ↗</Link></div>}
      </section>
      <section className="member-overview">
        <article className="member-plan-card">
          <div className="member-card-top"><span>YOUR MEMBERSHIP</span><b className={account?.subscriptionStatus === "active" ? "member-status active" : "member-status"}>{String(account?.subscriptionStatus || "ACCOUNT").toUpperCase()}</b></div>
          <h2>{planName}</h2>
          <p>{account?.tier === "free" ? "Your free access includes a limited monthly download allowance." : "Your downloads are included with your current membership."}</p>
          <div className="member-download-numbers"><strong>{remaining}<small>LEFT</small></strong><span><b>{used}</b> used of {limit || "—"} this month</span></div>
          <div className="member-progress"><i style={{width: percent + "%"}}/></div>
          <div className="member-plan-actions"><Link to="/subscription">MY SUBSCRIPTION ↗</Link><Link to="/library">DOWNLOAD VIDEOS ↗</Link>{account?.hasBillingCustomer ? <button type="button" onClick={manageBilling} disabled={billingBusy}>{billingBusy ? "OPENING BILLING…" : "MANAGE / CANCEL PLAN ↗"}</button> : <Link to="/#plans">VIEW MEMBERSHIPS ↗</Link>}</div>
        </article>
        <div className="member-shortcuts">
          <Link to="/library"><span>01</span><b>VIDEO LIBRARY</b><small>Browse and download new drops</small><i>↗</i></Link>
          <Link to="/news"><span>02</span><b>GTA VI NEWS</b><small>Fresh updates from Leonida</small><i>↗</i></Link>
          <Link to="/creators"><span>03</span><b>CREATOR PROFILE</b><small>Manage your public profile</small><i>↗</i></Link>
        </div>
      </section>
      <details className="vh-creator-details"><summary>Affiliate programme & payouts</summary>
      <section className="member-referral-card member-affiliate-card">
        <div className="member-referral-head"><div><span className="member-section-kicker">VICEHUB / AFFILIATE REWARDS</span><h2>INVITE CREATORS. <em>EARN CASH.</em></h2><p>Give a new member 5% off their first payment. Earn 20% of that first eligible payment after a 30-day validation period. No commission on renewals.</p></div><span className="member-referral-mark">20%</span></div>
        {referral ? <>
          <div className="member-referral-grid">
            <div className="member-referral-link"><small>YOUR PERSONAL REFERRAL LINK</small><code>{typeof window !== "undefined" ? window.location.origin : "https://gta6-creator-hub-c26cc578.base44.app"}/?ref={referral.code}</code><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(window.location.origin+"/?ref="+referral.code);setReferralNotice("Referral link copied.");}catch{setReferralNotice("Copy failed. Select and copy the link manually.");}}}>COPY LINK ↗</button><p>Affiliate disclosure: you may receive a cash commission if someone subscribes through this link. <Link to="/referral-terms">Programme terms ↗</Link></p></div>
            <div className="member-referral-stat"><small>PAID REFERRALS</small><b>{referral.referralCount}</b></div>
          </div>
          <div className="member-affiliate-balances">{["GBP","EUR","USD"].map(cur=>{const b=referral.balances?.[cur]||{};return <article key={cur}><b>{cur}</b><div><small>Pending validation</small><strong>{new Intl.NumberFormat("en-GB",{style:"currency",currency:cur}).format((b.pendingCents||0)/100)}</strong></div><div><small>Available to withdraw</small><strong>{new Intl.NumberFormat("en-GB",{style:"currency",currency:cur}).format((b.availableCents||0)/100)}</strong></div><div><small>Reserved for payout</small><strong>{new Intl.NumberFormat("en-GB",{style:"currency",currency:cur}).format((b.reservedCents||0)/100)}</strong></div><div><small>Paid out</small><strong>{new Intl.NumberFormat("en-GB",{style:"currency",currency:cur}).format((b.paidCents||0)/100)}</strong></div><div><small>Reversed commissions</small><strong>{new Intl.NumberFormat("en-GB",{style:"currency",currency:cur}).format((b.reversedCents||0)/100)}</strong></div><div><small>Recovery due</small><strong>{new Intl.NumberFormat("en-GB",{style:"currency",currency:cur}).format((b.recoveryDueCents||0)/100)}</strong></div></article>})}</div>
          <div className="member-affiliate-payout">
            <div><span className="member-section-kicker">CASH PAYOUTS / STRIPE CONNECT</span><h3>YOUR PAYOUT ACCOUNT</h3><p>{referral.connect?.payoutsEnabled ? "Your Stripe payout account is enabled." : "Connect a bank account securely through Stripe. VICEHUB does not store your bank details."}</p><small>Connection status: {String(referral.connect?.status||"not_started").replaceAll("_"," ")}{referral.connect?.defaultCurrency ? " · Settlement currency: "+referral.connect.defaultCurrency : ""}</small></div>
            <div className="member-affiliate-controls">
              {!referral.connect?.payoutsEnabled && <><label>Country of your bank account<select value={payoutCountry} onChange={e=>setPayoutCountry(e.target.value)}><option value="GB">United Kingdom</option><option value="FR">France</option><option value="IE">Ireland</option><option value="DE">Germany</option><option value="ES">Spain</option><option value="IT">Italy</option><option value="NL">Netherlands</option><option value="BE">Belgium</option><option value="LU">Luxembourg</option><option value="US">United States</option><option value="CA">Canada</option></select></label><button type="button" disabled={referralBusy} onClick={async()=>{setReferralBusy(true);setReferralNotice("");try{const x=await startAffiliatePayoutOnboarding({data:{country:payoutCountry}});window.location.assign(x.url);}catch(e){setReferralNotice(e?.message||"Stripe onboarding could not be started.");setReferralBusy(false);}}}>{referralBusy?"OPENING STRIPE…":"CONNECT PAYOUT ACCOUNT ↗"}</button></>}
              <label>Payout currency<select value={payoutCurrency} onChange={e=>setPayoutCurrency(e.target.value)}><option value="GBP">GBP</option><option value="EUR">EUR</option><option value="USD">USD</option></select></label>
              <button type="button" disabled={referralBusy||!referral.connect?.payoutsEnabled||(referral.balances?.[payoutCurrency]?.availableCents||0)<(referral.minimumPayoutCents?.[payoutCurrency]||2500)} onClick={async()=>{setReferralBusy(true);setReferralNotice("");try{await requestAffiliatePayout({data:{currency:payoutCurrency}});setReferral(await getMyAffiliateDashboard());setReferralNotice("Payout request submitted. It is now awaiting VICEHUB review.");}catch(e){setReferralNotice(e?.message||"Payout request could not be submitted.");}finally{setReferralBusy(false);}}}>REQUEST PAYOUT — {payoutCurrency}</button>
              <small>Minimum payout: {new Intl.NumberFormat("en-GB",{style:"currency",currency:payoutCurrency}).format((referral.minimumPayoutCents?.[payoutCurrency]||2500)/100)}. Requests must use the connected account settlement currency and are reviewed by VICEHUB.</small>
            </div>
          </div>
          <div className="member-affiliate-history"><h3>PAYOUT HISTORY</h3>{(referral.requests||[]).length ? referral.requests.map(p=><article key={p.id}><span>{new Date(p.created_date).toLocaleDateString("en-GB")}</span><b>{new Intl.NumberFormat("en-GB",{style:"currency",currency:p.currency}).format(p.amount_cents/100)}</b><small>{p.status.replaceAll("_"," ")}</small></article>) : <p>No payout requests yet.</p>}</div>
        </> : <p className="member-referral-loading">Preparing your affiliate account…</p>}
        {referralNotice && <p className="member-referral-notice" role="status">{referralNotice}</p>}
        <p className="member-affiliate-legal-note">Commissions are calculated on the first eligible subscription payment excluding separately stated tax, held for 30 days and paid only after approval. Stripe identity checks and payout timing apply. Tax reporting remains your responsibility.</p>
      </section>
      </details>
      <details className="vh-creator-details"><summary>Notifications & messages</summary>
      <section className="member-notification-hq">
        <div className="member-notification-heading"><div><span className="member-section-kicker">VICEHUB / LIVE DISPATCH</span><h2>MISSION <em>UPDATES.</em></h2><p>Your account activity, messages and important alerts.</p></div><span className="member-alert-count">{notifications.filter(n => !n.read_at).length} NEW</span></div>
        <div className="member-notification-layout"><div className="member-notification-list">{notifications.length ? notifications.map(item => <button type="button" className={"member-notification-item" + (!item.read_at ? " unread" : "")} key={item.id} onClick={() => openNotification(item)}><span className="member-notification-glyph" aria-hidden="true"><svg viewBox="0 0 48 32" focusable="false"><rect x="1.5" y="1.5" width="45" height="29" rx="4" fill="#173d32" stroke="#9ee7bd" strokeWidth="2"/><rect x="5" y="5" width="38" height="21" rx="2" fill="none" stroke="#9ee7bd" strokeWidth="1"/><circle cx="24" cy="16" r="8" fill="none" stroke="#9ee7bd" strokeWidth="1.5"/><text x="24" y="20" textAnchor="middle" fontSize="12" fontWeight="900" fill="#d8ffe6">$</text></svg></span><span className="member-notification-copy"><b>{item.title}</b><small>{item.body}</small><time>{dateLabel(item.created_date, locale)}</time></span><i>↗</i></button>) : <div className="member-notification-empty">NO NEW DISPATCHES. IMPORTANT ACCOUNT UPDATES WILL APPEAR HERE.</div>}</div><Link to="/messages" className="member-message-shortcut"><span className="member-message-glyph">✉</span><b>PRIVATE MESSAGES</b><small>Open your creator inbox</small><i>OPEN INBOX ↗</i></Link></div>
      </section>
      </details>
      <footer className="member-footer"><span>VICEHUB / MEMBER HQ</span><span>INDEPENDENT FAN PLATFORM · NOT AFFILIATED WITH ROCKSTAR GAMES</span><button type="button" onClick={logout}>SIGN OUT ↗</button></footer>
    </div>
  </ViceClubShell>;
}
