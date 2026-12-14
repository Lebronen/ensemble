import { expect, test } from "vitest";
import { type DueNotification, planNotifications, renderNotificationEmail } from "./notifications";

const now = new Date("2026-12-15T12:00:00Z");

const row = (over: Partial<DueNotification> & { id: number }): DueNotification => ({
  recipient_id: "r1",
  kind: "like",
  actor_id: "a1",
  ref_id: null,
  created_at: "2026-12-15T11:00:00Z",
  email: "r1@example.com",
  first_name: "Rémi",
  enabled: true,
  unsubscribe_token: "tok",
  actor_name: "Mila",
  ref_title: null,
  still_unread: false,
  already_emailed: false,
  blocked: false,
  last_like_email: null,
  ...over,
});

test("les notifications désactivées ou venant d'une personne bloquée sont annulées", () => {
  const plan = planNotifications([row({ id: 1, enabled: false }), row({ id: 2, blocked: true })], now);
  expect(plan.cancelled.join()).toBe("1,2");
  expect(plan.emails.length).toBe(0);
});

test("un message déjà lu, ou une conversation déjà signalée, ne donne pas d'e-mail", () => {
  const plan = planNotifications(
    [
      row({ id: 1, kind: "message", still_unread: false }),
      row({ id: 2, kind: "message", still_unread: true, already_emailed: true }),
      row({ id: 3, kind: "message", still_unread: true, actor_id: "a2", actor_name: "Paul" }),
    ],
    now,
  );
  expect(plan.cancelled.join()).toBe("1,2");
  expect(plan.emails.length).toBe(1);
});

test("plusieurs messages de plusieurs personnes : un seul e-mail, chaque personne nommée une fois", () => {
  const plan = planNotifications(
    [
      row({ id: 1, kind: "message", still_unread: true }),
      row({ id: 2, kind: "message", still_unread: true }),
      row({ id: 3, kind: "message", still_unread: true, actor_id: "a2", actor_name: "Paul" }),
    ],
    now,
  );
  expect(plan.emails.length).toBe(1);
  expect(plan.emails[0]?.ids.join()).toBe("1,2,3");
  const rendered = renderNotificationEmail(plan.emails[0]!, "http://192.168.1.50:5173");
  expect(rendered.subject).toBe("Nouveaux messages de Mila et Paul");
});

test("likes : au plus un e-mail par jour, les suivants sont reportés", () => {
  const recent = planNotifications([row({ id: 1, last_like_email: "2026-12-15T08:00:00Z" })], now);
  expect(recent.emails.length).toBe(0);
  expect(recent.postponed[0]?.until).toBe("2026-12-16T08:00:00.000Z");
  const old = planNotifications([row({ id: 1, last_like_email: "2026-12-14T08:00:00Z" }), row({ id: 2, actor_id: "a2", actor_name: "Paul" })], now);
  expect(old.emails.length).toBe(1);
  expect(renderNotificationEmail(old.emails[0]!, "http://x").subject).toBe("2 personnes vous ont liké sur Ensemble");
});

test("chaque destinataire et chaque type ont leur propre e-mail", () => {
  const plan = planNotifications(
    [row({ id: 1, kind: "match" }), row({ id: 2, kind: "match", recipient_id: "r2", email: "r2@example.com" }), row({ id: 3, kind: "like" })],
    now,
  );
  expect(plan.emails.length).toBe(3);
});

test("l'e-mail contient le lien vers la conversation et le lien de désabonnement", () => {
  const plan = planNotifications([row({ id: 1, kind: "match" })], now);
  const rendered = renderNotificationEmail(plan.emails[0]!, "http://192.168.1.50:5173/");
  expect(rendered.subject).toBe("Nouveau match avec Mila !");
  expect(rendered.text.includes("http://192.168.1.50:5173/messages/a1")).toBe(true);
  expect(rendered.unsubscribeUrl).toBe("http://192.168.1.50:5173/notifications/desabonner?jeton=tok&type=match");
});

test("les noms et titres sont échappés dans la version HTML", () => {
  const plan = planNotifications([row({ id: 1, kind: "ad_response", actor_name: "<script>", ref_id: "ad1", ref_title: "Vends <b>ampli</b>" })], now);
  const rendered = renderNotificationEmail(plan.emails[0]!, "http://x");
  expect(rendered.html.includes("<script>")).toBe(false);
  expect(rendered.html.includes("&lt;script&gt;")).toBe(true);
  expect(rendered.subject).toBe("Nouvelle réponse à votre annonce « Vends <b>ampli</b> »");
});
