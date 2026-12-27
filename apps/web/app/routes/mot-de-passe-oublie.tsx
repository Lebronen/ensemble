import { forgotPasswordSchema } from "@app/shared";
import { data, Form, Link } from "react-router";
import { z } from "zod";
import { Alert, AuthShell, SubmitButton, TextField } from "~/components/form";
import { type FormResult, text } from "~/lib/forms";
import { metaI18n, useI18n } from "~/lib/i18n";
import { clientIp, HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin, publicUrl } from "~/lib/security.server";
import { createSupabase } from "~/lib/supabase.server";
import type { Route } from "./+types/mot-de-passe-oublie";

type Result = FormResult<{ email: string }> & { sent?: boolean };

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.forgot.title") },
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
  const { t } = useI18n();
  if (actionData?.sent) {
    return (
      <AuthShell title={t("auth.forgot.sentTitle")}>
        <p>{t("auth.forgot.sentBody")}</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("auth.forgot.title")}
      subtitle={t("auth.forgot.subtitle")}
    >
      <Form method="post" className="space-y-5" noValidate>
        <TextField
          label={t("auth.field.email")}
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={actionData?.values?.email}
          errors={actionData?.errors?.email}
        />
        <SubmitButton pendingLabel={t("auth.forgot.pending")}>
          {t("auth.forgot.submit")}
        </SubmitButton>
      </Form>
      <p className="mt-6 text-sm">
        <Link
          to="/connexion"
          className="text-muted hover:text-ink hover:underline"
        >
          {t("auth.forgot.back")}
        </Link>
      </p>
    </AuthShell>
  );
}
