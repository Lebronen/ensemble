import { type NotificationPlan, planNotifications, type DueNotification, renderNotificationEmail } from "@app/shared/notifications";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Transporter } from "nodemailer";

/**
 * Envoi des notifications par e-mail.
 *
 * La base met les événements en file d'attente (like, match, message, annonce, invitation). Toutes les
 * minutes, le serveur relit les notifications dues, applique les choix de chaque membre et les règles de
 * regroupement (planNotifications), envoie les e-mails par SMTP et enregistre le résultat.
 *
 * Variables d'environnement (apps/web/.env) :
 * - SUPABASE_SECRET_KEY : clé secrète (« service_role ») ; sans elle, les notifications sont désactivées ;
 * - SMTP_USER, SMTP_PASS (et SMTP_HOST, SMTP_PORT, MAIL_FROM si besoin) : sans elles, les e-mails sont
 *   seulement affichés dans le terminal ;
 * - PUBLIC_URL : adresse du site utilisée dans les liens des e-mails.
 */

const INTERVAL_MS = 60_000;
const RETRY_DELAY_MS = 10 * 60_000;
const STATE = Symbol.for("ensemble.notifications");

type WorkerState = { timer: NodeJS.Timeout; running: boolean };
const globals = globalThis as typeof globalThis & { [STATE]?: WorkerState };

/** Démarre l'envoi périodique (une seule fois par processus, même après un rechargement à chaud). */
export function startNotificationWorker() {
  if (globals[STATE]) return;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.warn("[notifications] SUPABASE_SECRET_KEY absente de apps/web/.env : les e-mails de notification sont désactivés.");
    globals[STATE] = { timer: setTimeout(() => {}, 0), running: false };
    return;
  }
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const state: WorkerState = {
    running: false,
    timer: setInterval(() => void tick(admin, state), INTERVAL_MS),
  };
  state.timer.unref?.();
  globals[STATE] = state;
  setTimeout(() => void tick(admin, state), 5_000).unref?.();
}

let transporter: Transporter | null | undefined;

/** Connexion SMTP (Gmail par défaut). null : pas d'identifiants, les e-mails sont affichés dans le terminal. */
async function getTransporter(): Promise<Transporter | null> {
  if (transporter !== undefined) return transporter;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    console.warn("[notifications] SMTP_USER / SMTP_PASS absents de apps/web/.env : les e-mails sont affichés ici au lieu d'être envoyés.");
    transporter = null;
    return null;
  }
  try {
    const nodemailer = await import("nodemailer");
    const port = Number(process.env.SMTP_PORT ?? 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.gmail.com",
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user, pass },
    });
  } catch (error) {
    console.error("[notifications] Module nodemailer introuvable (lancez « pnpm install ») :", error);
    transporter = null;
  }
  return transporter;
}

async function tick(admin: SupabaseClient, state: WorkerState) {
  if (state.running) return;
  state.running = true;
  try {
    const { data, error } = await admin.rpc("due_notifications", { p_limit: 200 });
    if (error) {
      // Migration pas encore appliquée, ou base arrêtée : on réessaiera à la prochaine minute.
      if (error.code !== "PGRST202") console.error("[notifications] Lecture impossible :", error.code, error.message);
      return;
    }
    const rows = (data ?? []) as DueNotification[];
    if (rows.length === 0) return;
    await deliver(admin, planNotifications(rows));
  } catch (error) {
    console.error("[notifications] Erreur :", error);
  } finally {
    state.running = false;
  }
}

async function deliver(admin: SupabaseClient, plan: NotificationPlan) {
  const smtp = await getTransporter();
  const baseUrl = process.env.PUBLIC_URL ?? process.env.APP_ORIGIN ?? "http://localhost:5173";
  const from = process.env.MAIL_FROM ?? (process.env.SMTP_USER ? `Ensemble <${process.env.SMTP_USER}>` : "Ensemble <notifications@localhost>");
  const sent: number[] = [];
  const failed: number[] = [];

  for (const email of plan.emails) {
    const rendered = renderNotificationEmail(email, baseUrl);
    try {
      if (smtp) {
        await smtp.sendMail({
          from,
          to: email.to,
          subject: rendered.subject,
          text: rendered.text,
          html: rendered.html,
          // Désabonnement en un clic depuis la messagerie (Gmail, Outlook…).
          headers: { "List-Unsubscribe": `<${rendered.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        });
      } else {
        console.info(`[notifications] (non envoyé) À ${email.to} : ${rendered.subject}\n${rendered.text}\n`);
      }
      sent.push(...email.ids);
    } catch (error) {
      console.error(`[notifications] Envoi impossible à ${email.to} :`, error);
      failed.push(...email.ids);
    }
  }

  const settle = (sentIds: number[], cancelled: number[], postponed: number[], until: string) =>
    admin.rpc("settle_notifications", { p_sent: sentIds, p_cancelled: cancelled, p_postponed: postponed, p_until: until });

  const results = [await settle(sent, plan.cancelled, failed, new Date(Date.now() + RETRY_DELAY_MS).toISOString())];
  for (const group of plan.postponed) results.push(await settle([], [], group.ids, group.until));
  for (const { error } of results) if (error) console.error("[notifications] Enregistrement impossible :", error.message);
}
