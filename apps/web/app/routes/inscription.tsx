import {
  BIO_MAX_LENGTH,
  LOOKING_FOR_OPTIONS,
  MINIMUM_AGE,
  signUpSchema,
  TERMS_VERSION,
} from "@app/shared";
import { data, Form, Link, redirect } from "react-router";
import { z } from "zod";
import { CityField } from "~/components/city-field";
import {
  Alert,
  AuthShell,
  Checkbox,
  ChipGroup,
  PasswordField,
  RadioGroup,
  SubmitButton,
  TextAreaField,
  TextField,
} from "~/components/form";
import {
  InstrumentsField,
  MusicalFields,
  readMusicalFields,
} from "~/components/musical-fields";
import { type FormResult, list, text } from "~/lib/forms";
import { getCommune } from "~/lib/geo.server";
import { isPasswordPwned } from "~/lib/pwned.server";
import { clientIp, HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin, publicUrl } from "~/lib/security.server";
import { createSupabase, getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/inscription";

/** Valeurs saisies, renvoyées au formulaire en cas d'erreur (sans le mot de passe). */
type Values = {
  firstName: string;
  lastName: string;
  email: string;
  instruments: string[];
  lookingFor: string[];
  inBand?: boolean;
  bio: string;
  genres: string[];
  instrumentLevels?: Record<string, string>;
  goals: string[];
  repertoire: string[];
  availability: string[];
  cityCode: string;
  cityLabel: string;
};

export const meta: Route.MetaFunction = () => [{ title: "Créer un compte" }];

export async function loader({ request }: Route.LoaderArgs) {
  const { user, headers } = await getUser(request);
  if (user) throw redirect("/", { headers });
  return data(null, { headers });
}

/**
 * Limite d'inscriptions par heure. SIGNUP_RATE_LIMIT=off la coupe complètement (phase de test, y compris
 * sur le site en ligne) ; hors production, SIGNUP_LIMIT_PER_EMAIL et SIGNUP_LIMIT_PER_IP l'assouplissent.
 */
const signupLimitDisabled = () => process.env.SIGNUP_RATE_LIMIT === "off";

function signupLimit(name: string, strict: number): number {
  if (process.env.NODE_ENV === "production") return strict;
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : strict;
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const formData = await request.formData();
  const inBand = text(formData, "inBand");
  const raw = {
    firstName: text(formData, "firstName"),
    lastName: text(formData, "lastName"),
    email: text(formData, "email"),
    password: text(formData, "password"),
    passwordConfirm: text(formData, "passwordConfirm"),
    lookingFor: list(formData, "lookingFor"),
    inBand: inBand === "oui" ? true : inBand === "non" ? false : undefined,
    bio: text(formData, "bio"),
    ...readMusicalFields(formData),
    cityCode: text(formData, "cityCode"),
    adult: formData.get("adult") === "on",
    acceptTerms: formData.get("acceptTerms") === "on",
  };
  const {
    password: _password,
    passwordConfirm: _passwordConfirm,
    adult: _adult,
    acceptTerms: _terms,
    ...rest
  } = raw;
  const values: Values = {
    ...rest,
    cityLabel: text(formData, "cityCodeLabel"),
  };

  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return data<FormResult<Values>>(
      { errors: z.flattenError(parsed.error).fieldErrors, values },
      { status: 400 },
    );
  }
  const input = parsed.data;

  // Valeurs strictes par défaut ; seuls les environnements de test peuvent les assouplir.
  const ip = clientIp(request);
  if (
    !signupLimitDisabled() &&
    !withinLimits([
      [
        `signup:email:${input.email}`,
        signupLimit("SIGNUP_LIMIT_PER_EMAIL", 3),
        HOUR,
      ],
      [ip && `signup:ip:${ip}`, signupLimit("SIGNUP_LIMIT_PER_IP", 10), HOUR],
    ])
  ) {
    return data<FormResult<Values>>(
      { formError: "Trop de tentatives. Réessayez dans une heure.", values },
      { status: 429 },
    );
  }

  if (await isPasswordPwned(input.password)) {
    return data<FormResult<Values>>(
      {
        errors: {
          password: [
            "Ce mot de passe apparaît dans des fuites de données connues. Choisissez-en un autre.",
          ],
        },
        values,
      },
      { status: 400 },
    );
  }

  const commune = await getCommune(input.cityCode);
  if (!commune) {
    return data<FormResult<Values>>(
      {
        errors: {
          cityCode: [
            "Commune introuvable. Choisissez-la dans la liste, ou réessayez dans un instant.",
          ],
        },
        values,
      },
      { status: 400 },
    );
  }

  const { supabase, headers } = createSupabase(request);
  const { error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      // Adresse du lien de l'e-mail : PUBLIC_URL si elle est définie, sinon celle utilisée pour s'inscrire.
      emailRedirectTo: publicUrl(request),
      // Lues par le déclencheur `handle_new_user` pour créer le profil.
      data: {
        first_name: input.firstName,
        last_name: input.lastName,
        instruments: input.instruments,
        looking_for: input.lookingFor,
        in_band: input.inBand,
        bio: input.bio,
        genres: input.genres,
        instrument_levels: input.instrumentLevels,
        goals: input.goals,
        repertoire: input.repertoire,
        availability: input.availability,
        city: commune.name,
        city_code: commune.code,
        longitude: commune.longitude,
        latitude: commune.latitude,
        // Preuve du consentement, exigée par la base (déclencheur handle_new_user).
        terms_version: TERMS_VERSION,
        adult: true,
      },
    },
  });

  // Adresse déjà inscrite : même réponse qu'une inscription réussie, pour ne pas révéler qui a un compte.
  if (error?.code === "user_already_exists") {
    return redirect("/inscription/verifier-email", { headers });
  }

  if (error) {
    if (error.code === "weak_password") {
      return data<FormResult<Values>>(
        {
          errors: {
            password: [
              "Ce mot de passe est trop faible. Choisissez-en un autre.",
            ],
          },
          values,
        },
        { status: 400 },
      );
    }
    if (error.status === 429) {
      return data<FormResult<Values>>(
        {
          formError: "Trop de tentatives. Réessayez dans quelques minutes.",
          values,
        },
        { status: 429 },
      );
    }
    if (error.name === "AuthRetryableFetchError") {
      console.error(
        "Base Supabase injoignable : vérifiez que Docker Desktop tourne et lancez « pnpm db:start ».",
      );
      return data<FormResult<Values>>(
        {
          formError:
            "Le service est momentanément indisponible. Réessayez dans quelques instants.",
          values,
        },
        { status: 503 },
      );
    }
    console.error("Échec de l'inscription :", error.code, error.message);
    return data<FormResult<Values>>(
      {
        formError: "L'inscription n'a pas pu aboutir. Réessayez plus tard.",
        values,
      },
      { status: 500 },
    );
  }

  // Même réponse que l'adresse soit nouvelle ou déjà inscrite : on ne révèle pas qui a un compte.
  return redirect("/inscription/verifier-email", { headers });
}

export default function SignUp({ actionData }: Route.ComponentProps) {
  const errors = actionData?.errors ?? {};
  const values = actionData?.values ?? {};
  const inBandDefault =
    values.inBand === true
      ? "oui"
      : values.inBand === false
        ? "non"
        : undefined;

  return (
    <AuthShell
      title="Créer un compte"
      subtitle={
        <>
          Déjà inscrit ?{" "}
          <Link to="/connexion" className="text-accent hover:underline">
            Se connecter
          </Link>
        </>
      }
    >
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Prénom"
            name="firstName"
            autoComplete="given-name"
            required
            maxLength={50}
            defaultValue={values.firstName}
            errors={errors.firstName}
            hint="Affiché sur votre profil."
          />
          <TextField
            label="Nom"
            name="lastName"
            autoComplete="family-name"
            required
            maxLength={50}
            defaultValue={values.lastName}
            errors={errors.lastName}
            hint="Jamais affiché publiquement."
          />
        </div>
        <CityField
          name="cityCode"
          defaultCode={values.cityCode}
          defaultLabel={values.cityLabel}
          errors={errors.cityCode}
          hint="Seule la commune est utilisée, pour vous proposer des musiciens proches."
        />
        <TextField
          label="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          defaultValue={values.email}
          errors={errors.email}
        />
        <PasswordField
          label="Mot de passe"
          name="password"
          autoComplete="new-password"
          showRules
          errors={errors.password}
        />
        <PasswordField
          label="Confirmez le mot de passe"
          name="passwordConfirm"
          autoComplete="new-password"
          errors={errors.passwordConfirm}
        />
        <InstrumentsField
          instruments={values.instruments}
          levels={values.instrumentLevels}
          errors={errors}
        />
        <ChipGroup
          legend="Vous recherchez"
          name="lookingFor"
          options={LOOKING_FOR_OPTIONS}
          defaultValue={values.lookingFor}
          errors={errors.lookingFor}
          hint="Un groupe à rejoindre, ou des musiciens qui jouent de ces instruments."
        />
        <MusicalFields values={values} errors={errors} />
        <RadioGroup
          legend="Faites-vous déjà partie d'un groupe ?"
          name="inBand"
          options={[
            { value: "oui", label: "Oui" },
            { value: "non", label: "Non" },
          ]}
          defaultValue={inBandDefault}
          errors={errors.inBand}
        />
        <TextAreaField
          label="Votre bio"
          name="bio"
          maxLength={BIO_MAX_LENGTH}
          defaultValue={values.bio}
          errors={errors.bio}
          placeholder="Votre parcours, vos influences, ce que vous aimeriez jouer…"
        />
        <fieldset className="space-y-3 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-medium">
            Avant de créer votre compte
          </legend>
          <Checkbox name="adult" errors={errors.adult}>
            J'ai {MINIMUM_AGE} ans ou plus.
          </Checkbox>
          <Checkbox name="acceptTerms" errors={errors.acceptTerms}>
            J'accepte les{" "}
            <Link
              to="/conditions"
              target="_blank"
              className="text-accent underline"
            >
              conditions d'utilisation
            </Link>{" "}
            et j'ai lu la{" "}
            <Link
              to="/confidentialite"
              target="_blank"
              className="text-accent underline"
            >
              politique de confidentialité
            </Link>
            .
          </Checkbox>
        </fieldset>
        <SubmitButton pendingLabel="Création du compte…">
          Créer mon compte
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
