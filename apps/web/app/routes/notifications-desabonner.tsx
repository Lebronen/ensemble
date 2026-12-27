import { data, Form, Link, useNavigation } from "react-router";
import { Alert, AuthShell } from "~/components/form";
import { buttonClass } from "~/components/page";
import { UUID } from "~/lib/bands.server";
import { text } from "~/lib/forms";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { createSupabase } from "~/lib/supabase.server";
import type { Route } from "./+types/notifications-desabonner";
import { metaI18n, useI18n } from "~/lib/i18n";

/** Type de notification du lien → groupe de textes. */
const KINDS: Record<string, "messages" | "ads" | "bands" | "all"> = {
  message: "messages",
  ad_response: "ads",
  ad_accepted: "ads",
  band_invite: "bands",
  band_admin: "bands",
  band_unadmin: "bands",
  band_removed: "bands",
  band_deleted: "bands",
  all: "all",
};

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("profile.unsub.metaTitle") },
];

export function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "all";
  return {
    token: url.searchParams.get("jeton") ?? "",
    type: type in KINDS ? type : "all",
  };
}

/**
 * Désabonnement par le lien d'un e-mail. Le jeton secret suffit (pas besoin d'être connecté).
 * Accepte aussi le désabonnement « en un clic » envoyé directement par les messageries (RFC 8058) :
 * c'est pourquoi le contrôle d'origine n'est pas appliqué ici ; le jeton tient lieu d'autorisation.
 */
export async function action({ request }: Route.ActionArgs) {
  const url = new URL(request.url);
  const formData = await request.formData();
  const token =
    text(formData, "jeton") || (url.searchParams.get("jeton") ?? "");
  const requested =
    text(formData, "type") || (url.searchParams.get("type") ?? "all");
  const type = requested in KINDS ? requested : "all";
  const { supabase, headers } = createSupabase(request);
  if (!UUID.test(token))
    return data({ ok: false, type }, { status: 400, headers });
  if (!withinLimits([[`unsubscribe:${token}`, 20, HOUR]]))
    return data({ ok: false, type }, { status: 429, headers });
  const { data: found, error } = await supabase.rpc(
    "unsubscribe_notifications",
    { p_token: token, p_kind: type },
  );
  return data(
    { ok: !error && found === true, type },
    { status: error || found !== true ? 400 : 200, headers },
  );
}

export default function Unsubscribe({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { token, type } = loaderData;
  const busy = useNavigation().state === "submitting";
  const what = KINDS[actionData?.type ?? type] ?? "all";
  const { t, rich } = useI18n();
  return (
    <AuthShell title={t("profile.unsub.title")}>
      {actionData?.ok ? (
        <>
          <Alert tone="success">{t(`profile.unsub.done.${what}`)}</Alert>
          <p className="text-muted">
            {rich("profile.unsub.changeMind", {
              profile: (c) => (
                <Link to="/mon-profil#notifications" className="underline">
                  {c}
                </Link>
              ),
            })}
          </p>
        </>
      ) : (
        <>
          {actionData && (
            <Alert>{t("profile.unsub.invalid")}</Alert>
          )}
          <p>{t(`profile.unsub.question.${KINDS[type] ?? "all"}`)}</p>
          <Form method="post" className="mt-6 flex flex-wrap gap-2">
            <input type="hidden" name="jeton" value={token} />
            <button
              type="submit"
              name="type"
              value={type}
              disabled={busy}
              className={buttonClass.primary}
            >
              {t("profile.unsub.submit")}
            </button>
            {type !== "all" && (
              <button
                type="submit"
                name="type"
                value="all"
                disabled={busy}
                className={buttonClass.secondary}
              >
                {t("profile.unsub.all")}
              </button>
            )}
          </Form>
        </>
      )}
    </AuthShell>
  );
}
