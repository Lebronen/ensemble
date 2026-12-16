import { MEDIA_BUCKET } from "~/lib/media.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/media";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Diffuse un média de profil, de groupe ou d'annonce aux seuls membres connectés.
 * Le fichier transite par le site : le stockage n'est jamais exposé directement, ce qui fonctionne aussi
 * depuis les autres appareils du réseau. Les requêtes partielles (Range) permettent d'avancer dans une vidéo.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const { user, supabase, headers: sessionHeaders } = await getUser(request);
  if (!user) return new Response("Connexion requise", { status: 401 });
  const id = params.id ?? "";
  if (!UUID.test(id)) return new Response("Introuvable", { status: 404 });

  type Row = { storage_path: string; mime_type: string };
  const { data: profileMedia } = await supabase
    .from("profile_media")
    .select("storage_path, mime_type")
    .eq("id", id)
    .maybeSingle<Row>();
  const media =
    profileMedia ??
    (
      await supabase
        .from("band_media")
        .select("storage_path, mime_type")
        .eq("id", id)
        .maybeSingle<Row>()
    ).data ??
    (
      await supabase
        .from("ad_media")
        .select("storage_path, mime_type")
        .eq("id", id)
        .maybeSingle<Row>()
    ).data;
  if (!media) return new Response("Introuvable", { status: 404 });

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return new Response("Connexion requise", { status: 401 });

  const range = request.headers.get("Range");
  const upstream = await fetch(
    `${process.env.SUPABASE_URL}/storage/v1/object/authenticated/${MEDIA_BUCKET}/${media.storage_path}`,
    {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
        ...(range ? { Range: range } : {}),
      },
      signal: request.signal,
    },
  );
  if (!upstream.ok && upstream.status !== 206)
    return new Response("Introuvable", {
      status: upstream.status === 416 ? 416 : 404,
    });

  const headers = new Headers({
    // Le type vient de notre base (vérifié à l'envoi), jamais du fichier lui-même.
    "Content-Type": media.mime_type,
    "Content-Disposition": "inline",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Accept-Ranges": "bytes",
  });
  for (const name of [
    "Content-Length",
    "Content-Range",
    "ETag",
    "Last-Modified",
  ]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  // Conserve un éventuel renouvellement de session effectué pendant la requête.
  for (const cookie of sessionHeaders.getSetCookie())
    headers.append("Set-Cookie", cookie);
  return new Response(upstream.body, { status: upstream.status, headers });
}
