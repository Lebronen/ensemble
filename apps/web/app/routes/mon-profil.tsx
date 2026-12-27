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
  FieldErrors,
  RadioGroup,
  TextAreaField,
  TextField,
} from "~/components/form";
import { LanguageSelect } from "~/components/language-select";
import { MediaManager } from "~/components/media-manager";
import {
  InstrumentsField,
  MusicalFields,
  readMusicalFields,
} from "~/components/musical-fields";
import { NotificationSettings } from "~/components/notification-settings";
import { type FormResult, list, text } from "~/lib/forms";
import { getCommune, toPoint } from "~/lib/geo.server";
import { metaI18n, useI18n } from "~/lib/i18n";
import { mediaByProfile } from "~/lib/media.server";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/mon-profil";

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("profile.title") },
];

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
    firstName: b.blocked?.first_name ?? null,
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
        formError: "profile.fixFields",
      },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`profile:${user.id}`, 20, 10 * MINUTE]])) {
    return data<Result>(
      { formError: "profile.tooMany" },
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
            cityCode: ["profile.cityNotFound"],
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
      { formError: "profile.saveFailed" },
      { status: 500, headers },
    );
  }
  return data<Result>({ saved: true }, { headers });
}

const notices: Record<string, "profile.passwordChanged"> = {
  "mot-de-passe": "profile.passwordChanged",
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
  const { t, instrument } = useI18n();

  return (
    <AuthShell title={t("profile.hello", { name: profile.first_name })}>
      {notice && !actionData && <Alert tone="success">{t(notice)}</Alert>}
      {actionData?.saved && <Alert tone="success">{t("profile.saved")}</Alert>}
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      {!profile.city && !actionData && <Alert>{t("profile.addCity")}</Alert>}
      {profile.genres.length === 0 && !actionData && (
        <Alert>{t("profile.completeMusical")}</Alert>
      )}

      <Form method="post" className="space-y-10" noValidate>
        <Section
          title={t("profile.section.profile")}
          description={t("profile.section.profileDesc")}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t("auth.field.firstName")}
              name="firstName"
              autoComplete="given-name"
              required
              maxLength={50}
              defaultValue={profile.first_name}
              errors={errors.firstName}
            />
            <TextField
              label={t("auth.field.lastName")}
              name="lastName"
              autoComplete="family-name"
              required
              maxLength={50}
              defaultValue={lastName}
              errors={errors.lastName}
              hint={t("auth.field.lastNameHint")}
            />
          </div>
          <CityField
            name="cityCode"
            defaultCode={profile.city_code ?? ""}
            defaultLabel={profile.city ?? ""}
            errors={errors.cityCode}
            hint={t("profile.cityHint")}
          />
          <InstrumentsField
            instruments={profile.instruments}
            levels={profile.instrument_levels}
            errors={errors}
          />
          <RadioGroup
            legend={t("auth.field.inBand")}
            name="inBand"
            options={[
              { value: "oui", label: t("auth.yes") },
              { value: "non", label: t("auth.no") },
            ]}
            defaultValue={profile.in_band ? "oui" : "non"}
            errors={errors.inBand}
          />
          <TextAreaField
            label={t("auth.field.bio")}
            name="bio"
            maxLength={BIO_MAX_LENGTH}
            defaultValue={profile.bio}
            errors={errors.bio}
          />
        </Section>

        <Section
          title={t("profile.section.musical")}
          description={t("profile.section.musicalDesc")}
        >
          <MusicalFields values={profile} errors={errors} />
        </Section>

        <Section
          title={t("profile.section.search")}
          description={t("profile.section.searchDesc")}
        >
          <ChipGroup
            legend={t("auth.field.lookingFor")}
            name="lookingFor"
            options={LOOKING_FOR_OPTIONS.map((o) => ({
              id: o.id,
              label: instrument(o.id),
            }))}
            defaultValue={profile.looking_for}
            errors={errors.lookingFor}
            hint={t("auth.field.lookingForHint")}
          />
          <div>
            <label
              htmlFor="searchRadius"
              className="mb-1 block text-sm font-medium"
            >
              {t("profile.radius")}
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
                    ? t("profile.radiusAll")
                    : t("profile.radiusKm", { km: r })}
                </option>
              ))}
            </select>
            {errors.searchRadius && (
              <FieldErrors
                id="searchRadius-errors"
                errors={errors.searchRadius}
              />
            )}
          </div>
        </Section>

        <div className="sticky bottom-0 -mx-6 border-t border-line bg-surface/95 px-6 py-4 backdrop-blur">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-accent px-4 py-2.5 font-medium text-black transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
          >
            {saving ? t("auth.saving") : t("profile.saveChanges")}
          </button>
        </div>
      </Form>

      <Section
        title={t("profile.section.media")}
        className="mt-10"
        description={t("profile.section.mediaDesc")}
      >
        <MediaManager media={media} />
      </Section>

      <div id="notifications" className="scroll-mt-6">
        <Section
          title={t("profile.section.notifications")}
          className="mt-10"
          description={t("profile.section.notificationsDesc", { email })}
        >
          <NotificationSettings values={notifications} />
        </Section>
      </div>

      <Section
        title={t("profile.section.language")}
        className="mt-10"
        description={t("profile.section.languageDesc")}
      >
        <LanguageSelect className="max-w-xs" />
      </Section>

      <Section title={t("profile.section.account")} className="mt-10">
        <div>
          <p className="text-sm text-muted">{t("profile.privateEmail")}</p>
          <p className="mt-1">{email}</p>
        </div>
        <Link
          to="/reinitialiser-mot-de-passe"
          className="inline-flex items-center gap-2 text-sm text-accent hover:underline"
        >
          <KeyRound size={16} aria-hidden />
          {t("profile.changePassword")}
        </Link>
      </Section>

      <Section
        title={t("profile.section.data")}
        className="mt-10"
        description={t("profile.section.dataDesc")}
      >
        <a
          href="/api/mes-donnees"
          className="inline-flex items-center gap-2 text-sm text-accent hover:underline"
        >
          <Download size={16} aria-hidden />
          {t("profile.download")}
        </a>
        <Link
          to="/confidentialite"
          className="block text-sm text-muted hover:text-ink hover:underline"
        >
          {t("profile.howUsed")}
        </Link>
        <Link
          to="/supprimer-mon-compte"
          className="inline-flex items-center gap-2 text-sm text-red-300 hover:underline"
        >
          <Trash2 size={16} aria-hidden />
          {t("profile.deleteAccount")}
        </Link>
      </Section>

      <Section
        title={t("profile.section.blocked")}
        className="mt-10"
        description={t("profile.section.blockedDesc")}
      >
        {blocked.length === 0 ? (
          <p className="text-sm text-muted">{t("profile.noneBlocked")}</p>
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

function BlockedRow({
  id,
  firstName,
}: {
  id: string;
  firstName: string | null;
}) {
  const fetcher = useFetcher();
  const { t } = useI18n();
  const pending = fetcher.state !== "idle";
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <span>{firstName ?? t("profile.member")}</span>
      <fetcher.Form method="post" action="/api/safety">
        <input type="hidden" name="intent" value="unblock" />
        <input type="hidden" name="other" value={id} />
        <button
          type="submit"
          disabled={pending}
          className="text-sm text-accent hover:underline disabled:opacity-60"
        >
          {pending ? "…" : t("profile.unblock")}
        </button>
      </fetcher.Form>
    </li>
  );
}
