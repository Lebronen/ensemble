import { LIKE_MESSAGE_MAX_LENGTH } from "@app/shared";
import { data } from "react-router";
import { text } from "~/lib/forms";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-swipe";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SwipeResponse = { ok: true; matched: boolean } | { ok: false; error: string };

/** Enregistre un like (« Intéressé »), avec un message facultatif, ou un refus (« Passer »), et indique s'il y a match. */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { user, supabase, headers } = await getUser(request);
  if (!user) return data<SwipeResponse>({ ok: false, error: "Connectez-vous pour continuer." }, { status: 401, headers });

  const formData = await request.formData();
  const target = text(formData, "target");
  const choice = text(formData, "action");
  const message = text(formData, "message").trim();
  if (message.length > LIKE_MESSAGE_MAX_LENGTH || (message && choice !== "like")) {
    return data<SwipeResponse>({ ok: false, error: `Message trop long (${LIKE_MESSAGE_MAX_LENGTH} caractères maximum).` }, { status: 400, headers });
  }
  if (!UUID.test(target) || (choice !== "like" && choice !== "pass") || target === user.id) {
    return data<SwipeResponse>({ ok: false, error: "Requête invalide." }, { status: 400, headers });
  }
  if (!withinLimits([[`swipe:${user.id}`, 600, HOUR]])) {
    return data<SwipeResponse>({ ok: false, error: "Trop d'actions. Faites une pause et réessayez plus tard." }, { status: 429, headers });
  }

  const { data: matched, error } = await supabase.rpc("record_swipe", {
    p_target: target,
    p_action: choice,
    p_message: message || null,
  });
  if (error) {
    console.error("Enregistrement du swipe impossible :", error.message);
    return data<SwipeResponse>({ ok: false, error: "Votre choix n'a pas pu être enregistré." }, { status: 500, headers });
  }
  return data<SwipeResponse>({ ok: true, matched: matched === true }, { headers });
}

export function loader() {
  return new Response("Méthode non autorisée", { status: 405 });
}
