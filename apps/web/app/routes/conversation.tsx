import { MESSAGE_MAX_LENGTH } from "@app/shared";
import { messageKey } from "@app/shared/i18n";
import { ArrowLeft, ChevronRight, Flag, Megaphone, Send } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { data, Link, useFetcher, useNavigate } from "react-router";
import { ReportDialog, SafetyMenu } from "~/components/safety";
import { text } from "~/lib/forms";
import { metaI18n, useI18n } from "~/lib/i18n";
import { mainPhotos } from "~/lib/media.server";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/conversation";
import { Avatar } from "./messages";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ContactRow = {
  id: string;
  first_name: string;
  instruments: string[];
  city: string | null;
  ad_id: string | null;
  ad_title: string | null;
  their_message: string | null;
  my_message: string | null;
  connected_at: string;
};
type MessageRow = {
  id: number;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

export const meta: Route.MetaFunction = ({ data, matches }) => {
  const { t } = metaI18n(matches);
  return [
    {
      title: data
        ? t("messages.conv.metaTitle", { name: data.other.firstName })
        : t("messages.title"),
    },
  ];
};

export async function loader({ request, params }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const otherId = params.id ?? "";
  if (!UUID.test(otherId))
    throw data("Conversation introuvable", { status: 404 });

  const { data: contacts, error } = await supabase.rpc("my_contacts");
  if (error) throw error;
  const match = ((contacts ?? []) as ContactRow[]).find(
    (m) => m.id === otherId,
  );
  // Pas (ou plus) de contact : la conversation n'existe pas pour cet utilisateur.
  if (!match) throw data("Conversation introuvable", { status: 404 });

  const pair = `and(sender_id.eq.${user.id},recipient_id.eq.${match.id}),and(sender_id.eq.${match.id},recipient_id.eq.${user.id})`;
  const [{ data: rows, error: messagesError }, , photos] = await Promise.all([
    supabase
      .from("messages")
      .select("id, sender_id, body, created_at, read_at")
      .or(pair)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.rpc("mark_conversation_read", { p_other: match.id }),
    mainPhotos(supabase, [match.id]),
  ]);
  if (messagesError) throw messagesError;

  return data(
    {
      me: user.id,
      other: {
        id: match.id,
        firstName: match.first_name,
        instruments: match.instruments,
        city: match.city,
        likeMessage: match.their_message,
        photo: photos[match.id] ?? null,
      },
      myLikeMessage: match.my_message,
      matchedAt: match.connected_at,
      // id null : l'annonce d'origine a été supprimée, seul son titre reste.
      ad: match.ad_title ? { id: match.ad_id, title: match.ad_title } : null,
      messages: ((rows ?? []) as MessageRow[]).reverse(),
    },
    { headers },
  );
}

export type SendResult = { ok: true } | { ok: false; error: string };

export async function action({ request, params }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  const body = text(formData, "body").trim();
  const otherId = params.id ?? "";

  if (!UUID.test(otherId) || otherId === user.id) {
    return data<SendResult>(
      { ok: false, error: "messages.conv.notFound" },
      { status: 404, headers },
    );
  }
  if (body.length === 0)
    return data<SendResult>(
      { ok: false, error: "messages.conv.empty" },
      { status: 400, headers },
    );
  if (body.length > MESSAGE_MAX_LENGTH) {
    return data<SendResult>(
      {
        ok: false,
        error: messageKey("messages.conv.tooLong", { max: MESSAGE_MAX_LENGTH }),
      },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`message:${user.id}`, 30, MINUTE]])) {
    return data<SendResult>(
      {
        ok: false,
        error: "messages.conv.tooFast",
      },
      { status: 429, headers },
    );
  }

  // La base vérifie elle-même que l'expéditeur est l'utilisateur connecté et que le contact existe.
  const { error } = await supabase
    .from("messages")
    .insert({ recipient_id: otherId, body });
  if (error) {
    console.error("Envoi du message impossible :", error.code, error.message);
    const message =
      error.code === "42501" ? "messages.conv.blocked" : "messages.conv.failed";
    return data<SendResult>(
      { ok: false, error: message },
      { status: 400, headers },
    );
  }
  return data<SendResult>({ ok: true }, { headers });
}

export default function Conversation({ loaderData }: Route.ComponentProps) {
  const { me, other, myLikeMessage, matchedAt, ad, messages } = loaderData;
  const { t, rich, msg, instrument, fmt } = useI18n();
  const fetcher = useFetcher<SendResult>();
  const [draft, setDraft] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const sending = fetcher.state !== "idle";
  const pendingBody = sending
    ? String(fetcher.formData?.get("body") ?? "").trim()
    : "";

  // Vide le champ une fois le message accepté.
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) setDraft("");
  }, [fetcher.state, fetcher.data]);

  // Défile jusqu'au dernier message à l'ouverture et à chaque nouveau message.
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [lastId, pendingBody, other.id]);

  const lastMine = [...messages].reverse().find((m) => m.sender_id === me);
  const navigate = useNavigate();
  const [reporting, setReporting] = useState<{
    id: number;
    body: string;
  } | null>(null);
  const person = { id: other.id, firstName: other.firstName };
  const leave = useCallback(
    () => navigate("/messages?info=termine", { replace: true }),
    [navigate],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link
          to="/messages"
          className="text-muted hover:text-ink md:hidden"
          aria-label={t("messages.conv.back")}
        >
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <Avatar name={other.firstName} photo={other.photo} size="lg" />
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{other.firstName}</h2>
          <p className="truncate text-sm text-muted">
            {other.instruments.map(instrument).join(", ")}
            {other.city ? ` · ${other.city}` : ""}
          </p>
        </div>
        <SafetyMenu person={person} onDone={leave} />
      </header>
      {/* Toujours visible au-dessus des messages : l'annonce d'origine. */}
      {ad?.id ? (
        <Link
          to={`/annonces/${ad.id}`}
          className="flex items-center gap-2 border-b border-line bg-panel px-4 py-2 text-sm hover:bg-line/60"
        >
          <Megaphone size={16} className="shrink-0 text-accent" />
          <span className="shrink-0 text-muted">{t("messages.conv.ad")}</span>
          <span className="min-w-0 truncate font-medium">{ad.title}</span>
          <ChevronRight
            size={16}
            className="ms-auto shrink-0 text-muted rtl:rotate-180"
          />
        </Link>
      ) : (
        ad && (
          <p className="flex items-center gap-2 border-b border-line bg-panel px-4 py-2 text-sm text-muted">
            <Megaphone size={16} className="shrink-0" />
            <span className="shrink-0">{t("messages.conv.adDeleted")}</span>
            <span className="min-w-0 truncate">{ad.title}</span>
          </p>
        )
      )}
      {reporting && (
        <ReportDialog
          person={person}
          message={reporting}
          onClose={() => setReporting(null)}
          onDone={(blocked) => blocked && leave()}
        />
      )}

      <div
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
        aria-live="polite"
      >
        <p className="mb-4 text-center text-xs text-muted">
          {!ad
            ? t("messages.conv.since", { date: fmt.day(matchedAt) })
            : ad.id
              ? rich(
                  "messages.conv.sinceAd",
                  {
                    ad: (c) => (
                      <Link to={`/annonces/${ad.id}`} className="underline">
                        {c}
                      </Link>
                    ),
                  },
                  { date: fmt.day(matchedAt), title: ad.title },
                )
              : t("messages.conv.sinceAdDeleted", {
                  date: fmt.day(matchedAt),
                  title: ad.title,
                })}
        </p>
        {other.likeMessage && (
          <LikeNote
            author={t("messages.conv.theirReply", { name: other.firstName })}
            body={other.likeMessage}
            mine={false}
          />
        )}
        {myLikeMessage && (
          <LikeNote
            author={t("messages.conv.myReply")}
            body={myLikeMessage}
            mine
          />
        )}

        <ol className="space-y-1.5">
          {messages.map((m, i) => {
            const previous = messages[i - 1];
            const mine = m.sender_id === me;
            return (
              <Fragment key={m.id}>
                {(!previous ||
                  !fmt.sameDay(previous.created_at, m.created_at)) && (
                  <li className="py-3 text-center text-xs text-muted">
                    {fmt.day(m.created_at)}
                  </li>
                )}
                <Bubble
                  mine={mine}
                  body={m.body}
                  time={fmt.time(m.created_at)}
                  onReport={
                    mine
                      ? undefined
                      : () => setReporting({ id: m.id, body: m.body })
                  }
                />
                {mine && m.id === lastMine?.id && m.read_at && (
                  <li className="pe-1 text-end text-xs text-muted">
                    {t("messages.conv.seen")}
                  </li>
                )}
              </Fragment>
            );
          })}
          {pendingBody && (
            <Bubble mine body={pendingBody} time="Envoi…" pending />
          )}
        </ol>
        <div ref={bottom} />
      </div>

      {fetcher.data && !fetcher.data.ok && (
        <p role="alert" className="mx-4 mb-2 text-sm text-red-400">
          {msg(fetcher.data.error)}
        </p>
      )}
      <fetcher.Form
        ref={formRef}
        method="post"
        className="flex items-end gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          if (!draft.trim() || sending) e.preventDefault();
        }}
      >
        <label htmlFor="message-body" className="sr-only">
          {t("messages.conv.messageTo", { name: other.firstName })}
        </label>
        <textarea
          id="message-body"
          name="body"
          rows={1}
          autoFocus
          maxLength={MESSAGE_MAX_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
          placeholder={t("messages.conv.writeTo", { name: other.firstName })}
          className="max-h-40 min-h-10 flex-1 resize-none rounded-2xl border border-line bg-panel px-4 py-2 text-ink outline-none placeholder:text-muted focus:border-accent [field-sizing:content]"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          aria-label={t("messages.conv.send")}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-black transition hover:brightness-110 disabled:opacity-40"
        >
          <Send size={18} />
        </button>
      </fetcher.Form>
      <p className="px-4 pb-2 text-xs text-muted">
        {t("messages.conv.enterHint")}
      </p>
    </div>
  );
}

function Bubble({
  mine,
  body,
  time,
  pending = false,
  onReport,
}: {
  mine: boolean;
  body: string;
  time: string;
  pending?: boolean;
  onReport?: () => void;
}) {
  const { t } = useI18n();
  return (
    <li
      className={cn(
        "group flex items-center gap-1",
        mine ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "max-w-[75%] rounded-2xl px-3.5 py-2",
          mine
            ? "rounded-ee-sm bg-accent text-black"
            : "rounded-es-sm bg-panel text-ink",
          pending && "opacity-60",
        )}
      >
        <p className="whitespace-pre-wrap break-words">{body}</p>
        <p
          className={cn(
            "mt-0.5 text-end text-[11px]",
            mine ? "text-black/60" : "text-muted",
          )}
        >
          {time}
        </p>
      </div>
      {onReport && (
        <button
          type="button"
          onClick={onReport}
          aria-label={t("messages.conv.report")}
          title={t("messages.conv.report")}
          className="rounded-full p-1.5 text-muted opacity-0 transition hover:text-red-300 focus:opacity-100 group-hover:opacity-100"
        >
          <Flag size={14} />
        </button>
      )}
    </li>
  );
}

/** La réponse à l'annonce qui a ouvert la conversation, affichée en tête. */
function LikeNote({
  author,
  body,
  mine,
}: {
  author: string;
  body: string;
  mine: boolean;
}) {
  const { t } = useI18n();
  return (
    <figure
      className={cn("mb-4 flex flex-col", mine ? "items-end" : "items-start")}
    >
      <figcaption className="mb-1 text-xs text-muted">{author}</figcaption>
      <blockquote className="max-w-[75%] rounded-2xl border border-accent/40 px-3.5 py-2 text-sm italic">
        {t("messages.conv.quote", { body })}
      </blockquote>
    </figure>
  );
}

export function ErrorBoundary() {
  const { t } = useI18n();
  return (
    <div className="m-auto p-6 text-center text-muted">
      <p>{t("messages.conv.gone")}</p>
      <Link
        to="/messages"
        className="mt-2 inline-block text-accent hover:underline"
      >
        {t("messages.conv.backToMessages")}
      </Link>
    </div>
  );
}
