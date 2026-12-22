import { TERMS_VERSION } from "@app/shared";
import { LogOut, MessageCircle, ShieldAlert, User } from "lucide-react";
import {
  data,
  Form,
  NavLink,
  Outlet,
  redirect,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import { badgeLabel, CountBadge } from "~/components/badge";
import { CommandPalette } from "~/components/command-palette";
import { LegalLinks } from "~/components/legal";
import { isModerator } from "~/lib/moderation.server";
import { accountItems, navItems } from "~/lib/navigation";
import { getUser } from "~/lib/supabase.server";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/layout";

export async function loader({ request }: Route.LoaderArgs) {
  const { user, supabase, headers } = await getUser(request);
  if (!user) return data({ account: null }, { headers });

  const [{ data: profile }, badges, { data: consent }, { data: suspension }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("first_name")
        .eq("id", user.id)
        .maybeSingle<{ first_name: string }>(),
      loadBadges(supabase, user.id, new URL(request.url).pathname),
      supabase
        .from("private_profiles")
        .select("terms_version")
        .eq("id", user.id)
        .maybeSingle<{ terms_version: string | null }>(),
      // Lu à part : si la colonne n'existe pas encore (migration pas appliquée), le reste fonctionne.
      supabase
        .from("private_profiles")
        .select("suspended_until")
        .eq("id", user.id)
        .maybeSingle<{ suspended_until: string | null }>(),
      // Date de dernière activité (au plus une écriture par jour), pour les comptes inactifs.
      supabase.rpc("touch_last_seen"),
    ]);

  // Compte suspendu : la session est fermée et la personne voit pourquoi.
  const until = suspension?.suspended_until;
  if (until && new Date(until).getTime() > Date.now()) {
    await supabase.auth.signOut({ scope: "local" });
    throw redirect(`/compte-suspendu?jusqu=${encodeURIComponent(until)}`, {
      headers,
    });
  }

  // Conditions pas encore acceptées dans leur version actuelle : on les présente avant tout le reste.
  const { pathname, search } = new URL(request.url);
  if (
    consent &&
    consent.terms_version !== TERMS_VERSION &&
    !TERMS_EXEMPT_PATHS.has(pathname)
  ) {
    throw redirect(
      `/accepter-conditions?redirectTo=${encodeURIComponent(pathname + search)}`,
      { headers },
    );
  }

  return data(
    {
      account: {
        firstName: profile?.first_name ?? "Mon compte",
        unread: badges.messages,
        badges,
        moderator: isModerator(user),
      },
    },
    { headers },
  );
}

export type Badges = {
  messages: number;
  ads: number;
  bands: number;
  band_invites: number;
};

/** Pastille de chaque section de la barre latérale. */
const SECTION_BADGES: Record<string, (b: Badges) => number> = {
  "/annonces": (b) => b.ads,
  "/groupes": (b) => b.bands + b.band_invites,
};

/**
 * Pastilles rouges de la barre latérale : messages non lus, nouveautés des annonces et des groupes.
 * Si la fonction n'existe pas encore (migration pas appliquée), seuls les messages sont comptés.
 */
async function loadBadges(
  supabase: Awaited<ReturnType<typeof getUser>>["supabase"],
  userId: string,
  pathname: string,
): Promise<Badges> {
  const { data, error } = await supabase.rpc("my_badges");
  const row = (data as Badges[] | null)?.[0];
  if (!error && row) {
    // La page affichée marque ses nouveautés comme vues pendant ce même chargement.
    if (pathname === "/annonces/mes-annonces") return { ...row, ads: 0 };
    if (pathname === "/groupes") return { ...row, bands: 0 };
    return row;
  }
  const { count } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .is("read_at", null);
  return { messages: count ?? 0, ads: 0, bands: 0, band_invites: 0 };
}

/** Pages qui marquent des nouveautés comme vues : on recalcule les pastilles en y entrant ou en sortant. */
const BADGE_PAGES = new Set(["/annonces/mes-annonces", "/groupes"]);

export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return (
    defaultShouldRevalidate ||
    (currentUrl.pathname !== nextUrl.pathname &&
      (BADGE_PAGES.has(currentUrl.pathname) ||
        BADGE_PAGES.has(nextUrl.pathname)))
  );
}

/** Pages accessibles sans avoir accepté les conditions (pour les lire, ou pour partir). */
const TERMS_EXEMPT_PATHS = new Set([
  "/accepter-conditions",
  "/conditions",
  "/confidentialite",
  "/mentions-legales",
  "/supprimer-mon-compte",
  "/deconnexion",
  "/notifications/desabonner",
  "/compte-suspendu",
]);

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted hover:text-ink",
    isActive && "bg-line text-ink",
  );

/** Coque persistante : la barre latérale reste en place d'une page à l'autre. */
export default function Layout({ loaderData }: Route.ComponentProps) {
  const { account } = loaderData;

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Navigation principale"
          className="flex w-16 shrink-0 flex-col gap-1 border-r border-line bg-panel p-2 md:w-64"
        >
          {navItems.map(({ to, label, icon: Icon }) => {
            const count =
              (to && account && SECTION_BADGES[to]?.(account.badges)) || 0;
            return (
              <NavLink
                key={label}
                to={to ?? "/"}
                end={to === "/"}
                aria-label={badgeLabel(label, count, "nouveauté", "nouveautés")}
                data-tutoriel={to}
                className={linkClass}
              >
                <span className="relative shrink-0">
                  <Icon size={18} />
                  <CountBadge count={count} />
                </span>
                <span className="hidden md:inline">{label}</span>
              </NavLink>
            );
          })}

          <div className="mt-auto flex flex-col gap-1 border-t border-line pt-2">
            {account ? (
              <>
                <NavLink
                  to="/messages"
                  data-tutoriel="/messages"
                  aria-label={badgeLabel(
                    "Messages",
                    account.unread,
                    "non lu",
                    "non lus",
                  )}
                  className={linkClass}
                >
                  <span className="relative shrink-0">
                    <MessageCircle size={18} />
                    <CountBadge count={account.unread} />
                  </span>
                  <span className="hidden md:inline">Messages</span>
                </NavLink>
                {account.moderator && (
                  <NavLink
                    to="/moderation"
                    aria-label="Modération"
                    className={linkClass}
                  >
                    <ShieldAlert size={18} className="shrink-0" />
                    <span className="hidden md:inline">Modération</span>
                  </NavLink>
                )}
                <NavLink
                  to="/mon-profil"
                  aria-label="Mon profil"
                  data-tutoriel="/mon-profil"
                  className={linkClass}
                >
                  <User size={18} className="shrink-0" />
                  <span className="hidden truncate md:inline">
                    {account.firstName}
                  </span>
                </NavLink>
                <Form method="post" action="/deconnexion">
                  <button
                    type="submit"
                    aria-label="Se déconnecter"
                    className={cn(linkClass({ isActive: false }), "w-full")}
                  >
                    <LogOut size={18} className="shrink-0" />
                    <span className="hidden md:inline">Se déconnecter</span>
                  </button>
                </Form>
              </>
            ) : (
              accountItems(false).map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={label}
                  to={to ?? "/"}
                  aria-label={label}
                  className={linkClass}
                >
                  <Icon size={18} className="shrink-0" />
                  <span className="hidden md:inline">{label}</span>
                </NavLink>
              ))
            )}
            <p
              data-tutoriel="palette"
              className="hidden px-3 py-2 text-xs text-muted md:block"
            >
              Ctrl + K pour tout atteindre
            </p>
          </div>
        </nav>
        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto p-6">
          <div className="flex-1">
            <Outlet />
          </div>
          <footer className="mt-12 border-t border-line pt-4">
            <LegalLinks />
          </footer>
        </main>
      </div>
      <CommandPalette
        items={[
          ...navItems,
          ...accountItems(account !== null, account?.moderator ?? false),
        ]}
      />
    </div>
  );
}
