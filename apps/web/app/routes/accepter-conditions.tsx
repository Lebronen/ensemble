import { MINIMUM_AGE, TERMS_VERSION } from "@app/shared";
import { data, Form, Link, redirect, useSearchParams } from "react-router";
import { Alert, AuthShell, Checkbox, SubmitButton } from "~/components/form";
import { assertSameOrigin, safeRedirect } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/accepter-conditions";

export const meta: Route.MetaFunction = () => [
  { title: "Conditions d'utilisation" },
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
      { error: "Cochez les deux cases pour continuer à utiliser le site." },
      { status: 400, headers },
    );
  }
  const { error } = await supabase.rpc("accept_terms", {
    p_version: TERMS_VERSION,
  });
  if (error) {
    console.error("Acceptation des conditions impossible :", error.message);
    return data(
      { error: "L'enregistrement a échoué. Réessayez." },
      { status: 500, headers },
    );
  }
  return redirect(safeRedirect(formData.get("redirectTo")), { headers });
}

/** Affichée aux comptes qui n'ont pas encore accepté la version actuelle des conditions. */
export default function AcceptTerms({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  return (
    <AuthShell title="Nos conditions ont évolué">
      <p className="text-muted">
        Pour continuer, merci de confirmer votre âge et d'accepter les
        conditions d'utilisation. Vous pouvez aussi{" "}
        <Link to="/supprimer-mon-compte" className="text-accent underline">
          supprimer votre compte
        </Link>
        .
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
        <Checkbox name="adult">J'ai {MINIMUM_AGE} ans ou plus.</Checkbox>
        <Checkbox name="acceptTerms">
          J'accepte les{" "}
          <Link
            to="/conditions"
            target="_blank"
            className="text-accent underline"
          >
            conditions d'utilisation
          </Link>{" "}
          et j'ai lu la{" "}
          <Link
            to="/confidentialite"
            target="_blank"
            className="text-accent underline"
          >
            politique de confidentialité
          </Link>
          .
        </Checkbox>
        <SubmitButton pendingLabel="Enregistrement…">Continuer</SubmitButton>
      </Form>
    </AuthShell>
  );
}
