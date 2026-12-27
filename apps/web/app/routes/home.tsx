import {
  CalendarDays,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  NotebookPen,
  SquarePen,
  User,
  Users,
} from "lucide-react";
import { data, Link, useRouteLoaderData, useSearchParams } from "react-router";
import { Alert } from "~/components/form";
import { buttonClass } from "~/components/page";
import { Tutorial } from "~/components/tutorial";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/home";
import type { loader as layoutLoader } from "./layout";
import { LanguageSelect } from "~/components/language-select";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: Route.MetaFunction = ({ matches }) => {
  const { t } = metaI18n(matches);
  return [
    { title: t("home.metaTitle") },
    { name: "description", content: t("home.metaDescription") },
  ];
};

/** Le tutoriel s'affiche tant que le membre connecté ne l'a ni terminé ni passé. */
export async function loader({ request }: Route.LoaderArgs) {
  const { user, supabase, headers } = await getUser(request);
  if (!user) return data({ showTutorial: false }, { headers });

  const { data: row, error } = await supabase
    .from("private_profiles")
    .select("tutorial_done_at")
    .eq("id", user.id)
    .maybeSingle<{ tutorial_done_at: string | null }>();
  // En cas d'erreur (par exemple migration pas encore appliquée), on n'affiche pas le tutoriel.
  if (error) console.error("Tutoriel :", error.code, error.message);
  return data(
    { showTutorial: !error && row !== null && row.tutorial_done_at === null },
    { headers },
  );
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const account =
    useRouteLoaderData<typeof layoutLoader>("routes/layout")?.account;
  const { t } = useI18n();

  return (
    <>
      {searchParams.get("info") === "compte-supprime" && (
        <Alert tone="success">{t("home.accountDeleted")}</Alert>
      )}
      {account ? (
        <MemberHome
          firstName={account.firstName ?? ""}
          unread={account.unread}
        />
      ) : (
        <VisitorHome />
      )}
      {account && loaderData.showTutorial && <Tutorial />}
    </>
  );
}

function VisitorHome() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-4xl py-6">
      <p className="text-sm font-medium uppercase tracking-wide text-accent">
        Ensemble
      </p>
      <h1 className="mt-2 text-4xl font-semibold md:text-5xl">
        {t("home.tagline")}
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        {t("home.description")}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/inscription" className={buttonClass.primary}>
          {t("home.signUp")}
        </Link>
        <Link to="/connexion" className={buttonClass.secondary}>
          {t("home.signIn")}
        </Link>
        <LanguageSelect className="ms-auto" />
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-3">
        <Card
          to="/annonces"
          icon={Megaphone}
          title={t("home.visitor.ads.title")}
          text={t("home.visitor.ads.text")}
        />
        <Card
          to="/groupes"
          icon={Users}
          title={t("home.visitor.bands.title")}
          text={t("home.visitor.bands.text")}
        />
        <Card
          to="/inscription"
          icon={MessageCircle}
          title={t("home.visitor.contacts.title")}
          text={t("home.visitor.contacts.text")}
        />
      </div>
      <p className="mt-6 text-sm text-muted">{t("home.soon")}</p>
    </div>
  );
}

function MemberHome({
  firstName,
  unread,
}: {
  firstName: string;
  unread: number;
}) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-5xl py-6">
      <h1 className="text-3xl font-semibold md:text-4xl">
        {t("home.member.hello", { name: firstName })}
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        <span className="text-ink">{t("home.tagline")}</span>{" "}
        {t("home.member.intro")}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card
          to="/annonces"
          icon={Megaphone}
          title={t("home.member.feed.title")}
          text={t("home.member.feed.text")}
          highlight
        />
        <Card
          to="/annonces/nouvelle"
          icon={SquarePen}
          title={t("home.member.publish.title")}
          text={t("home.member.publish.text")}
          tutorial="publier"
        />
        <Card
          to="/annonces/mes-annonces"
          icon={NotebookPen}
          title={t("home.member.mine.title")}
          text={t("home.member.mine.text")}
        />
        <Card
          to="/messages"
          icon={MessageCircle}
          title={t("home.member.messages.title")}
          text={
            unread > 0
              ? t("home.member.messages.unread", { count: unread })
              : t("home.member.messages.text")
          }
        />
        <Card
          to="/groupes"
          icon={Users}
          title={t("home.member.bands.title")}
          text={t("home.member.bands.text")}
        />
        <Card
          to="/mon-profil"
          icon={User}
          title={t("home.member.profile.title")}
          text={t("home.member.profile.text")}
        />
      </div>

      <p className="mt-6 flex items-center gap-2 text-sm text-muted">
        <CalendarDays size={16} className="shrink-0" />
        {t("home.soon")}
      </p>
    </div>
  );
}

function Card({
  to,
  icon: Icon,
  title,
  text,
  tutorial,
  highlight = false,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  text: string;
  tutorial?: string;
  highlight?: boolean;
}) {
  return (
    <Link
      to={to}
      data-tutoriel={tutorial}
      className={
        highlight
          ? "flex flex-col gap-2 rounded-xl border border-accent/60 bg-accent/10 p-5 transition hover:bg-accent/15"
          : "flex flex-col gap-2 rounded-xl border border-line bg-panel p-5 transition hover:border-accent/60"
      }
    >
      <Icon size={20} className="text-accent" aria-hidden="true" />
      <h2 className="font-semibold">{title}</h2>
      <p className="text-sm text-muted">{text}</p>
    </Link>
  );
}
