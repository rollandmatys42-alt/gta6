import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { useEffect, lazy, Suspense } from "react";
import { useLocation } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import CookieConsent from "@/components/CookieConsent";
import AcquisitionTracker from "@/components/AcquisitionTracker";
import RetentionPopup from "@/components/RetentionPopup";
import NewsAutoRefresh from "@/components/NewsAutoRefresh";
import {SHARE_IMAGE} from "@/lib/public-seo";
import { Base44Scripts } from "base44:document";
import appCss from "@/index.css?url";
import popupCss from "@/styles/vicehub-popups-v4.css?url";

export const Route = createRootRoute({
  // Per-page <title>/meta come from each route's head(); this is the shared base.
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "VICEHUB — GTA VI Creator Hub" },
      { name: "description", content: "Independent GTA VI creator hub: verified news, creator community and a curated video library." },
      { name: "theme-color", content: "#09090d" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { property:"og:site_name",content:"VICEHUB" },
      { property:"og:image",content:SHARE_IMAGE },
      { name:"twitter:card",content:"summary_large_image" },
      { name:"twitter:image",content:SHARE_IMAGE },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", sizes: "any", href: "/icons/vicehub-tab-v4.svg" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: popupCss },
    ],
  }),
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  shellComponent: RootDocument,
  component: RootComponent,
});

const AdminWorkspace=lazy(()=>import("@/components/AdminPortal"));
function AdminWorkspaceBoundary({children}){const {user}=useAuth(),{pathname}=useLocation();const adminPath=pathname==="/admin"||pathname.startsWith("/admin/")||pathname.startsWith("/admin-");return adminPath&&user?.role==="admin"?<Suspense fallback={<div style={{padding:24,color:"#fff",background:"#21112f"}} role="status">VICEHUB / Chargement de l’administration…</div>}><AdminWorkspace>{children}</AdminWorkspace></Suspense>:children;}
function RootComponent() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => null);
  }, []);
  return (
    <AuthProvider>
      <AdminWorkspaceBoundary><Outlet /></AdminWorkspaceBoundary>
      <CookieConsent />
      <AcquisitionTracker />
      <RetentionPopup />
      <NewsAutoRefresh />
      <Toaster />
    </AuthProvider>
  );
}

// The document. There is no index.html: the server renders <html> from here.
function RootDocument({ children }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      {/* data-react-root: the builder's preview bridge looks for #root and falls back to this. */}
      <body data-react-root="true">
        {children}
        <Base44Scripts />
        <Scripts />
      </body>
    </html>
  );
}
