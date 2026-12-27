import {
  AVAILABILITY,
  GENRES,
  GOALS,
  INSTRUMENTS,
  type InstrumentLevels,
  LEVELS,
  REPERTOIRE,
} from "@app/shared";
import { useId, useState } from "react";
import { ChipGroup, FieldErrors } from "~/components/form";
import { type OptionList, useI18n } from "~/lib/i18n";

export type MusicalValues = {
  genres?: string[];
  goals?: string[];
  repertoire?: string[];
  availability?: string[];
};

type Errors = Partial<Record<string, string[]>>;

/**
 * Instruments joués et niveau sur chacun : choisir un instrument fait apparaître la ligne de son niveau.
 * Remplace la simple liste d'instruments à l'inscription et dans « Mon profil ».
 */
export function InstrumentsField({
  instruments = [],
  levels = {},
  errors,
}: {
  instruments?: string[];
  levels?: InstrumentLevels | null;
  errors: Errors;
}) {
  const id = useId();
  const { t, label: optionLabel } = useI18n();
  const [selected, setSelected] = useState<string[]>(instruments);
  const toggle = (instrument: string, checked: boolean) =>
    setSelected((current) =>
      checked
        ? INSTRUMENTS.map((i) => i.id).filter(
            (i) => i === instrument || current.includes(i),
          )
        : current.filter((i) => i !== instrument),
    );
  const allErrors = [
    ...(errors.instruments ?? []),
    ...(errors.instrumentLevels ?? []),
  ];

  return (
    <fieldset aria-describedby={allErrors.length ? `${id}-errors` : undefined}>
      <legend className="mb-1 text-sm font-medium">
        {t("profile.musical.instrumentsLegend")}
      </legend>
      <p className="mb-2 text-sm text-muted">
        {t("profile.musical.instrumentsHint")}
      </p>
      <div className="flex flex-wrap gap-2">
        {INSTRUMENTS.map((option) => (
          <label key={option.id} className="relative cursor-pointer">
            <input
              type="checkbox"
              name="instruments"
              value={option.id}
              checked={selected.includes(option.id)}
              onChange={(e) => toggle(option.id, e.currentTarget.checked)}
              className="peer sr-only"
            />
            <span className="inline-block rounded-full border border-line px-3 py-1 text-sm text-muted transition peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
              {optionLabel("instrument", option.id)}
            </span>
          </label>
        ))}
      </div>

      {selected.length > 0 && (
        <ul className="mt-4 space-y-3">
          {selected.map((instrument) => {
            const label = optionLabel("instrument", instrument);
            return (
              <li
                key={instrument}
                className="flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <span
                  className="w-32 shrink-0 text-sm font-medium"
                  id={`${id}-${instrument}`}
                >
                  {label}
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby={`${id}-${instrument}`}
                  className="flex flex-wrap gap-1.5"
                >
                  {LEVELS.map((level) => (
                    <label key={level.id} className="relative cursor-pointer">
                      <input
                        type="radio"
                        name={`level_${instrument}`}
                        value={level.id}
                        defaultChecked={levels?.[instrument] === level.id}
                        className="peer sr-only"
                      />
                      <span className="inline-block rounded-md border border-line px-2.5 py-1 text-xs text-muted transition peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                        {optionLabel("level", level.id)}
                      </span>
                    </label>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <FieldErrors id={`${id}-errors`} errors={allErrors} />
    </fieldset>
  );
}

/** Liste partagée avec ses libellés dans la langue de la personne (pour ChipGroup). */
export function useOptions() {
  const { label } = useI18n();
  return (list: OptionList, options: ReadonlyArray<{ id: string }>) =>
    options.map((o) => ({ id: o.id, label: label(list, o.id) }));
}

/** Champs du profil musical, communs à l'inscription et à « Mon profil ». */
export function MusicalFields({
  values,
  errors,
}: {
  values: MusicalValues;
  errors: Errors;
}) {
  const { t } = useI18n();
  const options = useOptions();
  return (
    <>
      <ChipGroup
        legend={t("profile.musical.genres")}
        name="genres"
        options={options("genre", GENRES)}
        defaultValue={values.genres}
        errors={errors.genres}
        hint={t("profile.musical.genresHint")}
      />
      <ChipGroup
        legend={t("profile.musical.goals")}
        name="goals"
        options={options("goal", GOALS)}
        defaultValue={values.goals}
        errors={errors.goals}
      />
      <ChipGroup
        legend={t("profile.musical.repertoire")}
        name="repertoire"
        options={options("repertoire", REPERTOIRE)}
        defaultValue={values.repertoire}
        errors={errors.repertoire}
      />
      <ChipGroup
        legend={t("profile.musical.availability")}
        name="availability"
        options={options("availability", AVAILABILITY)}
        defaultValue={values.availability}
        errors={errors.availability}
      />
    </>
  );
}

/** Lecture des instruments, de leurs niveaux et du profil musical dans un formulaire envoyé. */
export function readMusicalFields(formData: FormData) {
  const all = (name: string) =>
    formData.getAll(name).filter((v): v is string => typeof v === "string");
  const instruments = all("instruments");
  const instrumentLevels: Record<string, string> = {};
  for (const instrument of instruments) {
    const level = formData.get(`level_${instrument}`);
    if (typeof level === "string" && level)
      instrumentLevels[instrument] = level;
  }
  return {
    instruments,
    instrumentLevels,
    genres: all("genres"),
    goals: all("goals"),
    repertoire: all("repertoire"),
    availability: all("availability"),
  };
}
