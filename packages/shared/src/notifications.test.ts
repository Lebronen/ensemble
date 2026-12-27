import { expect, test } from "vitest";
import { interpolate } from "./i18n";
import {
  type DueNotification,
  type EmailTranslator,
  type NotificationPlan,
  planNotifications,
  renderNotificationEmail,
} from "./notifications";

/** Extrait du catalogue « emails » du site (en français), pour vérifier les textes rédigés. */
const FR: Record<string, string> = {
  "emails.quote": "« {title} »",
  "emails.site": "Ensemble",
  "emails.message.subjectMany": "Nouveaux messages de {names}",
  "emails.ad_accepted.subjectOne": "Votre réponse à {title} a été acceptée",
  "emails.ad_response.subjectOne": "Nouvelle réponse à votre annonce {title}",
  "emails.ad_response.lineOne": "{name} a répondu à votre annonce {title}.",
  "emails.band_admin.subjectOne": "Vous êtes administrateur de {band}",
  "emails.band_admin.lineOne":
    "{name} vous a nommé administrateur du groupe {band}.",
  "emails.band_removed.subjectOne": "Vous ne faites plus partie de {band}",
  "emails.band_deleted.subjectMany":
    "Des groupes dont vous faisiez partie ont été supprimés",
  "emails.band_deleted.lineMany": "{bands} ont été supprimés.",
};
const fr: EmailTranslator = {
  t: (key, params) => interpolate(FR[key] ?? key, params),
  list: (items) =>
    items.length <= 1
      ? items.join("")
      : `${items.slice(0, -1).join(", ")} et ${items.at(-1)}`,
  lang: "fr",
  dir: "ltr",
};

/** Rédige l'e-mail prévu à cette position ; échoue s'il n'existe pas. */
const render = (plan: NotificationPlan, index: number, baseUrl: string) => {
  const email = plan.emails[index];
  if (!email) throw new Error("E-mail absent du plan");
  return renderNotificationEmail(email, baseUrl, fr);
};

const row = (
  over: Partial<DueNotification> & { id: number },
): DueNotification => ({
  recipient_id: "r1",
  kind: "message",
  actor_id: "a1",
  ref_id: null,
  created_at: "2026-12-15T11:00:00Z",
  email: "r1@example.com",
  first_name: "Rémi",
  enabled: true,
  unsubscribe_token: "tok",
  actor_name: "Mila",
  ref_title: null,
  still_unread: true,
  already_emailed: false,
  blocked: false,
  ...over,
});

test("les notifications désactivées ou venant d'une personne bloquée sont annulées", () => {
  const plan = planNotifications([
    row({ id: 1, enabled: false }),
    row({ id: 2, blocked: true }),
  ]);
  expect(plan.cancelled.join()).toBe("1,2");
  expect(plan.emails.length).toBe(0);
});

test("un message déjà lu, ou une conversation déjà signalée, ne donne pas d'e-mail", () => {
  const plan = planNotifications([
    row({ id: 1, still_unread: false }),
    row({ id: 2, already_emailed: true }),
    row({ id: 3, actor_id: "a2", actor_name: "Paul" }),
  ]);
  expect(plan.cancelled.join()).toBe("1,2");
  expect(plan.emails.length).toBe(1);
});

test("plusieurs messages de plusieurs personnes : un seul e-mail, chaque personne nommée une fois", () => {
  const plan = planNotifications([
    row({ id: 1 }),
    row({ id: 2 }),
    row({ id: 3, actor_id: "a2", actor_name: "Paul" }),
  ]);
  expect(plan.emails.length).toBe(1);
  expect(plan.emails[0]?.ids.join()).toBe("1,2,3");
  expect(render(plan, 0, "http://192.168.1.50:5173").subject).toBe(
    "Nouveaux messages de Mila et Paul",
  );
});

test("chaque destinataire et chaque type ont leur propre e-mail", () => {
  const plan = planNotifications([
    row({ id: 1 }),
    row({ id: 2, recipient_id: "r2", email: "r2@example.com" }),
    row({ id: 3, kind: "band_invite", ref_id: "b1", ref_title: "Les Tests" }),
  ]);
  expect(plan.emails.length).toBe(3);
});

test("l'e-mail contient le lien vers la conversation et le lien de désabonnement", () => {
  const plan = planNotifications([
    row({
      id: 1,
      kind: "ad_accepted",
      ref_id: "ad1",
      ref_title: "Cherche batteur",
    }),
  ]);
  const rendered = render(plan, 0, "http://192.168.1.50:5173/");
  expect(rendered.subject).toBe(
    "Votre réponse à « Cherche batteur » a été acceptée",
  );
  expect(rendered.text.includes("http://192.168.1.50:5173/messages/a1")).toBe(
    true,
  );
  expect(rendered.unsubscribeUrl).toBe(
    "http://192.168.1.50:5173/notifications/desabonner?jeton=tok&type=ad_accepted",
  );
});

test("les noms et titres sont échappés dans la version HTML", () => {
  const plan = planNotifications([
    row({
      id: 1,
      kind: "ad_response",
      actor_name: "<script>",
      ref_id: "ad1",
      ref_title: "Vends <b>ampli</b>",
    }),
  ]);
  const rendered = render(plan, 0, "http://x");
  expect(rendered.html.includes("<script>")).toBe(false);
  expect(rendered.html.includes("&lt;script&gt;")).toBe(true);
  expect(rendered.subject).toBe(
    "Nouvelle réponse à votre annonce « Vends <b>ampli</b> »",
  );
});

test("changements de rôle dans un groupe : sujet, auteur et lien vers le groupe", () => {
  const admin = planNotifications([
    row({ id: 1, kind: "band_admin", ref_id: "b1", ref_title: "Les Tests" }),
  ]);
  const rendered = render(admin, 0, "http://x");
  expect(rendered.subject).toBe("Vous êtes administrateur de Les Tests");
  expect(
    rendered.text.includes("Mila vous a nommé administrateur du groupe"),
  ).toBe(true);
  expect(rendered.text.includes("http://x/groupes/b1")).toBe(true);
  expect(rendered.unsubscribeUrl.endsWith("type=band_admin")).toBe(true);

  // Dernier administrateur parti : le rôle est donné par le site, sans auteur.
  const auto = planNotifications([
    row({
      id: 2,
      kind: "band_admin",
      actor_id: null,
      actor_name: null,
      ref_id: "b1",
      ref_title: "Les Tests",
    }),
  ]);
  expect(
    render(auto, 0, "http://x").text.includes(
      "Ensemble vous a nommé administrateur",
    ),
  ).toBe(true);
});

test("retrait d'un groupe et groupe supprimé : nom du groupe et lien vers « Groupes »", () => {
  const plan = planNotifications([
    row({ id: 1, kind: "band_removed", ref_id: "b1", ref_title: "Les Tests" }),
    row({ id: 2, kind: "band_deleted", ref_id: "b2", ref_title: "Duo Jazz" }),
    row({ id: 3, kind: "band_deleted", ref_id: "b3", ref_title: "Trio" }),
  ]);
  expect(plan.emails.length).toBe(2);
  const removed = render(plan, 0, "http://x");
  expect(removed.subject).toBe("Vous ne faites plus partie de Les Tests");
  expect(removed.text.includes("http://x/groupes\n")).toBe(true);
  const deleted = render(plan, 1, "http://x");
  expect(deleted.subject).toBe(
    "Des groupes dont vous faisiez partie ont été supprimés",
  );
  expect(deleted.text.includes("Duo Jazz et Trio ont été supprimés.")).toBe(
    true,
  );
});
