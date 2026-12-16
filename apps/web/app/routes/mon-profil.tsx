import {
  BIO_MAX_LENGTH,
  INSTRUMENTS,
  LOOKING_FOR_OPTIONS,
  profileUpdateSchema,
  RADIUS_OPTIONS,
} from "@app/shared";
import { Download, KeyRound, Trash2 } from "lucide-react";
import {
  data,
  Form,
  Link,
  useFetcher,
  useNavigation,
  useSearchParams,
} from "react-router";
import { z } from "zod";
import { CityField } from "~/components/city-field";
import {
  Alert,
  AuthShell,
  ChipGroup,
  RadioGroup,
  TextAreaField,
  TextField,
} from "~/components/form";
import { MediaManager } from "~/components/media-manager";
import {
  InstrumentsField,
  MusicalFields,
  readMusicalFields,
} from "~/components/musical-fields";
import { NotificationSettings } from "~/components/notification-settings";
import { type FormResult, list, text } from "~/lib/forms";
import { getCommune, toPoint } from "~/lib/geo.server";
import { mediaByProfile } from "~/lib/media.server";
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
  search_radius_km: number | null;
  genres: string[];
  instrument_levels: Record<string, string>;
  goals: string[];
  repertoire: string[];
  availability: string[];
};

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const [profileResult, privateResult, blocksResult, media] = await Promise.all(
    [
      supabase
        .from("profiles")
        .select(
          "first_name, instruments, looking_for, in_band, bio, city, city_code, search_radius_km, genres, instrument_levels, goals, repertoire, availability",
        )
        .eq("id", user.id)
        .single<Profile>(),
      supabase
        .from("private_profiles")
        .select("last_name, notify_messages, notify_ads, notify_bands")
        .eq("id", user.id)
        .single<{
          last_name: string;
          notify_messages?: boolean;
          notify_ads?: boolean;
          notify_bands?: boolean;
        }>(),
      supabase
        .from("blocks")
        .select(
          "blocked_id, created_at, blocked:profiles!blocks_blocked_id_fkey(first_name)",
        )
        .order("created_at", { ascending: false }),
      mediaByProfile(supabase, [user.id]),
    ],
  );
  if (profileResult.error) throw profileResult.error;

  const blocked = (
    (blocksResult.data ?? []) as unknown as Array<{
      blocked_id: string;
      blocked: { first_name: string } | null;
    }>
  ).map((b) => ({
    id: b.blocked_id,
    firstName: b.blocked?.first_name ?? "Membre",
  }));

  return data(
    {
      email: user.email ?? "",
      lastName: privateResult.data?.last_name ?? "",
      notifications: {
        notify_messages: privateResult.data?.notify_messages ?? true,
        notify_ads: privateResult.data?.notify_ads ?? true,
        notify_bands: privateResult.data?.notify_bands ?? true,
      },
      profile: profileResult.data,
      blocked,
      media: media[user.id] ?? [],
    },
    { headers },
  );
}

type Result = FormResult & { saved?: true };

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  const inBand = text(formData, "inBand");

  const parsed = profileUpdateSchema.safeParse({
    firstName: text(formData, "firstName"),
    lastName: text(formData, "lastName"),
    lookingFor: list(formData, "lookingFor"),
    inBand: inBand === "oui" ? true : inBand === "non" ? false : undefined,
    bio: text(formData, "bio"),
    ...readMusicalFields(formData),
    cityCode: text(formData, "cityCode"),
    searchRadius: text(formData, "searchRadius"),
  });
  if (!parsed.success) {
    return data<Result>(
      {
        errors: z.flattenError(parsed.error).fieldErrors,
        formError: "Certains champs sont à corriger.",
      },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`profile:${user.id}`, 20, 10 * MINUTE]])) {
    return data<Result>(
      { formError: "Trop de modifications. Réessayez dans quelques minutes." },
      { status: 429, headers },
    );
  }
  const input = parsed.data;

  // On ne relit la commune (et ses coordonnées) que si elle a changé.
  const { data: current } = await supabase
    .from("profiles")
    .select("city_code")
    .eq("id", user.id)
    .single<{ city_code: string | null }>();
  let cityUpdate = {};
  if (input.cityCode !== current?.city_code) {
    const commune = await getCommune(input.cityCode);
    if (!commune) {
      return data<Result>(
        {
          errors: {
            cityCode: ["Commune introuvable. Réessayez dans un instant."],
          },
        },
        { status: 400, headers },
      );
    }
    cityUpdate = {
      city: commune.name,
      city_code: commune.code,
      location: toPoint(commune),
    };
  }

  const [profileUpdate, privateUpdate] = await Promise.all([
    supabase
      .from("profiles")
      .update({
        first_name: input.firstName,
        instruments: input.instruments,
        looking_for: input.lookingFor,
        in_band: input.inBand,
        bio: input.bio,
        search_radius_km: input.searchRadius,
        genres: input.genres,
        instrument_levels: input.instrumentLevels,
        goals: input.goals,
        repertoire: input.repertoire,
        availability: input.availability,
        ...cityUpdate,
      })
      .eq("id", user.id),
    supabase
      .from("private_profiles")
      .update({ last_name: input.lastName })
      .eq("id", user.id),
  ]);
  const error = profileUpdate.error ?? privateUpdate.error;
  if (error) {
    console.error(
      "Mise à jour du profil impossible :",
      error.code,
      error.message,
    );
    return data<Result>(
      { formError: "Le profil n'a pas pu être enregistré. Réessayez." },
      { status: 500, headers },
    );
  }
  return data<Result>({ saved: true }, { headers });
}

const notices: Record<string, string> = {
  "mot-de-passe":
    "Votre mot de passe a été modifié. Vos autres appareils ont été déconnectés.",
};

export default function MyProfile({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { profile, lastName, email, blocked, media, notifications } =
    loaderData;
  const errors = actionData?.errors ?? {};
  const [searchParams] = useSearchParams();
  const notice = notices[searchParams.get("info") ?? ""];
  const saving = useNavigation().state === "submitting";
  const radius =
    profile.search_radius_km === null
      ? "tout"
      : String(profile.search_radius_km);

  return (
    <AuthShell title={`Bonjour ${profile.first_name}`}>
      {notice && !actionData && <Alert tone="success">{notice}</Alert>}
      {actionData?.saved && (
        <Alert tone="success">Vos modifications sont enregistrées.</Alert>
      )}
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      {!profile.city && !actionData && (
        <Alert>
          Indiquez votre ville pour qu'on vous propose des musiciens près de
          chez vous.
        </Alert>
      )}
      {profile.genres.length === 0 && !actionData && (
        <Alert>
          Complétez votre pratique musicale (styles, niveau, objectifs) pour
          recevoir des suggestions plus justes.
        </Alert>
      )}

      <Form method="post" className="space-y-10" noValidate>
        <Section
          title="Mon profil"
          description="Seuls le prénom et la commune sont visibles par les autres membres, pas le nom."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Prénom"
              name="firstName"
              autoComplete="given-name"
              required
              maxLength={50}
              defaultValue={profile.first_name}
              errors={errors.firstName}
            />
            <TextField
              label="Nom"
              name="lastName"
              autoComplete="family-name"
              required
              maxLength={50}
              defaultValue={lastName}
              errors={errors.lastName}
              hint="Jamais affiché publiquement."
            />
          </div>
          <CityField
            name="cityCode"
            defaultCode={profile.city_code ?? ""}
            defaultLabel={profile.city ?? ""}
            errors={errors.cityCode}
            hint="Seule la commune est utilisée, jamais votre adresse."
          />
          <InstrumentsField
            instruments={profile.instruments}
            levels={profile.instrument_levels}
            errors={errors}
          />
          <RadioGroup
            legend="Faites-vous déjà partie d'un groupe ?"
            name="inBand"
            options={[
              { value: "oui", label: "Oui" },
              { value: "non", label: "Non" },
            ]}
            defaultValue={profile.in_band ? "oui" : "non"}
            errors={errors.inBand}
          />
          <TextAreaField
            label="Votre bio"
            name="bio"
            maxLength={BIO_MAX_LENGTH}
            defaultValue={profile.bio}
            errors={errors.bio}
          />
        </Section>

        <Section
          title="Ma pratique musicale"
          description="Utilisée pour vous proposer des musiciens qui vous ressemblent."
        >
          <MusicalFields values={profile} errors={errors} />
        </Section>

        <Section
          title="Ma recherche"
          description="Visible sur votre profil ; le rayon sert de filtre par défaut aux annonces."
        >
          <ChipGroup
            legend="Vous recherchez"
            name="lookingFor"
            options={LOOKING_FOR_OPTIONS}
            defaultValue={profile.looking_for}
            errors={errors.lookingFor}
            hint="Un groupe à rejoindre, ou des musiciens qui jouent de ces instruments."
          />
          <div>
            <label
              htmlFor="searchRadius"
              className="mb-1 block text-sm font-medium"
            >
              Rayon de recherche par défaut
            </label>
            <select
              id="searchRadius"
              name="searchRadius"
              defaultValue={radius}
              className="w-full rounded-md border border-line bg-panel px-3 py-2 text-ink sm:w-64"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={String(r)} value={r === null ? "tout" : String(r)}>
                  {r === null
                    ? "Toute la France"
                    : `${r} km autour de chez moi`}
                </option>
              ))}
            </select>
            {errors.searchRadius && (
              <p className="mt-1 text-sm text-red-400">
                {errors.searchRadius[0]}
              </p>
            )}
          </div>
        </Section>

        <div className="sticky bottom-0 -mx-6 border-t border-line bg-surface/95 px-6 py-4 backdrop-blur">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-accent px-4 py-2.5 font-medium text-black transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
          >
            {saving ? "Enregistrement…" : "Enregistrer les modifications"}
          </button>
        </div>
      </Form>

      <Section
        title="Photos, vocaux et vidéos"
        className="mt-10"
        description="Visibles par les membres connectés. Les informations cachées des photos (dont la position GPS) sont retirées."
      >
        <MediaManager media={media} />
      </Section>

      <div id="notifications" className="scroll-mt-6">
        <Section
          title="Notifications par e-mail"
          className="mt-10"
          description={`Envoyées à ${email}. Chaque e-mail contient aussi un lien pour se désabonner.`}
        >
          <NotificationSettings values={notifications} />
        </Section>
      </div>

      <Section title="Mon compte" className="mt-10">
        <div>
          <p className="text-sm text-muted">Adresse e-mail (privée)</p>
          <p className="mt-1">{email}</p>
        </div>
        <Link
          to="/reinitialiser-mot-de-passe"
          className="inline-flex items-center gap-2 text-sm text-accent hover:underline"
        >
          <KeyRound size={16} aria-hidden />
          Changer mon mot de passe
        </Link>
      </Section>

      <Section
        title="Mes données"
        className="mt-10"
        description="Vos droits RGPD, sans avoir à nous écrire."
      >
        <a
          href="/api/mes-donnees"
          className="inline-flex items-center gap-2 text-sm text-accent hover:underline"
        >
          <Download size={16} aria-hidden />
          Télécharger mes données (JSON)
        </a>
        <Link
          to="/confidentialite"
          className="block text-sm text-muted hover:text-ink hover:underline"
        >
          Comment vos données sont utilisées
        </Link>
        <Link
          to="/supprimer-mon-compte"
          className="inline-flex items-center gap-2 text-sm text-red-300 hover:underline"
        >
          <Trash2 size={16} aria-hidden />
          Supprimer mon compte
        </Link>
      </Section>

      <Section
        title="Personnes bloquées"
        className="mt-10"
        description="Elles ne voient plus votre profil et ne peuvent plus vous écrire."
      >
        {blocked.length === 0 ? (
          <p className="text-sm text-muted">Vous n'avez bloqué personne.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {blocked.map((b) => (
              <BlockedRow key={b.id} id={b.id} firstName={b.firstName} />
            ))}
          </ul>
        )}
      </Section>
    </AuthShell>
  );
}

function Section({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={className}>
      <h2 className="text-xl font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-5 space-y-6">{children}</div>
    </section>
  );
}

function BlockedRow({ id, firstName }: { id: string; firstName: string }) {
  const fetcher = useFetcher();
  const pending = fetcher.state !== "idle";
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <span>{firstName}</span>
      <fetcher.Form method="post" action="/api/safety">
        <input type="hidden" name="intent" value="unblock" />
        <input type="hidden" name="other" value={id} />
        <button
          type="submit"
          disabled={pending}
          className="text-sm text-accent hover:underline disabled:opacity-60"
        >
          {pending ? "…" : "Débloquer"}
        </button>
      </fetcher.Form>
    </li>
  );
}
