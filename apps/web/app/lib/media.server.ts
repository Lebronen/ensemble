import { randomUUID } from "node:crypto";
import { detectMedia, MEDIA_LIMITS, type MediaKind } from "@app/shared/media";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

export const MEDIA_BUCKET = "profile-media";

// Les photos sont filtrées par signature avant d'arriver ici ; on interdit en plus à sharp
// les décodeurs les plus exposés (SVG, PDF, HEIF), qui n'ont rien à faire avec nos formats.
sharp.block({ operation: ["VipsForeignLoadSvg", "VipsForeignLoadPdf", "VipsForeignLoadHeif"] });

export type MediaRow = {
  id: string;
  profile_id: string;
  kind: MediaKind;
  mime_type: string;
  size_bytes: number;
  position: number;
  created_at: string;
};

export type UploadResult = { ok: true; id: string } | { ok: false; error: string };

/**
 * Photo : réorientée, redimensionnée (1 600 px max), réencodée en WebP.
 * Le réencodage retire toutes les métadonnées (dont la position GPS de l'appareil photo)
 * et neutralise un éventuel contenu malveillant caché dans le fichier d'origine.
 */
async function processPhoto(input: Buffer): Promise<Buffer> {
  return sharp(input, { limitInputPixels: 50_000_000, animated: false })
    .autoOrient()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

export async function uploadMedia(supabase: SupabaseClient, userId: string, kind: MediaKind, file: File): Promise<UploadResult> {
  const limits = MEDIA_LIMITS[kind];
  if (file.size === 0) return { ok: false, error: "Le fichier est vide." };
  if (file.size > limits.maxBytes) {
    return { ok: false, error: `Fichier trop lourd (${Math.round(limits.maxBytes / 1024 / 1024)} Mo maximum pour une ${limits.label}).` };
  }

  const { count } = await supabase
    .from("profile_media")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", userId)
    .eq("kind", kind);
  if ((count ?? 0) >= limits.max) {
    return { ok: false, error: `Vous avez atteint la limite de ${limits.max} pour ce type de média. Supprimez-en un d'abord.` };
  }

  const original = Buffer.from(await file.arrayBuffer());
  const detected = detectMedia(kind, original.subarray(0, 64));
  if (!detected) {
    const expected = { photo: "JPEG, PNG, WebP ou GIF", audio: "MP3, M4A, WAV, OGG, FLAC ou WebM", video: "MP4, MOV ou WebM" }[kind];
    return { ok: false, error: `Format non reconnu. Formats acceptés : ${expected}.` };
  }

  let body: Buffer = original;
  let mime = detected.mime;
  let ext = detected.ext;
  if (kind === "photo") {
    try {
      body = await processPhoto(original);
      mime = "image/webp";
      ext = "webp";
    } catch (error) {
      console.warn("Photo illisible :", error);
      return { ok: false, error: "Cette image n'a pas pu être lue. Essayez un autre fichier." };
    }
  }

  const id = randomUUID();
  const path = `${userId}/${id}.${ext}`;
  const { error: uploadError } = await supabase.storage.from(MEDIA_BUCKET).upload(path, body, {
    contentType: mime,
    upsert: false,
  });
  if (uploadError) {
    console.error("Envoi vers le stockage impossible :", uploadError.message);
    return { ok: false, error: "L'envoi a échoué. Réessayez." };
  }

  const { data: last } = await supabase
    .from("profile_media")
    .select("position")
    .eq("profile_id", userId)
    .eq("kind", kind)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle<{ position: number }>();

  const { error: insertError } = await supabase.from("profile_media").insert({
    id,
    kind,
    storage_path: path,
    mime_type: mime,
    size_bytes: body.length,
    position: (last?.position ?? -1) + 1,
  });
  if (insertError) {
    // Pas de fichier orphelin : on retire ce qui vient d'être envoyé.
    await supabase.storage.from(MEDIA_BUCKET).remove([path]);
    const limit = insertError.code === "23514";
    if (!limit) console.error("Enregistrement du média impossible :", insertError.message);
    return { ok: false, error: limit ? "Limite atteinte pour ce type de média." : "L'envoi a échoué. Réessayez." };
  }
  return { ok: true, id };
}

export async function deleteMedia(supabase: SupabaseClient, userId: string, id: string): Promise<boolean> {
  const { data: row } = await supabase
    .from("profile_media")
    .select("storage_path")
    .eq("id", id)
    .eq("profile_id", userId)
    .maybeSingle<{ storage_path: string }>();
  if (!row) return false;
  const { error } = await supabase.from("profile_media").delete().eq("id", id).eq("profile_id", userId);
  if (error) return false;
  await supabase.storage.from(MEDIA_BUCKET).remove([row.storage_path]);
  return true;
}

/** Fait d'une photo la photo principale (affichée en premier). */
export async function makeMainPhoto(supabase: SupabaseClient, userId: string, id: string): Promise<boolean> {
  const { data: first } = await supabase
    .from("profile_media")
    .select("position")
    .eq("profile_id", userId)
    .eq("kind", "photo")
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle<{ position: number }>();
  const { error } = await supabase
    .from("profile_media")
    .update({ position: (first?.position ?? 0) - 1 })
    .eq("id", id)
    .eq("profile_id", userId)
    .eq("kind", "photo");
  return !error;
}

/** Supprime tous les fichiers d'un membre (avant la suppression de son compte). */
export async function deleteAllMediaFiles(supabase: SupabaseClient, userId: string) {
  const { data: files } = await supabase.storage.from(MEDIA_BUCKET).list(userId, { limit: 100 });
  if (files?.length) await supabase.storage.from(MEDIA_BUCKET).remove(files.map((f) => `${userId}/${f.name}`));
}

export type MediaItem = { id: string; kind: MediaKind; mime: string };

/** Médias de plusieurs profils, regroupés par profil et triés (photo principale en premier). */
export async function mediaByProfile(supabase: SupabaseClient, profileIds: string[]): Promise<Record<string, MediaItem[]>> {
  if (profileIds.length === 0) return {};
  const { data } = await supabase
    .from("profile_media")
    .select("id, profile_id, kind, mime_type, position, created_at")
    .in("profile_id", profileIds)
    .order("kind")
    .order("position")
    .order("created_at");
  const byProfile: Record<string, MediaItem[]> = {};
  for (const m of (data ?? []) as MediaRow[]) {
    (byProfile[m.profile_id] ??= []).push({ id: m.id, kind: m.kind, mime: m.mime_type });
  }
  return byProfile;
}

/** Identifiant de la photo principale de chaque profil (pour les avatars). */
export async function mainPhotos(supabase: SupabaseClient, profileIds: string[]): Promise<Record<string, string>> {
  const all = await mediaByProfile(supabase, profileIds);
  const result: Record<string, string> = {};
  for (const [id, items] of Object.entries(all)) {
    const photo = items.find((m) => m.kind === "photo");
    if (photo) result[id] = photo.id;
  }
  return result;
}
