/**
 * Villes, cherchées dans deux listes intégrées au projet, sans appel à un service extérieur (la
 * recherche est instantanée et ne dépend pas de la disponibilité d'une API) :
 * - app/data/communes.tsv : les communes françaises (code INSEE), générées depuis le jeu « Communes
 *   et villes de France » de data.gouv.fr (Licence Ouverte 2.0) par scripts/generer-communes.mjs ;
 * - app/data/villes.tsv : les villes de 1 000 habitants ou plus du reste du monde (code « gn:<id> »),
 *   générées depuis GeoNames (CC BY 4.0, crédité dans les mentions légales) par
 *   scripts/generer-villes.mjs.
 * La position retenue est le centre de la ville : on ne stocke jamais l'adresse précise des membres.
 */
import { nearestPlace, type Position } from "@app/shared/geo";
import { INTL_LOCALE, type Locale } from "@app/shared/i18n";
import communesTsv from "~/data/communes.tsv?raw";
import villesTsv from "~/data/villes.tsv?raw";

const INSEE_PATTERN = /^[0-9][0-9AB][0-9]{3}$/;
const GEONAMES_PATTERN = /^gn:[1-9][0-9]{0,9}$/;
const LIMIT = 8;

export type CommuneSuggestion = { code: string; label: string };
export type Commune = {
  code: string;
  name: string;
  longitude: number;
  latitude: number;
};

type Entry = Commune & {
  /** Code pays ISO 3166 (FR pour toutes les communes françaises, DROM compris). */
  country: string;
  /** Département pour une commune française, région (État, province…) ailleurs. */
  area: string;
  population: number;
  postcodes: string[];
  /** Nom normalisé pour la recherche (voir normalize). */
  key: string;
  /** Autres noms normalisés (grandes villes : « londres », « becs », « 东京 »…). */
  alternates: string[];
};

/**
 * Minuscules, sans accents ni ponctuation, « st » et « ste » développés : « St-Étienne » → « saint
 * etienne ». Les lettres de toutes les écritures sont gardées (« 東京 », « القاهرة »). Même fonction
 * que dans scripts/generer-villes.mjs.
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .map((word) => (word === "st" ? "saint" : word === "ste" ? "sainte" : word))
    .join(" ");
}

function load(): { list: Entry[]; byCode: Map<string, Entry> } {
  const list: Entry[] = [];
  for (const line of communesTsv.split("\n").slice(1)) {
    if (!line) continue;
    const [code, name, department, population, latitude, longitude, postcodes] =
      line.split("\t");
    list.push({
      code,
      name,
      country: "FR",
      area: department,
      population: Number(population),
      latitude: Number(latitude),
      longitude: Number(longitude),
      postcodes: postcodes ? postcodes.split(" ") : [],
      key: normalize(name),
      alternates: [],
    });
  }
  for (const line of villesTsv.split("\n").slice(1)) {
    if (!line) continue;
    const [id, name, country, region, population, latitude, longitude, alts] =
      line.split("\t");
    list.push({
      code: `gn:${id}`,
      name,
      country,
      area: region,
      population: Number(population),
      latitude: Number(latitude),
      longitude: Number(longitude),
      postcodes: [],
      key: normalize(name),
      alternates: alts ? alts.split("|") : [],
    });
  }
  return { list, byCode: new Map(list.map((c) => [c.code, c])) };
}

const cities = load();

const countryNames = new Map<Locale, Intl.DisplayNames>();
function countryName(country: string, locale: Locale): string {
  let names = countryNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames([INTL_LOCALE[locale]], { type: "region" });
    countryNames.set(locale, names);
  }
  try {
    return names.of(country) ?? country;
  } catch {
    return country;
  }
}

/**
 * Libellé d'une suggestion : « Conflans-Sainte-Honorine (78) » en français, avec le pays dans les
 * autres langues ; « Springfield, Illinois, États-Unis » pour une ville étrangère.
 */
function toSuggestion(c: Entry, locale: Locale): CommuneSuggestion {
  if (c.country === "FR" && !c.code.startsWith("gn:")) {
    const label = `${c.name} (${c.area})`;
    return {
      code: c.code,
      label: locale === "fr" ? label : `${label}, ${countryName("FR", locale)}`,
    };
  }
  const parts = [c.name];
  if (c.area && c.area !== c.name) parts.push(c.area);
  parts.push(countryName(c.country, locale));
  return { code: c.code, label: parts.join(", ") };
}

/** Rang de pertinence d'un nom pour la recherche, ou null s'il ne correspond pas. */
function rankName(key: string, query: string): number | null {
  if (key.startsWith(query)) return 0;
  if (` ${key}`.includes(` ${query}`)) return 1;
  if (key.includes(query)) return 2;
  return null;
}

/**
 * Rang d'une ville : celui de son nom, ou d'un de ses autres noms. Un autre nom ne compte au
 * premier rang que s'il est écrit en entier (« londres » pour London) : sinon « san » ferait passer
 * une ville dont un ancien nom commence par « San » avant San Diego.
 */
function rank(city: Entry, query: string): number | null {
  let best = rankName(city.key, query);
  if (best === 0) return 0;
  for (const alt of city.alternates) {
    if (alt === query) return 0;
    const r = rankName(alt, query);
    if (r !== null && (best === null || r + 1 < best)) best = r + 1;
  }
  return best;
}

/** Les villes des pays préférés comptent comme si elles étaient 30 fois plus peuplées. */
const PREFERRED_WEIGHT = 30;

/** Écritures où un seul caractère peut déjà nommer une ville (« 京 »). */
export const isIdeographic = (text: string) =>
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
    text,
  );

/** Pays d'une langue quand le navigateur n'en précise pas (« ja » → Japon). */
const LOCALE_COUNTRY: Partial<Record<Locale, string>> = {
  fr: "FR",
  de: "DE",
  it: "IT",
  hu: "HU",
  ja: "JP",
};

/**
 * Pays mis en avant dans les résultats : ceux des langues du navigateur qui en précisent un
 * (« es-MX » → Mexique), sinon celui de la langue du site quand elle est propre à un pays.
 */
export function preferredCountries(
  acceptLanguage: string | null,
  locale: Locale,
): Set<string> {
  const set = new Set<string>();
  for (const part of (acceptLanguage ?? "").split(",")) {
    const region = /^[a-z]{2,3}-([A-Za-z]{2})\b/i.exec(part.trim())?.[1];
    if (region) set.add(region.toUpperCase());
  }
  const own = LOCALE_COUNTRY[locale];
  if (set.size === 0 && own) set.add(own);
  if (locale === "fr") set.add("FR");
  return set;
}

export async function searchCommunes(
  query: string,
  locale: Locale = "fr",
  preferred: Set<string> = new Set(["FR"]),
): Promise<CommuneSuggestion[]> {
  const q = query.trim();
  if (!q || q.length > 60) return [];

  // Code postal français, complet ou début (ex. « 78700 », « 787 ») : les communes les plus peuplées d'abord.
  if (/^\d{2,5}$/.test(q)) {
    return cities.list
      .filter((c) => c.postcodes.some((p) => p.startsWith(q)))
      .sort(
        (a, b) =>
          Number(b.postcodes.includes(q)) - Number(a.postcodes.includes(q)) ||
          b.population - a.population,
      )
      .slice(0, LIMIT)
      .map((c) => toSuggestion(c, locale));
  }

  const normalized = normalize(q);
  // Une lettre chinoise ou japonaise suffit souvent à nommer une ville (« 京 ») : deux caractères
  // ne sont exigés que pour les écritures alphabétiques.
  if (!normalized || (normalized.length < 2 && !isIdeographic(normalized)))
    return [];
  // À rang égal, la ville la plus peuplée passe devant (« aix » donne Aix-en-Provence avant le
  // village d'Aix), en avantageant les pays préférés (« paris » donne Paris, Texas avant Paris,
  // Tennessee pour un navigateur américain, mais toujours après Paris).
  const matches: { city: Entry; rank: number; weight: number }[] = [];
  for (const city of cities.list) {
    const r = rank(city, normalized);
    if (r !== null)
      matches.push({
        city,
        rank: r,
        weight:
          city.population *
          (preferred.has(city.country) ? PREFERRED_WEIGHT : 1),
      });
  }
  return matches
    .sort((a, b) => a.rank - b.rank || b.weight - a.weight)
    .slice(0, LIMIT)
    .map((m) => toSuggestion(m.city, locale));
}

/** Relit la ville côté serveur : on ne fait jamais confiance aux coordonnées envoyées par le navigateur. */
export async function getCommune(code: string): Promise<Commune | null> {
  if (!INSEE_PATTERN.test(code) && !GEONAMES_PATTERN.test(code)) return null;
  const c = cities.byCode.get(code);
  return c
    ? {
        code: c.code,
        name: c.name,
        longitude: c.longitude,
        latitude: c.latitude,
      }
    : null;
}

/** Libellé d'une ville dans la langue du membre, ou null si le code est inconnu. */
export function cityLabel(code: string, locale: Locale): string | null {
  const c = cities.byCode.get(code);
  return c ? toSuggestion(c, locale).label : null;
}

/** Ville la plus proche d'une position (géolocalisation), ou null s'il n'y en a pas à proximité. */
export function nearestCity(
  position: Position,
  locale: Locale,
): CommuneSuggestion | null {
  const c = nearestPlace(cities.list, position);
  return c ? toSuggestion(c, locale) : null;
}

/** Format accepté par PostGIS pour la colonne `location`. */
export function toPoint(commune: Commune): string {
  return `SRID=4326;POINT(${commune.longitude} ${commune.latitude})`;
}
