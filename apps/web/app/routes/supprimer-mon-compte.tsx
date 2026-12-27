import { data, Form, Link, redirect } from "react-router";
import { Alert, AuthShell } from "~/components/form";
import { deleteAccountFiles } from "~/lib/account-files.server";
import { text } from "~/lib/forms";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/supprimer-mon-compte";
import { messageKey } from "@app/shared/i18n";
import { getI18n } from "~/lib/i18n.server";
import { metaI18n, useI18n } from "~/lib/i18n";

/** Mot à taper pour confirmer, dans la langue de la personne (« SUPPRIMER » est toujours accepté). */
const confirmationWords = (word: string) => new Set([word.toUpperCase(), "SUPPRIMER"]);

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("profile.deleteAccount") },
];

export async function loader({ request }: Route.LoaderArgs) {
  const { headers } = await requireUser(request);
  return data(null, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  const { t } = getI18n(request);
  const word = t("profile.delete.confirmWord");
  if (
    !confirmationWords(word).has(
      text(formData, "confirmation").trim().toLocaleUpperCase(),
    )
  ) {
    return data(
      { error: messageKey("profile.delete.typeToConfirm", { word }) },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`delete:${user.id}`, 5, HOUR]])) {
    return data(
      { error: "profile.delete.tooMany" },
      { status: 429, headers },
    );
  }

  // Les fichiers ne sont pas supprimés en cascade par la base : on les efface d'abord.
  await deleteAccountFiles(supabase, user.id);
  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    console.error(
      "Suppression de compte impossible :",
      error.code,
      error.message,
    );
    return data(
      { error: "profile.delete.failed" },
      { status: 500, headers },
    );
  }
  // Le compte n'existe plus : on efface aussi les cookies de session de ce navigateur.
  await supabase.auth.signOut({ scope: "local" });
  return redirect("/?info=compte-supprime", { headers });
}

export default function DeleteAccount({ actionData }: Route.ComponentProps) {
  const { t, rich } = useI18n();
  const word = t("profile.delete.confirmWord");
  return (
    <AuthShell title={t("profile.deleteAccount")}>
      <p>{t("profile.delete.intro")}</p>
      <ul className="mt-2 list-disc space-y-1 ps-6 text-muted">
        <li>{t("profile.delete.item1")}</li>
        <li>{t("profile.delete.item2")}</li>
        <li>{t("profile.delete.item3")}</li>
        <li>{t("profile.delete.item4")}</li>
        <li>{t("profile.delete.item5")}</li>
      </ul>
      <p className="mt-3 text-sm text-muted">
        {rich("profile.delete.reports", {
          download: (c) => (
            <a href="/api/mes-donnees" className="text-accent underline">
              {c}
            </a>
          ),
        })}
      </p>
      {actionData?.error && (
        <div className="mt-6">
          <Alert>{actionData.error}</Alert>
        </div>
      )}
      <Form method="post" className="mt-6 space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">
            {rich(
              "profile.delete.typeLabel",
              { word: (c) => <strong>{c}</strong> },
              { word },
            )}
          </span>
          <input
            name="confirmation"
            autoComplete="off"
            required
            className="w-full rounded-md border border-line bg-panel px-3 py-2 text-ink outline-none focus:border-red-400"
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="rounded-md bg-red-500 px-4 py-2.5 font-medium text-white hover:bg-red-400"
          >
            {t("profile.delete.submit")}
          </button>
          <Link
            to="/mon-profil"
            className="rounded-md px-4 py-2.5 text-muted hover:text-ink"
          >
            {t("profile.cancel")}
          </Link>
        </div>
      </Form>
    </AuthShell>
  );
}
