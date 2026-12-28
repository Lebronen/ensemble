import {
  AD_LIFETIME_DAYS,
  AD_RESPONSE_MAX_LENGTH,
  adReportSchema,
  adResponseSchema,
  REPORT_REASONS,
} from "@app/shared";
import { rankResponders } from "@app/shared/matching";
import {
  ArrowLeft,
  Check,
  Flag,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { AdKind } from "~/components/ad-feed-item";
import { Alert, TextAreaField } from "~/components/form";
import { MediaManager } from "~/components/media-manager";
import {
  buttonClass,
  EmptyState,
  PageHeader,
  Pill,
  Section,
} from "~/components/page";
import { ProfileMedia } from "~/components/profile-media";
import { RESPONSE_STATUS_LABELS } from "~/lib/ads";
import { rpcError, UUID } from "~/lib/bands.server";
import { text } from "~/lib/forms";
import { metaI18n, useI18n } from "~/lib/i18n";
import { deleteAdFiles, mainPhotos, mediaByAd } from "~/lib/media.server";
import { alertModerators } from "~/lib/moderation.server";
import { HOUR, MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/annonce";
import { Avatar } from "./messages";

type DetailRow = {
  id: string;
  title: string;
  body: string;
  seeking: string[];
  genres: string[];
  city: string | null;
  distance_km: number | null;
  status: "open" | "closed" | "expired";
  created_at: string;
  expires_at: string;
  author_id: string;
  author_first_name: string;
  band_id: string | null;
  band_name: string | null;
  is_mine: boolean;
  my_response_status: "pending" | "accepted" | "declined" | null;
  my_response_message: string | null;
  category: string;
  direction: "offer" | "request";
  instruments: string[];
  price_cents: number | null;
  price_unit: string | null;
  condition: string | null;
  edited_at?: string | null;
};

type ResponseRow = {
  id: string;
  responder_id: string;
  first_name: string;
  instruments: string[];
  instrument_levels: Record<string, string>;
  city: string | null;
  genres: string[];
  availability: string[];
  in_band: boolean;
  distance_km: number | null;
  message: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  decided_by_me: boolean;
};

type Intent =
  | "respond"
  | "accept"
  | "decline"
  | "close"
  | "reopen"
  | "delete"
  | "report";
type Result = {
  intent: Intent;
  ok: boolean;
  message?: string;
  errors?: Partial<Record<string, string[]>>;
};

export const meta: Route.MetaFunction = ({ data, matches }) => [
  { title: data ? data.ad.title : metaI18n(matches).t("ads.detail.metaTitle") },
];

export async function loader({ request, params }: Route.LoaderArgs) {
  const { supabase, headers } = await requireUser(request);
  const id = params.id ?? "";
  if (!UUID.test(id)) throw data("Annonce introuvable", { status: 404 });
  const { data: rows, error } = await supabase.rpc("ad_detail", { p_ad: id });
  if (error) throw error;
  const ad = ((rows ?? []) as DetailRow[])[0];
  if (!ad) throw data("Annonce introuvable", { status: 404 });

  let responses: Array<
    ResponseRow & { photo: string | null; reasons: string[] }
  > = [];
  if (ad.is_mine) {
    const { data: responseRows } = await supabase.rpc("ad_responses_for", {
      p_ad: ad.id,
    });
    const list = (responseRows ?? []) as ResponseRow[];
    const photos = await mainPhotos(
      supabase,
      list.map((r) => r.responder_id),
    );
    // Les réponses les plus pertinentes d'abord (celles à traiter avant les autres).
    const ranked = rankResponders(
      {
        id: ad.id,
        category: ad.category,
        direction: ad.direction,
        seeking: ad.seeking,
        instruments: ad.instruments,
        genres: ad.genres,
        distanceKm: null,
        createdAt: ad.created_at,
      },
      list.map((r) => ({
        ...r,
        instrumentLevels: r.instrument_levels,
        inBand: r.in_band,
        distanceKm: r.distance_km,
      })),
    );
    responses = ranked
      .sort(
        (a, b) =>
          Number(b.status === "pending") - Number(a.status === "pending"),
      )
      .map(
        ({
          score: _score,
          instrumentLevels: _l,
          inBand: _b,
          distanceKm: _d,
          ...r
        }) => ({ ...r, photo: photos[r.responder_id] ?? null }),
      );
  }
  const media = await mediaByAd(supabase, [ad.id]);
  return data(
    {
      ad,
      responses,
      photos: media[ad.id] ?? [],
      info: new URL(request.url).searchParams.get("info"),
    },
    { headers },
  );
}

export async function action({ request, params }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const adId = params.id ?? "";
  if (!UUID.test(adId)) throw data("Annonce introuvable", { status: 404 });
  const formData = await request.formData();
  const intent = text(formData, "intent") as Intent;
  const reply = (result: Omit<Result, "intent">, status = 200) =>
    data<Result>({ intent, ...result }, { status, headers });
  if (!withinLimits([[`ad-actions:${user.id}`, 60, 10 * MINUTE]]))
    return reply(
      {
        ok: false,
        message: "ads.detail.tooMany",
      },
      429,
    );

  switch (intent) {
    case "report": {
      const parsed = adReportSchema.safeParse({
        reason: text(formData, "reason"),
        details: text(formData, "details"),
      });
      if (!parsed.success)
        return reply(
          { ok: false, errors: z.flattenError(parsed.error).fieldErrors },
          400,
        );
      if (!withinLimits([[`report:${user.id}`, 10, HOUR]]))
        return reply(
          {
            ok: false,
            message: "ads.detail.tooManyReports",
          },
          429,
        );
      const { error } = await supabase.rpc("report_ad", {
        p_ad: adId,
        p_reason: parsed.data.reason,
        p_details: parsed.data.details,
      });
      if (error) return reply({ ok: false, message: rpcError(error) }, 400);
      void alertModerators(
        `Un membre a signalé une annonce (motif : ${REPORT_REASONS.find((x) => x.id === parsed.data.reason)?.label ?? parsed.data.reason}).`,
      );
      return reply({
        ok: true,
        message: "ads.detail.reported",
      });
    }
    case "respond": {
      const parsed = adResponseSchema.safeParse({
        message: text(formData, "message"),
      });
      if (!parsed.success)
        return reply(
          { ok: false, errors: z.flattenError(parsed.error).fieldErrors },
          400,
        );
      if (!withinLimits([[`ad-responses:${user.id}`, 20, HOUR]]))
        return reply(
          {
            ok: false,
            message: "ads.detail.tooManyReplies",
          },
          429,
        );
      const { error } = await supabase.rpc("respond_to_ad", {
        p_ad: adId,
        p_message: parsed.data.message,
      });
      return error
        ? reply({ ok: false, message: rpcError(error) }, 400)
        : reply({ ok: true });
    }
    case "accept":
    case "decline": {
      const response = text(formData, "response");
      if (!UUID.test(response))
        return reply({ ok: false, message: "ads.detail.invalid" }, 400);
      const { error } = await supabase.rpc("decide_ad_response", {
        p_response: response,
        p_accept: intent === "accept",
      });
      if (error) return reply({ ok: false, message: rpcError(error) }, 400);
      return reply({
        ok: true,
        message:
          intent === "accept"
            ? "ads.detail.acceptedMsg"
            : "ads.detail.declinedMsg",
      });
    }
    case "close":
    case "reopen": {
      const update =
        intent === "close"
          ? { status: "closed" }
          : {
              status: "open",
              expires_at: new Date(
                Date.now() + AD_LIFETIME_DAYS * 86_400_000,
              ).toISOString(),
            };
      const { error } = await supabase
        .from("ads")
        .update(update)
        .eq("id", adId);
      return error
        ? reply({ ok: false, message: rpcError(error) }, 400)
        : reply({ ok: true });
    }
    case "delete": {
      const { data: owned } = await supabase
        .from("ads")
        .select("id")
        .eq("id", adId)
        .maybeSingle();
      if (!owned)
        return reply({ ok: false, message: "ads.detail.deleteFailed" }, 400);
      // Les photos ne sont pas supprimées en cascade par la base : on les efface d'abord.
      await deleteAdFiles(supabase, [adId]);
      const { error } = await supabase.from("ads").delete().eq("id", adId);
      if (error) return reply({ ok: false, message: rpcError(error) }, 400);
      return redirect("/annonces/mes-annonces", { headers });
    }
    default:
      return reply({ ok: false, message: "ads.detail.invalid" }, 400);
  }
}

export default function Ad({ loaderData, actionData }: Route.ComponentProps) {
  const { ad, responses, photos, info } = loaderData;
  const { t, label, instrument, option, fmt } = useI18n();
  const condition = ad.condition ? label("condition", ad.condition) : null;
  const busy = useNavigation().state === "submitting";
  const statusLabel = {
    open: null,
    closed: t("ads.detail.closed"),
    expired: t("ads.detail.expired"),
  }[ad.status];

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/annonces"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={14} className="rtl:rotate-180" />{" "}
        {t("ads.detail.back")}
      </Link>
      <PageHeader
        title={ad.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {ad.band_id ? (
              <Link
                to={`/groupes/${ad.band_id}`}
                className="inline-flex items-center gap-1 underline"
              >
                <Users size={14} /> {ad.band_name}
              </Link>
            ) : (
              <span>
                {t("ads.detail.postedBy", { name: ad.author_first_name })}
              </span>
            )}
            {ad.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={14} /> {ad.city}
                {ad.distance_km !== null &&
                  ` · ${fmt.km(ad.distance_km)} (${t("ads.detail.distanceFrom")})`}
              </span>
            )}
            <span>
              {ad.edited_at
                ? t("ads.detail.postedOnEdited", {
                    date: fmt.day(ad.created_at),
                    edited: fmt.day(ad.edited_at),
                  })
                : t("ads.detail.postedOn", { date: fmt.day(ad.created_at) })}
            </span>
          </span>
        }
      />

      {info === "publiee" && !actionData && (
        <div className="mt-6">
          <Alert tone="success">{t("ads.detail.published")}</Alert>
        </div>
      )}
      {info === "modifiee" && !actionData && (
        <div className="mt-6">
          <Alert tone="success">{t("ads.detail.saved")}</Alert>
        </div>
      )}
      {actionData?.message && actionData.intent !== "respond" && (
        <div className="mt-6">
          <Alert tone={actionData.ok ? "success" : "error"}>
            {actionData.message}
          </Alert>
        </div>
      )}
      {statusLabel && (
        <p className="mt-6 inline-flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm text-muted">
          <Lock size={14} /> {statusLabel}
        </p>
      )}

      <p className="mt-6 text-sm font-medium tracking-wide text-accent uppercase">
        <AdKind category={ad.category} direction={ad.direction} />
      </p>
      {ad.price_cents !== null && (
        <p className="mt-2 text-2xl font-semibold">
          {fmt.price(ad.price_cents, ad.price_unit)}
          {condition && (
            <span className="ms-3 text-base font-normal text-muted">
              {condition}
            </span>
          )}
        </p>
      )}
      {photos.length > 0 && (
        <div className="mt-6 max-w-xl">
          <ProfileMedia media={photos} name={ad.title} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-1.5">
        {ad.instruments.map((i) => (
          <Pill key={i} tone="accent">
            {instrument(i)}
          </Pill>
        ))}
        {ad.seeking.map((s) => (
          <Pill key={s} tone="accent">
            {t("ads.detail.seeking", { what: instrument(s) })}
          </Pill>
        ))}
        {ad.genres.map((g) => (
          <Pill key={g}>{option(g)}</Pill>
        ))}
      </div>
      <p className="mt-6 whitespace-pre-line">{ad.body}</p>

      {ad.is_mine ? (
        <Manage ad={ad} responses={responses} photos={photos} busy={busy} />
      ) : (
        <>
          <Respond
            ad={ad}
            result={actionData?.intent === "respond" ? actionData : undefined}
            busy={busy}
          />
          <ReportAd
            result={actionData?.intent === "report" ? actionData : undefined}
            busy={busy}
          />
        </>
      )}
    </div>
  );
}

function Respond({
  ad,
  result,
  busy,
}: {
  ad: DetailRow;
  result?: Result;
  busy: boolean;
}) {
  const { t } = useI18n();
  if (ad.my_response_status) {
    return (
      <Section title={t("ads.detail.yourReply")}>
        <div className="rounded-xl border border-line bg-panel p-4">
          <Pill
            tone={ad.my_response_status === "accepted" ? "accent" : "neutral"}
          >
            {t(RESPONSE_STATUS_LABELS[ad.my_response_status])}
          </Pill>
          <p className="mt-3 text-sm whitespace-pre-line text-muted">
            « {ad.my_response_message} »
          </p>
          {ad.my_response_status === "accepted" && (
            <Link to="/messages" className={`${buttonClass.primary} mt-4`}>
              <MessageCircle size={16} /> {t("ads.detail.openMessages")}
            </Link>
          )}
          {ad.my_response_status === "pending" && (
            <p className="mt-3 text-sm">{t("ads.detail.pendingHint")}</p>
          )}
        </div>
      </Section>
    );
  }
  if (ad.status !== "open") return null;
  return (
    <Section
      title={t("ads.detail.replyTitle")}
      description={t("ads.detail.replyDesc")}
    >
      {result?.message && <Alert>{result.message}</Alert>}
      <Form method="post" className="space-y-4" noValidate>
        <input type="hidden" name="intent" value="respond" />
        <TextAreaField
          label={t("ads.detail.yourMessage")}
          name="message"
          maxLength={AD_RESPONSE_MAX_LENGTH}
          errors={result?.errors?.message}
          placeholder={t("ads.detail.messagePlaceholder")}
        />
        <button type="submit" disabled={busy} className={buttonClass.primary}>
          <Send size={16} /> {t("ads.detail.sendReply")}
        </button>
      </Form>
    </Section>
  );
}

function Manage({
  ad,
  responses,
  photos,
  busy,
}: {
  ad: DetailRow;
  responses: Array<ResponseRow & { photo: string | null; reasons: string[] }>;
  photos: Array<{
    id: string;
    kind: "photo" | "audio" | "video";
    mime: string;
  }>;
  busy: boolean;
}) {
  const { t, msg, instrument, option, fmt } = useI18n();
  return (
    <>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link
          to={`/annonces/${ad.id}/modifier`}
          className={buttonClass.secondary}
        >
          <Pencil size={16} /> {t("ads.detail.edit")}
        </Link>
        <Form method="post">
          {ad.status === "open" ? (
            <button
              type="submit"
              name="intent"
              value="close"
              disabled={busy}
              className={buttonClass.secondary}
            >
              <Lock size={16} /> {t("ads.detail.close")}
            </button>
          ) : (
            <button
              type="submit"
              name="intent"
              value="reopen"
              disabled={busy}
              className={buttonClass.secondary}
            >
              <RotateCcw size={16} />{" "}
              {t("ads.detail.reopen", { days: AD_LIFETIME_DAYS })}
            </button>
          )}
        </Form>
        <Form
          method="post"
          onSubmit={(e) => {
            if (!window.confirm(t("ads.detail.deleteConfirm")))
              e.preventDefault();
          }}
        >
          <button
            type="submit"
            name="intent"
            value="delete"
            disabled={busy}
            className={buttonClass.danger}
          >
            <Trash2 size={16} /> {t("ads.detail.delete")}
          </button>
        </Form>
      </div>
      {ad.status === "open" && (
        <p className="mt-2 text-sm text-muted">
          {t("ads.detail.onlineUntil", { date: fmt.day(ad.expires_at) })}
        </p>
      )}

      <Section
        title={t("ads.detail.photos")}
        description={t("ads.detail.photosDesc")}
      >
        <MediaManager
          media={photos}
          owner={{ type: "ad", id: ad.id }}
          kinds={["photo"]}
        />
      </Section>

      <Section
        title={t("ads.detail.responses", { count: responses.length })}
        description={t("ads.detail.responsesDesc")}
      >
        {responses.length === 0 ? (
          <EmptyState>{t("ads.detail.noResponses")}</EmptyState>
        ) : (
          <ul className="space-y-3">
            {responses.map((r) => (
              <li
                key={r.id}
                className="rounded-xl border border-line bg-panel p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.first_name} photo={r.photo} />
                    <div>
                      <p className="font-medium">
                        {r.first_name}
                        {r.city && (
                          <span className="font-normal text-muted">
                            {" "}
                            · {r.city}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-muted">
                        {r.instruments
                          .map((i) =>
                            r.instrument_levels[i]
                              ? t("ads.detail.instrumentLevel", {
                                  instrument: instrument(i),
                                  level: option(r.instrument_levels[i] ?? ""),
                                })
                              : instrument(i),
                          )
                          .join(", ")}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-muted">
                    {fmt.shortDate(r.created_at)}
                  </span>
                </div>
                {r.reasons.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-accent">
                    {r.reasons.map((reason) => (
                      <li key={reason}>{msg(reason)}</li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 whitespace-pre-line">{r.message}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {r.status === "pending" ? (
                    <Form method="post" className="flex gap-2">
                      <input type="hidden" name="response" value={r.id} />
                      <button
                        type="submit"
                        name="intent"
                        value="accept"
                        disabled={busy}
                        className={buttonClass.primary}
                      >
                        <Check size={16} /> {t("ads.detail.accept")}
                      </button>
                      <button
                        type="submit"
                        name="intent"
                        value="decline"
                        disabled={busy}
                        className={buttonClass.secondary}
                      >
                        <X size={16} /> {t("ads.detail.decline")}
                      </button>
                    </Form>
                  ) : (
                    <>
                      <Pill
                        tone={r.status === "accepted" ? "accent" : "neutral"}
                      >
                        {r.status === "accepted"
                          ? t("ads.detail.accepted")
                          : t("ads.detail.declined")}
                      </Pill>
                      {r.status === "accepted" && r.decided_by_me && (
                        <Link
                          to={`/messages/${r.responder_id}`}
                          className={buttonClass.small}
                        >
                          <MessageCircle size={14} />{" "}
                          {t("ads.detail.writeTo", { name: r.first_name })}
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

/** Signaler l'annonce à l'équipe de modération (motif et précisions facultatives). */
function ReportAd({ result, busy }: { result?: Result; busy: boolean }) {
  const { t, msg, label } = useI18n();
  if (result?.ok) return null;
  return (
    <details className="mt-10 text-sm" open={Boolean(result)}>
      <summary className="inline-flex cursor-pointer items-center gap-1.5 text-muted hover:text-ink">
        <Flag size={14} /> {t("ads.report.open")}
      </summary>
      <Form method="post" className="mt-3 max-w-lg space-y-3" noValidate>
        <input type="hidden" name="intent" value="report" />
        <fieldset>
          <legend className="mb-2 font-medium">{t("ads.report.reason")}</legend>
          <div className="space-y-1.5">
            {REPORT_REASONS.map((reason) => (
              <label key={reason.id} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="reason"
                  value={reason.id}
                  className="accent-amber-500"
                />
                {label("reason", reason.id)}
              </label>
            ))}
          </div>
          {result?.errors?.reason && (
            <p className="mt-1 text-red-400">
              {msg(result.errors.reason[0] ?? "")}
            </p>
          )}
        </fieldset>
        <TextAreaField
          label={t("ads.report.details")}
          name="details"
          maxLength={1000}
          errors={result?.errors?.details}
        />
        {result?.message && (
          <p className="text-red-400">{msg(result.message)}</p>
        )}
        <button type="submit" disabled={busy} className={buttonClass.danger}>
          <Flag size={16} /> {t("ads.report.submit")}
        </button>
      </Form>
    </details>
  );
}
