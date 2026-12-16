import { expect, test } from "vitest";
import {
  type DueNotification,
  planNotifications,
  renderNotificationEmail,
} from "./notifications";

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
  expect(
    renderNotificationEmail(plan.emails[0]!, "http://192.168.1.50:5173")
      .subject,
  ).toBe("Nouveaux messages de Mila et Paul");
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
  const rendered = renderNotificationEmail(
    plan.emails[0]!,
    "http://192.168.1.50:5173/",
  );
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
  const rendered = renderNotificationEmail(plan.emails[0]!, "http://x");
  expect(rendered.html.includes("<script>")).toBe(false);
  expect(rendered.html.includes("&lt;script&gt;")).toBe(true);
  expect(rendered.subject).toBe(
    "Nouvelle réponse à votre annonce « Vends <b>ampli</b> »",
  );
});
