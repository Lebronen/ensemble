import {
  AD_CATEGORIES,
  DEFAULT_RADIUS_KM,
  GENRES,
  LOOKING_FOR_OPTIONS,
  RADIUS_OPTIONS,
} from "@app/shared";
import { ListChecks, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { data, Form, Link, useSubmit } from "react-router";
import { AdFeedItem } from "~/components/ad-feed-item";
import { badgeLabel, CountBadge, useBadges } from "~/components/badge";
import { buttonClass, EmptyState, PageHeader, Select } from "~/components/page";
import type { AdCardData } from "~/lib/ads";
import { adFeed, rankAdsFor } from "~/lib/ads.server";
import { metaI18n, useI18n } from "~/lib/i18n";
import { mediaByAd } from "~/lib/media.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/annonces";

type Sort = "pertinence" | "recentes";
const PAGE = 15;

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("ads.title") },
];

function parseRadius(
  value: string | null,
  fallback: number | null,
): number | null {
  if (value === "tout") return null;
  const n = Number(value);
  return value !== null &&
    RADIUS_OPTIONS.includes(n as (typeof RADIUS_OPTIONS)[number])
    ? n
    : fallback;
}

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const url = new URL(request.url);
  const sort: Sort =
    url.searchParams.get("tri") === "recentes" ? "recentes" : "pertinence";
  const instrument = url.searchParams.get("instrument") ?? "";
  const category = url.searchParams.get("categorie") ?? "";
  const genre = url.searchParams.get("style") ?? "";

  const { data: me, error } = await supabase
    .from("profiles")
    .select(
      "instruments, looking_for, in_band, genres, instrument_levels, search_radius_km",
    )
    .eq("id", user.id)
    .single<{
      instruments: string[];
      looking_for: string[];
      in_band: boolean;
      genres: string[];
      instrument_levels: Record<string, string>;
      search_radius_km: number | null;
    }>();
  if (error) throw error;
  const radius = parseRadius(
    url.searchParams.get("rayon"),
    me.search_radius_km ?? DEFAULT_RADIUS_KM,
  );

  const rows = (await adFeed(supabase, radius))
    .filter((r) => !category || r.category === category)
    .filter(
      (r) =>
        !instrument ||
        r.seeking.includes(instrument) ||
        r.instruments.includes(instrument),
    )
    .filter((r) => !genre || r.genres.includes(genre));

  // Le classement est toujours calculé : il fournit le badge « Pour vous » et les explications.
  const ranked = rankAdsFor(
    {
      id: user.id,
      instruments: me.instruments,
      lookingFor: me.looking_for,
      inBand: me.in_band,
      genres: me.genres,
      instrumentLevels: me.instrument_levels,
    },
    rows,
  );
  const ads: AdCardData[] =
    sort === "pertinence"
      ? ranked
      : [...ranked].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const photos = await mediaByAd(
    supabase,
    ads.map((a) => a.id),
  );

  return data(
    { sort, radius, instrument, category, genre, ads, photos },
    { headers },
  );
}

export default function Ads({ loaderData }: Route.ComponentProps) {
  const newOnMyAds = useBadges().ads;
  const { sort, radius, instrument, category, genre, ads, photos } = loaderData;
  const submit = useSubmit();
  const [visible, setVisible] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const i18n = useI18n();
  const { t, label, instrument: instrumentLabel } = i18n;

  // Nouveau filtre : on repart du début du fil.
  useEffect(() => setVisible(PAGE), [ads]);

  // Fil infini : les annonces suivantes s'affichent quand on approche du bas de la page.
  useEffect(() => {
    const target = sentinel.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisible((v) => v + PAGE);
      },
      { rootMargin: "600px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={t("ads.title")}
        subtitle={t("ads.subtitle")}
        actions={
          <>
            <Link
              to="/annonces/mes-annonces"
              aria-label={badgeLabel(i18n, t("ads.myAds"), newOnMyAds)}
              className={buttonClass.secondary}
            >
              <span className="relative">
                <ListChecks size={16} />
                <CountBadge count={newOnMyAds} />
              </span>
              {t("ads.myAds")}
            </Link>
            <Link to="/annonces/nouvelle" className={buttonClass.primary}>
              <Plus size={16} /> {t("ads.publish")}
            </Link>
          </>
        }
      />

      <Form
        method="get"
        onChange={(e) =>
          submit(e.currentTarget, { replace: true, preventScrollReset: true })
        }
        className="sticky top-0 z-10 -mx-2 mt-6 flex flex-wrap gap-2 bg-surface/95 px-2 py-2 text-sm backdrop-blur"
      >
        <Select label={t("ads.filter.sort")} name="tri" defaultValue={sort}>
          <option value="pertinence">{t("ads.filter.relevant")}</option>
          <option value="recentes">{t("ads.filter.recent")}</option>
        </Select>
        <Select
          label={t("ads.filter.category")}
          name="categorie"
          defaultValue={category}
        >
          <option value="">{t("ads.filter.allCategories")}</option>
          {AD_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {label("category", c.id)}
            </option>
          ))}
        </Select>
        <Select
          label={t("ads.filter.instrument")}
          name="instrument"
          defaultValue={instrument}
        >
          <option value="">{t("ads.filter.allInstruments")}</option>
          {LOOKING_FOR_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {instrumentLabel(o.id)}
            </option>
          ))}
        </Select>
        <Select label={t("ads.filter.style")} name="style" defaultValue={genre}>
          <option value="">{t("ads.filter.allStyles")}</option>
          {GENRES.map((g) => (
            <option key={g.id} value={g.id}>
              {label("genre", g.id)}
            </option>
          ))}
        </Select>
        <Select
          label={t("ads.filter.radius")}
          name="rayon"
          defaultValue={radius === null ? "tout" : String(radius)}
        >
          {RADIUS_OPTIONS.map((r) => (
            <option key={String(r)} value={r === null ? "tout" : r}>
              {r === null
                ? t("ads.filter.everywhere")
                : t("ads.filter.km", { km: r })}
            </option>
          ))}
        </Select>
        <noscript>
          <button type="submit" className={buttonClass.small}>
            {t("ads.filter.submit")}
          </button>
        </noscript>
      </Form>

      <div className="mt-4">
        {ads.length === 0 ? (
          <EmptyState>{t("ads.empty")}</EmptyState>
        ) : (
          <ul className="space-y-4">
            {ads.slice(0, visible).map((ad) => (
              <li key={ad.id}>
                <AdFeedItem ad={ad} photos={photos[ad.id] ?? []} />
              </li>
            ))}
          </ul>
        )}
        <div ref={sentinel} aria-hidden className="h-1" />
        {visible < ads.length && (
          <p className="py-6 text-center text-sm text-muted">
            {t("ads.loading")}
          </p>
        )}
        {ads.length > 0 && visible >= ads.length && (
          <p className="py-6 text-center text-sm text-muted">
            {t("ads.allSeen")}
          </p>
        )}
      </div>
    </div>
  );
}
