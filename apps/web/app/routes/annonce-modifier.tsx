import { AD_BODY_MAX_LENGTH, AD_TITLE_MAX_LENGTH, adSchema } from "@app/shared";
import { ArrowLeft } from "lucide-react";
import { data, Form, Link, redirect } from "react-router";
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
import { rpcError, UUID } from "~/lib/bands.server";
import { type FormResult, list, text } from "~/lib/forms";
import { getCommune, toPoint } from "~/lib/geo.server";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/annonce-modifier";

type Values = {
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

type AdRow = {
  id: string;
  band_id: string | null;
  category: string;
  direction: string;
  title: string;
  body: string;
  seeking: string[];
  instruments: string[];
  genres: string[];
  price_cents: number | null;
  price_unit: string | null;
  condition: string | null;
  city: string | null;
  city_code: string | null;
};

export const meta: Route.MetaFunction = () => [{ title: "Modifier l'annonce" }];

/**
 * Annonce gérée par le membre connecté (la base ne renvoie que ses annonces et celles des groupes
 * qu'il administre), sinon 404.
 */
async function ownAd(request: Request, id: string) {
  const session = await requireUser(request);
  if (!UUID.test(id)) throw data("Annonce introuvable", { status: 404 });
  const { data: ad } = await session.supabase
    .from("ads")
    .select(
      "id, band_id, category, direction, title, body, seeking, instruments, genres, price_cents, price_unit, condition, city, city_code",
    )
    .eq("id", id)
    .maybeSingle<AdRow>();
  if (!ad) throw data("Annonce introuvable", { status: 404 });
  return { ...session, ad };
}

/** 12050 → « 120,50 », 12000 → « 120 ». */
const priceText = (cents: number | null) =>
  cents === null
    ? ""
    : cents % 100 === 0
      ? String(cents / 100)
      : (cents / 100).toFixed(2).replace(".", ",");

export async function loader({ request, params }: Route.LoaderArgs) {
  const { ad, headers } = await ownAd(request, params.id ?? "");
  const values: Values = {
    category: ad.category,
    direction: ad.direction,
    title: ad.title,
    body: ad.body,
    seeking: ad.seeking,
    instruments: ad.instruments,
    genres: ad.genres,
    price: priceText(ad.price_cents),
    priceUnit: ad.price_unit ?? "",
    condition: ad.condition ?? "",
    cityCode: ad.city_code ?? "",
    cityCodeLabel: ad.city ?? "",
  };
  return data({ id: ad.id, values }, { headers });
}

export async function action({ request, params }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, ad, headers } = await ownAd(request, params.id ?? "");
  const formData = await request.formData();
  const values: Values = {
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
  // Le groupe au nom duquel l'annonce est publiée ne change pas.
  const parsed = adSchema.safeParse({ ...values, bandId: ad.band_id ?? "" });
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
  if (!withinLimits([[`ad-edit:${user.id}`, 30, HOUR]])) {
    return data<FormResult<Values>>(
      { formError: "Trop de modifications. Réessayez plus tard.", values },
      { status: 429, headers },
    );
  }
  const input = parsed.data;
  let cityUpdate = {};
  if (input.cityCode !== ad.city_code) {
    const commune = await getCommune(input.cityCode);
    if (!commune) {
      return data<FormResult<Values>>(
        { errors: { cityCode: ["Commune introuvable."] }, values },
        { status: 400, headers },
      );
    }
    cityUpdate = {
      city: commune.name,
      city_code: commune.code,
      location: toPoint(commune),
    };
  }
  const { error } = await supabase
    .from("ads")
    .update({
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
      edited_at: new Date().toISOString(),
      ...cityUpdate,
    })
    .eq("id", ad.id);
  if (error) {
    return data<FormResult<Values>>(
      {
        formError: rpcError(error, "La modification a échoué. Réessayez."),
        values,
      },
      { status: 400, headers },
    );
  }
  return redirect(`/annonces/${ad.id}?info=modifiee`, { headers });
}

export default function EditAd({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { id } = loaderData;
  const values: Partial<Values> = actionData?.values ?? loaderData.values;
  const errors = actionData?.errors ?? {};
  return (
    <AuthShell
      title="Modifier l'annonce"
      subtitle="Les réponses déjà reçues sont conservées. L'annonce indiquera la date de modification ; sa date de fin ne change pas."
    >
      <Link
        to={`/annonces/${id}`}
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={14} /> Retour à l'annonce
      </Link>
      {actionData?.formError && <Alert>{actionData.formError}</Alert>}
      <Form method="post" className="space-y-6" noValidate>
        <AdFields
          values={values}
          defaultGenres={values.genres ?? []}
          errors={errors}
        />
        <TextField
          label="Titre"
          name="title"
          required
          maxLength={AD_TITLE_MAX_LENGTH}
          defaultValue={values.title}
          errors={errors.title}
        />
        <TextAreaField
          label="Votre annonce"
          name="body"
          maxLength={AD_BODY_MAX_LENGTH}
          defaultValue={values.body}
          errors={errors.body}
        />
        <CityField
          name="cityCode"
          label="Ville"
          defaultCode={values.cityCode ?? ""}
          defaultLabel={values.cityCodeLabel ?? ""}
          errors={errors.cityCode}
        />
        <SubmitButton pendingLabel="Enregistrement…">
          Enregistrer les modifications
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}
