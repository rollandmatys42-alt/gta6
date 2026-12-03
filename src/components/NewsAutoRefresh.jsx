import { useEffect } from "react";
import { refreshNewsIfStale } from "@/lib/news-refresh";

// Mounted once in the root: refreshes the newsroom on public visits when the last run is older than 20 minutes.
export default function NewsAutoRefresh() {
  useEffect(() => {
    const id = window.setTimeout(() => { refreshNewsIfStale().catch(() => {}); }, 3000);
    return () => window.clearTimeout(id);
  }, []);
  return null;
}
