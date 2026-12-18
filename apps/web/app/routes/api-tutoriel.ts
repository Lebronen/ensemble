import { data } from "react-router";
import { assertSameOrigin } from "~/lib/security.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-tutoriel";

export type TutorialResult = { ok: boolean };

/** Marque le tutoriel de première connexion comme vu (terminé ou passé) pour le membre connecté. */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { user, supabase, headers } = await getUser(request);
  if (!user)
    return data<TutorialResult>({ ok: false }, { status: 401, headers });

  const { error } = await supabase
    .from("private_profiles")
    .update({ tutorial_done_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("tutorial_done_at", null);
  if (error) {
    console.error(
      "Fin du tutoriel non enregistrée :",
      error.code,
      error.message,
    );
    return data<TutorialResult>({ ok: false }, { status: 500, headers });
  }
  return data<TutorialResult>({ ok: true }, { headers });
}

export function loader() {
  return new Response("Méthode non autorisée", { status: 405 });
}
