import { citySchema, labelOf } from "@app/shared";
import { data, Form, useNavigation, useSearchParams } from "react-router";
import { z } from "zod";
import { CityField } from "~/components/city-field";
import { Alert, AuthShell } from "~/components/form";
import { type FormResult, text } from "~/lib/forms";
import { getCommune, toPoint } from "~/lib/geo.server";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/mon-profil";

export const meta: Route.MetaFunction = () => [{ title: "Mon profil" }];

type Profile = {
  first_name: string;
  instruments: string[];
  looking_for: string[];
  in_band: boolean;
  bio: string;
  city: string | null;
  city_code: string | null;
};

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const [profileResult, privateResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("first_name, instruments, looking_for, in_band, bio, city, city_code")
      .eq("id", user.id)
      .single<Profile>(),
    supabase.from("private_profiles").select("last_name").eq("id", user.id).single<{ last_name: string }>(),
  ]);
  if (profileResult.error) throw profileResult.error;

  return data({ email: user.email ?? "", lastName: privateResult.data?.last_name ?? "", profile: profileResult.data }, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();

  const parsed = citySchema.safeParse({ cityCode: text(formData, "cityCode") });
  if (!parsed.success) {
    return data<FormResult>({ errors: z.flattenError(parsed.error).fieldErrors }, { status: 400, headers });
  }
  if (!withinLimits([[`city:${user.id}`, 10, 10 * MINUTE]])) {
    return data<FormResult>({ formError: "Trop de modifications. Réessayez dans quelques minutes." }, { status: 429, headers });
  }

  const commune = await getCommune(parsed.data.cityCode);
  if (!commune) {
    return data<FormResult>({ errors: { cityCode: ["Commune introuvable. Réessayez dans un instant."] } }, { status: 400, headers });
  }

  const { error } = await supabase
    .from("profiles")
    .update({ city: commune.name, city_code: commune.code, location: toPoint(commune) })
    .eq("id", user.id);
  if (error) {
    console.error("Mise à jour de la ville impossible :", error.message);
    return data<FormResult>({ formError: "La ville n'a pas pu être enregistrée. Réessayez." }, { status: 500, headers });
  }
  return data<FormResult & { saved: true }>({ saved: true }, { headers });
}

const notices: Record<string, string> = {
  bienvenue: "Votre adresse est confirmée. Bienvenue !",
  "mot-de-passe": "Votre mot de passe a été modifié. Vos autres appareils ont été déconnectés.",
};

export default function MyProfile({ loaderData, actionData }: Route.ComponentProps) {
  const { profile, lastName, email } = loaderData;
  const [searchParams] = useSearchParams();
  const notice = notices[searchParams.get("info") ?? ""];
  const saving = useNavigation().state === "submitting";

  return (
    <AuthShell title={`Bonjour ${profile.first_name}`}>
      {notice && !actionData && <Alert tone="success">{notice}</Alert>}
      {actionData && "saved" in actionData && <Alert tone="success">Votre ville a été enregistrée.</Alert>}
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      {!profile.city && (
        <Alert>Indiquez votre ville pour qu'on vous propose des musiciens près de chez vous.</Alert>
      )}
      <dl className="space-y-5">
        <Item label="Nom complet (seul le prénom est public)">
          {profile.first_name} {lastName}
        </Item>
        <Item label="Adresse e-mail (privée)">{email}</Item>
        <Item label="Instruments">{profile.instruments.map(labelOf).join(", ")}</Item>
        <Item label="Recherche">{profile.looking_for.map(labelOf).join(", ")}</Item>
        <Item label="Déjà dans un groupe">{profile.in_band ? "Oui" : "Non"}</Item>
        <Item label="Bio">{profile.bio || <span className="text-muted">Pas encore de bio.</span>}</Item>
      </dl>

      <Form method="post" className="mt-10 space-y-3 border-t border-line pt-6">
        <h2 className="text-lg font-semibold">Ma ville</h2>
        <CityField
          name="cityCode"
          label="Commune"
          defaultCode={profile.city_code ?? ""}
          defaultLabel={profile.city ?? ""}
          errors={actionData?.errors?.cityCode}
          hint="Affichée sur votre profil et utilisée pour calculer les distances. Votre adresse n'est jamais demandée."
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-accent px-4 py-2.5 font-medium text-black transition hover:brightness-110 disabled:opacity-60"
        >
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
      </Form>
    </AuthShell>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 whitespace-pre-line">{children}</dd>
    </div>
  );
}
