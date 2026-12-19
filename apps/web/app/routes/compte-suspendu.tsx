import { Link } from "react-router";
import { AuthShell } from "~/components/form";
import { PERMANENT_UNTIL } from "~/lib/moderation.server";
import type { Route } from "./+types/compte-suspendu";

export const meta: Route.MetaFunction = () => [{ title: "Compte suspendu" }];

const day = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Paris",
});

export function loader({ request }: Route.LoaderArgs) {
  const until = new URL(request.url).searchParams.get("jusqu");
  const date = until ? new Date(until) : null;
  if (!date || Number.isNaN(date.getTime())) return { until: null };
  return {
    until:
      date.getTime() >= new Date(PERMANENT_UNTIL).getTime() - 86_400_000
        ? "definitive"
        : day.format(date),
  };
}

export default function SuspendedAccount({ loaderData }: Route.ComponentProps) {
  const { until } = loaderData;
  return (
    <AuthShell title="Compte suspendu">
      <p>
        {until === "definitive"
          ? "Votre compte a été fermé définitivement par l'équipe de modération, pour non-respect des conditions d'utilisation."
          : `Votre compte est suspendu par l'équipe de modération${until ? ` jusqu'au ${until}` : ""}, pour non-respect des conditions d'utilisation.`}
      </p>
      <p className="mt-4 text-muted">
        Le motif vous a été envoyé par e-mail. Pendant la suspension, vos
        annonces et votre profil ne sont plus visibles et vous ne pouvez pas
        vous connecter.
      </p>
      <p className="mt-4 text-muted">
        Pour contester cette décision ou exercer vos droits sur vos données,
        écrivez-nous à l'adresse indiquée dans les{" "}
        <Link to="/mentions-legales" className="underline">
          mentions légales
        </Link>
        .
      </p>
    </AuthShell>
  );
}
