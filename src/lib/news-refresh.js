import { newsImageFields } from "./news-images.js";
import { createServerFn } from "@tanstack/react-start";
import { secrets } from "base44:runtime";

const KEY = "news_auto_refresh_at";
const GAP_MS = 20 * 60 * 1000;

// Keeps the newsroom alive without GitHub cron: any visit refreshes the news when the last run is >20 min old,
// then publishes the fresh feed imports that the collector left as drafts.
export const refreshNewsIfStale = createServerFn({ method: "POST" }).handler(async ({ context }) => {
  try {
    const service = context.getBase44().asServiceRole;
    const settings = service.entities.SiteSetting;
    const rows = await settings.filter({ setting_key: KEY }, "-updated_date", 1, 0);
    const last = Date.parse(rows[0]?.setting_value || "") || 0;
    if (Date.now() - last < GAP_MS) return { ok: true, skipped: true };
    const now = new Date().toISOString();
    if (rows[0]) await settings.update(rows[0].id, { setting_value: now, is_public: false, updated_by: "system" });
    else await settings.create({ setting_key: KEY, setting_value: now, is_public: false, updated_by: "system" });
    const cronSecret = secrets.get("GTA_NEWS_SYNC_CRON_SECRET") || "";
    await service.functions.invoke("gta-news-sync", { cronSecret });
    const since = Date.now() - 3 * 86400000;
    const drafts = await service.entities.NewsArticle.filter({ status: "draft", locale: "en" }, "-created_date", 60, 0);
    let published = 0;
    for (const d of drafts) {
      if (!["official", "media", "community"].includes(d.source_type)) continue;
      if (!(d.tags || []).includes("RSS import")) continue;
      if (Date.parse(d.created_date || "") < since) continue;
      await service.entities.NewsArticle.update(d.id, { ...newsImageFields(d), status: "published", published_at: new Date().toISOString() });
      published++;
    }
    return { ok: true, skipped: false, published };
  } catch (error) {
    return { ok: false };
  }
});
