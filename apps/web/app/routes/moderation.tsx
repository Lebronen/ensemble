import { REPORT_REASONS } from "@app/shared";
import { data, Link, useSearchParams } from "react-router";
import { EmptyState, PageHeader, Pill } from "~/components/page";
import { shortDate } from "~/lib/dates";
import { REPORT_STATUS_LABELS } from "~/lib/moderation";
import { requireModerator } from "~/lib/moderation.server";
import { moderationReports } from "~/lib/moderation-reports.server";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/moderation";

export const meta: Route.MetaFunction = () => [{ title: "Modération" }];

export async function loader({ request }: Route.LoaderArgs) {
  const { admin, headers } = await requireModerator(request);
  const all = new URL(request.url).searchParams.get("vue") === "tous";
  const reports = await moderationReports(admin);
  return data(
    {
      all,
      open: reports.filter((r) => r.status === "ouvert").length,
      reports: all ? reports : reports.filter((r) => r.status === "ouvert"),
    },
    { headers },
  );
}

export default function Moderation({ loaderData }: Route.ComponentProps) {
  const { all, open, reports } = loaderData;
  const [searchParams] = useSearchParams();
  const done = searchParams.get("info") === "classe";
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Modération"
        subtitle={`${open} signalement${open > 1 ? "s" : ""} à traiter.`}
      />
      {done && (
        <p
          role="status"
          className="mt-6 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          Signalement classé.
        </p>
      )}
      <nav
        aria-label="Affichage"
        className="mt-6 flex w-fit rounded-md border border-line p-0.5 text-sm"
      >
        {[
          { to: "/moderation", label: "À traiter", current: !all },
          { to: "/moderation?vue=tous", label: "Tous", current: all },
        ].map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={tab.current ? "page" : undefined}
            className={cn(
              "rounded px-3 py-1.5",
              tab.current ? "bg-line text-ink" : "text-muted hover:text-ink",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <div className="mt-6">
        {reports.length === 0 ? (
          <EmptyState>
            {all ? "Aucun signalement." : "Rien à traiter pour l'instant."}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
            {reports.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/moderation/${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-line/40"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {REPORT_REASONS.find((x) => x.id === r.reason)?.label ??
                        r.reason}
                    </p>
                    <p className="truncate text-sm text-muted">
                      {r.ad_id
                        ? `Annonce « ${r.ad_title ?? ""} »`
                        : r.message_id
                          ? "Message"
                          : "Profil"}
                      {" · "}visant {r.reported_name ?? "un compte supprimé"}
                      {r.reports_against > 1
                        ? ` (${r.reports_against} signalements)`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">
                      {shortDate(r.created_at)}
                    </span>
                    <Pill tone={r.status === "ouvert" ? "accent" : "neutral"}>
                      {REPORT_STATUS_LABELS[r.status]}
                    </Pill>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
