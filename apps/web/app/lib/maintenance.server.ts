import { deleteAccountFiles } from "./account-files.server";
import { adminClient } from "./admin.server";
import { sendEmail, simpleEmail, siteUrl } from "./mail.server";

/**
 * Tâches de conservation des données promises par la politique de confidentialité :
 * - prévenir par e-mail les comptes inactifs depuis 23 mois ;
 * - supprimer les comptes inactifs depuis 2 ans et prévenus depuis au moins 30 jours, ainsi que les
 *   comptes jamais confirmés 30 jours après l'inscription ;
 * - supprimer les signalements traités depuis plus d'un an.
 *
 * Lancées par la tâche planifiée (/api/cron/notifications), au plus une fois toutes les 6 heures.
 */

const EVERY_MS = 6 * 3600 * 1000;
const STATE = Symbol.for("ensemble.maintenance");
const globals = globalThis as typeof globalThis & {
  [STATE]?: { lastRun: number; running: boolean };
};

export type MaintenanceResult = {
  warned: number;
  deleted: number;
  reportsPurged: number;
  skipped?: "recent" | "busy" | "disabled";
};

export async function runMaintenance(
  force = false,
): Promise<MaintenanceResult> {
  if (!globals[STATE]) globals[STATE] = { lastRun: 0, running: false };
  const state = globals[STATE];
  const empty = { warned: 0, deleted: 0, reportsPurged: 0 };
  const admin = adminClient();
  if (!admin) return { ...empty, skipped: "disabled" };
  if (state.running) return { ...empty, skipped: "busy" };
  if (!force && Date.now() - state.lastRun < EVERY_MS)
    return { ...empty, skipped: "recent" };
  state.running = true;
  state.lastRun = Date.now();
  const result = { ...empty };
  try {
    // 1. Avertissements
    const { data: toWarn, error: warnError } = await admin.rpc(
      "inactive_accounts_to_warn",
      { p_limit: 100 },
    );
    if (warnError) throw warnError;
    const warned: string[] = [];
    for (const account of (toWarn ?? []) as Array<{
      id: string;
      email: string;
      first_name: string;
    }>) {
      try {
        await sendEmail(
          simpleEmail({
            to: account.email,
            firstName: account.first_name,
            subject: "Votre compte Ensemble sera bientôt supprimé",
            paragraphs: [
              "Vous ne vous êtes pas connecté à Ensemble depuis près de deux ans. Comme le prévoit notre politique de confidentialité, votre compte et toutes ses données seront supprimés dans un mois.",
              "Pour garder votre compte, il vous suffit de vous connecter d'ici là. Si vous ne souhaitez plus l'utiliser, vous n'avez rien à faire.",
            ],
            action: { label: "Me connecter", url: `${siteUrl()}/connexion` },
          }),
        );
        warned.push(account.id);
      } catch (error) {
        console.error(
          `[maintenance] Avertissement non envoyé à ${account.email} :`,
          error,
        );
      }
    }
    if (warned.length > 0) {
      const { error } = await admin.rpc("mark_inactivity_warned", {
        p_ids: warned,
      });
      if (error) throw error;
    }
    result.warned = warned.length;

    // 2. Suppressions
    const { data: toDelete, error: deleteError } = await admin.rpc(
      "inactive_accounts_to_delete",
      { p_limit: 100 },
    );
    if (deleteError) throw deleteError;
    for (const { id } of (toDelete ?? []) as Array<{ id: string }>) {
      try {
        await deleteAccountFiles(admin, id);
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) throw error;
        result.deleted += 1;
      } catch (error) {
        console.error(`[maintenance] Compte ${id} non supprimé :`, error);
      }
    }

    // 3. Signalements traités depuis plus d'un an
    const { data: purged, error: purgeError } = await admin.rpc(
      "purge_handled_reports",
    );
    if (purgeError) throw purgeError;
    result.reportsPurged = typeof purged === "number" ? purged : 0;

    if (result.warned || result.deleted || result.reportsPurged) {
      console.info("[maintenance]", result);
    }
  } catch (error) {
    // Migration pas encore appliquée, ou base indisponible : on réessaiera au prochain passage.
    console.error("[maintenance] Erreur :", error);
    state.lastRun = 0;
  } finally {
    state.running = false;
  }
  return result;
}
