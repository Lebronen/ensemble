/**
 * Médias du profil : photos, vocaux et vidéos.
 * Le type d'un fichier est déterminé par sa signature binaire (« magic bytes »), jamais par son nom
 * ni par le type annoncé par le navigateur, qui peuvent être falsifiés.
 */
export type MediaKind = "photo" | "audio" | "video";

const MB = 1024 * 1024;

export const MEDIA_LIMITS: Record<
  MediaKind,
  { max: number; maxBytes: number; label: string; plural: string }
> = {
  photo: { max: 6, maxBytes: 10 * MB, label: "photo", plural: "Photos" },
  audio: {
    max: 3,
    maxBytes: 20 * MB,
    label: "vocal",
    plural: "Vocaux et extraits audio",
  },
  // 20 Mo : le stockage gratuit de Supabase en ligne est de 1 Go au total (la base accepte jusqu'à 50 Mo).
  video: { max: 2, maxBytes: 20 * MB, label: "vidéo", plural: "Vidéos" },
};

/** Durée maximale d'un vocal enregistré depuis le site. */
export const VOICE_MAX_SECONDS = 120;

/** Types acceptés par le sélecteur de fichiers (indicatif : le serveur revérifie). */
export const MEDIA_ACCEPT: Record<MediaKind, string> = {
  photo: "image/jpeg,image/png,image/webp,image/gif",
  audio: "audio/*,.m4a,.mp3,.wav,.ogg,.opus,.flac,.webm",
  video: "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm",
};

export type DetectedMedia = { mime: string; ext: string };

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  bytes.length >= offset + signature.length &&
  signature.every((b, i) => bytes[offset + i] === b);

/** Reconnaît le format d'un fichier pour un type de média donné, ou renvoie null s'il n'est pas accepté. */
export function detectMedia(
  kind: MediaKind,
  bytes: Uint8Array,
): DetectedMedia | null {
  if (bytes.length < 12) return null;

  const isRiff = ascii(bytes, 0, 4) === "RIFF";
  const isFtyp = ascii(bytes, 4, 4) === "ftyp";
  const brand = isFtyp ? ascii(bytes, 8, 4) : "";
  const isWebm = startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]);

  if (kind === "photo") {
    if (startsWith(bytes, [0xff, 0xd8, 0xff]))
      return { mime: "image/jpeg", ext: "jpg" };
    if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      return { mime: "image/png", ext: "png" };
    if (isRiff && ascii(bytes, 8, 4) === "WEBP")
      return { mime: "image/webp", ext: "webp" };
    if (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a")
      return { mime: "image/gif", ext: "gif" };
    return null;
  }

  if (kind === "audio") {
    if (
      ascii(bytes, 0, 3) === "ID3" ||
      (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0)
    ) {
      return { mime: "audio/mpeg", ext: "mp3" };
    }
    if (isRiff && ascii(bytes, 8, 4) === "WAVE")
      return { mime: "audio/wav", ext: "wav" };
    if (ascii(bytes, 0, 4) === "OggS") return { mime: "audio/ogg", ext: "ogg" };
    if (ascii(bytes, 0, 4) === "fLaC")
      return { mime: "audio/flac", ext: "flac" };
    if (isFtyp && brand !== "qt  ") return { mime: "audio/mp4", ext: "m4a" };
    if (isWebm) return { mime: "audio/webm", ext: "webm" };
    return null;
  }

  if (isFtyp)
    return brand === "qt  "
      ? { mime: "video/quicktime", ext: "mov" }
      : { mime: "video/mp4", ext: "mp4" };
  if (isWebm) return { mime: "video/webm", ext: "webm" };
  return null;
}

export function formatBytes(bytes: number): string {
  return bytes >= MB
    ? `${Math.round(bytes / MB)} Mo`
    : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}
