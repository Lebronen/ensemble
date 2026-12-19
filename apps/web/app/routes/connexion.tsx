import { signInSchema } from "@app/shared";
import { data, Form, Link, redirect, useSearchParams } from "react-router";
import { z } from "zod";
import {
  Alert,
  AuthShell,
  PasswordField,
  SubmitButton,
  TextField,
} from "~/components/form";
import { type FormResult, text } from "~/lib/forms";
import { clientIp, MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin, safeRedirect } from "~/lib/security.server";
import { createSupabase, getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/connexion";

type Values = { email: string };

export const meta: Route.MetaFunction = () => [{ title: "Se connecter" }];

export async function loader({ request }: Route.LoaderArgs) {
  const { user, headers } = await getUser(request);
  if (user) throw redirect("/", { headers });
  return data(null, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const formData = await request.formData();
  const values = { email: text(formData, "email") };
  const parsed = signInSchema.safeParse({
    ...values,
    password: text(formData, "password"),
  });
  if (!parsed.success) {
    return data<FormResult<Values>>(
      { errors: z.flattenError(parsed.error).fieldErrors, values },
      { status: 400 },
    );
  }

  const { email, password } = parsed.data;
  const ip = clientIp(request);
  if (
    !withinLimits([
      [`signin:email:${email}`, 10, 15 * MINUTE],
      [ip && `signin:ip:${ip}`, 50, 15 * MINUTE],
    ])
  ) {
    return data<FormResult<Values>>(
      { formError: "Trop de tentatives. Réessayez dans 15 minutes.", values },
      { status: 429 },
    );
  }

  const { supabase, headers } = createSupabase(request);
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const formError =
      error.code === "email_not_confirmed"
        ? "Confirmez d'abord votre adresse avec le lien reçu par e-mail."
        : error.code === "user_banned"
          ? "Votre compte est suspendu par l'équipe de modération. Le motif vous a été envoyé par e-mail."
          : error.status === 429
            ? "Trop de tentatives. Réessayez dans quelques minutes."
            : // Message identique que l'adresse existe ou non.
              "Adresse e-mail ou mot de passe incorrect.";
    return data<FormResult<Values>>({ formError, values }, { status: 400 });
  }

  return redirect(safeRedirect(formData.get("redirectTo")), { headers });
}

const notices: Record<string, { tone: "error" | "success"; text: string }> = {
  confirme: {
    tone: "success",
    text: "Adresse confirmée. Vous pouvez vous connecter.",
  },
  lien: {
    tone: "error",
    text: "Ce lien est invalide ou a expiré. Recommencez la démarche.",
  },
};

export default function SignIn({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const notice = notices[searchParams.get("info") ?? ""];
  const errors = actionData?.errors ?? {};

  return (
    <AuthShell
      title="Se connecter"
      subtitle={
        <>
          Pas encore de compte ?{" "}
          <Link to="/inscription" className="text-accent hover:underline">
            Créer un compte
          </Link>
        </>
      }
    >
      {notice && !actionData && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-5" noValidate>
        <input
          type="hidden"
          name="redirectTo"
          value={searchParams.get("redirectTo") ?? "/"}
        />
        <TextField
          label="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={actionData?.values?.email}
          errors={errors.email}
        />
        <PasswordField
          label="Mot de passe"
          name="password"
          autoComplete="current-password"
          errors={errors.password}
        />
        <p className="text-right text-sm">
          <Link
            to="/mot-de-passe-oublie"
            className="text-muted hover:text-ink hover:underline"
          >
            Mot de passe oublié ?
          </Link>
        </p>
        <SubmitButton pendingLabel="Connexion…">Se connecter</SubmitButton>
      </Form>
    </AuthShell>
  );
}
