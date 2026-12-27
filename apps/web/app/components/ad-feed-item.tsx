import { AD_RESPONSE_MAX_LENGTH } from "@app/shared";
import { MapPin, Send, Settings, Sparkles, Users } from "lucide-react";
import { useState } from "react";
import { Link, useFetcher } from "react-router";
import { type AdCardData, RESPONSE_STATUS_LABELS } from "~/lib/ads";
import { useI18n } from "~/lib/i18n";
import type { ManagedMedia } from "./media-manager";
import { buttonClass, Pill } from "./page";
import { ProfileMedia } from "./profile-media";

type RespondResult = {
  intent: string;
  ok: boolean;
  message?: string;
  errors?: Partial<Record<string, string[]>>;
};

/** Une annonce complète dans le fil : photos, texte, et réponse directement depuis le fil. */
export function AdFeedItem({
  ad,
  photos,
}: {
  ad: AdCardData;
  photos: ManagedMedia[];
}) {
  const { t, msg, label, instrument, option, fmt } = useI18n();
  const condition = ad.condition ? label("condition", ad.condition) : null;
  const [expanded, setExpanded] = useState(false);
  const long = ad.body.length > 280;

  return (
    <article className="rounded-xl border border-line bg-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-accent uppercase">
          <AdKind category={ad.category} direction={ad.direction} />
        </p>
        <div className="flex items-center gap-2">
          {ad.forYou && (
            <Pill tone="accent">
              <span className="inline-flex items-center gap-1">
                <Sparkles size={12} /> {t("ads.forYou")}
              </span>
            </Pill>
          )}
          <span className="text-xs text-muted">
            {fmt.shortDate(ad.createdAt)}
          </span>
        </div>
      </div>

      <h2 className="mt-1 text-xl font-semibold">
        <Link to={`/annonces/${ad.id}`} className="hover:underline">
          {ad.title}
        </Link>
      </h2>
      {ad.priceCents !== null && (
        <p className="mt-1 text-lg font-semibold">
          {fmt.price(ad.priceCents, ad.priceUnit)}
          {condition && (
            <span className="ms-2 text-sm font-normal text-muted">
              {condition}
            </span>
          )}
        </p>
      )}
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-1">
          {ad.byBand && <Users size={14} />}
          {ad.by}
        </span>
        {ad.city && (
          <span className="inline-flex items-center gap-1">
            <MapPin size={14} /> {ad.city}
            {ad.distanceKm !== null &&
              ` · ${fmt.km(ad.distanceKm)}`}
          </span>
        )}
      </p>

      {photos.length > 0 && (
        <div className="mt-4 max-w-lg">
          <ProfileMedia media={photos} name={ad.title} compact />
        </div>
      )}

      <p
        className={`mt-4 whitespace-pre-line ${long && !expanded ? "line-clamp-4" : ""}`}
      >
        {ad.body}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 text-sm text-accent hover:underline"
        >
          {expanded ? t("ads.collapse") : t("ads.readMore")}
        </button>
      )}

      {(ad.seeking.length > 0 ||
        ad.instruments.length > 0 ||
        ad.genres.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {[...ad.seeking, ...ad.instruments].map((s) => (
            <Pill key={s} tone="accent">
              {instrument(s)}
            </Pill>
          ))}
          {ad.genres.map((g) => (
            <Pill key={g}>{option(g)}</Pill>
          ))}
        </div>
      )}
      {ad.reasons && ad.reasons.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-accent">
          {ad.reasons.slice(0, 3).map((r) => (
            <li key={r}>{msg(r)}</li>
          ))}
        </ul>
      )}

      <div className="mt-4 border-t border-line pt-4">
        {ad.isMine ? (
          <Link to={`/annonces/${ad.id}`} className={buttonClass.secondary}>
            <Settings size={16} /> {t("ads.yourAd")}
          </Link>
        ) : ad.myResponse ? (
          <Pill tone={ad.myResponse === "accepted" ? "accent" : "neutral"}>
            {t(RESPONSE_STATUS_LABELS[ad.myResponse])}
          </Pill>
        ) : (
          <QuickResponse adId={ad.id} />
        )}
      </div>
    </article>
  );
}

/** Réponse à l'annonce sans quitter le fil. */
function QuickResponse({ adId }: { adId: string }) {
  const fetcher = useFetcher<RespondResult>();
  const [open, setOpen] = useState(false);
  const sending = fetcher.state !== "idle";
  const { t, msg } = useI18n();

  if (fetcher.data?.ok)
    return <Pill tone="accent">{t(RESPONSE_STATUS_LABELS.pending)}</Pill>;
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClass.primary}
      >
        <Send size={16} /> {t("ads.reply")}
      </button>
    );
  }
  const error = fetcher.data?.errors?.message?.[0] ?? fetcher.data?.message;
  return (
    <fetcher.Form
      method="post"
      action={`/annonces/${adId}`}
      className="space-y-2"
    >
      <input type="hidden" name="intent" value="respond" />
      <label htmlFor={`reponse-${adId}`} className="text-sm font-medium">
        {t("ads.replyLabel")}
      </label>
      <textarea
        id={`reponse-${adId}`}
        name="message"
        rows={3}
        maxLength={AD_RESPONSE_MAX_LENGTH}
        required
        autoFocus
        placeholder={t("ads.replyPlaceholder")}
        className="w-full resize-y rounded-md border border-line bg-panel px-3 py-2 text-ink outline-none focus:border-accent"
      />
      {error && <p className="text-sm text-red-400">{msg(error)}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={sending}
          className={buttonClass.primary}
        >
          <Send size={16} /> {sending ? t("ads.sending") : t("ads.send")}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={buttonClass.secondary}
        >
          {t("ads.cancel")}
        </button>
      </div>
      <p className="text-xs text-muted">
        {t("ads.replyHint")}
      </p>
    </fetcher.Form>
  );
}

/** « Matériel · Vend », « Cours · Cherche des cours »… */
export function AdKind({
  category,
  direction,
}: {
  category: string;
  direction: string;
}) {
  const { label } = useI18n();
  const sense =
    category === "musique" || direction !== "offer"
      ? label("categoryRequest", category)
      : label("categoryOffer", category);
  return (
    <>
      {label("category", category)} · {sense}
    </>
  );
}
