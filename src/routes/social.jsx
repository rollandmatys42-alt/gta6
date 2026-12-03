import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import SiteFrame from "@/components/SiteFrame";
import { useAuth } from "@/lib/AuthContext";
import {
  getSocialStudio, beginSocialConnect, finishSocialConnect, disconnectSocialEngineAccount,
  publishToSocial, cancelSocialPost, retrySocialPost, suggestSocialText,
  getSocialPlanSettings, saveSocialPlanSettings,
} from "@/lib/social-engine-fns";
import "@/styles/vicehub-2026-redesign.css";
import "@/styles/social-studio.css";

export const Route = createFileRoute("/social")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Creator Social Studio — VICEHUB" },
    { name: "description", content: "Publish your GTA VI videos to TikTok, Instagram Reels and YouTube Shorts, immediately or on a schedule." },
  ] }),
  component: SocialStudioPage,
});

const NETWORKS = {
  tiktok: { label: "TikTok", color: "#25f4ee", logo: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3c.3 2.4 1.7 4 4 4.2v3.1c-1.5 0-2.9-.5-4-1.2v6.4a6 6 0 1 1-6-6c.3 0 .6 0 .9.1v3.2a2.9 2.9 0 1 0 2 2.7V3h3.1z" /></svg> },
  instagram: { label: "Instagram Reels", color: "#ff5fa2", logo: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.2" cy="6.8" r="1.3" fill="currentColor" /></svg> },
  youtube: { label: "YouTube Shorts", color: "#ff4b4b", logo: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3z" /></svg> },
};
const TABS = [["overview", "Overview"], ["accounts", "Accounts"], ["publish", "Publish"], ["calendar", "Calendar"], ["history", "History"]];
const STATUS_LABEL = { scheduled: "Scheduled", queued: "Queued", publishing: "Publishing", published: "Published", failed: "Failed", cancelled: "Cancelled", pending_approval: "Awaiting approval" };

const Logo = ({ platform, size = 22 }) => <span className={"ss-logo ss-" + platform} style={{ width: size, height: size }} title={NETWORKS[platform]?.label}>{NETWORKS[platform]?.logo}</span>;
const fmt = d => d ? new Date(d).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—";
const localInput = d => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16); };
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

function SocialStudioPage() {
  const { isAuthenticated, navigateToLogin, user } = useAuth();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const handled = useRef(false);
  const [prefill, setPrefill] = useState(null);
  useEffect(() => { if (typeof window === "undefined") return; const v = new URLSearchParams(window.location.search).get("video"); if (v) { setPrefill({ videoId: v }); setTab("publish"); } }, []);

  const refresh = useCallback(async () => {
    try { setData(await getSocialStudio()); setError(""); }
    catch (e) { setError(e?.message || "The Social Studio could not be loaded."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (isAuthenticated) refresh(); else setLoading(false); }, [isAuthenticated, refresh]);
  useEffect(() => { if (!isAuthenticated) return undefined; const t = setInterval(refresh, 30000); return () => clearInterval(t); }, [isAuthenticated, refresh]);

  // return from the official network sign-in
  useEffect(() => {
    if (!isAuthenticated || handled.current || typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    if (!p.get("connected")) return;
    handled.current = true;
    window.history.replaceState({}, "", "/social");
    setTab("accounts"); setBusy("sync");
    finishSocialConnect().then(async r => {
      const added = r?.added?.length || 0, skipped = r?.skipped || [];
      setNotice(added ? added + " account(s) connected." : "No new account was detected. If you completed the sign-in, try again in a moment.");
      if (skipped.length) setError("An account was not linked: " + skipped.map(s => s.reason === "ACCOUNT_LIMIT" ? "your plan's account limit is reached" : s.reason === "TRIAL_PLATFORM_LOCKED" ? "your free trial is tied to the first network you used" : s.reason).join(", ") + ".");
      await refresh();
    }).catch(e => setError(e?.message || "Connection could not be completed.")).finally(() => setBusy(""));
  }, [isAuthenticated, refresh]);

  const q = data?.quota;
  const isTrial = q?.kind === "trial";
  const goPublish = video => { setPrefill(video ? { videoId: video.id, title: video.title, description: video.description } : null); setTab("publish"); };

  return (
    <SiteFrame eyebrow="VICEHUB / SOCIAL STUDIO" workspace={isAuthenticated} activeKey="social">
      <main className="ss-shell">
        <header className="ss-hero">
          <div>
            <span className="ss-kicker">CREATOR SOCIAL STUDIO</span>
            <h1>PUBLISH YOUR GTA VI VIDEOS.<br /><em>EVERYWHERE.</em></h1>
            <p>Connect TikTok, Instagram Reels or YouTube Shorts, then publish now or schedule — straight from VICEHUB. Every account is authorised on the network’s own sign-in; VICEHUB never sees your password.</p>
          </div>
          <div className="ss-hero-logos">{Object.keys(NETWORKS).map(k => <Logo key={k} platform={k} size={40} />)}</div>
        </header>

        {!isAuthenticated ? (
          <section className="ss-card ss-center"><h2>Sign in to open your Social Studio</h2><button className="ss-btn" onClick={navigateToLogin}>SIGN IN ↗</button></section>
        ) : (
          <>
            <nav className="ss-tabs" role="tablist" hidden={!!data?.comingSoon}>{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}{user?.role === "admin" && <button role="tab" aria-selected={tab === "admin"} className={tab === "admin" ? "on" : ""} onClick={() => setTab("admin")}>Plans (admin)</button>}</nav>
            {error && <div className="ss-alert" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss">×</button></div>}
            {notice && <div className="ss-notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
            {data?.simulated && <div className="ss-sim" role="note"><b>TEST MODE.</b> The publishing connector is a simulator: nothing is sent to TikTok, Instagram or YouTube and no real post exists.</div>}
            {loading ? <div className="ss-card ss-center">Loading…</div> : data?.comingSoon ? (
              <section className="ss-card ss-center ss-soon"><span className="ss-kicker">COMING SOON</span><h2>Automatic publishing is on its way</h2>
                <p>Soon you will connect your TikTok, Instagram and YouTube accounts and publish any VICEHUB video automatically, at the date and time you choose. Try it free with your three free GTA videos — one account, three publications, no payment.</p>
                <button className="ss-btn" disabled aria-disabled="true">AVAILABLE SOON</button></section>
            ) : data && !data.configured ? (
              <section className="ss-card ss-center"><h2>Social publishing is being set up</h2><p>The publishing engine is not connected yet. This page will activate as soon as the administrator finishes the setup.</p></section>
            ) : data && (<>
              {tab === "overview" && <Overview data={data} isTrial={isTrial} q={q} go={setTab} />}
              {tab === "accounts" && <Accounts data={data} q={q} busy={busy} setBusy={setBusy} setError={setError} setNotice={setNotice} refresh={refresh} />}
              {tab === "publish" && <Publish data={data} q={q} prefill={prefill} setError={setError} setNotice={setNotice} refresh={refresh} goTab={setTab} />}
              {tab === "calendar" && <Calendar data={data} goPublish={goPublish} />}
              {tab === "history" && <History data={data} setError={setError} setNotice={setNotice} refresh={refresh} />}
              {tab === "admin" && user?.role === "admin" && <AdminPlans setError={setError} setNotice={setNotice} />}
            </>)}
          </>
        )}
      </main>
    </SiteFrame>
  );
}

function QuotaBar({ q }) {
  if (!q) return null;
  const used = q.used ?? 0, total = q.max_posts ?? 0, pct = total ? Math.min(100, Math.round((used / total) * 100)) : 100;
  return (<div className="ss-quota"><div className="ss-quota-top"><b>{used} / {total}</b><span>{q.kind === "trial" ? "free publications used" : "publications used " + (q.period === "monthly" ? "this month" : "")}</span></div><div className="ss-bar"><i style={{ width: pct + "%" }} /></div></div>);
}

function Overview({ data, isTrial, q, go }) {
  const by = data.stats?.by_status || {};
  const exhausted = isTrial && q && q.used >= q.max_posts;
  return (<>
    {isTrial && (
      <section className="ss-card ss-trial">
        <div><span className="ss-kicker">FREE TRIAL</span><h2>Try Social Studio for Free</h2>
          <p>Connect one social account and publish your three free GTA videos directly to TikTok, Instagram Reels or YouTube Shorts.</p>
          <ul className="ss-points"><li>1 social account</li><li>3 publications in total, 1 per free video</li><li>Immediate or scheduled — no payment, no renewal</li></ul></div>
        <div><QuotaBar q={q} />{exhausted ? <><p className="ss-muted">Your free trial is complete.</p><Link className="ss-btn" to="/pricing">UPGRADE ↗</Link></> : <button className="ss-btn" onClick={() => go(data.accounts.length ? "publish" : "accounts")}>{data.accounts.length ? "PUBLISH A FREE VIDEO ↗" : "CONNECT AN ACCOUNT ↗"}</button>}</div>
      </section>)}
    {!isTrial && <section className="ss-card"><QuotaBar q={q} /></section>}
    <section className="ss-grid4">
      {[["Scheduled", (by.scheduled || 0) + (by.queued || 0)], ["Published", by.published || 0], ["Failed", by.failed || 0], ["Accounts", data.accounts.length + " / " + (q?.max_accounts ?? 1)]].map(([l, n]) => <div className="ss-stat" key={l}><b>{n}</b><span>{l}</span></div>)}
    </section>
    {data.stats?.network?.length > 0 && <section className="ss-card"><h3>Network statistics</h3><div className="ss-list">{data.stats.network.map(s => <div key={s.post_id} className="ss-row"><Logo platform={s.platform} /><span>{Object.entries(s).filter(([k]) => !["post_id", "platform"].includes(k)).map(([k, v]) => k + ": " + v).join(" · ")}</span></div>)}</div></section>}
    {!q?.allow_stats && !isTrial && <p className="ss-muted">Statistics are not included in your plan.</p>}
  </>);
}

function Accounts({ data, q, busy, setBusy, setError, setNotice, refresh }) {
  const linked = pf => data.accounts.filter(a => a.platform === pf);
  const lockedTo = q?.kind === "trial" ? q.trial_platform : null;
  const full = data.accounts.length >= (q?.max_accounts ?? 1);
  const connect = async platform => {
    setBusy(platform); setError("");
    try { const r = await beginSocialConnect({ data: { platform } }); window.location.assign(r.authorizationUrl); }
    catch (e) { setError(e?.message || "The connection could not be started."); setBusy(""); }
  };
  const disconnect = async a => {
    if (!window.confirm("Disconnect " + a.display_name + "? Scheduled posts on this account will be cancelled.")) return;
    setBusy(a.id);
    try { await disconnectSocialEngineAccount({ data: { accountId: a.id } }); setNotice("Account disconnected."); await refresh(); }
    catch (e) { setError(e?.message || "This account could not be disconnected."); } finally { setBusy(""); }
  };
  return (<section className="ss-grid3">
    {Object.entries(NETWORKS).map(([k, n]) => {
      const accts = linked(k), blocked = (lockedTo && lockedTo !== k) || (full && !accts.length);
      return (<article className="ss-card ss-net" key={k} style={{ "--net": n.color }}>
        <Logo platform={k} size={44} /><h3>{n.label}</h3>
        {accts.length ? accts.map(a => <div className="ss-acct" key={a.id}><span><b>{a.display_name}</b><small className={a.status === "connected" ? "ok" : "bad"}>{a.status === "connected" ? "Connected" : "Reconnect needed"}</small>{a.last_error && <small className="bad">{a.last_error}</small>}</span><button className="ss-link" disabled={!!busy} onClick={() => disconnect(a)}>Disconnect</button></div>) : <p className="ss-muted">No account connected.</p>}
        <button className="ss-btn" disabled={!!busy || blocked} onClick={() => connect(k)}>{busy === k ? "OPENING…" : accts.length ? "RECONNECT / ADD ↗" : "CONNECT ↗"}</button>
        {blocked && <small className="ss-muted">{lockedTo && lockedTo !== k ? "Your free trial is tied to " + NETWORKS[lockedTo]?.label + "." : "Your plan’s account limit is reached."}</small>}
      </article>);
    })}
    {busy === "sync" && <p className="ss-muted">Finishing your connection…</p>}
  </section>);
}

function Preview({ video, title, hashtags, platform }) {
  return (<div className="ss-phone" aria-label="9:16 preview">
    <div className="ss-screen">{video?.thumbnail_url ? <img src={video.thumbnail_url} alt="" /> : <div className="ss-ph" />}
      <div className="ss-over"><span className="ss-chip">{NETWORKS[platform]?.label || "Preview"}</span><b>{title || "Your title"}</b><small>{hashtags.map(h => "#" + h).join(" ")}</small></div></div>
  </div>);
}

function Publish({ data, q, prefill, setError, setNotice, refresh, goTab }) {
  const connected = data.accounts.filter(a => a.status === "connected");
  const [videoId, setVideoId] = useState(prefill?.videoId || data.videos[0]?.id || "");
  const [picked, setPicked] = useState(connected[0] ? [connected[0].id] : []);
  const [title, setTitle] = useState(prefill?.title || "");
  const [desc, setDesc] = useState(prefill?.description || "");
  const [tags, setTags] = useState("GTA6, GTAVI");
  const [mode, setMode] = useState("now");
  const [when, setWhen] = useState(localInput(new Date(Date.now() + 3600000)));
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const idem = useRef(newKey());
  const video = data.videos.find(v => v.id === videoId);
  const tagList = useMemo(() => tags.split(/[ ,#]+/).map(t => t.trim()).filter(Boolean).slice(0, 15), [tags]);
  const first = data.accounts.find(a => a.id === picked[0]);
  const canSchedule = q?.allow_schedule !== false;
  const max = q?.max_concurrent ?? 1;
  const togglePick = id => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : p.length >= max ? p : [...p, id]);

  const suggest = async () => {
    setAiBusy(true);
    try {
      const r = await suggestSocialText({ data: { topic: (title || video?.title || "GTA VI video") + " " + (desc || ""), language: "en" } });
      const s = r?.suggestions?.[first?.platform] || r?.[first?.platform] || r?.suggestions?.tiktok || r;
      if (s?.title) setTitle(String(s.title).slice(0, 150));
      if (s?.description) setDesc(String(s.description));
      if (s?.hashtags?.length) setTags(s.hashtags.join(", "));
    } catch (e) { setError(e?.message || "Suggestions are unavailable."); } finally { setAiBusy(false); }
  };

  const submit = async e => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await publishToSocial({ data: { accountIds: picked, videoId, title, description: desc, hashtags: tagList, scheduledAt: mode === "later" ? new Date(when).toISOString() : null, idempotencyKey: idem.current } });
      setNotice(mode === "later" ? "Scheduled. A scheduled post reserves one of your publications." : "Sent to the publishing queue. Its real status appears in History.");
      idem.current = newKey(); await refresh(); goTab(mode === "later" ? "calendar" : "history"); return r;
    } catch (err) { setError(err?.message || "Publication refused."); } finally { setBusy(false); }
  };

  if (!connected.length) return <section className="ss-card ss-center"><h2>Connect an account first</h2><button className="ss-btn" onClick={() => goTab("accounts")}>GO TO ACCOUNTS ↗</button></section>;
  if (!data.videos.length) return <section className="ss-card ss-center"><h2>No video available yet</h2><p>{q?.kind === "trial" ? "Your three free videos are not ready yet." : "Download a video from the library to publish it here."}</p><Link className="ss-btn" to="/library">OPEN LIBRARY ↗</Link></section>;

  return (<form className="ss-publish" onSubmit={submit}>
    <div className="ss-card">
      <label>Video<select value={videoId} onChange={e => setVideoId(e.target.value)}>{data.videos.map(v => <option key={v.id} value={v.id}>{v.title}</option>)}</select></label>
      <fieldset><legend>Account{max > 1 ? "s (up to " + max + ")" : ""}</legend>{connected.map(a => <label className="ss-check" key={a.id}><input type="checkbox" checked={picked.includes(a.id)} onChange={() => togglePick(a.id)} /><Logo platform={a.platform} size={18} /> {a.display_name}</label>)}</fieldset>
      <label>Title<input required maxLength={150} value={title} onChange={e => setTitle(e.target.value)} placeholder="A hook that stops the scroll" /></label>
      <label>Description<textarea rows={4} maxLength={2200} value={desc} onChange={e => setDesc(e.target.value)} /></label>
      <label>Hashtags<input value={tags} onChange={e => setTags(e.target.value)} placeholder="GTA6, ViceCity" /></label>
      <button type="button" className="ss-ghost" disabled={aiBusy} onClick={suggest}>{aiBusy ? "THINKING…" : "✦ SUGGEST TITLE & HASHTAGS"}</button>
      <div className="ss-when"><label className="ss-check"><input type="radio" checked={mode === "now"} onChange={() => setMode("now")} /> Publish now</label>
        <label className={"ss-check" + (canSchedule ? "" : " off")}><input type="radio" disabled={!canSchedule} checked={mode === "later"} onChange={() => setMode("later")} /> Schedule</label>
        {mode === "later" && <input type="datetime-local" required min={localInput(new Date(Date.now() + 120000))} value={when} onChange={e => setWhen(e.target.value)} />}</div>
      {q?.kind === "trial" && <p className="ss-muted">Free trial: a scheduled post reserves one of your 3 publications; a failed post does not use any.</p>}
      <button className="ss-btn" disabled={busy || !picked.length || !title}>{busy ? "SENDING…" : mode === "later" ? "SCHEDULE ↗" : "PUBLISH NOW ↗"}</button>
    </div>
    <Preview video={video} title={title} hashtags={tagList} platform={first?.platform} />
  </form>);
}

function Calendar({ data, goPublish }) {
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; });
  const days = useMemo(() => {
    const first = new Date(month), start = (first.getDay() + 6) % 7, n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil((start + n) / 7) * 7 }, (_, i) => { const day = i - start + 1; return day >= 1 && day <= n ? new Date(first.getFullYear(), first.getMonth(), day) : null; });
  }, [month]);
  const on = d => data.posts.filter(p => { const t = new Date(p.scheduled_at || p.published_at || p.created_at); return t.toDateString() === d.toDateString() && p.status !== "cancelled"; });
  const shift = n => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1));
  return (<section className="ss-card"><div className="ss-cal-head"><button className="ss-ghost" onClick={() => shift(-1)} aria-label="Previous month">‹</button><h3>{month.toLocaleString([], { month: "long", year: "numeric" })}</h3><button className="ss-ghost" onClick={() => shift(1)} aria-label="Next month">›</button></div>
    <div className="ss-cal">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => <b key={d} className="ss-dow">{d}</b>)}
      {days.map((d, i) => <div key={i} className={"ss-day" + (d ? "" : " void")}>{d && <><span>{d.getDate()}</span>{on(d).slice(0, 3).map(p => <em key={p.id} className={"s-" + p.status} title={p.title + " — " + (STATUS_LABEL[p.status] || p.status)}><Logo platform={p.platform} size={12} />{new Date(p.scheduled_at || p.published_at || p.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</em>)}{on(d).length > 3 && <small>+{on(d).length - 3}</small>}</>}</div>)}</div>
    <button className="ss-btn" onClick={() => goPublish(null)}>＋ NEW PUBLICATION</button></section>);
}

function History({ data, setError, setNotice, refresh }) {
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState("");
  const rows = data.posts.filter(p => filter === "all" || (filter === "upcoming" ? ["scheduled", "queued", "publishing", "pending_approval"].includes(p.status) : p.status === filter));
  const act = async (fn, p, msg) => { setBusy(p.id); try { await fn({ data: { postId: p.id } }); setNotice(msg); await refresh(); } catch (e) { setError(e?.message || "Action failed."); } finally { setBusy(""); } };
  return (<section className="ss-card"><div className="ss-filters">{[["all", "All"], ["upcoming", "Upcoming"], ["published", "Published"], ["failed", "Failed"]].map(([k, l]) => <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{l}</button>)}</div>
    {!rows.length ? <p className="ss-muted">Nothing here yet.</p> : <div className="ss-list">{rows.map(p => (
      <article className={"ss-row s-" + p.status} key={p.id}><Logo platform={p.platform} /><div className="ss-grow"><b>{p.title}</b><small>{p.videoTitle ? p.videoTitle + " · " : ""}{p.scheduled_at && p.status === "scheduled" ? "Scheduled " + fmt(p.scheduled_at) : p.published_at ? "Published " + fmt(p.published_at) : "Created " + fmt(p.created_at)}</small>
        {p.status === "failed" && p.last_error && <small className="bad">{p.last_error} · this attempt did not use a publication</small>}
        {p.simulated && <small className="warn">Simulated — not a real post</small>}
        {p.status === "published" && !p.simulated && p.external_url && <a href={p.external_url} target="_blank" rel="noreferrer noopener">View post ↗</a>}</div>
        <span className={"ss-status s-" + p.status}>{STATUS_LABEL[p.status] || p.status}</span>
        {["scheduled", "queued"].includes(p.status) && <button className="ss-link" disabled={busy === p.id} onClick={() => act(cancelSocialPost, p, "Cancelled — the reserved publication was released.")}>Cancel</button>}
        {p.status === "failed" && <button className="ss-link" disabled={busy === p.id} onClick={() => act(retrySocialPost, p, "Queued again.")}>Retry</button>}
      </article>))}</div>}</section>);
}

function AdminPlans({ setError, setNotice }) {
  const [plans, setPlans] = useState(null);
  useEffect(() => { getSocialPlanSettings().then(setPlans).catch(e => setError(e?.message || "Could not load plans.")); }, [setError]);
  const edit = (id, k, v) => setPlans(ps => ps.map(p => p.id === id ? { ...p, [k]: v } : p));
  const save = async p => {
    try {
      await saveSocialPlanSettings({ data: { planId: p.id, social_enabled: !!p.social_enabled, social_max_accounts: Number(p.social_max_accounts) || 1, social_monthly_posts: Number(p.social_monthly_posts) || 0, social_max_simultaneous: Number(p.social_max_simultaneous) || 1, social_allow_scheduling: p.social_allow_scheduling !== false, social_allow_bulk: !!p.social_allow_bulk, social_allow_stats: !!p.social_allow_stats, social_allow_automation: !!p.social_allow_automation } });
      setNotice("Saved " + p.display_name + ". Prices and Stripe settings were not touched.");
    } catch (e) { setError(e?.message || "Save failed."); }
  };
  if (!plans) return <div className="ss-card ss-center">Loading…</div>;
  return (<section className="ss-grid3">{plans.map(p => (<article className="ss-card" key={p.id}><h3>{p.display_name} <small>{p.currency} · {p.status}</small></h3>
    <label className="ss-check"><input type="checkbox" checked={!!p.social_enabled} onChange={e => edit(p.id, "social_enabled", e.target.checked)} /> Social Studio included</label>
    {[["social_max_accounts", "Social accounts (1–50)"], ["social_monthly_posts", "Publications / month (0–3000)"], ["social_max_simultaneous", "Simultaneous networks (1–3)"]].map(([k, l]) => <label key={k}>{l}<input type="number" min="0" value={p[k] ?? ""} onChange={e => edit(p.id, k, e.target.value)} /></label>)}
    {[["social_allow_scheduling", "Scheduling"], ["social_allow_bulk", "Bulk scheduling"], ["social_allow_stats", "Statistics"], ["social_allow_automation", "Advanced automation"]].map(([k, l]) => <label className="ss-check" key={k}><input type="checkbox" checked={k === "social_allow_scheduling" ? p[k] !== false : !!p[k]} onChange={e => edit(p.id, k, e.target.checked)} /> {l}</label>)}
    <button className="ss-btn" onClick={() => save(p)}>SAVE</button></article>))}
    <p className="ss-muted">No unlimited quotas: values are capped server-side. Plan prices are never modified here.</p></section>);
}
