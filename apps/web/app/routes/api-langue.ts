import { isLocale } from "@app/shared/i18n";
import { redirect } from "react-router";
import { localeCookie } from "~/lib/i18n.server";
import { assertSameOrigin, safeRedirect } from "~/lib/security.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-langue";

/**
 * Change la langue de l'interface : mémorisée dans un cookie, et dans le compte (pour les e-mails et
 * les autres appareils) si la personne est connectée.
 */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const form = await request.formData();
  const locale = form.get("locale");
  const back = safeRedirect(String(form.get("redirectTo") ?? "/"), "/");
  if (!isLocale(locale)) return redirect(back);

  const { user, supabase, headers } = await getUser(request);
  if (user) {
    const results = await Promise.all([
      supabase.rpc("set_my_locale", { p_locale: locale }),
      // Langue des e-mails envoyés par Supabase (confirmation, mot de passe oublié).
      supabase.auth.updateUser({ data: { locale } }),
    ]);
    for (const { error } of results)
      if (error) console.error("Langue non enregistrée :", error.message);
  }
  headers.append("Set-Cookie", localeCookie(locale));
  return redirect(back, { headers });
}

export const loader = () => redirect("/");
