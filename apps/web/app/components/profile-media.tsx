import { ChevronLeft, ChevronRight, Music } from "lucide-react";
import { useState } from "react";
import { useI18n } from "~/lib/i18n";
import { cn } from "~/lib/utils";
import type { ManagedMedia } from "./media-manager";

/** Photos (avec défilement), vocaux et vidéos d'un profil, tels que les voient les autres membres. */
export function ProfileMedia({
  media,
  name,
  compact = false,
}: {
  media: ManagedMedia[];
  name: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const photos = media.filter((m) => m.kind === "photo");
  const audios = media.filter((m) => m.kind === "audio");
  const videos = media.filter((m) => m.kind === "video");
  const [index, setIndex] = useState(0);
  const photo = photos[Math.min(index, photos.length - 1)];

  return (
    <div className="space-y-3">
      {photo && (
        <div className="relative overflow-hidden rounded-lg bg-black">
          <img
            src={`/media/${photo.id}`}
            alt={
              photos.length > 1
                ? t("media.photoOf", {
                    name,
                    index: index + 1,
                    total: photos.length,
                  })
                : name
            }
            loading="lazy"
            className={cn(
              "w-full object-cover",
              compact ? "aspect-[4/3]" : "aspect-square",
            )}
          />
          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label={t("media.previous")}
                onClick={() =>
                  setIndex((i) => (i - 1 + photos.length) % photos.length)
                }
                className="absolute top-1/2 start-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <ChevronLeft size={18} className="rtl:rotate-180" />
              </button>
              <button
                type="button"
                aria-label={t("media.next")}
                onClick={() => setIndex((i) => (i + 1) % photos.length)}
                className="absolute top-1/2 end-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <ChevronRight size={18} className="rtl:rotate-180" />
              </button>
              <div
                className="absolute bottom-2 start-0 flex w-full justify-center gap-1"
                aria-hidden
              >
                {photos.map((p, i) => (
                  <span
                    key={p.id}
                    className={cn(
                      "size-1.5 rounded-full",
                      i === index ? "bg-white" : "bg-white/40",
                    )}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {audios.map((a, i) => (
        <div key={a.id} className="flex items-center gap-2">
          <Music size={16} className="shrink-0 text-muted" aria-hidden />
          <audio
            src={`/media/${a.id}`}
            controls
            preload="none"
            className="w-full"
            aria-label={t("media.audioOf", { index: i + 1, name })}
          />
        </div>
      ))}
      {videos.map((v) => (
        <video
          key={v.id}
          src={`/media/${v.id}`}
          controls
          preload="metadata"
          playsInline
          className="aspect-video w-full rounded-lg bg-black"
        />
      ))}
    </div>
  );
}
