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

export const meta: Route.MetaFunction = () => [
  { title: "Ensemble : trouvez avec qui jouer" },
  {
    name: "description",
    content:
      "Ensemble met en relation musiciens, groupes et lieux près de chez vous : trouvez un batteur, un pianiste, un groupe ou une scène.",
  },
];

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

const TAGLINE = "Trouvez avec qui jouer.";
const DESCRIPTION =
  "Ensemble met en relation musiciens, groupes et lieux près de chez vous. Un groupe de rock cherche un batteur, une violoniste un pianiste pour de la musique de chambre, un bar un artiste pour ses soirées : tout passe par des annonces, classées selon votre profil.";

export default function Home({ loaderData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const account =
    useRouteLoaderData<typeof layoutLoader>("routes/layout")?.account;

  return (
    <>
      {searchParams.get("info") === "compte-supprime" && (
        <Alert tone="success">
          Votre compte et toutes vos données ont été supprimés.
        </Alert>
      )}
      {account ? (
        <MemberHome firstName={account.firstName} unread={account.unread} />
      ) : (
        <VisitorHome />
      )}
      {account && loaderData.showTutorial && <Tutorial />}
    </>
  );
}

function VisitorHome() {
  return (
    <div className="mx-auto max-w-4xl py-6">
      <p className="text-sm font-medium uppercase tracking-wide text-accent">
        Ensemble
      </p>
      <h1 className="mt-2 text-4xl font-semibold md:text-5xl">{TAGLINE}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{DESCRIPTION}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/inscription" className={buttonClass.primary}>
          Créer un compte
        </Link>
        <Link to="/connexion" className={buttonClass.secondary}>
          Se connecter
        </Link>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-3">
        <Card
          to="/annonces"
          icon={Megaphone}
          title="Des annonces pour tout"
          text="Musiciens et groupes, matériel, cours, concerts, salles et studios, dans un seul fil classé pour vous."
        />
        <Card
          to="/groupes"
          icon={Users}
          title="Votre groupe en ligne"
          text="Une page pour présenter votre groupe, ses membres, ses médias et les postes à pourvoir."
        />
        <Card
          to="/inscription"
          icon={MessageCircle}
          title="Des contacts choisis"
          text="On répond à une annonce, l'auteur accepte ou non : pas de message sans votre accord."
        />
      </div>
      <p className="mt-6 text-sm text-muted">
        Bientôt : les concerts et événements, les conservatoires et les magasins
        d'instruments.
      </p>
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
  return (
    <div className="mx-auto max-w-5xl py-6">
      <h1 className="text-3xl font-semibold md:text-4xl">
        Bonjour {firstName} !
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        <span className="text-ink">{TAGLINE}</span> Parcourez les annonces
        classées pour vous, publiez la vôtre ou retrouvez vos conversations.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card
          to="/annonces"
          icon={Megaphone}
          title="Fil d'annonces"
          text="Les annonces les plus pertinentes pour vous, en premier."
          highlight
        />
        <Card
          to="/annonces/nouvelle"
          icon={SquarePen}
          title="Publier une annonce"
          text="Chercher un musicien, vendre du matériel, proposer des cours ou une prestation."
          tutorial="publier"
        />
        <Card
          to="/annonces/mes-annonces"
          icon={NotebookPen}
          title="Mes annonces et réponses"
          text="Suivez vos annonces et les réponses que vous avez reçues ou envoyées."
        />
        <Card
          to="/messages"
          icon={MessageCircle}
          title="Messages"
          text={
            unread > 0
              ? `${unread} message${unread > 1 ? "s" : ""} non lu${unread > 1 ? "s" : ""}.`
              : "Vos conversations avec les musiciens que vous avez rencontrés."
          }
        />
        <Card
          to="/groupes"
          icon={Users}
          title="Groupes"
          text="Découvrez les groupes ou créez la page du vôtre."
        />
        <Card
          to="/mon-profil"
          icon={User}
          title="Mon profil"
          text="Profil musical, médias, notifications et données."
        />
      </div>

      <p className="mt-6 flex items-center gap-2 text-sm text-muted">
        <CalendarDays size={16} className="shrink-0" />
        Bientôt : les concerts et événements, les conservatoires et les magasins
        d'instruments.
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
