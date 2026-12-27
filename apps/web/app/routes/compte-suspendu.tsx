import { Link } from "react-router";
import { AuthShell } from "~/components/form";
import { PERMANENT_UNTIL } from "~/lib/moderation";
import type { Route } from "./+types/compte-suspendu";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.suspended.title") },
];

export function loader({ request }: Route.LoaderArgs) {
  const until = new URL(request.url).searchParams.get("jusqu");
  const date = until ? new Date(until) : null;
  if (!date || Number.isNaN(date.getTime())) return { until: null };
  return {
    until:
      date.getTime() >= new Date(PERMANENT_UNTIL).getTime() - 86_400_000
        ? "definitive"
        : date.toISOString(),
  };
}

export default function SuspendedAccount({ loaderData }: Route.ComponentProps) {
  const { until } = loaderData;
  const { t, rich, fmt } = useI18n();
  return (
    <AuthShell title={t("auth.suspended.title")}>
      <p>
        {until === "definitive"
          ? t("auth.suspended.permanent")
          : until
            ? t("auth.suspended.until", { date: fmt.dateTime(until) })
            : t("auth.suspended.noDate")}
      </p>
      <p className="mt-4 text-muted">{t("auth.suspended.details")}</p>
      <p className="mt-4 text-muted">
        {rich("auth.suspended.contest", {
          notice: (c) => (
            <Link to="/mentions-legales" className="underline">
              {c}
            </Link>
          ),
        })}
      </p>
    </AuthShell>
  );
}
