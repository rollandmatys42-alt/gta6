// VICEHUB Creator Social Studio — server layer.
// All publishing goes through the self-hosted VICEHUB Social Engine (external service).
// No Base44 AI / integration credits are used. Engine URL and tenant key live in server secrets only.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { secrets } from "base44:runtime";
import { requireUser } from "@/lib/auth-middleware";
import { signMediaToken } from "@/lib/social-media-token";

const PLATFORMS = ["tiktok", "instagram", "youtube"];
const FREE_SAMPLE_SETTING_KEY = "free_sample_pack_v1";
const MAX_SCHEDULE_DAYS = 60;
const MEDIA_ORIGIN_FALLBACK = "https://gta6-creators.base44.app";

const fail = (message, status = 400, code = "SOCIAL_ERROR") => Object.assign(new Error(message), { status, code });
// Feature gate: the Social Studio stays "coming soon" for members until SOCIAL_STUDIO_LIVE=true (server secret).
// Administrators can always use it to test.
const isLive = () => secrets.get("SOCIAL_STUDIO_LIVE") === "true";
const requireLive = context => { if (!isLive() && context.user?.role !== "admin") throw fail("Social Studio is coming soon.", 403, "SOCIAL_COMING_SOON"); };
const requireAdmin = context => { if (context.user?.role !== "admin") throw fail("Administrator access required.", 403, "ADMIN_REQUIRED"); };

// ---------- engine client ----------
function engineConfig() {
  const url = (secrets.get("SOCIAL_ENGINE_URL") || "").replace(/\/+$/, "");
  const key = secrets.get("SOCIAL_ENGINE_KEY") || "";
  if (!url || !key) throw fail("Social publishing is not configured yet. The administrator must connect the VICEHUB Social Engine.", 503, "SOCIAL_ENGINE_NOT_CONFIGURED");
  return { url, key };
}

async function engine(userId, method, path, body) {
  const { url, key } = engineConfig();
  let res;
  try {
    res = await fetch(url + path, {
      method,
      headers: { "X-Engine-Key": key, "X-Engine-User": String(userId), "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    throw fail("The publishing engine is temporarily unreachable. Nothing was published; please retry shortly.", 503, "SOCIAL_ENGINE_UNREACHABLE");
  }
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  if (!res.ok) {
    const message = (json && (json.message || (typeof json.detail === "string" ? json.detail : ""))) || "The publishing engine refused the request.";
    throw fail(message, res.status === 401 ? 503 : res.status, (json && json.error) || "SOCIAL_ENGINE_ERROR");
  }
  return json;
}

// ---------- signed media URLs (fetched by the engine at publish time, possibly days later) ----------
async function buildMediaUrl({ videoId, userId, clean, notAfter }) {
  const origin = (secrets.get("SOCIAL_MEDIA_ORIGIN") || MEDIA_ORIGIN_FALLBACK).replace(/\/+$/, "");
  const exp = Math.floor(notAfter / 1000) + 2 * 86400;
  const sig = await signMediaToken({ videoId, userId, clean, exp });
  return origin + "/api/social/media/" + encodeURIComponent(videoId) + "?u=" + encodeURIComponent(userId) + "&c=" + (clean ? 1 : 0) + "&e=" + exp + "&s=" + sig;
}

// ---------- plan / entitlement ----------
async function lockedPackIds(entities) {
  const rows = await entities.SiteSetting.filter({ setting_key: FREE_SAMPLE_SETTING_KEY }, "-updated_date", 1, 0);
  if (!rows.length) return [];
  try {
    const parsed = JSON.parse(rows[0].setting_value || "{}");
    const ids = Array.isArray(parsed.videoIds) ? parsed.videoIds : [];
    return ids.length === 3 && new Set(ids).size === 3 ? ids : [];
  } catch { return []; }
}

async function resolvePlan(entities, user) {
  const subs = await entities.UserSubscription.filter({ user_id: user.id }, "-created_date", 1, 0);
  const sub = subs[0];
  const live = sub && (sub.status === "active" || (sub.status === "past_due" && sub.grace_period_ends_at && new Date(sub.grace_period_ends_at) > new Date()));
  if (!live) return { tier: "free", plan: null };
  const plans = await entities.SubscriptionPlan.filter({ tier_code: sub.tier_code, currency: sub.currency || "GBP", status: "active" }, "-created_date", 1, 0);
  return { tier: sub.tier_code, plan: plans[0] || null };
}

const clampInt = (v, lo, hi, d) => { const n = Number(v); return Number.isInteger(n) ? Math.min(hi, Math.max(lo, n)) : d; };

// Pushes the user's current entitlement to the engine (idempotent). Trial stays immutable engine-side.
async function syncEntitlement(entities, user) {
  const { tier, plan } = await resolvePlan(entities, user);
  const packIds = await lockedPackIds(entities);
  const paid = plan && plan.social_enabled === true;
  const body = paid ? {
    kind: "paid", plan: String(tier).slice(0, 60),
    max_accounts: clampInt(plan.social_max_accounts, 1, 50, 1),
    max_posts: clampInt(plan.social_monthly_posts, 0, 3000, 0),
    period: "monthly",
    max_concurrent: clampInt(plan.social_max_simultaneous, 1, 3, 1),
    allow_schedule: plan.social_allow_scheduling !== false,
    allow_bulk: plan.social_allow_bulk === true,
    allow_stats: plan.social_allow_stats === true,
    allow_automation: plan.social_allow_automation === true,
    trial_video_ids: packIds,
  } : { kind: "trial", plan: "free", trial_video_ids: packIds };
  const summary = await engine(user.id, "PUT", "/v1/entitlement", body);
  return { summary, paid: !!paid, tier, plan, packIds };
}

async function eligibleVideos(entities, user, state) {
  let ids;
  if (state.summary?.kind === "trial") ids = state.packIds;
  else {
    const events = await entities.DownloadEvent.filter({ user_id: user.id }, "-created_date", 200, 0);
    ids = [...new Set(events.map(e => e.video_id))];
  }
  const rows = await Promise.all(ids.slice(0, 100).map(id => entities.Video.get(id).catch(() => null)));
  return rows.filter(v => v && v.status === "published" && v.license_status === "verified" && v.watermarked_storage_key)
    .map(v => ({ id: v.id, title: v.title, description: v.description || "", category: v.category, language: v.language || "en", thumbnail_url: v.thumbnail_url || "", duration_seconds: v.duration_seconds || 0 }));
}

const cleanPost = p => { const { video_url, ...rest } = p; return rest; };

// ---------- user server functions ----------
export const getSocialStudioStatus = createServerFn({ method: "GET" }).handler(async () => ({ live: isLive() }));

export const getSocialStudio = createServerFn({ method: "GET" }).middleware([requireUser]).handler(async ({ context }) => {
  if (!isLive() && context.user?.role !== "admin") return { configured: true, comingSoon: true, accounts: [], posts: [], videos: [], quota: null };
  const entities = context.getBase44().asServiceRole.entities, user = context.user;
  let configured = true;
  try { engineConfig(); } catch { configured = false; }
  if (!configured) return { configured: false, trial: null, accounts: [], posts: [], videos: [], stats: null, connectors: {}, simulated: false };
  const state = await syncEntitlement(entities, user);
  const [accounts, posts, stats, connectors, videos] = await Promise.all([
    engine(user.id, "GET", "/v1/accounts"),
    engine(user.id, "GET", "/v1/posts?limit=200"),
    engine(user.id, "GET", "/v1/stats"),
    engine(user.id, "GET", "/v1/connectors").catch(() => ({})),
    eligibleVideos(entities, user, state),
  ]);
  const byId = new Map(videos.map(v => [v.id, v]));
  return {
    configured: true,
    quota: state.summary,
    isPaidSocial: state.paid,
    tier: state.tier,
    accounts,
    posts: posts.map(p => ({ ...cleanPost(p), videoTitle: byId.get(p.video_ref)?.title || "" })),
    videos,
    stats,
    simulated: Object.values(connectors).some(c => c.simulated),
    connectors: Object.fromEntries(Object.entries(connectors).map(([k, c]) => [k, { simulated: !!c.simulated, platforms: c.platforms || [] }])),
  };
});

export const beginSocialConnect = createServerFn({ method: "POST" }).middleware([requireUser])
  .validator(z.object({ platform: z.enum(PLATFORMS) }))
  .handler(async ({ data, context }) => {
    requireLive(context);
    await syncEntitlement(context.getBase44().asServiceRole.entities, context.user);
    const origin = (secrets.get("SOCIAL_MEDIA_ORIGIN") || MEDIA_ORIGIN_FALLBACK).replace(/\/+$/, "");
    const r = await engine(context.user.id, "POST", "/v1/connect", { platform: data.platform, redirect_url: origin + "/social?connected=" + data.platform });
    return { authorizationUrl: r.authorization_url, provider: r.provider };
  });

export const finishSocialConnect = createServerFn({ method: "POST" }).middleware([requireUser]).handler(async ({ context }) => {
  requireLive(context);
  await syncEntitlement(context.getBase44().asServiceRole.entities, context.user);
  return engine(context.user.id, "POST", "/v1/accounts/sync");
});

export const disconnectSocialEngineAccount = createServerFn({ method: "POST" }).middleware([requireUser])
  .validator(z.object({ accountId: z.string().uuid() }))
  .handler(async ({ data, context }) => { requireLive(context); return engine(context.user.id, "DELETE", "/v1/accounts/" + data.accountId); });

export const publishToSocial = createServerFn({ method: "POST" }).middleware([requireUser])
  .validator(z.object({
    accountIds: z.array(z.string().uuid()).min(1).max(3),
    videoId: z.string().min(1).max(100),
    title: z.string().min(1).max(150),
    description: z.string().max(2200).default(""),
    hashtags: z.array(z.string().max(60)).max(15).default([]),
    scheduledAt: z.string().datetime().nullable().optional(),
    idempotencyKey: z.string().min(8).max(100),
  }))
  .handler(async ({ data, context }) => {
    requireLive(context);
    const entities = context.getBase44().asServiceRole.entities, user = context.user;
    const state = await syncEntitlement(entities, user);
    const videos = await eligibleVideos(entities, user, state);
    if (!videos.some(v => v.id === data.videoId)) throw fail("This video is not available for social publishing on your plan.", 403, "VIDEO_NOT_ELIGIBLE");
    let when = null;
    if (data.scheduledAt) {
      when = new Date(data.scheduledAt);
      if (when.getTime() > Date.now() + MAX_SCHEDULE_DAYS * 86400000) throw fail("Posts can be scheduled up to " + MAX_SCHEDULE_DAYS + " days ahead.", 422, "SCHEDULE_TOO_FAR");
    }
    const video = await entities.Video.get(data.videoId);
    const clean = !!state.plan?.clean_downloads && state.summary.kind !== "trial" && !!video.storage_key;
    const notAfter = Math.max(Date.now(), when ? when.getTime() : 0);
    const videoUrl = await buildMediaUrl({ videoId: data.videoId, userId: user.id, clean, notAfter });
    const rows = await engine(user.id, "POST", "/v1/posts", {
      account_ids: data.accountIds, video_url: videoUrl, video_ref: data.videoId,
      title: data.title, description: data.description, hashtags: data.hashtags,
      scheduled_at: when ? when.toISOString() : null, idempotency_key: data.idempotencyKey,
    });
    return { posts: rows.map(cleanPost) };
  });

const postAction = path => createServerFn({ method: "POST" }).middleware([requireUser])
  .validator(z.object({ postId: z.string().uuid() }))
  .handler(async ({ data, context }) => { requireLive(context); return cleanPost(await engine(context.user.id, "POST", "/v1/posts/" + data.postId + "/" + path)); });
export const cancelSocialPost = postAction("cancel");
export const retrySocialPost = postAction("retry");

export const suggestSocialText = createServerFn({ method: "POST" }).middleware([requireUser])
  .validator(z.object({ topic: z.string().min(2).max(400), language: z.enum(["en", "fr", "es", "de"]).default("en") }))
  .handler(async ({ data, context }) => { requireLive(context); return engine(context.user.id, "POST", "/v1/ai/suggest", { topic: data.topic, language: data.language }); });

// ---------- admin: per-plan Social settings ----------
const SOCIAL_FIELDS = ["social_enabled", "social_max_accounts", "social_monthly_posts", "social_max_simultaneous", "social_allow_scheduling", "social_allow_bulk", "social_allow_stats", "social_allow_automation"];

export const getSocialPlanSettings = createServerFn({ method: "GET" }).middleware([requireUser]).handler(async ({ context }) => {
  requireAdmin(context);
  const plans = await context.getBase44().asServiceRole.entities.SubscriptionPlan.list("sort_order", 50, 0);
  return plans.map(p => ({ id: p.id, tier_code: p.tier_code, display_name: p.display_name, currency: p.currency, status: p.status, ...Object.fromEntries(SOCIAL_FIELDS.map(f => [f, p[f]])) }));
});

export const saveSocialPlanSettings = createServerFn({ method: "POST" }).middleware([requireUser])
  .validator(z.object({
    planId: z.string().min(1),
    social_enabled: z.boolean(),
    social_max_accounts: z.number().int().min(1).max(50),
    social_monthly_posts: z.number().int().min(0).max(3000),
    social_max_simultaneous: z.number().int().min(1).max(3),
    social_allow_scheduling: z.boolean(),
    social_allow_bulk: z.boolean(),
    social_allow_stats: z.boolean(),
    social_allow_automation: z.boolean(),
  }))
  .handler(async ({ data, context }) => {
    requireAdmin(context);
    const { planId, ...patch } = data;   // prices and Stripe fields are never touched here
    await context.getBase44().asServiceRole.entities.SubscriptionPlan.update(planId, patch);
    return { success: true };
  });
