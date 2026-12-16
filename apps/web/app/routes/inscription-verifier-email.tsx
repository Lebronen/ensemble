import { Link } from "react-router";
import { AuthShell } from "~/components/form";
import type { Route } from "./+types/inscription-verifier-email";

export const meta: Route.MetaFunction = () => [
  { title: "Vérifiez vos e-mails" },
];

export default function CheckEmail() {
  return (
    <AuthShell title="Vérifiez vos e-mails">
      <p>
        Si cette adresse peut être utilisée, un lien de confirmation vient de
        vous être envoyé.
      </p>
      <p className="mt-3 text-muted">
        Ouvrez-le pour activer votre compte. Pensez à regarder dans les
        courriers indésirables.
      </p>
      <p className="mt-3 text-muted">
        Vous avez déjà un compte avec cette adresse ?{" "}
        <Link to="/connexion" className="text-accent hover:underline">
          Connectez-vous
        </Link>{" "}
        ou{" "}
        <Link to="/mot-de-passe-oublie" className="text-accent hover:underline">
          réinitialisez votre mot de passe
        </Link>
        .
      </p>
    </AuthShell>
  );
}
