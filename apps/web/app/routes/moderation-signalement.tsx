import {
  MODERATION_NOTE_MAX_LENGTH,
  moderationWarningSchema,
  REPORT_REASONS,
  reportDecisionSchema,
  suspensionSchema,
} from "@app/shared";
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
import { formatDay } from "~/lib/dates";
import { text } from "~/lib/forms";
import { sendEmail, simpleEmail, siteUrl } from "~/lib/mail.server";
import { deleteAdFiles } from "~/lib/media.server";
import {
  PERMANENT_UNTIL,
  REPORT_STATUS_LABELS,
  SUSPENSION_OPTIONS,
} from "~/lib/moderation";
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

export const meta: Route.MetaFunction = () => [{ title: "Signalement" }];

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
        return reply({ ok: true, message: "Le message est supprimé." });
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
        return reply({ ok: true, message: "L'annonce est supprimée." });
      }
      return reply({ ok: false, message: "Aucun contenu à supprimer." }, 400);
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
        return reply({ ok: false, message: "Ce compte n'existe plus." }, 400);
      try {
        await sendEmail(
          simpleEmail({
            to: report.reported_email,
            firstName: report.reported_name,
            subject: "Avertissement de l'équipe de modération d'Ensemble",
            paragraphs: [
              "Un de vos contenus ou de vos comportements sur Ensemble nous a été signalé. Après examen, l'équipe de modération vous adresse cet avertissement :",
              parsed.data.message,
              "En cas de nouveau manquement aux conditions d'utilisation, votre compte pourra être suspendu.",
            ],
            action: {
              label: "Relire les conditions",
              url: `${siteUrl()}/conditions`,
            },
          }),
        );
      } catch (error) {
        console.error("[modération] Avertissement non envoyé :", error);
        return reply(
          { ok: false, message: "L'e-mail n'a pas pu être envoyé." },
          500,
        );
      }
      await appendModeratorNote(
        admin,
        report.id,
        moderator,
        `Avertissement envoyé : ${parsed.data.message}`,
      );
      return reply({ ok: true, message: "L'avertissement est envoyé." });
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
        return reply({ ok: false, message: "Ce compte n'existe plus." }, 400);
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
        await sendEmail(
          simpleEmail({
            to: report.reported_email,
            firstName: report.reported_name,
            subject:
              days === null
                ? "Votre compte Ensemble est fermé"
                : "Votre compte Ensemble est suspendu",
            paragraphs: [
              days === null
                ? "Après examen d'un signalement, l'équipe de modération a fermé définitivement votre compte, pour non-respect des conditions d'utilisation."
                : `Après examen d'un signalement, l'équipe de modération a suspendu votre compte jusqu'au ${formatDay(until)}, pour non-respect des conditions d'utilisation.`,
              `Motif : ${parsed.data.reason}`,
              "Pendant la suspension, vos annonces et votre profil ne sont plus visibles et vous ne pouvez pas vous connecter. Pour contester cette décision, répondez à cet e-mail.",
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
      return reply({ ok: true, message: "Le compte est suspendu." });
    }
    case "lift": {
      if (!report.reported_id)
        return reply({ ok: false, message: "Ce compte n'existe plus." }, 400);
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
      return reply({ ok: true, message: "La suspension est levée." });
    }
    default:
      return reply({ ok: false, message: "Requête invalide." }, 400);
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
  const reason =
    REPORT_REASONS.find((r) => r.id === report.reason)?.label ?? report.reason;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/moderation"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={14} /> Modération
      </Link>
      <PageHeader
        title={reason}
        subtitle={`Signalement n° ${report.id}, le ${formatDay(report.created_at)}`}
        actions={
          <Pill tone={report.status === "ouvert" ? "accent" : "neutral"}>
            {REPORT_STATUS_LABELS[report.status]}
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

      <Section title="Signalement">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[180px_1fr]">
          <dt className="text-muted">Signalé par</dt>
          <dd>{report.reporter_name ?? "Compte supprimé"}</dd>
          <dt className="text-muted">Personne visée</dt>
          <dd>
            {report.reported_name ?? "Compte supprimé"}
            {report.reported_email && (
              <span className="text-muted"> · {report.reported_email}</span>
            )}
            {report.reports_against > 1 && (
              <span className="text-muted">
                {" "}
                · {report.reports_against} signalements au total
              </span>
            )}
            {suspended && (
              <span className="ml-2">
                <Pill tone="accent">
                  Suspendu jusqu'au{" "}
                  {formatDay(report.reported_suspended_until ?? "")}
                </Pill>
              </span>
            )}
          </dd>
          {report.details && (
            <>
              <dt className="text-muted">Précisions</dt>
              <dd className="whitespace-pre-line">{report.details}</dd>
            </>
          )}
          {report.message_body && (
            <>
              <dt className="text-muted">
                Message signalé{report.message_exists ? "" : " (supprimé)"}
              </dt>
              <dd className="whitespace-pre-line rounded-md border border-line px-3 py-2 italic">
                « {report.message_body} »
              </dd>
            </>
          )}
          {report.ad_id && (
            <>
              <dt className="text-muted">Annonce signalée</dt>
              <dd>
                {report.ad_exists ? (
                  <Link to={`/annonces/${report.ad_id}`} className="underline">
                    « {report.ad_title} »
                  </Link>
                ) : (
                  <span>« {report.ad_title} » (supprimée)</span>
                )}
              </dd>
            </>
          )}
          {report.moderator_note && (
            <>
              <dt className="text-muted">Journal de modération</dt>
              <dd className="whitespace-pre-line text-muted">
                {report.moderator_note}
              </dd>
            </>
          )}
        </dl>
      </Section>

      {((report.message_id && report.message_exists) ||
        (report.ad_id && report.ad_exists)) && (
        <Section title="Supprimer le contenu">
          <Form
            method="post"
            onSubmit={(e) => {
              if (!window.confirm("Supprimer définitivement ce contenu ?"))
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
              {report.ad_id ? "Supprimer l'annonce" : "Supprimer le message"}
            </button>
          </Form>
        </Section>
      )}

      {report.reported_email && (
        <Section
          title="Avertir la personne"
          description="Envoyé par e-mail au nom de l'équipe de modération."
        >
          <Form method="post" className="space-y-3" noValidate>
            <input type="hidden" name="intent" value="warn" />
            <TextAreaField
              label="Avertissement"
              name="message"
              maxLength={MODERATION_NOTE_MAX_LENGTH}
              errors={errorsFor("warn").message}
              placeholder="Ce qui pose problème et ce qui est attendu."
            />
            <button
              type="submit"
              disabled={busy}
              className={buttonClass.secondary}
            >
              <Mail size={16} /> Envoyer l'avertissement
            </button>
          </Form>
        </Section>
      )}

      {report.reported_id && (
        <Section
          title={suspended ? "Suspension en cours" : "Suspendre le compte"}
          description="Ses annonces et son profil sont masqués, ses conversations fermées, et la connexion est bloquée. La personne est prévenue par e-mail avec le motif."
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
                <Undo2 size={16} /> Lever la suspension
              </button>
            </Form>
          ) : (
            <Form method="post" className="space-y-3" noValidate>
              <input type="hidden" name="intent" value="suspend" />
              <Select label="Durée" name="duration" defaultValue="7">
                {SUSPENSION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
              <TextAreaField
                label="Motif (envoyé à la personne)"
                name="reason"
                maxLength={1000}
                errors={errorsFor("suspend").reason}
              />
              <button
                type="submit"
                disabled={busy}
                className={buttonClass.danger}
              >
                <Ban size={16} /> Suspendre
              </button>
            </Form>
          )}
        </Section>
      )}

      {report.status === "ouvert" && (
        <Section title="Classer le signalement">
          <Form method="post" className="space-y-3" noValidate>
            <input type="hidden" name="intent" value="decide" />
            <TextAreaField
              label="Note interne (facultative)"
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
                <Check size={16} /> Traité
              </button>
              <button
                type="submit"
                name="status"
                value="rejete"
                disabled={busy}
                className={buttonClass.secondary}
              >
                <X size={16} /> Sans suite
              </button>
            </div>
          </Form>
        </Section>
      )}
    </div>
  );
}
