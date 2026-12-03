import { secrets } from "base44:runtime";

const encoder = new TextEncoder();

export async function signMediaToken({ videoId, userId, clean, exp }) {
  const secret = secrets.get("SOCIAL_MEDIA_SECRET");
  if (!secret) throw Object.assign(new Error("Social media signing is not configured."), { status: 503, code: "SOCIAL_MEDIA_SECRET_MISSING" });
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode([videoId, userId, clean ? "1" : "0", exp].join("|"))));
  return Array.from(sig).map(b => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
