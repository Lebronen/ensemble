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

export const meta: Route.MetaFunction = () => [
  { title: "Nouveau mot de passe" },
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
          password: [
            "Le mot de passe ne doit pas reprendre votre adresse e-mail.",
          ],
        },
      },
      { status: 400, headers },
    );
  }
  if (await isPasswordPwned(password)) {
    return data<FormResult>(
      {
        errors: {
          password: [
            "Ce mot de passe apparaît dans des fuites de données connues. Choisissez-en un autre.",
          ],
        },
      },
      { status: 400, headers },
    );
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const message =
      error.code === "same_password"
        ? "Choisissez un mot de passe différent de l'ancien."
        : error.code === "reauthentication_needed"
          ? "Pour des raisons de sécurité, recommencez la démarche depuis « Mot de passe oublié »."
          : "Le mot de passe n'a pas pu être modifié. Réessayez.";
    return data<FormResult>({ formError: message }, { status: 400, headers });
  }

  // Déconnecte les autres appareils : utile si le compte avait été compromis.
  await supabase.auth.signOut({ scope: "others" });
  return redirect("/mon-profil?info=mot-de-passe", { headers });
}

export default function ResetPassword({ actionData }: Route.ComponentProps) {
  return (
    <AuthShell title="Nouveau mot de passe">
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-5" noValidate>
        <PasswordField
          label="Nouveau mot de passe"
          name="password"
          autoComplete="new-password"
          showRules
          errors={actionData?.errors?.password}
        />
        <PasswordField
          label="Confirmez le mot de passe"
          name="passwordConfirm"
          autoComplete="new-password"
          errors={actionData?.errors?.passwordConfirm}
        />
        <SubmitButton pendingLabel="Enregistrement…">Enregistrer</SubmitButton>
      </Form>
    </AuthShell>
  );
}
