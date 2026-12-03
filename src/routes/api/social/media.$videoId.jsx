import { createFileRoute } from "@tanstack/react-router";
import { proxyStorageAsset } from "@/lib/storage-fns";
import { signMediaToken, safeEqual } from "@/lib/social-media-token";

// Signed, time-limited video URL fetched by the VICEHUB Social Engine when it publishes (immediately or later).
// The token binds video + owner + rendition + expiry; it grants nothing else.
export const Route = createFileRoute("/api/social/media/$videoId")({
  server: {
    handlers: {
      GET: async ({ params, request, context }) => {
        const url = new URL(request.url);
        const userId = url.searchParams.get("u") || "", clean = url.searchParams.get("c") === "1";
        const exp = Number(url.searchParams.get("e") || 0), sig = url.searchParams.get("s") || "";
        if (!userId || !exp || exp * 1000 < Date.now()) return Response.json({ error: "Link expired." }, { status: 403 });
        let expected;
        try { expected = await signMediaToken({ videoId: params.videoId, userId, clean, exp }); } catch { return Response.json({ error: "Unavailable." }, { status: 503 }); }
        if (!safeEqual(expected, sig)) return Response.json({ error: "Invalid link." }, { status: 403 });
        const entities = context.getBase44().asServiceRole.entities;
        const video = await entities.Video.get(params.videoId).catch(() => null);
        if (!video || video.status !== "published" || video.license_status !== "verified") return Response.json({ error: "Video unavailable." }, { status: 404 });
        const objectKey = clean ? video.storage_key : video.watermarked_storage_key;
        const connectionId = clean ? video.storage_connection_id : video.watermarked_storage_connection_id;
        if (!objectKey) return Response.json({ error: "Rendition not ready." }, { status: 409 });
        try {
          return await proxyStorageAsset({ entities, connectionId, objectKey, request });
        } catch (error) {
          return Response.json({ error: error instanceof Error ? error.message : "Delivery failed." }, { status: 502 });
        }
      },
    },
  },
});
