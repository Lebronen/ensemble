import { data, Link } from "react-router";
import { AuthShell } from "~/components/form";
import { MediaManager } from "~/components/media-manager";
import { mediaByProfile } from "~/lib/media.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/bienvenue";

export const meta: Route.MetaFunction = () => [{ title: "Bienvenue" }];

/** Première étape après la confirmation de l'adresse : ajouter photos, vocaux et vidéos (facultatif). */
export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const media = await mediaByProfile(supabase, [user.id]);
  return data({ media: media[user.id] ?? [] }, { headers });
}

export default function Welcome({ loaderData }: Route.ComponentProps) {
  return (
    <AuthShell
      title="Bienvenue !"
      subtitle="Votre compte est activé. Pour vous présenter, ajoutez une photo, un extrait de ce que vous jouez ou une vidéo. Quand vous répondez à une annonce, son auteur voit votre profil : les profils avec médias sont bien plus souvent acceptés."
    >
      <MediaManager media={loaderData.media} />
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <Link
          to="/annonces"
          className="rounded-md bg-accent px-4 py-2.5 font-medium text-black hover:brightness-110"
        >
          Voir les annonces
        </Link>
        <Link to="/annonces" className="text-sm text-muted hover:text-ink">
          Passer cette étape
        </Link>
      </div>
      <p className="mt-4 text-xs text-muted">
        Vous pourrez ajouter ou supprimer vos médias à tout moment depuis « Mon
        profil ».
      </p>
    </AuthShell>
  );
}
