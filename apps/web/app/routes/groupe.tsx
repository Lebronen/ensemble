import {
  ArrowLeft,
  Check,
  LogOut,
  MapPin,
  Megaphone,
  Settings,
  X,
} from "lucide-react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { Alert } from "~/components/form";
import { buttonClass, PageHeader, Pill, Section } from "~/components/page";
import { ProfileMedia } from "~/components/profile-media";
import {
  bandMembers,
  getBand,
  memberName,
  rpcError,
  UUID,
} from "~/lib/bands.server";
import { text } from "~/lib/forms";
import { mediaByBand } from "~/lib/media.server";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/groupe";
import { metaI18n, useI18n } from "~/lib/i18n";

type FeedRow = {
  id: string;
  title: string;
  band_id: string | null;
  seeking: string[];
  created_at: string;
};

export const meta: Route.MetaFunction = ({ data, matches }) => [
  { title: data ? data.band.name : metaI18n(matches).t("bands.band.metaTitle") },
];

export async function loader({ request, params }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const band = await getBand(supabase, params.id ?? "");
  if (!band) throw data("Groupe introuvable", { status: 404 });

  const [members, media, { data: feed }] = await Promise.all([
    bandMembers(supabase, band.id),
    mediaByBand(supabase, [band.id]),
    supabase.rpc("ad_feed", { p_radius_km: null, p_limit: 500 }),
  ]);
  const me = members.find((m) => m.profile_id === user.id);

  return data(
    {
      band,
      media: media[band.id] ?? [],
      members: members
        .filter((m) => m.status === "active")
        .map((m) => ({
          id: m.id,
          name: memberName(m),
          instruments: m.instruments,
          admin: m.role === "admin",
          hasAccount: m.profile_id !== null,
        })),
      myStatus: me
        ? me.status === "invited"
          ? "invited"
          : me.role === "admin"
            ? "admin"
            : "member"
        : null,
      ads: ((feed ?? []) as FeedRow[]).filter((a) => a.band_id === band.id),
    },
    { headers },
  );
}

export async function action({ request, params }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const bandId = params.id ?? "";
  if (!UUID.test(bandId)) throw data("Groupe introuvable", { status: 404 });
  const intent = text(await request.formData(), "intent");
  if (!withinLimits([[`bands:${user.id}`, 60, 10 * MINUTE]]))
    return data(
      { error: "bands.tooMany" },
      { status: 429, headers },
    );

  if (intent === "leave") {
    const { error } = await supabase.rpc("leave_band", { p_band: bandId });
    if (error)
      return data({ error: rpcError(error) }, { status: 400, headers });
    // Le groupe peut avoir disparu (dernier membre inscrit) : retour à la liste.
    return redirect("/groupes", { headers });
  }
  if (intent === "accept" || intent === "decline") {
    const { error } = await supabase.rpc("answer_band_invitation", {
      p_band: bandId,
      p_accept: intent === "accept",
    });
    if (error)
      return data({ error: rpcError(error) }, { status: 400, headers });
    return intent === "accept"
      ? data({ error: null }, { headers })
      : redirect("/groupes", { headers });
  }
  return data({ error: "bands.invalid" }, { status: 400, headers });
}

export default function Band({ loaderData, actionData }: Route.ComponentProps) {
  const { band, media, members, myStatus, ads } = loaderData;
  const busy = useNavigation().state === "submitting";
  const { t, option, instrument, fmt } = useI18n();
  const confirmLeave = (e: React.FormEvent) => {
    if (!window.confirm(t("bands.band.leaveConfirm", { name: band.name })))
      e.preventDefault();
  };
  const lower = (ids: string[]) =>
    fmt.list(ids.map((i) => instrument(i).toLocaleLowerCase()));

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        to="/groupes"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={14} className="rtl:rotate-180" /> {t("bands.band.back")}
      </Link>
      <PageHeader
        title={band.name}
        subtitle={
          band.city && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} /> {band.city}
            </span>
          )
        }
        actions={
          <>
            {myStatus === "admin" && (
              <>
                <Link
                  to={`/annonces/nouvelle?groupe=${band.id}`}
                  className={buttonClass.secondary}
                >
                  <Megaphone size={16} /> {t("bands.band.postAd")}
                </Link>
                <Link
                  to={`/groupes/${band.id}/gerer`}
                  className={buttonClass.primary}
                >
                  <Settings size={16} /> {t("bands.band.manage")}
                </Link>
              </>
            )}
            {(myStatus === "member" || myStatus === "admin") && (
              <Form method="post" onSubmit={confirmLeave}>
                <button
                  type="submit"
                  name="intent"
                  value="leave"
                  disabled={busy}
                  className={buttonClass.secondary}
                >
                  <LogOut size={16} /> {t("bands.band.leave")}
                </button>
              </Form>
            )}
          </>
        }
      />
      {actionData?.error && (
        <div className="mt-6">
          <Alert>{actionData.error}</Alert>
        </div>
      )}

      {myStatus === "invited" && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/50 bg-accent/5 p-4">
          <p>{t("bands.band.invited")}</p>
          <Form method="post" className="flex gap-2">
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
        </div>
      )}

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_280px]">
        <div className="min-w-0">
          {media.length > 0 && <ProfileMedia media={media} name={band.name} />}
          {band.genres.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {band.genres.map((g) => (
                <Pill key={g}>{option(g)}</Pill>
              ))}
            </div>
          )}
          {band.bio && <p className="mt-4 whitespace-pre-line">{band.bio}</p>}
        </div>

        <aside className="space-y-6">
          <div className="rounded-xl border border-line bg-panel p-4">
            <h2 className="font-semibold">{t("bands.band.members")}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {members.map((m) => (
                <li key={m.id}>
                  <span className="font-medium">
                    {m.name ?? t("bands.memberFallback")}
                  </span>
                  {m.admin && (
                    <span className="ms-1 text-xs text-muted">
                      {t("bands.band.adminTag")}
                    </span>
                  )}
                  {m.instruments.length > 0 && (
                    <span className="text-muted">
                      {" "}
                      ·{" "}
                      {lower(m.instruments)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-line bg-panel p-4">
            <h2 className="font-semibold">{t("bands.band.seeking")}</h2>
            <p className="mt-2 text-sm">
              {band.seeking.length > 0 ? (
                fmt.list(band.seeking.map((s) => instrument(s)))
              ) : (
                <span className="text-muted">{t("bands.band.complete")}</span>
              )}
            </p>
          </div>
        </aside>
      </div>

      {ads.length > 0 && (
        <Section title={t("bands.band.ads")}>
          <ul className="space-y-2">
            {ads.map((ad) => (
              <li key={ad.id}>
                <Link
                  to={`/annonces/${ad.id}`}
                  className="block rounded-lg border border-line bg-panel px-4 py-3 hover:border-accent/60"
                >
                  <span className="font-medium">{ad.title}</span>
                  <span className="text-sm text-muted">
                    {" "}
                    ·{" "}
                    {lower(ad.seeking)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
