import type { Locale, Plural } from "@app/shared/i18n";

/** Même forme que le texte français, avec des chaînes quelconques (et toutes les formes du pluriel). */
export type Shape<T> = T extends string
  ? string
  : T extends { other: string }
    ? Plural
    : { [K in keyof T]: Shape<T[K]> };

type DeepPartial<T> = T extends string | Plural
  ? T
  : { [K in keyof T]?: DeepPartial<T[K]> };

type OtherLocale = Exclude<Locale, "fr" | "en">;

/**
 * Textes d'une partie du site dans toutes les langues. Le français est la référence ; l'anglais est
 * exigé complet (c'est la langue de repli) ; les autres langues retombent sur l'anglais clé par clé.
 */
export function defineMessages<const T>(
  messages: { fr: T; en: Shape<T> } & {
    [L in OtherLocale]?: DeepPartial<Shape<T>>;
  },
) {
  return messages;
}
