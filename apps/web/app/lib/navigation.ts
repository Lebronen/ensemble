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

/** `to` : lien de navigation. `post` : action envoyée en POST (ex. déconnexion). */
export type NavItem = { label: string; icon: LucideIcon } & (
  | { to: string; post?: never }
  | { post: string; to?: never }
);

/** Source unique : alimente à la fois la barre latérale et la palette de commandes. */
export const navItems: NavItem[] = [
  { to: "/", label: "Accueil", icon: Home },
  { to: "/annonces", label: "Annonces", icon: Megaphone },
  { to: "/groupes", label: "Groupes", icon: Users },
  { to: "/evenements", label: "Concerts et événements", icon: CalendarDays },
  { to: "/lieux", label: "Conservatoires et magasins", icon: Store },
];

export function accountItems(signedIn: boolean, moderator = false): NavItem[] {
  return signedIn
    ? [
        { to: "/messages", label: "Messages", icon: MessageCircle },
        ...(moderator
          ? [{ to: "/moderation", label: "Modération", icon: ShieldAlert }]
          : []),
        { to: "/mon-profil", label: "Mon profil", icon: User },
        { post: "/deconnexion", label: "Se déconnecter", icon: LogOut },
      ]
    : [
        { to: "/connexion", label: "Se connecter", icon: LogIn },
        { to: "/inscription", label: "Créer un compte", icon: UserPlus },
      ];
}
