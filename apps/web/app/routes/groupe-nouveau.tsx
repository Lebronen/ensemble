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
import { useOptions } from "~/components/musical-fields";
import { metaI18n, useI18n } from "~/lib/i18n";

type Values = {
  name: string;
  bio: string;
  genres: string[];
  seeking: string[];
  myInstruments: string[];
  cityCode: string;
  cityCodeLabel: string;
};

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("bands.create") },
];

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
        formError: "bands.new.fixFields",
        values,
      },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`band-create:${user.id}`, 5, HOUR]])) {
    return data<FormResult<Values>>(
      { formError: "bands.new.tooMany", values },
      { status: 429, headers },
    );
  }
  const commune = await getCommune(parsed.data.cityCode);
  if (!commune) {
    return data<FormResult<Values>>(
      {
        errors: {
          cityCode: ["bands.new.cityNotFound"],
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
        formError: rpcError(error, "bands.new.failed"),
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
  const { t } = useI18n();
  const options = useOptions();
  return (
    <AuthShell title={t("bands.create")} subtitle={t("bands.new.subtitle")}>
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-6" noValidate>
        <TextField
          label={t("bands.field.name")}
          name="name"
          required
          maxLength={BAND_NAME_MAX_LENGTH}
          defaultValue={values.name}
          errors={errors.name}
        />
        <CityField
          name="cityCode"
          label={t("bands.field.city")}
          defaultCode={values.cityCode ?? me?.city_code ?? ""}
          defaultLabel={values.cityCodeLabel ?? me?.city ?? ""}
          errors={errors.cityCode}
        />
        <ChipGroup
          legend={t("bands.field.myInstruments")}
          name="myInstruments"
          options={options("instrument", INSTRUMENTS)}
          defaultValue={values.myInstruments ?? me?.instruments}
          errors={errors.myInstruments}
        />
        <ChipGroup
          legend={t("bands.field.genres")}
          name="genres"
          options={options("genre", GENRES)}
          defaultValue={values.genres ?? me?.genres}
          errors={errors.genres}
          hint={t("bands.field.genresHint")}
        />
        <ChipGroup
          legend={t("bands.field.seeking")}
          name="seeking"
          options={options("instrument", INSTRUMENTS)}
          defaultValue={values.seeking}
          errors={errors.seeking}
          hint={t("bands.field.seekingHint")}
        />
        <TextAreaField
          label={t("bands.field.bio")}
          name="bio"
          maxLength={BAND_BIO_MAX_LENGTH}
          defaultValue={values.bio}
          errors={errors.bio}
          placeholder={t("bands.field.bioPlaceholder")}
        />
        <SubmitButton pendingLabel={t("bands.new.pending")}>
          {t("bands.new.submit")}
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
