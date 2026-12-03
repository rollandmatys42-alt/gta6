import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { getSocialStudioStatus } from "@/lib/social-engine-fns";

let cached = null;
const load = () => (cached ||= getSocialStudioStatus().then(r => !!r?.live).catch(() => false));

// "Publish automatically" button shown on every video. Disabled and announced as coming soon until the feature is validated and enabled.
export default function SocialPublishButton({ video, className = "" }) {
  const [live, setLive] = useState(false);
  useEffect(() => { let on = true; load().then(v => on && setLive(v)); return () => { on = false; }; }, []);
  if (live) return <Link className={"ss-video-btn " + className} to="/social" search={{ video: video?.id }}>⏱ PUBLISH TO SOCIAL ↗</Link>;
  return (
    <button type="button" className={"ss-video-btn is-soon " + className} disabled aria-disabled="true"
      title="Automatic publishing to TikTok, Instagram Reels and YouTube Shorts with date and time — coming soon.">
      ⏱ PUBLISH TO SOCIAL · COMING SOON
    </button>
  );
}
