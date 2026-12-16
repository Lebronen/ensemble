import { forgotPasswordSchema } from "@app/shared";
import { data, Form, Link } from "react-router";
import { z } from "zod";
import { Alert, AuthShell, SubmitButton, TextField } from "~/components/form";
import { type FormResult, text } from "~/lib/forms";
import { clientIp, HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin, publicUrl } from "~/lib/security.server";
import { createSupabase } from "~/lib/supabase.server";
import type { Route } from "./+types/mot-de-passe-oublie";

type Result = FormResult<{ email: string }> & { sent?: boolean };

export const meta: Route.MetaFunction = () => [
  { title: "Mot de passe oublié" },
];

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const formData = await request.formData();
  const values = { email: text(formData, "email") };
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return data<Result>(
      { errors: z.flattenError(parsed.error).fieldErrors, values },
      { status: 400 },
    );
  }

  const ip = clientIp(request);
  if (
    withinLimits([
      [`reset:email:${parsed.data.email}`, 3, HOUR],
      [ip && `reset:ip:${ip}`, 10, HOUR],
    ])
  ) {
    const { supabase } = createSupabase(request);
    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      { redirectTo: publicUrl(request) },
    );
    if (error && error.status !== 429)
      console.error("Échec de l'envoi du lien :", error.code, error.message);
  }

  // Toujours la même réponse : on ne révèle ni l'existence du compte ni la limite atteinte.
  return data<Result>({ sent: true });
}

export default function ForgotPassword({ actionData }: Route.ComponentProps) {
  if (actionData?.sent) {
    return (
      <AuthShell title="Vérifiez vos e-mails">
        <p>
          Si un compte existe pour cette adresse, un lien pour choisir un
          nouveau mot de passe vient d'être envoyé.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle="Indiquez votre adresse e-mail pour recevoir un lien de réinitialisation."
    >
      <Form method="post" className="space-y-5" noValidate>
        <TextField
          label="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={actionData?.values?.email}
          errors={actionData?.errors?.email}
        />
        <SubmitButton pendingLabel="Envoi…">Envoyer le lien</SubmitButton>
      </Form>
      <p className="mt-6 text-sm">
        <Link
          to="/connexion"
          className="text-muted hover:text-ink hover:underline"
        >
          Retour à la connexion
        </Link>
      </p>
    </AuthShell>
  );
}
