import {
  AD_BODY_MAX_LENGTH,
  AD_LIFETIME_DAYS,
  AD_TITLE_MAX_LENGTH,
  adSchema,
} from "@app/shared";
import { data, Form, redirect } from "react-router";
import { z } from "zod";
import { AdFields } from "~/components/ad-fields";
import { CityField } from "~/components/city-field";
import {
  Alert,
  AuthShell,
  SubmitButton,
  TextAreaField,
  TextField,
} from "~/components/form";
import { myBands, rpcError } from "~/lib/bands.server";
import { type FormResult, list, text } from "~/lib/forms";
import { getCommune, toPoint } from "~/lib/geo.server";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/annonce-nouvelle";
import { metaI18n, useI18n } from "~/lib/i18n";

type Values = {
  bandId: string;
  category: string;
  direction: string;
  title: string;
  body: string;
  seeking: string[];
  instruments: string[];
  genres: string[];
  price: string;
  priceUnit: string;
  condition: string;
  cityCode: string;
  cityCodeLabel: string;
};

export const meta: Route.MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("ads.new.title") },
];

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const [{ data: me }, bands] = await Promise.all([
    supabase
      .from("profiles")
      .select("genres, city, city_code")
      .eq("id", user.id)
      .single<{
        genres: string[];
        city: string | null;
        city_code: string | null;
      }>(),
    myBands(supabase, user.id),
  ]);
  const adminBands = bands
    .filter((b) => b.role === "admin" && b.status === "active")
    .map((b) => b.band);
  const preselected = new URL(request.url).searchParams.get("groupe") ?? "";
  const band = adminBands.find((b) => b.id === preselected);
  let city = { code: me?.city_code ?? "", label: me?.city ?? "" };
  if (band) {
    const { data: bandCity } = await supabase
      .from("bands")
      .select("city, city_code")
      .eq("id", band.id)
      .single<{ city: string | null; city_code: string | null }>();
    if (bandCity?.city_code)
      city = { code: bandCity.city_code, label: bandCity.city ?? "" };
  }
  return data(
    {
      adminBands,
      preselected: band?.id ?? "",
      genres: band?.genres ?? me?.genres ?? [],
      city,
    },
    { headers },
  );
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers } = await requireUser(request);
  const formData = await request.formData();
  const values: Values = {
    bandId: text(formData, "bandId"),
    category: text(formData, "category"),
    direction: text(formData, "direction"),
    title: text(formData, "title"),
    body: text(formData, "body"),
    seeking: list(formData, "seeking"),
    instruments: list(formData, "instruments"),
    genres: list(formData, "genres"),
    price: text(formData, "price"),
    priceUnit: text(formData, "priceUnit"),
    condition: text(formData, "condition"),
    cityCode: text(formData, "cityCode"),
    cityCodeLabel: text(formData, "cityCodeLabel"),
  };
  const parsed = adSchema.safeParse(values);
  if (!parsed.success) {
    return data<FormResult<Values>>(
      {
        errors: z.flattenError(parsed.error).fieldErrors,
        formError: "ads.new.fixFields",
        values,
      },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`ads:${user.id}`, 10, HOUR]])) {
    return data<FormResult<Values>>(
      { formError: "ads.new.tooMany", values },
      { status: 429, headers },
    );
  }
  const commune = await getCommune(parsed.data.cityCode);
  if (!commune) {
    return data<FormResult<Values>>(
      {
        errors: {
          cityCode: ["ads.new.cityNotFound"],
        },
        values,
      },
      { status: 400, headers },
    );
  }
  const input = parsed.data;
  const { data: ad, error } = await supabase
    .from("ads")
    .insert({
      band_id: input.bandId,
      category: input.category,
      direction: input.direction,
      title: input.title,
      body: input.body,
      seeking: input.seeking,
      instruments: input.instruments,
      genres: input.genres,
      price_cents: input.price,
      price_unit: input.priceUnit,
      condition: input.condition,
      city: commune.name,
      city_code: commune.code,
      location: toPoint(commune),
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !ad) {
    const message =
      error?.code === "42501"
        ? "ads.new.notYourBand"
        : rpcError(error, "ads.new.failed");
    return data<FormResult<Values>>(
      { formError: message, values },
      { status: 400, headers },
    );
  }
  return redirect(`/annonces/${ad.id}?info=publiee`, { headers });
}

export default function NewAd({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { adminBands, preselected, genres, city } = loaderData;
  const values: Partial<Values> = actionData?.values ?? {};
  const errors = actionData?.errors ?? {};
  const { t } = useI18n();
  return (
    <AuthShell
      title={t("ads.new.title")}
      subtitle={t("ads.new.subtitle", { days: AD_LIFETIME_DAYS })}
    >
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-6" noValidate>
        {adminBands.length > 0 ? (
          <div>
            <label htmlFor="bandId" className="mb-1 block text-sm font-medium">
              {t("ads.new.as")}
            </label>
            <select
              id="bandId"
              name="bandId"
              defaultValue={values.bandId ?? preselected}
              className="w-full rounded-md border border-line bg-panel px-3 py-2 text-ink"
            >
              <option value="">{t("ads.new.myself")}</option>
              {adminBands.map((b) => (
                <option key={b.id} value={b.id}>
                  {t("ads.new.bandOption", { name: b.name })}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="bandId" value="" />
        )}
        <AdFields values={values} defaultGenres={genres} errors={errors} />
        <TextField
          label={t("ads.new.titleField")}
          name="title"
          required
          maxLength={AD_TITLE_MAX_LENGTH}
          placeholder={t("ads.new.titlePlaceholder")}
          defaultValue={values.title}
          errors={errors.title}
        />
        <TextAreaField
          label={t("ads.new.body")}
          name="body"
          maxLength={AD_BODY_MAX_LENGTH}
          defaultValue={values.body}
          errors={errors.body}
          placeholder={t("ads.new.bodyPlaceholder")}
        />
        <CityField
          name="cityCode"
          label={t("ads.new.city")}
          defaultCode={values.cityCode ?? city.code}
          defaultLabel={values.cityCodeLabel ?? city.label}
          errors={errors.cityCode}
        />
        <SubmitButton pendingLabel={t("ads.new.pending")}>
          {t("ads.new.submit")}
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
