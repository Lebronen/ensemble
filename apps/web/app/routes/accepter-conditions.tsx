import { MINIMUM_AGE, TERMS_VERSION } from "@app/shared";
import { data, Form, Link, redirect, useSearchParams } from "react-router";
import { Alert, AuthShell, Checkbox, SubmitButton } from "~/components/form";
import { assertSameOrigin, safeRedirect } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/accepter-conditions";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.terms.metaTitle") },
];

export async function loader({ request }: Route.LoaderArgs) {
  const { headers } = await requireUser(request);
  return data(null, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, headers } = await requireUser(request);
  const formData = await request.formData();
  if (formData.get("adult") !== "on" || formData.get("acceptTerms") !== "on") {
    return data(
      { error: "auth.terms.mustCheck" },
      { status: 400, headers },
    );
  }
  const { error } = await supabase.rpc("accept_terms", {
    p_version: TERMS_VERSION,
  });
  if (error) {
    console.error("Acceptation des conditions impossible :", error.message);
    return data(
      { error: "auth.terms.failed" },
      { status: 500, headers },
    );
  }
  return redirect(safeRedirect(formData.get("redirectTo")), { headers });
}

/** Affichée aux comptes qui n'ont pas encore accepté la version actuelle des conditions. */
export default function AcceptTerms({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const { t, rich } = useI18n();
  return (
    <AuthShell title={t("auth.terms.title")}>
      <p className="text-muted">
        {rich("auth.terms.intro", {
          delete: (c) => (
            <Link to="/supprimer-mon-compte" className="text-accent underline">
              {c}
            </Link>
          ),
        })}
      </p>
      {actionData?.error && (
        <div className="mt-6">
          <Alert>{actionData.error}</Alert>
        </div>
      )}
      <Form method="post" className="mt-6 space-y-4">
        <input
          type="hidden"
          name="redirectTo"
          value={searchParams.get("redirectTo") ?? "/"}
        />
        <Checkbox name="adult">
          {t("auth.terms.adult", { age: MINIMUM_AGE })}
        </Checkbox>
        <Checkbox name="acceptTerms">
          <TermsLinks />
        </Checkbox>
        <SubmitButton pendingLabel={t("auth.saving")}>
          {t("auth.terms.continue")}
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}

/** « J'accepte les conditions d'utilisation et j'ai lu la politique de confidentialité. » */
export function TermsLinks() {
  const { rich } = useI18n();
  return rich("auth.terms.accept", {
    terms: (c) => (
      <Link to="/conditions" target="_blank" className="text-accent underline">
        {c}
      </Link>
    ),
    privacy: (c) => (
      <Link
        to="/confidentialite"
        target="_blank"
        className="text-accent underline"
      >
        {c}
      </Link>
    ),
  });
}
