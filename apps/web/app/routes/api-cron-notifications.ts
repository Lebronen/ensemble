import { timingSafeEqual } from "node:crypto";
import { runMaintenance } from "~/lib/maintenance.server";
import { runNotifications } from "~/lib/notifications.server";
import type { Route } from "./+types/api-cron-notifications";

/** Comparaison en temps constant, pour ne rien révéler du secret par le temps de réponse. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Appelée toutes les quelques minutes par une tâche planifiée externe (cron-job.org par exemple) :
 * envoie les notifications dues, lance les tâches de conservation des données (au plus toutes les
 * 6 heures) et garde le serveur éveillé sur un hébergement gratuit.
 * Protégée par un secret : en-tête « Authorization: Bearer <CRON_SECRET> ».
 */
export async function loader({ request }: Route.LoaderArgs) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) {
    return Response.json(
      {
        ok: false,
        error: "CRON_SECRET n'est pas configuré (24 caractères minimum).",
      },
      { status: 503 },
    );
  }
  const given =
    request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!sameSecret(given, secret))
    return Response.json({ ok: false }, { status: 401 });
  const result = await runNotifications();
  const maintenance = await runMaintenance();
  return Response.json(
    { ...result, maintenance },
    {
      status: result.ok || result.skipped === "busy" ? 200 : 500,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
