import {
  BAND_BIO_MAX_LENGTH,
  BAND_NAME_MAX_LENGTH,
  createBandSchema,
  GENRES,
  INSTRUMENTS,
} from "@app/shared";
import { data, Form, redirect } from "react-router";
import { z } from "zod";
import { CityField } from "~/components/city-field";
import {
  Alert,
  AuthShell,
  ChipGroup,
  SubmitButton,
  TextAreaField,
  TextField,
} from "~/components/form";
import { rpcError } from "~/lib/bands.server";
import { type FormResult, list, text } from "~/lib/forms";
import { getCommune, toPoint } from "~/lib/geo.server";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/groupe-nouveau";

type Values = {
  name: string;
  bio: string;
  genres: string[];
  seeking: string[];
  myInstruments: string[];
  cityCode: string;
  cityCodeLabel: string;
};

export const meta: Route.MetaFunction = () => [{ title: "Créer un groupe" }];

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const { data: me } = await supabase
    .from("profiles")
    .select("instruments, genres, city, city_code")
    .eq("id", user.id)
    .single<{
      instruments: string[];
      genres: string[];
      city: string | null;
      city_code: string | null;
    }>();
  return data({ me }, { headers });
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  const values: Values = {
    name: text(formData, "name"),
    bio: text(formData, "bio"),
    genres: list(formData, "genres"),
    seeking: list(formData, "seeking"),
    myInstruments: list(formData, "myInstruments"),
    cityCode: text(formData, "cityCode"),
    cityCodeLabel: text(formData, "cityCodeLabel"),
  };
  const parsed = createBandSchema.safeParse(values);
  if (!parsed.success) {
    return data<FormResult<Values>>(
      {
        errors: z.flattenError(parsed.error).fieldErrors,
        formError: "Certains champs sont à corriger.",
        values,
      },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`band-create:${user.id}`, 5, HOUR]])) {
    return data<FormResult<Values>>(
      { formError: "Trop de groupes créés. Réessayez plus tard.", values },
      { status: 429, headers },
    );
  }
  const commune = await getCommune(parsed.data.cityCode);
  if (!commune) {
    return data<FormResult<Values>>(
      {
        errors: {
          cityCode: ["Commune introuvable. Réessayez dans un instant."],
        },
        values,
      },
      { status: 400, headers },
    );
  }
  const input = parsed.data;
  const { data: id, error } = await supabase.rpc("create_band", {
    p_name: input.name,
    p_bio: input.bio,
    p_genres: input.genres,
    p_seeking: input.seeking,
    p_my_instruments: input.myInstruments,
    p_city: commune.name,
    p_city_code: commune.code,
    p_location: toPoint(commune),
  });
  if (error || typeof id !== "string") {
    return data<FormResult<Values>>(
      {
        formError: rpcError(error, "La création a échoué. Réessayez."),
        values,
      },
      { status: 400, headers },
    );
  }
  return redirect(`/groupes/${id}/gerer?info=cree`, { headers });
}

export default function NewBand({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { me } = loaderData;
  const values: Partial<Values> = actionData?.values ?? {};
  const errors = actionData?.errors ?? {};
  return (
    <AuthShell
      title="Créer un groupe"
      subtitle="Vous en serez l'administrateur. Vous pourrez ensuite ajouter des photos, inviter les membres et publier des annonces."
    >
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-6" noValidate>
        <TextField
          label="Nom du groupe"
          name="name"
          required
          maxLength={BAND_NAME_MAX_LENGTH}
          defaultValue={values.name}
          errors={errors.name}
        />
        <CityField
          name="cityCode"
          label="Ville où le groupe répète"
          defaultCode={values.cityCode ?? me?.city_code ?? ""}
          defaultLabel={values.cityCodeLabel ?? me?.city ?? ""}
          errors={errors.cityCode}
        />
        <ChipGroup
          legend="Ce que vous y jouez"
          name="myInstruments"
          options={INSTRUMENTS}
          defaultValue={values.myInstruments ?? me?.instruments}
          errors={errors.myInstruments}
        />
        <ChipGroup
          legend="Styles du groupe"
          name="genres"
          options={GENRES}
          defaultValue={values.genres ?? me?.genres}
          errors={errors.genres}
          hint="8 maximum."
        />
        <ChipGroup
          legend="Postes à pourvoir"
          name="seeking"
          options={INSTRUMENTS}
          defaultValue={values.seeking}
          errors={errors.seeking}
          hint="Laissez vide si le groupe est complet."
        />
        <TextAreaField
          label="Présentation"
          name="bio"
          maxLength={BAND_BIO_MAX_LENGTH}
          defaultValue={values.bio}
          errors={errors.bio}
          placeholder="Votre musique, vos influences, vos projets…"
        />
        <SubmitButton pendingLabel="Création…">Créer le groupe</SubmitButton>
      </Form>
    </AuthShell>
  );
}
