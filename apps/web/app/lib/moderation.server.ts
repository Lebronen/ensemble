import type { User } from "@supabase/supabase-js";
import { redirect } from "react-router";
import { adminClient } from "./admin.server";
import { sendEmail, simpleEmail, siteUrl } from "./mail.server";
import { requireUser } from "./supabase.server";

/**
 * Modération. Les modérateurs sont désignés par leur adresse e-mail dans la variable d'environnement
 * MODERATEURS (adresses séparées par des virgules). Les actions de modération passent par le client
 * du serveur (clé secrète), après vérification que la personne connectée est bien modératrice.
 */

export function moderatorEmails(): string[] {
  return (process.env.MODERATEURS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes("@"));
}

export function isModerator(user: Pick<User, "email"> | null): boolean {
  const email = user?.email?.toLowerCase();
  return Boolean(email && moderatorEmails().includes(email));
}

/** Modérateur connecté et client du serveur ; sinon, retour à l'accueil. */
export async function requireModerator(request: Request) {
  const session = await requireUser(request);
  const admin = adminClient();
  if (!isModerator(session.user) || !admin) {
    throw redirect("/", { headers: session.headers });
  }
  return { ...session, admin };
}

export const REPORT_STATUS_LABELS = {
  ouvert: "À traiter",
  traite: "Traité",
  rejete: "Sans suite",
} as const;

/** Prévient chaque modérateur d'un nouveau signalement. Ne bloque jamais le membre qui signale. */
export async function alertModerators(summary: string) {
  const recipients = moderatorEmails();
  if (recipients.length === 0) {
    console.warn(
      "[modération] Nouveau signalement, mais MODERATEURS n'est pas configurée.",
    );
    return;
  }
  await Promise.allSettled(
    recipients.map((to) =>
      sendEmail(
        simpleEmail({
          to,
          subject: "Nouveau signalement sur Ensemble",
          paragraphs: [summary, "Merci de le traiter dès que possible."],
          action: {
            label: "Ouvrir la modération",
            url: `${siteUrl()}/moderation`,
          },
        }),
      ).catch((error) =>
        console.error(`[modération] Alerte non envoyée à ${to} :`, error),
      ),
    ),
  );
}

/** Durées de suspension proposées, en jours (null : définitive). */
export const SUSPENSION_OPTIONS = [
  { value: "1", label: "1 jour", days: 1 },
  { value: "7", label: "7 jours", days: 7 },
  { value: "30", label: "30 jours", days: 30 },
  { value: "definitive", label: "Définitive (bannissement)", days: null },
] as const;

/** Une suspension définitive est enregistrée comme allant jusqu'à cette date. */
export const PERMANENT_UNTIL = "9999-12-31T00:00:00Z";
