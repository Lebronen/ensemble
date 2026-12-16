import {
  AD_CATEGORIES,
  type AdCategory,
  adCategory,
  CONDITIONS,
  GENRES,
  INSTRUMENTS,
  LOOKING_FOR_OPTIONS,
  PRICE_UNITS,
  priceRequired,
} from "@app/shared";
import { useId, useState } from "react";
import { ChipGroup, FieldErrors, TextField } from "~/components/form";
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

  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Catégorie</legend>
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
                {c.label}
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
          <legend className="mb-2 text-sm font-medium">Vous…</legend>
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
                  {d === "offer" ? current.offer : current.request}
                </span>
              </label>
            ))}
          </div>
          <FieldErrors id={`${id}-direction`} errors={errors.direction} />
        </fieldset>
      )}

      {category === "musique" ? (
        <ChipGroup
          legend="Vous recherchez"
          name="seeking"
          options={LOOKING_FOR_OPTIONS}
          defaultValue={values.seeking}
          errors={errors.seeking}
        />
      ) : (
        <ChipGroup
          legend={
            category === "prestations" && effectiveDirection === "request"
              ? "Instruments recherchés (facultatif)"
              : "Instruments concernés (facultatif)"
          }
          name="instruments"
          options={INSTRUMENTS}
          defaultValue={values.instruments}
          errors={errors.instruments}
        />
      )}

      {category !== "materiel" && (
        <ChipGroup
          legend="Styles"
          name="genres"
          options={GENRES}
          defaultValue={values.genres ?? defaultGenres}
          errors={errors.genres}
          hint="Facultatif, 8 maximum."
        />
      )}

      {category !== "musique" && (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <TextField
            label={
              sale
                ? "Prix de vente (€)"
                : category === "materiel"
                  ? "Budget (€, facultatif)"
                  : "Prix (€, facultatif)"
            }
            name="price"
            inputMode="decimal"
            autoComplete="off"
            placeholder={sale ? "Ex. : 350" : "Ex. : 30"}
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
                Unité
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
                    {PRICE_UNITS.find((p) => p.id === u)?.label || "au total"}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {sale && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">État</legend>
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
                  {c.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}
