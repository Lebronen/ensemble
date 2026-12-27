import { resetPasswordSchema } from "@app/shared";
import { data, Form, redirect } from "react-router";
import { z } from "zod";
import {
  Alert,
  AuthShell,
  PasswordField,
  SubmitButton,
} from "~/components/form";
import { type FormResult, text } from "~/lib/forms";
import { isPasswordPwned } from "~/lib/pwned.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/reinitialiser-mot-de-passe";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.reset.title") },
];

export async function loader({ request }: Route.LoaderArgs) {
  const { headers } = await requireUser(request);
  return data(null, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  const parsed = resetPasswordSchema.safeParse({
    password: text(formData, "password"),
    passwordConfirm: text(formData, "passwordConfirm"),
  });
  if (!parsed.success) {
    return data<FormResult>(
      { errors: z.flattenError(parsed.error).fieldErrors },
      { status: 400, headers },
    );
  }

  const { password } = parsed.data;
  const localPart = user.email?.split("@")[0]?.toLowerCase() ?? "";
  if (localPart.length >= 4 && password.toLowerCase().includes(localPart)) {
    return data<FormResult>(
      {
        errors: {
          password: ["errors.passwordContainsEmail"],
        },
      },
      { status: 400, headers },
    );
  }
  if (await isPasswordPwned(password)) {
    return data<FormResult>(
      {
        errors: {
          password: ["auth.reset.pwned"],
        },
      },
      { status: 400, headers },
    );
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const message =
      error.code === "same_password"
        ? "auth.reset.same"
        : error.code === "reauthentication_needed"
          ? "auth.reset.reauth"
          : "auth.reset.failed";
    return data<FormResult>({ formError: message }, { status: 400, headers });
  }

  // Déconnecte les autres appareils : utile si le compte avait été compromis.
  await supabase.auth.signOut({ scope: "others" });
  return redirect("/mon-profil?info=mot-de-passe", { headers });
}

export default function ResetPassword({ actionData }: Route.ComponentProps) {
  const { t } = useI18n();
  return (
    <AuthShell title={t("auth.reset.title")}>
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-5" noValidate>
        <PasswordField
          label={t("auth.field.newPassword")}
          name="password"
          autoComplete="new-password"
          showRules
          errors={actionData?.errors?.password}
        />
        <PasswordField
          label={t("auth.field.passwordConfirm")}
          name="passwordConfirm"
          autoComplete="new-password"
          errors={actionData?.errors?.passwordConfirm}
        />
        <SubmitButton pendingLabel={t("auth.saving")}>
          {t("auth.save")}
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
