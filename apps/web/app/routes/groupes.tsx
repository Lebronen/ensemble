import { GENRES } from "@app/shared";
import { Check, MapPin, Plus, Users, X } from "lucide-react";
import { data, Form, Link, useNavigation } from "react-router";
import { Alert } from "~/components/form";
import {
  buttonClass,
  EmptyState,
  PageHeader,
  Pill,
  Section,
} from "~/components/page";
import {
  BAND_COLUMNS,
  type BandRow,
  myBands,
  rpcError,
  UUID,
} from "~/lib/bands.server";
import { text } from "~/lib/forms";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/groupes";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("bands.title") },
];

/** Changement concernant le membre dans un de ses groupes (voir la fonction `my_band_events`). */
export type BandEvent = {
  kind: "band_admin" | "band_unadmin" | "band_removed" | "band_deleted";
  band_id: string | null;
  band_name: string | null;
  actor_name: string | null;
  created_at: string;
  is_new: boolean;
};

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const url = new URL(request.url);
  const genre = url.searchParams.get("style") ?? "";
  // Heure prise avant les lectures : ce qui arrive pendant le chargement restera nouveau.
  const visitedAt = new Date().toISOString();
  const [mine, { data: events, error: eventsError }] = await Promise.all([
    myBands(supabase, user.id),
    supabase.rpc("my_band_events", { p_limit: 10 }),
  ]);
  // Les nouveautés sont lues : la pastille « Groupes » s'éteint (sauf invitations en attente).
  if (!eventsError) {
    const { error } = await supabase
      .from("private_profiles")
      .update({ bands_seen_at: visitedAt })
      .eq("id", user.id);
    if (error)
      console.error(
        "Visite des groupes non notée :",
        error.code,
        error.message,
      );
  }

  let query = supabase
    .from("bands")
    .select(BAND_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(60);
  if (GENRES.some((g) => g.id === genre))
    query = query.contains("genres", [genre]);
  const { data: bands } = await query;
  const mineIds = new Set(mine.map((m) => m.band.id));

  return data(
    {
      genre,
      events: eventsError ? [] : ((events ?? []) as BandEvent[]),
      invitations: mine.filter((m) => m.status === "invited"),
      memberships: mine.filter((m) => m.status === "active"),
      others: ((bands ?? []) as BandRow[]).filter((b) => !mineIds.has(b.id)),
    },
    { headers },
  );
}

/** Réponse à une invitation. */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  const band = text(formData, "band");
  const intent = text(formData, "intent");
  if (!UUID.test(band) || !["accept", "decline"].includes(intent))
    return data({ error: "bands.invalid" }, { status: 400, headers });
  if (!withinLimits([[`bands:${user.id}`, 60, 10 * MINUTE]]))
    return data(
      { error: "bands.tooMany" },
      { status: 429, headers },
    );
  const { error } = await supabase.rpc("answer_band_invitation", {
    p_band: band,
    p_accept: intent === "accept",
  });
  if (error) return data({ error: rpcError(error) }, { status: 400, headers });
  return data({ error: null }, { headers });
}

export default function Bands({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { invitations, memberships, others, genre, events } = loaderData;
  const busy = useNavigation().state === "submitting";
  const { t, rich, label, fmt } = useI18n();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={t("bands.title")}
        subtitle={t("bands.subtitle")}
        actions={
          <Link to="/groupes/nouveau" className={buttonClass.primary}>
            <Plus size={16} /> {t("bands.create")}
          </Link>
        }
      />
      {actionData?.error && (
        <div className="mt-6">
          <Alert>{actionData.error}</Alert>
        </div>
      )}

      {invitations.length > 0 && (
        <Section title={t("bands.invitations")}>
          <ul className="space-y-3">
            {invitations.map(({ band }) => (
              <li
                key={band.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/50 bg-accent/5 p-4"
              >
                <p>
                  {rich(
                    "bands.invited",
                    {
                      band: (c) => (
                        <Link
                          to={`/groupes/${band.id}`}
                          className="font-semibold underline"
                        >
                          {c}
                        </Link>
                      ),
                    },
                    { name: band.name },
                  )}
                </p>
                <Form method="post" className="flex gap-2">
                  <input type="hidden" name="band" value={band.id} />
                  <button
                    type="submit"
                    name="intent"
                    value="accept"
                    disabled={busy}
                    className={buttonClass.primary}
                  >
                    <Check size={16} /> {t("bands.join")}
                  </button>
                  <button
                    type="submit"
                    name="intent"
                    value="decline"
                    disabled={busy}
                    className={buttonClass.secondary}
                  >
                    <X size={16} /> {t("bands.refuse")}
                  </button>
                </Form>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {events.length > 0 && (
        <Section
          title={t("bands.news")}
          description={t("bands.newsDesc")}
        >
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
            {events.map((e) => (
              <li
                key={`${e.kind}-${e.band_id}-${e.created_at}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <p>
                  <BandEventText event={e} />
                </p>
                <div className="flex items-center gap-2">
                  {e.is_new && <Pill tone="new">{t("bands.newTag")}</Pill>}
                  <span className="text-xs text-muted">
                    {fmt.shortDate(e.created_at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t("bands.mine")}>
        {memberships.length === 0 ? (
          <EmptyState>{t("bands.noneMine")}</EmptyState>
        ) : (
          <BandGrid
            bands={memberships.map((m) => ({
              ...m.band,
              badge: m.role === "admin" ? t("bands.admin") : t("bands.member"),
            }))}
          />
        )}
      </Section>

      <Section title={t("bands.discover")}>
        <Form
          method="get"
          className="mb-4 flex flex-wrap gap-2 text-sm"
          onChange={(e) => e.currentTarget.requestSubmit()}
        >
          <label className="flex items-center gap-2">
            <span className="sr-only">{t("bands.style")}</span>
            <select
              name="style"
              defaultValue={genre}
              className="rounded-md border border-line bg-panel px-2 py-1.5 text-ink"
            >
              <option value="">{t("bands.allStyles")}</option>
              {GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {label("genre", g.id)}
                </option>
              ))}
            </select>
          </label>
        </Form>
        {others.length === 0 ? (
          <EmptyState>{t("bands.noneOthers")}</EmptyState>
        ) : (
          <BandGrid bands={others} />
        )}
      </Section>
    </div>
  );
}

type BandSummary = {
  id: string;
  name: string;
  city: string | null;
  genres: string[];
  seeking?: string[];
  badge?: string;
};

function BandGrid({ bands }: { bands: BandSummary[] }) {
  const { t, option, instrument, fmt } = useI18n();
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {bands.map((band) => (
        <li key={band.id}>
          <Link
            to={`/groupes/${band.id}`}
            className="block h-full rounded-xl border border-line bg-panel p-4 transition hover:border-accent/60"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="flex items-center gap-2 font-semibold">
                <Users size={16} className="shrink-0 text-muted" />
                {band.name}
              </h3>
              {band.badge && <Pill tone="accent">{band.badge}</Pill>}
            </div>
            {band.city && (
              <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                <MapPin size={14} /> {band.city}
              </p>
            )}
            {band.genres.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {band.genres.map((g) => (
                  <Pill key={g}>{option(g)}</Pill>
                ))}
              </div>
            )}
            {band.seeking && band.seeking.length > 0 && (
              <p className="mt-3 text-sm">
                {t("bands.seeking", {
                  what: fmt.list(band.seeking.map((s) => instrument(s))),
                })}
              </p>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Phrase décrivant un changement ; lien vers le groupe s'il existe encore et qu'on y a accès. */
function BandEventText({ event }: { event: BandEvent }) {
  const { t, rich } = useI18n();
  const who = event.actor_name ?? t("bands.event.someone");
  const name = event.band_name ?? t("bands.event.aBand");
  const linked = event.band_id && event.kind !== "band_deleted";
  return rich(
    `bands.event.${event.kind}`,
    {
      band: (c) =>
        linked ? (
          <Link
            to={`/groupes/${event.band_id}`}
            className="font-semibold underline-offset-2 hover:underline"
          >
            {c}
          </Link>
        ) : (
          <span className="font-semibold">{c}</span>
        ),
    },
    { who, name },
  );
}
