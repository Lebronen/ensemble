import { adCategory, adDirectionLabel, CONDITIONS, formatPrice, labelOf, optionLabel } from "@app/shared";
import { formatDistance } from "@app/shared/matching";
import { MapPin, Users } from "lucide-react";
import { Link } from "react-router";
import { type AdCardData, RESPONSE_STATUS_LABELS } from "~/lib/ads";
import { shortDate } from "~/lib/dates";
import { Pill } from "./page";

/** Annonce résumée, cliquable, telle qu'elle apparaît dans les listes et les suggestions. */
export function AdCard({ ad }: { ad: AdCardData }) {
  const condition = CONDITIONS.find((c) => c.id === ad.condition)?.label;
  return (
    <Link to={`/annonces/${ad.id}`} className="flex h-full gap-4 rounded-xl border border-line bg-panel p-4 transition hover:border-accent/60">
      {ad.photoId && (
        <img src={`/media/${ad.photoId}`} alt="" loading="lazy" className="size-24 shrink-0 rounded-lg bg-black object-cover sm:size-28" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium tracking-wide text-accent uppercase">
          {adCategory(ad.category).label} · {adDirectionLabel(ad.category, ad.direction)}
        </p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h3 className="font-semibold">{ad.title}</h3>
          <span className="shrink-0 text-xs text-muted">{shortDate(ad.createdAt)}</span>
        </div>
        {ad.priceCents !== null && (
          <p className="mt-1 font-semibold">
            {formatPrice(ad.priceCents, ad.priceUnit)}
            {condition && <span className="ml-2 text-sm font-normal text-muted">{condition}</span>}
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
              {ad.distanceKm !== null && ` · ${formatDistance(ad.distanceKm).replace("À ", "")}`}
            </span>
          )}
        </p>
        {(ad.seeking.length > 0 || ad.instruments.length > 0 || ad.genres.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ad.seeking.map((s) => (
              <Pill key={s} tone="accent">
                {labelOf(s)}
              </Pill>
            ))}
            {ad.instruments.map((i) => (
              <Pill key={i} tone="accent">
                {labelOf(i)}
              </Pill>
            ))}
            {ad.genres.map((g) => (
              <Pill key={g}>{optionLabel(g)}</Pill>
            ))}
          </div>
        )}
        <p className="mt-3 text-sm text-muted">{ad.excerpt}</p>
        {ad.reasons && ad.reasons.length > 0 && (
          <ul className="mt-3 space-y-0.5 text-xs text-accent">
            {ad.reasons.slice(0, 3).map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        {(ad.isMine || ad.myResponse) && (
          <div className="mt-3">
            {ad.isMine ? <Pill>Votre annonce</Pill> : ad.myResponse && <Pill>{RESPONSE_STATUS_LABELS[ad.myResponse]}</Pill>}
          </div>
        )}
      </div>
    </Link>
  );
}
