import { MessageCircle } from "lucide-react";
import {
  data,
  Link,
  NavLink,
  Outlet,
  useParams,
  useSearchParams,
} from "react-router";
import { mainPhotos } from "~/lib/media.server";
import { requireUser } from "~/lib/supabase.server";
import { usePolling } from "~/lib/use-polling";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/messages";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("messages.title") },
];

type ConversationRow = {
  id: string;
  first_name: string;
  instruments: string[];
  city: string | null;
  ad_title: string | null;
  their_message: string | null;
  my_message: string | null;
  connected_at: string;
  last_body: string | null;
  last_at: string | null;
  last_from_me: boolean | null;
  unread: number;
};

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, headers } = await requireUser(request);
  const { data: rows, error } = await supabase.rpc("my_conversations");
  if (error) throw error;
  const conversations = (rows ?? []) as ConversationRow[];
  const photos = await mainPhotos(
    supabase,
    conversations.map((c) => c.id),
  );
  return data(
    {
      conversations: conversations.map((c) => ({
        ...c,
        photo: photos[c.id] ?? null,
      })),
    },
    { headers },
  );
}

/** Messagerie : liste des conversations à gauche, conversation ouverte à droite. */
export default function Messages({ loaderData }: Route.ComponentProps) {
  const { conversations } = loaderData;
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const ended = searchParams.get("info") === "termine";
  usePolling(4000);
  const { t, instrument, fmt } = useI18n();

  return (
    <div className="-m-6 flex h-[calc(100%+3rem)] min-h-0">
      <aside
        aria-label={t("messages.conversations")}
        className={cn(
          "w-full shrink-0 overflow-y-auto border-e border-line md:block md:w-80",
          id ? "hidden" : "block",
        )}
      >
        <h1 className="px-5 pt-6 pb-3 text-2xl font-semibold">
          {t("messages.title")}
        </h1>
        {ended && (
          <p
            role="status"
            className="mx-5 mb-3 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"
          >
            {t("messages.ended")}
          </p>
        )}
        {conversations.length === 0 ? (
          <div className="px-5 text-sm text-muted">
            <p>{t("messages.none")}</p>
            <p className="mt-2">
              {t("messages.howItOpens")}{" "}
              <Link to="/annonces" className="text-accent hover:underline">
                {t("messages.seeAds")}
              </Link>
            </p>
          </div>
        ) : (
          <ul>
            {conversations.map((c) => {
              const preview = c.last_body
                ? c.last_from_me
                  ? t("messages.fromMe", { body: c.last_body })
                  : c.last_body
                : c.ad_title
                  ? t("messages.sayHelloAd", { title: c.ad_title })
                  : t("messages.sayHello");
              return (
                <li key={c.id}>
                  <NavLink
                    to={`/messages/${c.id}`}
                    className={({ isActive }) =>
                      cn(
                        "flex gap-3 px-5 py-3 hover:bg-line/50",
                        isActive && "bg-line",
                      )
                    }
                  >
                    <Avatar name={c.first_name} photo={c.photo} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={cn(
                            "truncate",
                            c.unread > 0 ? "font-semibold" : "font-medium",
                          )}
                        >
                          {c.first_name}
                        </span>
                        <span className="shrink-0 text-xs text-muted">
                          {fmt.shortDate(c.last_at ?? c.connected_at)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-sm",
                            c.unread > 0 ? "text-ink" : "text-muted",
                          )}
                        >
                          {preview}
                        </p>
                        {c.unread > 0 && (
                          <span className="shrink-0 rounded-full bg-accent px-1.5 text-xs font-semibold text-black">
                            {c.unread}
                            <span className="sr-only">
                              {" "}
                              {t("messages.unread", { count: c.unread })}
                            </span>
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted">
                        {c.instruments.map(instrument).join(", ")}
                        {c.city ? ` · ${c.city}` : ""}
                      </p>
                    </div>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
      <section className={cn("min-w-0 flex-1", id ? "flex" : "hidden md:flex")}>
        <Outlet />
      </section>
    </div>
  );
}

export function Avatar({
  name,
  photo,
  size = "md",
}: {
  name: string;
  photo?: string | null;
  size?: "md" | "lg";
}) {
  if (photo) {
    return (
      <img
        src={`/media/${photo}`}
        alt=""
        className={cn(
          "shrink-0 rounded-full object-cover",
          size === "lg" ? "size-11" : "size-10",
        )}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-accent/20 font-semibold text-amber-200",
        size === "lg" ? "size-11 text-lg" : "size-10",
      )}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function EmptyConversation() {
  const { t } = useI18n();
  return (
    <div className="m-auto flex flex-col items-center gap-3 p-6 text-center text-muted">
      <MessageCircle size={40} aria-hidden />
      <p>{t("messages.choose")}</p>
    </div>
  );
}
