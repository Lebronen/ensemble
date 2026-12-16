import { data, Form, Link, redirect } from "react-router";
import { Alert, AuthShell } from "~/components/form";
import { text } from "~/lib/forms";
import {
  deleteAdFiles,
  deleteAllBandFiles,
  deleteAllMediaFiles,
} from "~/lib/media.server";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/supprimer-mon-compte";

const CONFIRMATION = "SUPPRIMER";

export const meta: Route.MetaFunction = () => [
  { title: "Supprimer mon compte" },
];

export async function loader({ request }: Route.LoaderArgs) {
  const { headers } = await requireUser(request);
  return data(null, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  if (text(formData, "confirmation").trim().toUpperCase() !== CONFIRMATION) {
    return data(
      { error: `Tapez ${CONFIRMATION} pour confirmer.` },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`delete:${user.id}`, 5, HOUR]])) {
    return data(
      { error: "Trop de tentatives. Réessayez plus tard." },
      { status: 429, headers },
    );
  }

  // Les fichiers (photos, vocaux, vidéos) ne sont pas supprimés en cascade par la base : on les efface d'abord.
  await deleteAllMediaFiles(supabase, user.id);
  const { data: myAds } = await supabase
    .from("ads")
    .select("id")
    .eq("author_id", user.id);
  await deleteAdFiles(
    supabase,
    ((myAds ?? []) as Array<{ id: string }>).map((a) => a.id),
  );
  // Un groupe dont on est le dernier membre inscrit disparaît avec le compte : on efface aussi ses fichiers.
  const { data: memberships } = await supabase
    .from("band_members")
    .select("band_id")
    .eq("profile_id", user.id)
    .eq("status", "active");
  for (const { band_id } of (memberships ?? []) as Array<{ band_id: string }>) {
    const { count } = await supabase
      .from("band_members")
      .select("id", { count: "exact", head: true })
      .eq("band_id", band_id)
      .eq("status", "active")
      .not("profile_id", "is", null);
    if (count === 1) await deleteAllBandFiles(supabase, band_id);
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    console.error(
      "Suppression de compte impossible :",
      error.code,
      error.message,
    );
    return data(
      { error: "La suppression a échoué. Réessayez ou contactez-nous." },
      { status: 500, headers },
    );
  }
  // Le compte n'existe plus : on efface aussi les cookies de session de ce navigateur.
  await supabase.auth.signOut({ scope: "local" });
  return redirect("/?info=compte-supprime", { headers });
}

export default function DeleteAccount({ actionData }: Route.ComponentProps) {
  return (
    <AuthShell title="Supprimer mon compte">
      <p>La suppression est immédiate et définitive. Elle efface :</p>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-muted">
        <li>
          votre compte, votre profil, votre adresse e-mail, vos photos, vocaux
          et vidéos ;
        </li>
        <li>
          toutes vos conversations, y compris chez les personnes avec qui vous
          avez échangé ;
        </li>
        <li>vos annonces et vos réponses aux annonces ;</li>
        <li>
          votre place dans vos groupes (un groupe dont vous êtes le dernier
          membre inscrit est supprimé) ;
        </li>
        <li>les personnes que vous avez bloquées.</li>
      </ul>
      <p className="mt-3 text-sm text-muted">
        Les signalements qui vous concernent sont conservés un an, sans lien
        avec votre compte. Pensez à{" "}
        <a href="/api/mes-donnees" className="text-accent underline">
          télécharger vos données
        </a>{" "}
        avant.
      </p>
      {actionData?.error && (
        <div className="mt-6">
          <Alert>{actionData.error}</Alert>
        </div>
      )}
      <Form method="post" className="mt-6 space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">
            Tapez <strong>{CONFIRMATION}</strong> pour confirmer
          </span>
          <input
            name="confirmation"
            autoComplete="off"
            required
            className="w-full rounded-md border border-line bg-panel px-3 py-2 text-ink outline-none focus:border-red-400"
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="rounded-md bg-red-500 px-4 py-2.5 font-medium text-white hover:bg-red-400"
          >
            Supprimer définitivement mon compte
          </button>
          <Link
            to="/mon-profil"
            className="rounded-md px-4 py-2.5 text-muted hover:text-ink"
          >
            Annuler
          </Link>
        </div>
      </Form>
    </AuthShell>
  );
}
