import type { EmailOtpType } from "@supabase/supabase-js";
import { Form, redirect } from "react-router";
import { AuthShell, SubmitButton } from "~/components/form";
import { metaI18n, useI18n } from "~/lib/i18n";
import { assertSameOrigin, safeRedirect } from "~/lib/security.server";
import { createSupabase } from "~/lib/supabase.server";
import type { Route } from "./+types/auth-confirm";

const ALLOWED_TYPES: EmailOtpType[] = [
  "email",
  "signup",
  "recovery",
  "email_change",
];

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("auth.confirm.metaTitle") },
];

/**
 * Le lien de l'e-mail affiche d'abord cette page, et la confirmation ne se fait qu'au clic.
 * Ainsi, les antivirus et messageries qui ouvrent les liens automatiquement ne consomment pas le jeton.
 */
export function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  if (!tokenHash || !type || !ALLOWED_TYPES.includes(type))
    throw redirect("/connexion?info=lien");
  return {
    tokenHash,
    type,
    next: safeRedirect(url.searchParams.get("next"), ""),
  };
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const formData = await request.formData();
  const tokenHash = formData.get("token_hash");
  const type = formData.get("type") as EmailOtpType | null;
  if (typeof tokenHash !== "string" || !type || !ALLOWED_TYPES.includes(type))
    throw redirect("/connexion?info=lien");

  const { supabase, headers } = createSupabase(request);
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type,
  });
  if (error) throw redirect("/connexion?info=lien", { headers });

  const fallback =
    type === "recovery" ? "/reinitialiser-mot-de-passe" : "/bienvenue";
  return redirect(safeRedirect(formData.get("next"), fallback), { headers });
}

export default function Confirm({ loaderData }: Route.ComponentProps) {
  const isRecovery = loaderData.type === "recovery";
  const { t } = useI18n();
  return (
    <AuthShell
      title={
        isRecovery ? t("auth.confirm.recoveryTitle") : t("auth.confirm.title")
      }
    >
      <Form method="post">
        <input type="hidden" name="token_hash" value={loaderData.tokenHash} />
        <input type="hidden" name="type" value={loaderData.type} />
        {loaderData.next && (
          <input type="hidden" name="next" value={loaderData.next} />
        )}
        <SubmitButton pendingLabel={t("auth.confirm.pending")}>
          {isRecovery ? t("auth.confirm.continue") : t("auth.confirm.submit")}
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
