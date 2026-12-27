import {
  MEDIA_ACCEPT,
  MEDIA_LIMITS,
  type MediaKind,
  VOICE_MAX_SECONDS,
} from "@app/shared/media";
import { Mic, Plus, Square, Star, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRevalidator } from "react-router";
import { cn } from "~/lib/utils";
import type { MediaResponse } from "~/routes/api-media";
import { useI18n } from "~/lib/i18n";

export type ManagedMedia = { id: string; kind: MediaKind; mime: string };

/** Envoi avec barre de progression (fetch ne sait pas suivre la progression d'un envoi). */
function send(
  form: FormData,
  onProgress?: (ratio: number) => void,
): Promise<MediaResponse> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () =>
      resolve(
        (xhr.response as MediaResponse | null) ?? {
          ok: false,
          error: "media.unexpected",
        },
      );
    xhr.onerror = () =>
      resolve({ ok: false, error: "media.network" });
    xhr.send(form);
  });
}

/** Gestion des photos, vocaux et vidéos d'un profil (ajout, enregistrement, suppression). */
/** Propriétaire des médias gérés : le profil connecté par défaut, sinon un groupe ou une annonce. */
export type MediaOwnerRef = { type: "band" | "ad"; id: string };

export function MediaManager({
  media,
  owner,
  kinds = ["photo", "audio", "video"],
}: {
  media: ManagedMedia[];
  owner?: MediaOwnerRef;
  kinds?: MediaKind[];
}) {
  return (
    <div className="space-y-8">
      {kinds.map((kind) => (
        <MediaSection
          key={kind}
          kind={kind}
          items={media.filter((m) => m.kind === kind)}
          owner={owner}
        />
      ))}
    </div>
  );
}

function MediaSection({
  kind,
  items,
  owner,
}: {
  kind: MediaKind;
  items: ManagedMedia[];
  owner?: MediaOwnerRef;
}) {
  const setOwner = (form: FormData) => {
    if (!owner) return;
    form.set("ownerType", owner.type);
    form.set("ownerId", owner.id);
  };
  const limits = MEDIA_LIMITS[kind];
  const { t, msg, fmt } = useI18n();
  const revalidator = useRevalidator();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const full = items.length >= limits.max;

  async function upload(file: Blob, name = "fichier") {
    setError(null);
    if (file.size > limits.maxBytes) {
      setError(
        t("media.tooBig", {
          size: fmt.bytes(file.size),
          max: fmt.bytes(limits.maxBytes),
        }),
      );
      return;
    }
    const form = new FormData();
    form.set("intent", "upload");
    setOwner(form);
    form.set("kind", kind);
    form.set("file", file, name);
    setProgress(0);
    const result = await send(form, setProgress);
    setProgress(null);
    if (!result.ok) setError(result.error);
    void revalidator.revalidate();
  }

  async function act(intent: "delete" | "main", id: string) {
    setError(null);
    const form = new FormData();
    form.set("intent", intent);
    form.set("id", id);
    setOwner(form);
    const result = await send(form);
    if (!result.ok) setError(result.error);
    void revalidator.revalidate();
  }

  return (
    <section aria-labelledby={`media-${kind}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`media-${kind}`} className="font-medium">
          {t(`media.kind.${kind}`)}{" "}
          <span className="text-sm font-normal text-muted">
            {t("media.count", {
              count: items.length,
              max: limits.max,
              size: fmt.bytes(limits.maxBytes),
            })}
          </span>
        </h3>
        <div className="flex gap-2">
          {kind === "audio" && !full && progress === null && (
            <VoiceRecorder
              onDone={(blob, ext) => upload(blob, `vocal.${ext}`)}
            />
          )}
          <button
            type="button"
            disabled={full || progress !== null}
            onClick={() => input.current?.click()}
            className="flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent disabled:opacity-40"
          >
            <Upload size={14} aria-hidden /> {t("media.add")}
          </button>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={MEDIA_ACCEPT[kind]}
        className="hidden"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void upload(file, file.name);
        }}
      />

      {progress !== null && (
        <div className="mt-3" role="status">
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className="h-full bg-accent transition-[width]"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted">
            {progress < 1
              ? t("media.uploading", { percent: Math.round(progress * 100) })
              : t("media.processing")}
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {msg(error)}
        </p>
      )}

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line py-6 text-sm text-muted hover:border-accent hover:text-ink"
        >
          <Plus size={16} aria-hidden />
          {kind === "photo"
            ? t("media.emptyPhoto")
            : kind === "audio"
              ? t("media.emptyAudio")
              : t("media.emptyVideo")}
        </button>
      ) : (
        <ul
          className={cn(
            "mt-3 grid gap-3",
            kind === "photo" ? "grid-cols-2 sm:grid-cols-3" : "sm:grid-cols-2",
          )}
        >
          {items.map((m, i) => (
            <li
              key={m.id}
              className="overflow-hidden rounded-lg border border-line bg-panel"
            >
              <MediaPreview media={m} />
              <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs">
                {kind === "photo" &&
                  (i === 0 ? (
                    <span className="flex items-center gap-1 text-amber-200">
                      <Star size={12} className="fill-current" aria-hidden />{" "}
                      {t("media.main")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => act("main", m.id)}
                      className="text-muted hover:text-ink"
                    >
                      {t("media.makeMain")}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => act("delete", m.id)}
                  aria-label={t("media.deleteLabel")}
                  className="ms-auto flex items-center gap-1 text-muted hover:text-red-300"
                >
                  <Trash2 size={12} aria-hidden /> {t("media.delete")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function MediaPreview({
  media,
  className,
}: {
  media: ManagedMedia;
  className?: string;
}) {
  const src = `/media/${media.id}`;
  if (media.kind === "photo")
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        className={cn("aspect-square w-full object-cover", className)}
      />
    );
  if (media.kind === "audio")
    return (
      <audio
        src={src}
        controls
        preload="none"
        className={cn("w-full p-2", className)}
      />
    );
  return (
    <video
      src={src}
      controls
      preload="metadata"
      playsInline
      className={cn("aspect-video w-full bg-black", className)}
    />
  );
}

/** Enregistrement d'un vocal avec le micro, directement depuis le navigateur. */
function VoiceRecorder({
  onDone,
}: {
  onDone: (blob: Blob, ext: string) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (recording && seconds >= VOICE_MAX_SECONDS) recorder.current?.stop();
  }, [recording, seconds]);

  useEffect(
    () => () =>
      recorder.current?.stream.getTracks().forEach((t) => {
        t.stop();
      }),
    [],
  );

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Opus dans WebM (Chrome, Firefox, Edge), sinon MP4/AAC (Safari).
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => {
          t.stop();
        });
        setRecording(false);
        const type = rec.mimeType || "audio/webm";
        if (chunks.length)
          onDone(
            new Blob(chunks, { type }),
            type.includes("mp4") ? "m4a" : "webm",
          );
      };
      recorder.current = rec;
      rec.start();
      setSeconds(0);
      setRecording(true);
    } catch {
      setError("media.micDenied");
    }
  }

  const { t, msg } = useI18n();
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-red-400">{msg(error)}</span>}
      {recording ? (
        <button
          type="button"
          onClick={() => recorder.current?.stop()}
          className="flex items-center gap-1.5 rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white"
        >
          <Square size={12} className="fill-current" aria-hidden />{" "}
          {t("media.stop", { time })}
        </button>
      ) : (
        <button
          type="button"
          onClick={start}
          className="flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent"
        >
          <Mic size={14} aria-hidden /> {t("media.record")}
        </button>
      )}
    </span>
  );
}
