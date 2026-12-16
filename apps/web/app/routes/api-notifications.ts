import { NOTIFICATION_SETTINGS } from "@app/shared/notifications";
import { data } from "react-router";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-notifications";

export type NotificationSettingsResult = { ok: boolean; error?: string };

/** Enregistre les choix de notifications par e-mail du membre connecté. */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { user, supabase, headers } = await getUser(request);
  if (!user)
    return data<NotificationSettingsResult>(
      { ok: false, error: "Connectez-vous pour continuer." },
      { status: 401, headers },
    );
  if (!withinLimits([[`notif-settings:${user.id}`, 60, 10 * MINUTE]])) {
    return data<NotificationSettingsResult>(
      {
        ok: false,
        error: "Trop de modifications. Réessayez dans quelques minutes.",
      },
      { status: 429, headers },
    );
  }
  const formData = await request.formData();
  const settings = Object.fromEntries(
    NOTIFICATION_SETTINGS.map((s) => [s.id, formData.get(s.id) === "on"]),
  );
  const { error } = await supabase
    .from("private_profiles")
    .update(settings)
    .eq("id", user.id);
  if (error) {
    console.error(
      "Réglages de notification non enregistrés :",
      error.code,
      error.message,
    );
    return data<NotificationSettingsResult>(
      { ok: false, error: "L'enregistrement a échoué. Réessayez." },
      { status: 500, headers },
    );
  }
  return data<NotificationSettingsResult>({ ok: true }, { headers });
}

export function loader() {
  return new Response("Méthode non autorisée", { status: 405 });
}
