import {
  CalendarDays,
  Home,
  LogIn,
  LogOut,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  ShieldAlert,
  Store,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import type { MessageKey } from "~/i18n";

/** `to` : lien de navigation. `post` : action envoyée en POST (ex. déconnexion). */
export type NavItem = { label: MessageKey; icon: LucideIcon } & (
  | { to: string; post?: never }
  | { post: string; to?: never }
);

/** Source unique : alimente à la fois la barre latérale et la palette de commandes. */
export const navItems: NavItem[] = [
  { to: "/", label: "common.nav.home", icon: Home },
  { to: "/annonces", label: "common.nav.ads", icon: Megaphone },
  { to: "/groupes", label: "common.nav.bands", icon: Users },
  { to: "/evenements", label: "common.nav.events", icon: CalendarDays },
  { to: "/lieux", label: "common.nav.places", icon: Store },
];

const moderationItem: NavItem = {
  to: "/moderation",
  label: "common.nav.moderation",
  icon: ShieldAlert,
};

export function accountItems(signedIn: boolean, moderator = false): NavItem[] {
  return signedIn
    ? [
        { to: "/messages", label: "common.nav.messages", icon: MessageCircle },
        ...(moderator ? [moderationItem] : []),
        { to: "/mon-profil", label: "common.nav.profile", icon: User },
        { post: "/deconnexion", label: "common.nav.signOut", icon: LogOut },
      ]
    : [
        { to: "/connexion", label: "common.nav.signIn", icon: LogIn },
        { to: "/inscription", label: "common.nav.signUp", icon: UserPlus },
      ];
}
