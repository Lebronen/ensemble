import type { Locale } from "@app/shared/i18n";
import { getLocale } from "./i18n.server";

/**
 * Textes légaux, un fichier par page et par langue dans app/legal/ : <page>.<langue>.md. Le français
 * est la version de référence (seule à faire foi) ; les autres langues en sont des traductions, à
 * mettre à jour en même temps. Format : « # Titre », « ## Section », paragraphes, listes « - » (et
 * « - » imbriqués de deux espaces), **gras**, [lien](/chemin) et repères {publisherName}… remplacés par
 * les valeurs de lib/legal-info.ts.
 */
const TEXTS = import.meta.glob<string>("../legal/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export type LegalDoc = "mentions-legales" | "conditions" | "confidentialite";

/** Date de dernière mise à jour des textes (midi UTC, pour tomber le bon jour partout). */
export const LEGAL_UPDATED = "2026-12-27T12:00:00Z";

/** Texte d'une page légale dans la langue de la personne, ou en français avec `?langue=fr`. */
export function loadLegalText(request: Request, doc: LegalDoc) {
  const url = new URL(request.url);
  const wanted: Locale =
    url.searchParams.get("langue") === "fr" ? "fr" : getLocale(request);
  const translated = TEXTS[`../legal/${doc}.${wanted}.md`];
  const locale: Locale = translated ? wanted : "fr";
  const source = translated ?? TEXTS[`../legal/${doc}.fr.md`] ?? "";
  const title = /^# (.+)$/m.exec(source)?.[1]?.trim() ?? "";
  return { source, title, locale, updated: LEGAL_UPDATED };
}
