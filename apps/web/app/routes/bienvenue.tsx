import { data, Link } from "react-router";
import { AuthShell } from "~/components/form";
import { MediaManager } from "~/components/media-manager";
import { mediaByProfile } from "~/lib/media.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/bienvenue";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.welcome.metaTitle") },
];

/** Première étape après la confirmation de l'adresse : ajouter photos, vocaux et vidéos (facultatif). */
export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const media = await mediaByProfile(supabase, [user.id]);
  return data({ media: media[user.id] ?? [] }, { headers });
}

export default function Welcome({ loaderData }: Route.ComponentProps) {
  const { t } = useI18n();
  return (
    <AuthShell
      title={t("auth.welcome.title")}
      subtitle={t("auth.welcome.subtitle")}
    >
      <MediaManager media={loaderData.media} />
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <Link
          to="/"
          className="rounded-md bg-accent px-4 py-2.5 font-medium text-black hover:brightness-110"
        >
          {t("auth.welcome.continue")}
        </Link>
        <Link to="/" className="text-sm text-muted hover:text-ink">
          {t("auth.welcome.skip")}
        </Link>
      </div>
      <p className="mt-4 text-xs text-muted">
        {t("auth.welcome.later")}
      </p>
    </AuthShell>
  );
}
