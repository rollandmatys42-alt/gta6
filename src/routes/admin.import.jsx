import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AuthGateError, requireSignedIn } from "@/components/auth/AuthGate";
import { createExternalVideoSource } from "@/lib/external-video-fns";

export const Route = createFileRoute("/admin/import")({
  ssr: false,
  beforeLoad: requireSignedIn,
  errorComponent: AuthGateError,
  component: ImportPage,
});

function ImportPage() {
  const { user } = Route.useRouteContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  if (user?.role !== "admin") return <main><h1>Accès refusé</h1></main>;

  async function importLink(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setResult("");
    try {
      const sourceUrl = String(form.get("url")).trim();
      const host = new URL(sourceUrl).hostname;
      if (host === "drive.google.com" || host === "docs.google.com") {
        throw new Error("l'import direct depuis Drive attend la connexion du dossier privé. Pour importer maintenant, télécharge le MP4 depuis Drive, puis choisis « Depuis mon ordinateur ».");
      }
      const response = await createExternalVideoSource({
        data: { sourceUrl, title: String(form.get("title")).trim(), rightsAttested: form.has("rights") },
      });
      setResult(response.alreadyImported ? "Ce lien est déjà dans la bibliothèque interne." : "Source ajoutée à la bibliothèque interne.");
    } catch (cause) {
      setError(cause?.message || "Impossible d'ajouter le lien.");
    } finally {
      setBusy(false);
    }
  }

  return <main style={{ minHeight: "100vh", background: "#090e17", color: "#fff", padding: "32px max(16px, 4vw)" }}>
    <nav style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
      <Link to="/admin">Administration</Link>
      <Link to="/admin/video-library">Bibliothèque interne</Link>
    </nav>
    <h1>Importer une vidéo</h1>
    <section style={panel}>
      <h2>Depuis mon ordinateur</h2>
      <p>Choisis ton fichier vidéo pour préparer sa fiche dans le catalogue client.</p>
      <Link to="/admin/videos">Choisir un fichier vidéo</Link>
    </section>
    <section style={panel}>
      <h2>Depuis un lien vidéo</h2>
      <p>Colle un lien direct vers un MP4, MOV ou WebM pour ajouter une source à la bibliothèque interne.</p>
      <form onSubmit={importLink} style={{ display: "grid", gap: 12 }}>
        <label>Lien vidéo<input name="url" type="url" required style={field} placeholder="https://exemple.com/video.mp4" /></label>
        <label>Titre (facultatif)<input name="title" maxLength={180} style={field} /></label>
        <label><input name="rights" type="checkbox" required /> Je confirme que VICEHUB peut utiliser cette vidéo.</label>
        <button disabled={busy} type="submit">{busy ? "Ajout en cours..." : "Ajouter la source"}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && <p role="status">{result} <Link to="/admin/video-library">Ouvrir la bibliothèque</Link></p>}
    </section>
    <section style={panel}>
      <h2>Google Drive</h2>
      <p>La connexion directe du dossier privé reste à configurer. Pour importer un fichier Drive dès maintenant, récupère le MP4 puis utilise l'import depuis ton ordinateur.</p>
    </section>
  </main>;
}

const panel = { maxWidth: 760, marginTop: 18, padding: 22, border: "1px solid #2b374b", borderRadius: 12, background: "#141d2b" };
const field = { display: "block", width: "100%", marginTop: 6, border: "1px solid #40506a", borderRadius: 8, padding: 10, background: "#090e17", color: "#fff" };
