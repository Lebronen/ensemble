import { ArrowLeft, Plus } from "lucide-react";
import { data, Link } from "react-router";
import {
  buttonClass,
  EmptyState,
  PageHeader,
  Pill,
  Section,
} from "~/components/page";
import { RESPONSE_STATUS_LABELS } from "~/lib/ads";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/mes-annonces";
import { metaI18n, useI18n } from "~/lib/i18n";

type MyAdRow = {
  id: string;
  title: string;
  category: string;
  status: "open" | "closed";
  created_at: string;
  expires_at: string;
  band: { name: string } | null;
};
type ResponseRow = {
  id: string;
  ad_id: string | null;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  decided_at: string | null;
};

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("ads.mine.ads") },
];

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  // Heure prise avant les lectures : ce qui arrive pendant le chargement restera nouveau.
  const visitedAt = new Date().toISOString();
  // Dernière visite : ce qui est arrivé depuis est signalé comme nouveau (puis la date est mise à jour).
  const { data: seen } = await supabase
    .from("private_profiles")
    .select("ads_seen_at")
    .eq("id", user.id)
    .maybeSingle<{ ads_seen_at: string }>();
  const seenAt = seen?.ads_seen_at
    ? new Date(seen.ads_seen_at).getTime()
    : null;
  const isNew = (date: string | null) =>
    seenAt !== null && date !== null && new Date(date).getTime() > seenAt;

  // Lecture directe : la base ne renvoie que ses annonces et celles des groupes que l'on administre.
  const [{ data: ads }, { data: sent }] = await Promise.all([
    supabase
      .from("ads")
      .select(
        "id, title, category, status, created_at, expires_at, band:bands(name)",
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("ad_responses")
      .select("id, ad_id, status, created_at, decided_at")
      .eq("responder_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const myAds = (ads ?? []) as unknown as MyAdRow[];

  const { data: received } = myAds.length
    ? await supabase
        .from("ad_responses")
        .select("ad_id, status, created_at")
        .in(
          "ad_id",
          myAds.map((a) => a.id),
        )
    : { data: [] };
  const counts = new Map<
    string,
    { total: number; pending: number; fresh: number }
  >();
  for (const r of (received ?? []) as Array<{
    ad_id: string;
    status: string;
    created_at: string;
  }>) {
    const c = counts.get(r.ad_id) ?? { total: 0, pending: 0, fresh: 0 };
    c.total += 1;
    if (r.status === "pending") c.pending += 1;
    if (r.status === "pending" && isNew(r.created_at)) c.fresh += 1;
    counts.set(r.ad_id, c);
  }

  // Titre des annonces auxquelles on a répondu (via ad_detail, qui respecte les blocages).
  const responses = await Promise.all(
    ((sent ?? []) as ResponseRow[]).map(async (r) => {
      if (!r.ad_id) return { ...r, title: null as string | null, fresh: false };
      const { data: detail } = await supabase.rpc("ad_detail", {
        p_ad: r.ad_id,
      });
      return {
        ...r,
        title: ((detail ?? []) as Array<{ title: string }>)[0]?.title ?? null,
        fresh: r.status === "accepted" && isNew(r.decided_at),
      };
    }),
  );

  if (seenAt !== null) {
    const { error } = await supabase
      .from("private_profiles")
      .update({ ads_seen_at: visitedAt })
      .eq("id", user.id);
    if (error)
      console.error(
        "Visite des annonces non notée :",
        error.code,
        error.message,
      );
  }

  const now = Date.now();
  return data(
    {
      ads: myAds.map((a) => ({
        id: a.id,
        title: a.title,
        band: a.band?.name ?? null,
        category: a.category,
        createdAt: a.created_at,
        state:
          a.status === "closed"
            ? ("closed" as const)
            : new Date(a.expires_at).getTime() <= now
              ? ("expired" as const)
              : ("online" as const),
        ...(counts.get(a.id) ?? { total: 0, pending: 0, fresh: 0 }),
      })),
      responses,
    },
    { headers },
  );
}

export default function MyAds({ loaderData }: Route.ComponentProps) {
  const { ads, responses } = loaderData;
  const { t, label, fmt } = useI18n();
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/annonces"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={14} className="rtl:rotate-180" /> {t("ads.detail.back")}
      </Link>
      <PageHeader
        title={t("ads.mine.title")}
        actions={
          <Link to="/annonces/nouvelle" className={buttonClass.primary}>
            <Plus size={16} /> {t("ads.mine.publish")}
          </Link>
        }
      />

      <Section
        title={t("ads.mine.ads")}
        description={t("ads.mine.adsDesc")}
      >
        {ads.length === 0 ? (
          <EmptyState>{t("ads.mine.noAds")}</EmptyState>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
            {ads.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/annonces/${a.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-line/40"
                >
                  <div>
                    <p className="font-medium">{a.title}</p>
                    <p className="text-sm text-muted">
                      {label("category", a.category)} ·{" "}
                      {a.band ? `${a.band} · ` : ""}
                      {fmt.shortDate(a.createdAt)} · {t(`ads.mine.${a.state}`)}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {a.fresh > 0 && (
                      <Pill tone="new">
                        {t("ads.mine.fresh", { count: a.fresh })}
                      </Pill>
                    )}
                    {a.pending > 0 && (
                      <Pill tone="accent">
                        {t("ads.mine.pending", { count: a.pending })}
                      </Pill>
                    )}
                    <Pill>
                      {t("ads.mine.total", { count: a.total })}
                    </Pill>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t("ads.mine.responses")}>
        {responses.length === 0 ? (
          <EmptyState>{t("ads.mine.noResponses")}</EmptyState>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
            {responses.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                {r.title && r.ad_id ? (
                  <Link
                    to={`/annonces/${r.ad_id}`}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {r.title}
                  </Link>
                ) : (
                  <span className="text-muted">{t("ads.mine.deleted")}</span>
                )}
                <div className="flex items-center gap-2">
                  {r.fresh && <Pill tone="new">{t("ads.mine.new")}</Pill>}
                  <span className="text-xs text-muted">
                    {fmt.shortDate(r.created_at)}
                  </span>
                  <Pill tone={r.status === "accepted" ? "accent" : "neutral"}>
                    {t(RESPONSE_STATUS_LABELS[r.status])}
                  </Pill>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
