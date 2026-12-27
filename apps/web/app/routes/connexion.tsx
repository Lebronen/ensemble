import { signInSchema } from "@app/shared";
import { isLocale } from "@app/shared/i18n";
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
import { metaI18n, useI18n } from "~/lib/i18n";
import { getLocale, localeCookie } from "~/lib/i18n.server";
import { clientIp, MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin, safeRedirect } from "~/lib/security.server";
import { createSupabase, getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/connexion";

type Values = { email: string };

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.signIn.title") },
];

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
      { formError: "auth.signIn.tooMany15", values },
      { status: 429 },
    );
  }

  const { supabase, headers } = createSupabase(request);
  const { data: session, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    const formError =
      error.code === "email_not_confirmed"
        ? "auth.signIn.notConfirmed"
        : error.code === "user_banned"
          ? "auth.signIn.banned"
          : error.status === 429
            ? "auth.signIn.tooMany"
            : // Message identique que l'adresse existe ou non.
              "auth.signIn.invalid";
    return data<FormResult<Values>>({ formError, values }, { status: 400 });
  }

  // Langue du compte : celle choisie sur un autre appareil, sinon celle utilisée maintenant.
  const { data: prefs } = await supabase
    .from("private_profiles")
    .select("locale")
    .maybeSingle<{ locale: string | null }>();
  if (prefs) {
    const saved = isLocale(prefs.locale) ? prefs.locale : null;
    const locale = saved ?? getLocale(request);
    if (saved) headers.append("Set-Cookie", localeCookie(saved));
    else {
      const { error: localeError } = await supabase.rpc("set_my_locale", {
        p_locale: locale,
      });
      if (localeError)
        console.error("Langue non enregistrée :", localeError.message);
    }
    // Les e-mails envoyés par Supabase (mot de passe oublié) lisent user_metadata.locale.
    if (session.user.user_metadata.locale !== locale) {
      const { error: metaError } = await supabase.auth.updateUser({
        data: { locale },
      });
      if (metaError)
        console.error("Langue des e-mails non modifiée :", metaError.message);
    }
  }

  return redirect(safeRedirect(formData.get("redirectTo")), { headers });
}

const notices: Record<
  string,
  {
    tone: "error" | "success";
    text: "auth.signIn.confirmed" | "auth.signIn.badLink";
  }
> = {
  confirme: { tone: "success", text: "auth.signIn.confirmed" },
  lien: { tone: "error", text: "auth.signIn.badLink" },
};

export default function SignIn({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const notice = notices[searchParams.get("info") ?? ""];
  const errors = actionData?.errors ?? {};
  const { t } = useI18n();

  return (
    <AuthShell
      title={t("auth.signIn.title")}
      subtitle={
        <>
          {t("auth.signIn.noAccount")}{" "}
          <Link to="/inscription" className="text-accent hover:underline">
            {t("auth.signIn.createAccount")}
          </Link>
        </>
      }
    >
      {notice && !actionData && (
        <Alert tone={notice.tone}>{t(notice.text)}</Alert>
      )}
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-5" noValidate>
        <input
          type="hidden"
          name="redirectTo"
          value={searchParams.get("redirectTo") ?? "/"}
        />
        <TextField
          label={t("auth.field.email")}
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={actionData?.values?.email}
          errors={errors.email}
        />
        <PasswordField
          label={t("auth.field.password")}
          name="password"
          autoComplete="current-password"
          errors={errors.password}
        />
        <p className="text-end text-sm">
          <Link
            to="/mot-de-passe-oublie"
            className="text-muted hover:text-ink hover:underline"
          >
            {t("auth.signIn.forgot")}
          </Link>
        </p>
        <SubmitButton pendingLabel={t("auth.signIn.pending")}>
          {t("auth.signIn.title")}
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
