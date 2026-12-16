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

export const meta: Route.MetaFunction = () => [
  { title: "Publier une annonce" },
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
        formError: "Certains champs sont à corriger.",
        values,
      },
      { status: 400, headers },
    );
  }
  if (!withinLimits([[`ads:${user.id}`, 10, HOUR]])) {
    return data<FormResult<Values>>(
      { formError: "Trop d'annonces publiées. Réessayez plus tard.", values },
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
        ? "Vous ne pouvez publier qu'en votre nom ou au nom d'un groupe que vous administrez."
        : rpcError(error, "La publication a échoué. Réessayez.");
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
  return (
    <AuthShell
      title="Publier une annonce"
      subtitle={`Elle reste en ligne ${AD_LIFETIME_DAYS} jours. Les personnes intéressées vous répondent ; vous choisissez avec qui ouvrir une conversation. Vous pourrez ajouter des photos juste après.`}
    >
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-6" noValidate>
        {adminBands.length > 0 ? (
          <div>
            <label htmlFor="bandId" className="mb-1 block text-sm font-medium">
              Publier au nom de
            </label>
            <select
              id="bandId"
              name="bandId"
              defaultValue={values.bandId ?? preselected}
              className="w-full rounded-md border border-line bg-panel px-3 py-2 text-ink"
            >
              <option value="">Moi-même</option>
              {adminBands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} (groupe)
                </option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="bandId" value="" />
        )}
        <AdFields values={values} defaultGenres={genres} errors={errors} />
        <TextField
          label="Titre"
          name="title"
          required
          maxLength={AD_TITLE_MAX_LENGTH}
          placeholder="Ex. : Groupe de rock cherche batteur, Vends guitare Fender Telecaster…"
          defaultValue={values.title}
          errors={errors.title}
        />
        <TextAreaField
          label="Votre annonce"
          name="body"
          maxLength={AD_BODY_MAX_LENGTH}
          defaultValue={values.body}
          errors={errors.body}
          placeholder="Votre projet, l'état du matériel, le contenu des cours, les dates, les conditions…"
        />
        <CityField
          name="cityCode"
          label="Ville"
          defaultCode={values.cityCode ?? city.code}
          defaultLabel={values.cityCodeLabel ?? city.label}
          errors={errors.cityCode}
        />
        <SubmitButton pendingLabel="Publication…">
          Publier l'annonce
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
