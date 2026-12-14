import { LogOut, MessageCircle, User } from "lucide-react";
import { data, Form, NavLink, Outlet } from "react-router";
import { CommandPalette } from "~/components/command-palette";
import { accountItems, navItems } from "~/lib/navigation";
import { getUser } from "~/lib/supabase.server";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/layout";

export async function loader({ request }: Route.LoaderArgs) {
  const { user, supabase, headers } = await getUser(request);
  if (!user) return data({ account: null }, { headers });

  const [{ data: profile }, { count: unread }] = await Promise.all([
    supabase.from("profiles").select("first_name").eq("id", user.id).maybeSingle<{ first_name: string }>(),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("recipient_id", user.id).is("read_at", null),
  ]);
  return data({ account: { firstName: profile?.first_name ?? "Mon compte", unread: unread ?? 0 } }, { headers });
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted hover:text-ink", isActive && "bg-line text-ink");

/** Coque persistante : la barre latérale reste en place d'une page à l'autre. */
export default function Layout({ loaderData }: Route.ComponentProps) {
  const { account } = loaderData;

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Navigation principale" className="flex w-16 shrink-0 flex-col gap-1 border-r border-line bg-panel p-2 md:w-64">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={label} to={to ?? "/"} end={to === "/"} aria-label={label} className={linkClass}>
              <Icon size={18} className="shrink-0" />
              <span className="hidden md:inline">{label}</span>
            </NavLink>
          ))}

          <div className="mt-auto flex flex-col gap-1 border-t border-line pt-2">
            {account ? (
              <>
                <NavLink to="/messages" aria-label={account.unread > 0 ? `Messages, ${account.unread} non lus` : "Messages"} className={linkClass}>
                  <span className="relative shrink-0">
                    <MessageCircle size={18} />
                    {account.unread > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-semibold leading-4 text-black">
                        {account.unread > 9 ? "9+" : account.unread}
                      </span>
                    )}
                  </span>
                  <span className="hidden md:inline">Messages</span>
                </NavLink>
                <NavLink to="/mon-profil" aria-label="Mon profil" className={linkClass}>
                  <User size={18} className="shrink-0" />
                  <span className="hidden truncate md:inline">{account.firstName}</span>
                </NavLink>
                <Form method="post" action="/deconnexion">
                  <button type="submit" aria-label="Se déconnecter" className={cn(linkClass({ isActive: false }), "w-full")}>
                    <LogOut size={18} className="shrink-0" />
                    <span className="hidden md:inline">Se déconnecter</span>
                  </button>
                </Form>
              </>
            ) : (
              accountItems(false).map(({ to, label, icon: Icon }) => (
                <NavLink key={label} to={to ?? "/"} aria-label={label} className={linkClass}>
                  <Icon size={18} className="shrink-0" />
                  <span className="hidden md:inline">{label}</span>
                </NavLink>
              ))
            )}
            <p className="hidden px-3 py-2 text-xs text-muted md:block">Ctrl + K pour tout atteindre</p>
          </div>
        </nav>
        <main className="min-w-0 flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
      <CommandPalette items={[...navItems, ...accountItems(account !== null)]} />
    </div>
  );
}
