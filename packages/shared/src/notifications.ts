/**
 * Notifications par e-mail : décider quoi envoyer (regroupements, délais, choix du membre) et rédiger
 * les e-mails. Fonctions pures, testées ; l'envoi lui-même est fait par le serveur du site.
 */

export type NotificationKind = "like" | "match" | "message" | "ad_response" | "ad_accepted" | "band_invite";

/** Réglages proposés dans « Mon profil » ; chaque type de notification dépend de l'un d'eux. */
export const NOTIFICATION_SETTINGS = [
  { id: "notify_likes", label: "Quelqu'un me like", hint: "Au plus un e-mail par jour." },
  { id: "notify_matches", label: "J'ai un nouveau match" },
  { id: "notify_messages", label: "J'ai un message non lu", hint: "Si le message n'est pas lu au bout de 15 minutes, un e-mail par conversation." },
  { id: "notify_ads", label: "Annonces", hint: "Une réponse à mon annonce, ou ma réponse à une annonce est acceptée." },
  { id: "notify_bands", label: "On m'invite dans un groupe" },
] as const;

export type NotificationSetting = (typeof NOTIFICATION_SETTINGS)[number]["id"];

/** Délai minimal entre deux e-mails de likes. */
export const LIKE_EMAIL_INTERVAL_MS = 24 * 3600 * 1000;

/** Ligne renvoyée par la fonction `due_notifications` de la base. */
export type DueNotification = {
  id: number;
  recipient_id: string;
  kind: NotificationKind;
  actor_id: string | null;
  ref_id: string | null;
  created_at: string;
  email: string;
  first_name: string;
  enabled: boolean;
  unsubscribe_token: string;
  actor_name: string | null;
  ref_title: string | null;
  still_unread: boolean;
  already_emailed: boolean;
  blocked: boolean;
  last_like_email: string | null;
};

export type EmailItem = { actorId: string | null; actorName: string; refId: string | null; refTitle: string | null };

export type PlannedEmail = {
  recipientId: string;
  to: string;
  firstName: string;
  unsubscribeToken: string;
  kind: NotificationKind;
  /** Notifications couvertes par cet e-mail (marquées envoyées ensemble). */
  ids: number[];
  /** Un élément par personne (ou par annonce, groupe) distinct. */
  items: EmailItem[];
};

export type NotificationPlan = {
  emails: PlannedEmail[];
  cancelled: number[];
  /** Notifications à reporter, regroupées par date (likes : un e-mail par jour au plus). */
  postponed: Array<{ ids: number[]; until: string }>;
};

/** Décide, pour un lot de notifications dues, lesquelles envoyer, regrouper, reporter ou annuler. */
export function planNotifications(rows: DueNotification[], now: Date = new Date()): NotificationPlan {
  const cancelled: number[] = [];
  const postponed = new Map<string, number[]>();
  const groups = new Map<string, PlannedEmail>();

  for (const row of rows) {
    if (!row.enabled || row.blocked) {
      cancelled.push(row.id);
      continue;
    }
    // Message déjà lu, ou conversation déjà signalée depuis la dernière lecture : pas d'e-mail.
    if (row.kind === "message" && (!row.still_unread || row.already_emailed)) {
      cancelled.push(row.id);
      continue;
    }
    if (row.kind === "like" && row.last_like_email) {
      const next = new Date(row.last_like_email).getTime() + LIKE_EMAIL_INTERVAL_MS;
      if (next > now.getTime()) {
        const until = new Date(next).toISOString();
        postponed.set(until, [...(postponed.get(until) ?? []), row.id]);
        continue;
      }
    }

    const key = `${row.recipient_id}:${row.kind}`;
    let email = groups.get(key);
    if (!email) {
      email = {
        recipientId: row.recipient_id,
        to: row.email,
        firstName: row.first_name,
        unsubscribeToken: row.unsubscribe_token,
        kind: row.kind,
        ids: [],
        items: [],
      };
      groups.set(key, email);
    }
    email.ids.push(row.id);
    // Une seule ligne par personne et par annonce ou groupe (plusieurs messages de Mila = « Mila »).
    const duplicate = email.items.some((i) => i.actorId === row.actor_id && i.refId === row.ref_id);
    if (!duplicate) {
      email.items.push({ actorId: row.actor_id, actorName: row.actor_name ?? "Un membre", refId: row.ref_id, refTitle: row.ref_title });
    }
  }

  return {
    emails: [...groups.values()],
    cancelled,
    postponed: [...postponed.entries()].map(([until, ids]) => ({ until, ids })),
  };
}

// ---------------------------------------------------------------------------------------------
// Rédaction
// ---------------------------------------------------------------------------------------------

export type RenderedEmail = { subject: string; text: string; html: string; unsubscribeUrl: string };

function listFr(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} et ${items.at(-1)}`;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Prénoms distincts, les trois premiers nommés : « Mila, Paul et 2 autres ». */
function names(items: EmailItem[]): string {
  const unique = [...new Set(items.map((i) => i.actorName))];
  if (unique.length <= 3) return listFr(unique);
  return `${unique.slice(0, 2).join(", ")} et ${unique.length - 2} autres`;
}

const quote = (title: string | null) => `« ${title ?? "votre annonce"} »`;

/** Sujet, texte et lien d'action de chaque type d'e-mail. */
function content(email: PlannedEmail): { subject: string; lines: string[]; cta: string; path: string } {
  const items = email.items;
  const one = items.length === 1 ? items[0] : undefined;
  switch (email.kind) {
    case "like":
      return {
        subject: one ? `${one.actorName} vous a liké sur Ensemble` : `${items.length} personnes vous ont liké sur Ensemble`,
        lines: [one ? `${one.actorName} a aimé votre profil.` : `${names(items)} ont aimé votre profil.`, "Likez en retour pour pouvoir discuter."],
        cta: "Voir qui vous a liké",
        path: "/musiciens",
      };
    case "match":
      return {
        subject: one ? `Nouveau match avec ${one.actorName} !` : `${items.length} nouveaux matchs !`,
        lines: [one ? `${one.actorName} et vous vous êtes likés mutuellement.` : `Vous avez matché avec ${names(items)}.`, "Vous pouvez maintenant discuter."],
        cta: one ? `Écrire à ${one.actorName}` : "Voir mes messages",
        path: one?.actorId ? `/messages/${one.actorId}` : "/messages",
      };
    case "message":
      return {
        subject: one ? `Nouveau message de ${one.actorName}` : `Nouveaux messages de ${names(items)}`,
        lines: [one ? `${one.actorName} vous a écrit sur Ensemble.` : `${names(items)} vous ont écrit sur Ensemble.`],
        cta: "Lire",
        path: one?.actorId ? `/messages/${one.actorId}` : "/messages",
      };
    case "ad_response": {
      const ads = [...new Set(items.map((i) => i.refId))];
      return {
        subject: items.length === 1 ? `Nouvelle réponse à votre annonce ${quote(items[0]?.refTitle ?? null)}` : `${items.length} nouvelles réponses à vos annonces`,
        lines: [
          items.length === 1
            ? `${items[0]?.actorName} a répondu à votre annonce ${quote(items[0]?.refTitle ?? null)}.`
            : `${names(items)} ont répondu à vos annonces.`,
          "Acceptez une réponse pour ouvrir la conversation.",
        ],
        cta: "Voir les réponses",
        path: ads.length === 1 && ads[0] ? `/annonces/${ads[0]}` : "/annonces/mes-annonces",
      };
    }
    case "ad_accepted":
      return {
        subject: one ? `Votre réponse à ${quote(one.refTitle)} a été acceptée` : "Vos réponses à des annonces ont été acceptées",
        lines: [
          one ? `${one.actorName} a accepté votre réponse à l'annonce ${quote(one.refTitle)}.` : `${names(items)} ont accepté vos réponses à leurs annonces.`,
          "La conversation est ouverte.",
        ],
        cta: one ? `Écrire à ${one.actorName}` : "Voir mes messages",
        path: one?.actorId ? `/messages/${one.actorId}` : "/messages",
      };
    case "band_invite":
      return {
        subject: one ? `Invitation à rejoindre ${one.refTitle ?? "un groupe"}` : "Des groupes vous invitent",
        lines: [
          one ? `${one.actorName} vous invite à rejoindre le groupe ${one.refTitle ?? ""} sur Ensemble.` : `Vous êtes invité à rejoindre ${listFr(items.map((i) => i.refTitle ?? "un groupe"))}.`,
        ],
        cta: "Voir l'invitation",
        path: one?.refId ? `/groupes/${one.refId}` : "/groupes",
      };
  }
}

const REASONS: Record<NotificationKind, string> = {
  like: "quelqu'un vous like",
  match: "vous avez un nouveau match",
  message: "vous avez un message non lu",
  ad_response: "quelqu'un répond à vos annonces",
  ad_accepted: "votre réponse à une annonce est acceptée",
  band_invite: "on vous invite dans un groupe",
};

/** E-mail complet (texte brut et HTML simple), avec les liens vers le site et le lien de désabonnement. */
export function renderNotificationEmail(email: PlannedEmail, baseUrl: string): RenderedEmail {
  const base = baseUrl.replace(/\/$/, "");
  const { subject, lines, cta, path } = content(email);
  const link = `${base}${path}`;
  const unsubscribeUrl = `${base}/notifications/desabonner?jeton=${encodeURIComponent(email.unsubscribeToken)}&type=${email.kind}`;
  const settingsUrl = `${base}/mon-profil#notifications`;
  const footer = `Vous recevez cet e-mail car vous avez demandé à être prévenu quand ${REASONS[email.kind]}.`;

  const text = [
    `Bonjour ${email.firstName},`,
    "",
    ...lines,
    "",
    `${cta} : ${link}`,
    "",
    "—",
    footer,
    `Ne plus recevoir ces e-mails : ${unsubscribeUrl}`,
    `Gérer vos notifications : ${settingsUrl}`,
  ].join("\n");

  const html = `<!doctype html>
<html lang="fr"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px">
<p style="margin:0 0 20px;font-weight:bold;font-size:18px">Ensemble</p>
<p style="margin:0 0 12px">Bonjour ${escapeHtml(email.firstName)},</p>
${lines.map((l) => `<p style="margin:0 0 12px">${escapeHtml(l)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#f59e0b;color:#000000;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${escapeHtml(cta)}</a></p>
</div>
<p style="max-width:520px;margin:16px auto 0;font-size:12px;color:#71717a">${escapeHtml(footer)}<br>
<a href="${escapeHtml(unsubscribeUrl)}" style="color:#71717a">Ne plus recevoir ces e-mails</a> · <a href="${escapeHtml(settingsUrl)}" style="color:#71717a">Gérer vos notifications</a></p>
</body></html>`;

  return { subject, text, html, unsubscribeUrl };
}
