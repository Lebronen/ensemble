import { data, Form, Link, useNavigation } from "react-router";
import { Alert, AuthShell } from "~/components/form";
import { buttonClass } from "~/components/page";
import { UUID } from "~/lib/bands.server";
import { text } from "~/lib/forms";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { createSupabase } from "~/lib/supabase.server";
import type { Route } from "./+types/notifications-desabonner";

const KINDS: Record<string, string> = {
  message: "pour vos messages non lus",
  ad_response: "pour les annonces",
  ad_accepted: "pour les annonces",
  band_invite: "pour vos groupes",
  band_admin: "pour vos groupes",
  band_unadmin: "pour vos groupes",
  band_removed: "pour vos groupes",
  band_deleted: "pour vos groupes",
  all: "de notification",
};

export const meta: Route.MetaFunction = () => [
  { title: "Se désabonner des e-mails" },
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
  const what = KINDS[actionData?.type ?? type];
  return (
    <AuthShell title="Se désabonner">
      {actionData?.ok ? (
        <>
          <Alert tone="success">
            C'est fait : vous ne recevrez plus d'e-mails {what}.
          </Alert>
          <p className="text-muted">
            Vous pouvez changer d'avis à tout moment dans{" "}
            <Link to="/mon-profil#notifications" className="underline">
              Mon profil
            </Link>
            .
          </p>
        </>
      ) : (
        <>
          {actionData && (
            <Alert>
              Ce lien n'est plus valide. Gérez vos notifications depuis Mon
              profil.
            </Alert>
          )}
          <p>Ne plus recevoir d'e-mails {KINDS[type]} ?</p>
          <Form method="post" className="mt-6 flex flex-wrap gap-2">
            <input type="hidden" name="jeton" value={token} />
            <button
              type="submit"
              name="type"
              value={type}
              disabled={busy}
              className={buttonClass.primary}
            >
              Me désabonner
            </button>
            {type !== "all" && (
              <button
                type="submit"
                name="type"
                value="all"
                disabled={busy}
                className={buttonClass.secondary}
              >
                Ne plus recevoir aucun e-mail de notification
              </button>
            )}
          </Form>
        </>
      )}
    </AuthShell>
  );
}
