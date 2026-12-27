import { DEFAULT_LOCALE, isLocale, type Locale } from "@app/shared/i18n";
import type { EmailTranslator } from "@app/shared/notifications";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Transporter } from "nodemailer";
import { i18nFor } from "./i18n.server";

/**
 * Envoi d'e-mails par SMTP (Gmail par défaut).
 *
 * Variables d'environnement : SMTP_USER, SMTP_PASS (et SMTP_HOST, SMTP_PORT, MAIL_FROM si besoin).
 * Sans identifiants, les e-mails sont seulement affichés dans le terminal.
 */

let transporter: Transporter | null | undefined;

async function getTransporter(): Promise<Transporter | null> {
  if (transporter !== undefined) return transporter;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    console.warn(
      "[e-mails] SMTP_USER / SMTP_PASS absents : les e-mails sont affichés ici au lieu d'être envoyés.",
    );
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
    console.error(
      "[e-mails] Module nodemailer introuvable (lancez « pnpm install ») :",
      error,
    );
    transporter = null;
  }
  return transporter;
}

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
};

/** Envoie un e-mail. Lève une erreur si l'envoi échoue. */
export async function sendEmail(email: OutgoingEmail): Promise<void> {
  const smtp = await getTransporter();
  if (!smtp) {
    console.info(
      `[e-mails] (non envoyé) À ${email.to} : ${email.subject}\n${email.text}\n`,
    );
    return;
  }
  const from =
    process.env.MAIL_FROM ?? `Ensemble <${process.env.SMTP_USER ?? ""}>`;
  await smtp.sendMail({ from, ...email });
}

/** Adresse du site, pour les liens des e-mails. */
export function siteUrl(): string {
  return (
    process.env.PUBLIC_URL ??
    process.env.APP_ORIGIN ??
    "http://localhost:5173"
  ).replace(/\/+$/, "");
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] as string,
  );

/**
 * E-mail simple du site (texte brut et HTML) : salutation, paragraphes et, si besoin, un bouton.
 * Tout le texte est échappé dans la version HTML.
 */
export function simpleEmail({
  to,
  firstName,
  subject,
  paragraphs,
  action,
  locale = DEFAULT_LOCALE,
}: {
  to: string;
  firstName?: string | null;
  subject: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  /** Langue du destinataire (français par défaut). */
  locale?: Locale;
}): OutgoingEmail {
  const { t, dir } = i18nFor(locale);
  const hello = firstName
    ? t("emails.greeting", { name: firstName })
    : t("emails.greetingNoName");
  const signature = t("emails.signature");
  const text = [
    hello,
    "",
    ...paragraphs.flatMap((p) => [p, ""]),
    ...(action ? [`${action.label} : ${action.url}`, ""] : []),
    "—",
    signature,
  ].join("\n");
  const html = `<!doctype html>
<html lang="${locale}" dir="${dir}"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px">
<p style="margin:0 0 20px;font-weight:bold;font-size:18px">Ensemble</p>
<p style="margin:0 0 12px">${escapeHtml(hello)}</p>
${paragraphs.map((p) => `<p style="margin:0 0 12px;white-space:pre-line">${escapeHtml(p)}</p>`).join("\n")}
${action ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#f59e0b;color:#000000;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${escapeHtml(action.label)}</a></p>` : ""}
<p style="margin:24px 0 0;color:#71717a">${escapeHtml(signature)}</p>
</div>
</body></html>`;
  return { to, subject, text, html };
}

/** Langue choisie par chaque destinataire (français si aucune), pour rédiger ses e-mails. */
export async function localesOf(
  admin: SupabaseClient,
  ids: string[],
): Promise<Map<string, Locale>> {
  const out = new Map<string, Locale>();
  if (ids.length === 0) return out;
  const { data, error } = await admin
    .from("private_profiles")
    .select("id, locale")
    .in("id", [...new Set(ids)]);
  // Colonne absente (migration pas appliquée) : tout le monde reçoit le français.
  if (error) return out;
  for (const row of (data ?? []) as { id: string; locale: string | null }[])
    if (isLocale(row.locale)) out.set(row.id, row.locale);
  return out;
}

/** Traduction des e-mails de notification (packages/shared/src/notifications.ts). */
export function emailTranslator(locale: Locale): EmailTranslator {
  const i18n = i18nFor(locale);
  return { t: i18n.tx, list: i18n.fmt.list, lang: locale, dir: i18n.dir };
}
