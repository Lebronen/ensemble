import { REPORT_REASONS, reportSchema } from "@app/shared";
import { data } from "react-router";
import { z } from "zod";
import { text } from "~/lib/forms";
import { alertModerators } from "~/lib/moderation.server";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-safety";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SafetyIntent = "end" | "block" | "unblock" | "report";
export type SafetyResult =
  | { ok: true; intent: SafetyIntent; blocked: boolean }
  | { ok: false; error: string; errors?: Partial<Record<string, string[]>> };

/** Mettre fin à un contact, bloquer, débloquer ou signaler un membre. */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { user, supabase, headers } = await getUser(request);
  const fail = (
    error: string,
    status: number,
    errors?: Partial<Record<string, string[]>>,
  ) => data<SafetyResult>({ ok: false, error, errors }, { status, headers });
  if (!user) return fail("Connectez-vous pour continuer.", 401);

  const formData = await request.formData();
  const intent = text(formData, "intent") as SafetyIntent;
  const other = text(formData, "other");
  if (
    !UUID.test(other) ||
    other === user.id ||
    !["end", "block", "unblock", "report"].includes(intent)
  ) {
    return fail("Requête invalide.", 400);
  }
  if (!withinLimits([[`safety:${user.id}`, 60, HOUR]]))
    return fail("Trop d'actions. Réessayez plus tard.", 429);

  if (intent === "report") {
    if (!withinLimits([[`report:${user.id}`, 10, HOUR]]))
      return fail(
        "Vous avez envoyé beaucoup de signalements. Réessayez plus tard.",
        429,
      );
    const parsed = reportSchema.safeParse({
      reason: text(formData, "reason"),
      details: text(formData, "details"),
      messageId: text(formData, "messageId") || null,
      alsoBlock: formData.get("alsoBlock") === "on",
    });
    if (!parsed.success)
      return fail(
        "Certains champs sont à corriger.",
        400,
        z.flattenError(parsed.error).fieldErrors,
      );

    const { reason, details, messageId, alsoBlock } = parsed.data;
    const { error } = await supabase.rpc("report_user", {
      p_other: other,
      p_reason: reason,
      p_details: details,
      p_message_id: messageId,
    });
    if (error) {
      console.error("Signalement impossible :", error.code, error.message);
      return fail("Le signalement n'a pas pu être envoyé. Réessayez.", 500);
    }
    // L'équipe est prévenue sans faire attendre la personne qui signale.
    void alertModerators(
      `Un membre a signalé ${messageId ? "un message" : "un profil"} (motif : ${REPORT_REASONS.find((r) => r.id === reason)?.label ?? reason}).`,
    );
    if (alsoBlock) {
      const { error: blockError } = await supabase.rpc("block_user", {
        p_other: other,
      });
      if (blockError)
        console.error(
          "Blocage après signalement impossible :",
          blockError.message,
        );
      return data<SafetyResult>(
        { ok: true, intent, blocked: !blockError },
        { headers },
      );
    }
    return data<SafetyResult>(
      { ok: true, intent, blocked: false },
      { headers },
    );
  }

  const fn = {
    end: "end_contact",
    block: "block_user",
    unblock: "unblock_user",
  }[intent];
  const { error } = await supabase.rpc(fn, { p_other: other });
  if (error) {
    console.error(`Action ${intent} impossible :`, error.code, error.message);
    return fail("L'action n'a pas pu aboutir. Réessayez.", 500);
  }
  return data<SafetyResult>(
    { ok: true, intent, blocked: intent === "block" },
    { headers },
  );
}

export function loader() {
  return new Response("Méthode non autorisée", { status: 405 });
}
