import { labelOf } from "@app/shared";
import { data, useSearchParams } from "react-router";
import { Alert, AuthShell } from "~/components/form";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/mon-profil";

export const meta: Route.MetaFunction = () => [{ title: "Mon profil" }];

type Profile = { first_name: string; instruments: string[]; looking_for: string[]; in_band: boolean; bio: string };

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const [profileResult, privateResult] = await Promise.all([
    supabase.from("profiles").select("first_name, instruments, looking_for, in_band, bio").eq("id", user.id).single<Profile>(),
    supabase.from("private_profiles").select("last_name").eq("id", user.id).single<{ last_name: string }>(),
  ]);
  if (profileResult.error) throw profileResult.error;

  return data({ email: user.email ?? "", lastName: privateResult.data?.last_name ?? "", profile: profileResult.data }, { headers });
}

const notices: Record<string, string> = {
  bienvenue: "Votre adresse est confirmée. Bienvenue !",
  "mot-de-passe": "Votre mot de passe a été modifié. Vos autres appareils ont été déconnectés.",
};

export default function MyProfile({ loaderData }: Route.ComponentProps) {
  const { profile, lastName, email } = loaderData;
  const [searchParams] = useSearchParams();
  const notice = notices[searchParams.get("info") ?? ""];

  return (
    <AuthShell title={`Bonjour ${profile.first_name}`}>
      {notice && <Alert tone="success">{notice}</Alert>}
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
