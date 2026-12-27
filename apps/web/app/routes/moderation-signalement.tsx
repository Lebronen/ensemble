import {
  MODERATION_NOTE_MAX_LENGTH,
  moderationWarningSchema,
  reportDecisionSchema,
  suspensionSchema,
} from "@app/shared";
import type { Locale } from "@app/shared/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeft, Ban, Check, Mail, Trash2, Undo2, X } from "lucide-react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { Alert, TextAreaField } from "~/components/form";
import {
  buttonClass,
  PageHeader,
  Pill,
  Section,
  Select,
} from "~/components/page";
import { text } from "~/lib/forms";
import { metaI18n, useI18n } from "~/lib/i18n";
import { i18nFor } from "~/lib/i18n.server";
import { localesOf, sendEmail, simpleEmail, siteUrl } from "~/lib/mail.server";
import { deleteAdFiles } from "~/lib/media.server";
import { PERMANENT_UNTIL, SUSPENSION_OPTIONS } from "~/lib/moderation";
import { requireModerator } from "~/lib/moderation.server";
import {
  appendModeratorNote,
  moderationReports,
} from "~/lib/moderation-reports.server";
import { assertSameOrigin } from "~/lib/security.server";
import type { Route } from "./+types/moderation-signalement";

type Intent = "decide" | "delete-content" | "warn" | "suspend" | "lift";
type Result = {
  intent: Intent;
  ok: boolean;
  message?: string;
  errors?: Partial<Record<string, string[]>>;
};

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("moderation.report.metaTitle") },
];

async function loadReport(request: Request, id: string) {
  const session = await requireModerator(request);
  const reportId = Number(id);
  const report = Number.isInteger(reportId)
    ? (await moderationReports(session.admin)).find((r) => r.id === reportId)
    : undefined;
  if (!report) throw data("Signalement introuvable", { status: 404 });
  return { ...session, report };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { report, headers } = await loadReport(request, params.id ?? "");
  return data({ report }, { headers });
}

export async function action({ request, params }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { admin, user, report, headers } = await loadReport(
    request,
    params.id ?? "",
  );
  const formData = await request.formData();
  const intent = text(formData, "intent") as Intent;
  const moderator = user.email ?? "modérateur";
  const reply = (result: Omit<Result, "intent">, status = 200) =>
    data<Result>({ intent, ...result }, { status, headers });

  switch (intent) {
    case "decide": {
      const parsed = reportDecisionSchema.safeParse({
        status: text(formData, "status"),
        note: text(formData, "note"),
      });
      if (!parsed.success)
        return reply(
          { ok: false, errors: z.flattenError(parsed.error).fieldErrors },
          400,
        );
      if (parsed.data.note)
        await appendModeratorNote(
          admin,
          report.id,
          moderator,
          parsed.data.note,
        );
      const { error } = await admin
        .from("reports")
        .update({
          status: parsed.data.status,
          handled_at: new Date().toISOString(),
          handled_by: moderator,
        })
        .eq("id", report.id);
      if (error) return reply({ ok: false, message: error.message }, 500);
      return redirect("/moderation?info=classe", { headers });
    }
    case "delete-content": {
      if (report.message_id && report.message_exists) {
        const { error } = await admin
          .from("messages")
          .delete()
          .eq("id", report.message_id);
        if (error) return reply({ ok: false, message: error.message }, 500);
        await appendModeratorNote(
          admin,
          report.id,
          moderator,
          "Message supprimé.",
        );
        return reply({ ok: true, message: "moderation.result.messageDeleted" });
      }
      if (report.ad_id && report.ad_exists) {
        await deleteAdFiles(admin, [report.ad_id]);
        // Contrairement à une suppression par l'auteur, le titre ne reste pas dans les conversations.
        const { error } = await admin.rpc("moderation_delete_ad", {
          p_ad: report.ad_id,
        });
        if (error) return reply({ ok: false, message: error.message }, 500);
        await appendModeratorNote(
          admin,
          report.id,
          moderator,
          "Annonce supprimée.",
        );
        return reply({ ok: true, message: "moderation.result.adDeleted" });
      }
      return reply({ ok: false, message: "moderation.result.nothing" }, 400);
    }
    case "warn": {
      const parsed = moderationWarningSchema.safeParse({
        message: text(formData, "message"),
      });
      if (!parsed.success)
        return reply(
          { ok: false, errors: z.flattenError(parsed.error).fieldErrors },
          400,
        );
      if (!report.reported_email)
        return reply({ ok: false, message: "moderation.result.gone" }, 400);
      try {
        const locale = await recipientLocale(admin, report.reported_id);
        const { t } = i18nFor(locale);
        await sendEmail(
          simpleEmail({
            to: report.reported_email,
            firstName: report.reported_name,
            locale,
            subject: t("emails.warning.subject"),
            paragraphs: [
              t("emails.warning.p1"),
              parsed.data.message,
              t("emails.warning.p3"),
            ],
            action: {
              label: t("emails.warning.cta"),
              url: `${siteUrl()}/conditions`,
            },
          }),
        );
      } catch (error) {
        console.error("[modération] Avertissement non envoyé :", error);
        return reply(
          { ok: false, message: "moderation.result.mailFailed" },
          500,
        );
      }
      await appendModeratorNote(
        admin,
        report.id,
        moderator,
        `Avertissement envoyé : ${parsed.data.message}`,
      );
      return reply({ ok: true, message: "moderation.result.warned" });
    }
    case "suspend": {
      const parsed = suspensionSchema.safeParse({
        duration: text(formData, "duration"),
        reason: text(formData, "reason"),
      });
      if (!parsed.success)
        return reply(
          { ok: false, errors: z.flattenError(parsed.error).fieldErrors },
          400,
        );
      if (!report.reported_id || !report.reported_email)
        return reply({ ok: false, message: "moderation.result.gone" }, 400);
      const option = SUSPENSION_OPTIONS.find(
        (o) => o.value === parsed.data.duration,
      );
      const days = option?.days ?? null;
      const until =
        days === null
          ? PERMANENT_UNTIL
          : new Date(Date.now() + days * 86_400_000).toISOString();
      const { error } = await admin
        .from("private_profiles")
        .update({
          suspended_until: until,
          suspension_reason: parsed.data.reason,
        })
        .eq("id", report.reported_id);
      if (error) return reply({ ok: false, message: error.message }, 500);
      // Bloque aussi la connexion auprès de Supabase (environ 100 ans pour une suspension définitive).
      const { error: banError } = await admin.auth.admin.updateUserById(
        report.reported_id,
        { ban_duration: `${(days ?? 36_500) * 24}h` },
      );
      if (banError)
        console.error("[modération] Connexion non bloquée :", banError.message);
      try {
        const locale = await recipientLocale(admin, report.reported_id);
        const { t, fmt } = i18nFor(locale);
        await sendEmail(
          simpleEmail({
            to: report.reported_email,
            firstName: report.reported_name,
            locale,
            subject:
              days === null
                ? t("emails.suspended.subjectClosed")
                : t("emails.suspended.subject"),
            paragraphs: [
              days === null
                ? t("emails.suspended.closed")
                : t("emails.suspended.until", { date: fmt.day(until) }),
              t("emails.suspended.reason", { reason: parsed.data.reason }),
              t("emails.suspended.details"),
            ],
          }),
        );
      } catch (mailError) {
        console.error(
          "[modération] E-mail de suspension non envoyé :",
          mailError,
        );
      }
      await appendModeratorNote(
        admin,
        report.id,
        moderator,
        `Compte suspendu (${option?.label ?? parsed.data.duration}) : ${parsed.data.reason}`,
      );
      return reply({ ok: true, message: "moderation.result.suspended" });
    }
    case "lift": {
      if (!report.reported_id)
        return reply({ ok: false, message: "moderation.result.gone" }, 400);
      const { error } = await admin
        .from("private_profiles")
        .update({ suspended_until: null, suspension_reason: null })
        .eq("id", report.reported_id);
      if (error) return reply({ ok: false, message: error.message }, 500);
      await admin.auth.admin.updateUserById(report.reported_id, {
        ban_duration: "none",
      });
      await appendModeratorNote(
        admin,
        report.id,
        moderator,
        "Suspension levée.",
      );
      return reply({ ok: true, message: "moderation.result.lifted" });
    }
    default:
      return reply({ ok: false, message: "moderation.result.invalid" }, 400);
  }
}

export default function ReportPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { report } = loaderData;
  const busy = useNavigation().state === "submitting";
  const errorsFor = (intent: Intent) =>
    actionData?.intent === intent ? (actionData.errors ?? {}) : {};
  const suspended =
    report.reported_suspended_until &&
    new Date(report.reported_suspended_until).getTime() > Date.now();
  const { t, label, fmt } = useI18n();
  const reason = label("reason", report.reason);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/moderation"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={14} className="rtl:rotate-180" />{" "}
        {t("moderation.back")}
      </Link>
      <PageHeader
        title={reason}
        subtitle={t("moderation.report.subtitle", {
          id: report.id,
          date: fmt.day(report.created_at),
        })}
        actions={
          <Pill tone={report.status === "ouvert" ? "accent" : "neutral"}>
            {t(`moderation.status.${report.status}`)}
          </Pill>
        }
      />
      {actionData?.message && (
        <div className="mt-6">
          <Alert tone={actionData.ok ? "success" : "error"}>
            {actionData.message}
          </Alert>
        </div>
      )}

      <Section title={t("moderation.report.section")}>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[180px_1fr]">
          <dt className="text-muted">{t("moderation.report.by")}</dt>
          <dd>
            {report.reporter_name ?? t("moderation.report.deletedAccount")}
          </dd>
          <dt className="text-muted">{t("moderation.report.target")}</dt>
          <dd>
            {report.reported_name ?? t("moderation.report.deletedAccount")}
            {report.reported_email && (
              <span className="text-muted"> · {report.reported_email}</span>
            )}
            {report.reports_against > 1 && (
              <span className="text-muted">
                {" "}
                ·{" "}
                {t("moderation.report.total", {
                  count: report.reports_against,
                })}
              </span>
            )}
            {suspended && (
              <span className="ms-2">
                <Pill tone="accent">
                  {t("moderation.report.suspendedUntil", {
                    date: fmt.day(report.reported_suspended_until ?? ""),
                  })}
                </Pill>
              </span>
            )}
          </dd>
          {report.details && (
            <>
              <dt className="text-muted">{t("moderation.report.details")}</dt>
              <dd className="whitespace-pre-line">{report.details}</dd>
            </>
          )}
          {report.message_body && (
            <>
              <dt className="text-muted">
                {report.message_exists
                  ? t("moderation.report.message")
                  : t("moderation.report.messageDeleted")}
              </dt>
              <dd className="whitespace-pre-line rounded-md border border-line px-3 py-2 italic">
                {t("moderation.report.quote", { text: report.message_body })}
              </dd>
            </>
          )}
          {report.ad_id && (
            <>
              <dt className="text-muted">{t("moderation.report.ad")}</dt>
              <dd>
                {report.ad_exists ? (
                  <Link to={`/annonces/${report.ad_id}`} className="underline">
                    {t("moderation.report.quote", {
                      text: report.ad_title ?? "",
                    })}
                  </Link>
                ) : (
                  <span>
                    {t("moderation.report.adDeleted", {
                      title: report.ad_title ?? "",
                    })}
                  </span>
                )}
              </dd>
            </>
          )}
          {report.moderator_note && (
            <>
              <dt className="text-muted">{t("moderation.report.journal")}</dt>
              <dd className="whitespace-pre-line text-muted">
                {report.moderator_note}
              </dd>
            </>
          )}
        </dl>
      </Section>

      {((report.message_id && report.message_exists) ||
        (report.ad_id && report.ad_exists)) && (
        <Section title={t("moderation.deleteContent.title")}>
          <Form
            method="post"
            onSubmit={(e) => {
              if (!window.confirm(t("moderation.deleteContent.confirm")))
                e.preventDefault();
            }}
          >
            <button
              type="submit"
              name="intent"
              value="delete-content"
              disabled={busy}
              className={buttonClass.danger}
            >
              <Trash2 size={16} />{" "}
              {report.ad_id
                ? t("moderation.deleteContent.ad")
                : t("moderation.deleteContent.message")}
            </button>
          </Form>
        </Section>
      )}

      {report.reported_email && (
        <Section
          title={t("moderation.warn.title")}
          description={t("moderation.warn.desc")}
        >
          <Form method="post" className="space-y-3" noValidate>
            <input type="hidden" name="intent" value="warn" />
            <TextAreaField
              label={t("moderation.warn.label")}
              name="message"
              maxLength={MODERATION_NOTE_MAX_LENGTH}
              errors={errorsFor("warn").message}
              placeholder={t("moderation.warn.placeholder")}
            />
            <button
              type="submit"
              disabled={busy}
              className={buttonClass.secondary}
            >
              <Mail size={16} /> {t("moderation.warn.submit")}
            </button>
          </Form>
        </Section>
      )}

      {report.reported_id && (
        <Section
          title={
            suspended
              ? t("moderation.suspend.titleActive")
              : t("moderation.suspend.title")
          }
          description={t("moderation.suspend.desc")}
        >
          {suspended ? (
            <Form method="post">
              <button
                type="submit"
                name="intent"
                value="lift"
                disabled={busy}
                className={buttonClass.secondary}
              >
                <Undo2 size={16} /> {t("moderation.suspend.lift")}
              </button>
            </Form>
          ) : (
            <Form method="post" className="space-y-3" noValidate>
              <input type="hidden" name="intent" value="suspend" />
              <Select
                label={t("moderation.suspend.duration")}
                name="duration"
                defaultValue="7"
              >
                {SUSPENSION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(`moderation.duration.${o.value}`)}
                  </option>
                ))}
              </Select>
              <TextAreaField
                label={t("moderation.suspend.reason")}
                name="reason"
                maxLength={1000}
                errors={errorsFor("suspend").reason}
              />
              <button
                type="submit"
                disabled={busy}
                className={buttonClass.danger}
              >
                <Ban size={16} /> {t("moderation.suspend.submit")}
              </button>
            </Form>
          )}
        </Section>
      )}

      {report.status === "ouvert" && (
        <Section title={t("moderation.decide.title")}>
          <Form method="post" className="space-y-3" noValidate>
            <input type="hidden" name="intent" value="decide" />
            <TextAreaField
              label={t("moderation.decide.note")}
              name="note"
              maxLength={MODERATION_NOTE_MAX_LENGTH}
              errors={errorsFor("decide").note}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                name="status"
                value="traite"
                disabled={busy}
                className={buttonClass.primary}
              >
                <Check size={16} /> {t("moderation.decide.handled")}
              </button>
              <button
                type="submit"
                name="status"
                value="rejete"
                disabled={busy}
                className={buttonClass.secondary}
              >
                <X size={16} /> {t("moderation.decide.dismissed")}
              </button>
            </div>
          </Form>
        </Section>
      )}
    </div>
  );
}

/** Langue de la personne signalée, pour lui écrire (français si inconnue). */
async function recipientLocale(
  admin: SupabaseClient,
  id: string | null,
): Promise<Locale> {
  if (!id) return "fr";
  return (await localesOf(admin, [id])).get(id) ?? "fr";
}
