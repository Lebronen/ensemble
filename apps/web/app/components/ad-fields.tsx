import {
  AD_CATEGORIES,
  type AdCategory,
  adCategory,
  CONDITIONS,
  GENRES,
  INSTRUMENTS,
  LOOKING_FOR_OPTIONS,
  priceRequired,
} from "@app/shared";
import { useId, useState } from "react";
import { ChipGroup, FieldErrors, TextField } from "~/components/form";
import { useOptions } from "~/components/musical-fields";
import { useI18n } from "~/lib/i18n";
import { cn } from "~/lib/utils";

export type AdFieldValues = {
  category?: string;
  direction?: string;
  seeking?: string[];
  instruments?: string[];
  genres?: string[];
  price?: string;
  priceUnit?: string;
  condition?: string;
};

type Errors = Partial<Record<string, string[]>>;

/** Catégorie, sens (propose / recherche) et champs propres à chaque catégorie d'annonce. */
export function AdFields({
  values,
  defaultGenres,
  errors,
}: {
  values: AdFieldValues;
  defaultGenres: string[];
  errors: Errors;
}) {
  const id = useId();
  const [category, setCategory] = useState<AdCategory>(
    (AD_CATEGORIES.find((c) => c.id === values.category)?.id ??
      "musique") as AdCategory,
  );
  const [direction, setDirection] = useState(
    values.direction === "request" ? "request" : "offer",
  );
  const current = adCategory(category);
  const effectiveDirection = category === "musique" ? "request" : direction;
  const sale = category === "materiel" && effectiveDirection === "offer";
  const units = current.priceUnits as readonly string[];
  const { t, label, instrument } = useI18n();
  const options = useOptions();

  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          {t("ads.fields.category")}
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {AD_CATEGORIES.map((c) => (
            <label key={c.id} className="relative cursor-pointer">
              <input
                type="radio"
                name="category"
                value={c.id}
                checked={category === c.id}
                onChange={() => setCategory(c.id)}
                className="peer sr-only"
              />
              <span className="block rounded-lg border border-line px-3 py-2 text-sm text-muted transition peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                {label("category", c.id)}
              </span>
            </label>
          ))}
        </div>
        <FieldErrors id={`${id}-category`} errors={errors.category} />
      </fieldset>

      {category === "musique" ? (
        <input type="hidden" name="direction" value="request" />
      ) : (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            {t("ads.fields.direction")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {(["offer", "request"] as const).map((d) => (
              <label key={d} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="direction"
                  value={d}
                  checked={direction === d}
                  onChange={() => setDirection(d)}
                  className="peer sr-only"
                />
                <span className="inline-block rounded-full border border-line px-3 py-1 text-sm text-muted transition peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  {label(
                    d === "offer" ? "categoryOffer" : "categoryRequest",
                    current.id,
                  )}
                </span>
              </label>
            ))}
          </div>
          <FieldErrors id={`${id}-direction`} errors={errors.direction} />
        </fieldset>
      )}

      {category === "musique" ? (
        <ChipGroup
          legend={t("ads.fields.seeking")}
          name="seeking"
          options={LOOKING_FOR_OPTIONS.map((o) => ({
            id: o.id,
            label: instrument(o.id),
          }))}
          defaultValue={values.seeking}
          errors={errors.seeking}
        />
      ) : (
        <ChipGroup
          legend={
            category === "prestations" && effectiveDirection === "request"
              ? t("ads.fields.instrumentsSought")
              : t("ads.fields.instrumentsConcerned")
          }
          name="instruments"
          options={options("instrument", INSTRUMENTS)}
          defaultValue={values.instruments}
          errors={errors.instruments}
        />
      )}

      {category !== "materiel" && (
        <ChipGroup
          legend={t("ads.fields.genres")}
          name="genres"
          options={options("genre", GENRES)}
          defaultValue={values.genres ?? defaultGenres}
          errors={errors.genres}
          hint={t("ads.fields.genresHint")}
        />
      )}

      {category !== "musique" && (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <TextField
            label={
              sale
                ? t("ads.fields.salePrice")
                : category === "materiel"
                  ? t("ads.fields.budget")
                  : t("ads.fields.price")
            }
            name="price"
            inputMode="decimal"
            autoComplete="off"
            placeholder={
              sale
                ? t("ads.fields.priceExampleSale")
                : t("ads.fields.priceExample")
            }
            required={priceRequired(category, effectiveDirection)}
            defaultValue={values.price}
            errors={errors.price}
          />
          {units.length > 1 && (
            <div>
              <label
                htmlFor={`${id}-unit`}
                className="mb-1 block text-sm font-medium"
              >
                {t("ads.fields.unit")}
              </label>
              <select
                id={`${id}-unit`}
                name="priceUnit"
                defaultValue={
                  values.priceUnit && units.includes(values.priceUnit)
                    ? values.priceUnit
                    : units[0]
                }
                className="rounded-md border border-line bg-panel px-3 py-2 text-ink"
              >
                {units.map((u) => (
                  <option key={u} value={u}>
                    {u === "total"
                      ? t("ads.fields.unitTotal")
                      : label("priceUnit", u)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {sale && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            {t("ads.fields.condition")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {CONDITIONS.map((c) => (
              <label key={c.id} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="condition"
                  value={c.id}
                  defaultChecked={values.condition === c.id}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "inline-block rounded-full border border-line px-3 py-1 text-sm text-muted transition",
                    "peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent",
                  )}
                >
                  {label("condition", c.id)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}
