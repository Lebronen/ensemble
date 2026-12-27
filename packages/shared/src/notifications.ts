/**
 * Notifications par e-mail : décider quoi envoyer (regroupements, délais, choix du membre) et rédiger
 * les e-mails. Fonctions pures, testées ; l'envoi lui-même est fait par le serveur du site.
 */

export type NotificationKind =
  | "message"
  | "ad_response"
  | "ad_accepted"
  | "band_invite"
  | "band_admin"
  | "band_unadmin"
  | "band_removed"
  | "band_deleted";

/** Réglages proposés dans « Mon profil » ; chaque type de notification dépend de l'un d'eux. */
export const NOTIFICATION_SETTINGS = [
  {
    id: "notify_messages",
    label: "J'ai un message non lu",
    hint: "Si le message n'est pas lu au bout de 15 minutes, un e-mail par conversation.",
  },
  {
    id: "notify_ads",
    label: "Annonces",
    hint: "Une réponse à mon annonce, ou ma réponse à une annonce est acceptée.",
  },
  {
    id: "notify_bands",
    label: "Mes groupes",
    hint: "On m'invite dans un groupe, me nomme administrateur ou me retire ce rôle, me retire d'un groupe, ou un de mes groupes est supprimé.",
  },
] as const;

export type NotificationSetting = (typeof NOTIFICATION_SETTINGS)[number]["id"];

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
};

export type EmailItem = {
  actorId: string | null;
  actorName: string;
  refId: string | null;
  refTitle: string | null;
};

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
};

/** Décide, pour un lot de notifications dues, lesquelles envoyer, regrouper ou annuler. */
export function planNotifications(rows: DueNotification[]): NotificationPlan {
  const cancelled: number[] = [];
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
    const duplicate = email.items.some(
      (i) => i.actorId === row.actor_id && i.refId === row.ref_id,
    );
    if (!duplicate) {
      email.items.push({
        actorId: row.actor_id,
        actorName: row.actor_name ?? "",
        refId: row.ref_id,
        refTitle: row.ref_title,
      });
    }
  }

  return { emails: [...groups.values()], cancelled };
}

// ---------------------------------------------------------------------------------------------
// Rédaction
// ---------------------------------------------------------------------------------------------

export type RenderedEmail = {
  subject: string;
  text: string;
  html: string;
  unsubscribeUrl: string;
};

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] as string,
  );

/**
 * Traduction fournie par le site (catalogue « emails ») dans la langue du destinataire : les textes
 * des e-mails ne sont pas écrits ici, seulement leur choix et leurs paramètres.
 */
export type EmailTranslator = {
  t: (key: string, params?: Record<string, string | number>) => string;
  /** « Mila, Paul et Léa » dans la langue du destinataire. */
  list: (items: string[]) => string;
  /** Langue et sens d'écriture, pour l'attribut lang de l'HTML. */
  lang: string;
  dir: "ltr" | "rtl";
};

/** Prénoms distincts, les trois premiers nommés : « Mila, Paul et 2 autres ». */
function names(tr: EmailTranslator, items: EmailItem[]): string {
  const unique = [
    ...new Set(items.map((i) => i.actorName || tr.t("emails.someone"))),
  ];
  if (unique.length <= 3) return tr.list(unique);
  return tr.t("emails.others", {
    names: unique.slice(0, 2).join(", "),
    count: unique.length - 2,
  });
}

/** Sujet, texte et lien d'action de chaque type d'e-mail. */
function content(
  tr: EmailTranslator,
  email: PlannedEmail,
): {
  subject: string;
  lines: string[];
  cta: string;
  path: string;
} {
  const { t } = tr;
  const items = email.items;
  const who = (item: EmailItem | undefined) =>
    item?.actorName || t("emails.someone");
  const one = items.length === 1 ? items[0] : undefined;
  const title = (value: string | null | undefined) =>
    value ? t("emails.quote", { title: value }) : t("emails.yourAd");
  const band = (value: string | null | undefined) => value ?? t("emails.aBand");
  const bandList = () =>
    tr.list([...new Set(items.map((i) => band(i.refTitle)))]);
  /** Auteur d'un changement dans un groupe ; sans auteur (dernier administrateur parti), le site. */
  const actor = (item: EmailItem) =>
    item.actorId ? who(item) : t("emails.site");
  switch (email.kind) {
    case "message":
      return {
        subject: one
          ? t("emails.message.subjectOne", { name: who(one) })
          : t("emails.message.subjectMany", { names: names(tr, items) }),
        lines: [
          one
            ? t("emails.message.lineOne", { name: who(one) })
            : t("emails.message.lineMany", { names: names(tr, items) }),
        ],
        cta: t("emails.message.cta"),
        path: one?.actorId ? `/messages/${one.actorId}` : "/messages",
      };
    case "ad_response": {
      const ads = [...new Set(items.map((i) => i.refId))];
      return {
        subject:
          items.length === 1
            ? t("emails.ad_response.subjectOne", {
                title: title(items[0]?.refTitle),
              })
            : t("emails.ad_response.subjectMany", { count: items.length }),
        lines: [
          items.length === 1
            ? t("emails.ad_response.lineOne", {
                name: who(items[0]),
                title: title(items[0]?.refTitle),
              })
            : t("emails.ad_response.lineMany", { names: names(tr, items) }),
          t("emails.ad_response.hint"),
        ],
        cta: t("emails.ad_response.cta"),
        path:
          ads.length === 1 && ads[0]
            ? `/annonces/${ads[0]}`
            : "/annonces/mes-annonces",
      };
    }
    case "ad_accepted":
      return {
        subject: one
          ? t("emails.ad_accepted.subjectOne", { title: title(one.refTitle) })
          : t("emails.ad_accepted.subjectMany"),
        lines: [
          one
            ? t("emails.ad_accepted.lineOne", {
                name: who(one),
                title: title(one.refTitle),
              })
            : t("emails.ad_accepted.lineMany", { names: names(tr, items) }),
          t("emails.ad_accepted.hint"),
        ],
        cta: one
          ? t("emails.ad_accepted.ctaOne", { name: who(one) })
          : t("emails.ad_accepted.ctaMany"),
        path: one?.actorId ? `/messages/${one.actorId}` : "/messages",
      };
    case "band_invite":
      return {
        subject: one
          ? t("emails.band_invite.subjectOne", { band: band(one.refTitle) })
          : t("emails.band_invite.subjectMany"),
        lines: [
          one
            ? t("emails.band_invite.lineOne", {
                name: who(one),
                band: band(one.refTitle),
              })
            : t("emails.band_invite.lineMany", { bands: bandList() }),
        ],
        cta: t("emails.band_invite.cta"),
        path: one?.refId ? `/groupes/${one.refId}` : "/groupes",
      };
    case "band_admin":
      return {
        subject: one
          ? t("emails.band_admin.subjectOne", { band: band(one.refTitle) })
          : t("emails.band_admin.subjectMany"),
        lines: [
          one
            ? t("emails.band_admin.lineOne", {
                name: actor(one),
                band: band(one.refTitle),
              })
            : t("emails.band_admin.lineMany", { bands: bandList() }),
          t("emails.band_admin.hint"),
        ],
        cta: t("emails.seeBand"),
        path: one?.refId ? `/groupes/${one.refId}` : "/groupes",
      };
    case "band_unadmin":
      return {
        subject: one
          ? t("emails.band_unadmin.subjectOne", { band: band(one.refTitle) })
          : t("emails.band_unadmin.subjectMany"),
        lines: [
          one
            ? t("emails.band_unadmin.lineOne", {
                name: actor(one),
                band: band(one.refTitle),
              })
            : t("emails.band_unadmin.lineMany", { bands: bandList() }),
        ],
        cta: t("emails.seeBand"),
        path: one?.refId ? `/groupes/${one.refId}` : "/groupes",
      };
    case "band_removed":
      return {
        subject: one
          ? t("emails.band_removed.subjectOne", { band: band(one.refTitle) })
          : t("emails.band_removed.subjectMany"),
        lines: [
          one
            ? t("emails.band_removed.lineOne", {
                name: actor(one),
                band: band(one.refTitle),
              })
            : t("emails.band_removed.lineMany", { bands: bandList() }),
        ],
        cta: t("emails.seeMyBands"),
        path: "/groupes",
      };
    case "band_deleted":
      return {
        subject: one
          ? t("emails.band_deleted.subjectOne", { band: band(one.refTitle) })
          : t("emails.band_deleted.subjectMany"),
        lines: [
          one
            ? t("emails.band_deleted.lineOne", {
                name: actor(one),
                band: band(one.refTitle),
              })
            : t("emails.band_deleted.lineMany", { bands: bandList() }),
        ],
        cta: t("emails.seeMyBands"),
        path: "/groupes",
      };
  }
}

/** E-mail complet (texte brut et HTML simple), avec les liens vers le site et le lien de désabonnement. */
export function renderNotificationEmail(
  email: PlannedEmail,
  baseUrl: string,
  tr: EmailTranslator,
): RenderedEmail {
  const { t } = tr;
  const base = baseUrl.replace(/\/$/, "");
  const { subject, lines, cta, path } = content(tr, email);
  const link = `${base}${path}`;
  const unsubscribeUrl = `${base}/notifications/desabonner?jeton=${encodeURIComponent(email.unsubscribeToken)}&type=${email.kind}`;
  const settingsUrl = `${base}/mon-profil#notifications`;
  const footer = t(`emails.footer.${email.kind}`);
  const hello = t("emails.greeting", { name: email.firstName });
  const unsubscribe = t("emails.unsubscribe");
  const manage = t("emails.manage");

  const text = [
    hello,
    "",
    ...lines,
    "",
    `${cta} : ${link}`,
    "",
    "—",
    footer,
    `${unsubscribe} : ${unsubscribeUrl}`,
    `${manage} : ${settingsUrl}`,
  ].join("\n");

  const html = `<!doctype html>
<html lang="${tr.lang}" dir="${tr.dir}"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px">
<p style="margin:0 0 20px;font-weight:bold;font-size:18px">Ensemble</p>
<p style="margin:0 0 12px">${escapeHtml(hello)}</p>
${lines.map((l) => `<p style="margin:0 0 12px">${escapeHtml(l)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#f59e0b;color:#000000;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${escapeHtml(cta)}</a></p>
</div>
<p style="max-width:520px;margin:16px auto 0;font-size:12px;color:#71717a">${escapeHtml(footer)}<br>
<a href="${escapeHtml(unsubscribeUrl)}" style="color:#71717a">${escapeHtml(unsubscribe)}</a> · <a href="${escapeHtml(settingsUrl)}" style="color:#71717a">${escapeHtml(manage)}</a></p>
</body></html>`;

  return { subject, text, html, unsubscribeUrl };
}
