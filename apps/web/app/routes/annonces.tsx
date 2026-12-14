import { AD_CATEGORIES, DEFAULT_RADIUS_KM, GENRES, LOOKING_FOR_OPTIONS, RADIUS_OPTIONS } from "@app/shared";
import { ListChecks, Plus } from "lucide-react";
import { data, Form, Link, useSubmit } from "react-router";
import { AdCard } from "~/components/ad-card";
import { buttonClass, EmptyState, PageHeader, Select } from "~/components/page";
import { type AdCardData, toAdCard } from "~/lib/ads";
import { adFeed, rankAdsFor } from "~/lib/ads.server";
import { requireUser } from "~/lib/supabase.server";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/annonces";

type View = "pour-vous" | "toutes";

export const meta: Route.MetaFunction = () => [{ title: "Annonces" }];

function parseRadius(value: string | null, fallback: number | null): number | null {
  if (value === "tout") return null;
  const n = Number(value);
  return value !== null && RADIUS_OPTIONS.includes(n as (typeof RADIUS_OPTIONS)[number]) ? n : fallback;
}

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const url = new URL(request.url);
  const view: View = url.searchParams.get("vue") === "toutes" ? "toutes" : "pour-vous";
  const seeking = url.searchParams.get("instrument") ?? "";
  const category = url.searchParams.get("categorie") ?? "";
  const genre = url.searchParams.get("style") ?? "";

  const { data: me, error } = await supabase
    .from("profiles")
    .select("instruments, looking_for, in_band, genres, instrument_levels, search_radius_km")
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
  const radius = parseRadius(url.searchParams.get("rayon"), me.search_radius_km ?? DEFAULT_RADIUS_KM);
  const rows = (await adFeed(supabase, radius)).filter((r) => !category || r.category === category);

  let ads: AdCardData[];
  if (view === "pour-vous") {
    ads = rankAdsFor(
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
  } else {
    ads = rows
      .filter((r) => !seeking || r.seeking.includes(seeking) || r.instruments.includes(seeking))
      .filter((r) => !genre || r.genres.includes(genre))
      .map(toAdCard);
  }
  return data({ view, radius, seeking, genre, category, ads, total: rows.length }, { headers });
}

export default function Ads({ loaderData }: Route.ComponentProps) {
  const { view, radius, seeking, genre, category, ads, total } = loaderData;
  const submit = useSubmit();
  const tab = (v: View) => `?vue=${v}${radius === null ? "&rayon=tout" : `&rayon=${radius}`}${category ? `&categorie=${category}` : ""}`;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Annonces"
        subtitle="Musiciens et groupes, matériel d'occasion, cours, concerts, salles de répétition : répondez à une annonce, et son auteur vous ouvre la conversation s'il est intéressé."
        actions={
          <>
            <Link to="/annonces/mes-annonces" className={buttonClass.secondary}>
              <ListChecks size={16} /> Mes annonces et réponses
            </Link>
            <Link to="/annonces/nouvelle" className={buttonClass.primary}>
              <Plus size={16} /> Publier une annonce
            </Link>
          </>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <nav aria-label="Affichage" className="flex rounded-md border border-line p-0.5 text-sm">
          {(["pour-vous", "toutes"] as const).map((v) => (
            <Link
              key={v}
              to={tab(v)}
              aria-current={view === v ? "page" : undefined}
              className={cn("rounded px-3 py-1.5", view === v ? "bg-line text-ink" : "text-muted hover:text-ink")}
            >
              {v === "pour-vous" ? "Pour vous" : "Toutes"}
            </Link>
          ))}
        </nav>
        <Form method="get" onChange={(e) => submit(e.currentTarget, { replace: true })} className="flex flex-wrap gap-2 text-sm">
          <input type="hidden" name="vue" value={view} />
          <Select label="Rayon" name="rayon" defaultValue={radius === null ? "tout" : String(radius)}>
            {RADIUS_OPTIONS.map((r) => (
              <option key={String(r)} value={r === null ? "tout" : r}>
                {r === null ? "Toute la France" : `${r} km`}
              </option>
            ))}
          </Select>
          <Select label="Catégorie" name="categorie" defaultValue={category}>
            <option value="">Toutes les catégories</option>
            {AD_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
          {view === "toutes" && (
            <>
              <Select label="Instrument" name="instrument" defaultValue={seeking}>
                <option value="">Tous les instruments</option>
                {LOOKING_FOR_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </Select>
              <Select label="Style" name="style" defaultValue={genre}>
                <option value="">Tous les styles</option>
                {GENRES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </Select>
            </>
          )}
          <noscript>
            <button type="submit" className={buttonClass.small}>
              Filtrer
            </button>
          </noscript>
        </Form>
      </div>

      <div className="mt-6">
        {ads.length === 0 ? (
          <EmptyState>
            {view === "pour-vous"
              ? total > 0
                ? "Aucune annonce ne vous concerne directement dans ce rayon. Élargissez le rayon ou regardez toutes les annonces."
                : "Aucune annonce dans ce rayon pour l'instant."
              : "Aucune annonce ne correspond à ces filtres."}
          </EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {ads.map((ad) => (
              <li key={ad.id}>
                <AdCard ad={ad} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
