import { Link } from "react-router";
import { AuthShell } from "~/components/form";
import { metaI18n, useI18n } from "~/lib/i18n";
import type { Route } from "./+types/inscription-verifier-email";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.checkEmail.title") },
];

export default function CheckEmail() {
  const { t, rich } = useI18n();
  return (
    <AuthShell title={t("auth.checkEmail.title")}>
      <p>{t("auth.checkEmail.body")}</p>
      <p className="mt-3 text-muted">{t("auth.checkEmail.open")}</p>
      <p className="mt-3 text-muted">
        {rich("auth.checkEmail.already", {
          signin: (c) => (
            <Link to="/connexion" className="text-accent hover:underline">
              {c}
            </Link>
          ),
          reset: (c) => (
            <Link
              to="/mot-de-passe-oublie"
              className="text-accent hover:underline"
            >
              {c}
            </Link>
          ),
        })}
      </p>
    </AuthShell>
  );
}
