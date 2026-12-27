/**
 * Langues de l'interface. Le français est la langue source : toute clé y existe ; les autres langues
 * retombent sur l'anglais puis sur le français pour une clé manquante.
 */
export const LOCALES = [
  { id: "fr", name: "Français", dir: "ltr" },
  { id: "en", name: "English", dir: "ltr" },
  { id: "es", name: "Español", dir: "ltr" },
  { id: "de", name: "Deutsch", dir: "ltr" },
  { id: "it", name: "Italiano", dir: "ltr" },
  { id: "pt", name: "Português", dir: "ltr" },
  { id: "hu", name: "Magyar", dir: "ltr" },
  { id: "ja", name: "日本語", dir: "ltr" },
  { id: "zh", name: "中文", dir: "ltr" },
  { id: "ar", name: "العربية", dir: "rtl" },
] as const;

export type Locale = (typeof LOCALES)[number]["id"];
export const LOCALE_IDS = LOCALES.map((l) => l.id) as [Locale, ...Locale[]];
export const DEFAULT_LOCALE: Locale = "fr";
/** Cookie qui garde la langue choisie (et celle détectée au premier passage). */
export const LOCALE_COOKIE = "lang";
/** Cookie posé par le navigateur avec son fuseau horaire, pour afficher les heures locales. */
export const TIME_ZONE_COOKIE = "tz";
export const DEFAULT_TIME_ZONE = "Europe/Paris";

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && (LOCALE_IDS as string[]).includes(value);

export const localeDir = (locale: Locale): "ltr" | "rtl" =>
  LOCALES.find((l) => l.id === locale)?.dir ?? "ltr";

/** Étiquette BCP 47 complète pour Intl (dates, nombres, prix). */
export const INTL_LOCALE: Record<Locale, string> = {
  fr: "fr-FR",
  en: "en-GB",
  es: "es-ES",
  de: "de-DE",
  it: "it-IT",
  pt: "pt-PT",
  hu: "hu-HU",
  ja: "ja-JP",
  zh: "zh-CN",
  ar: "ar",
};

/**
 * Langue préférée d'après l'en-tête Accept-Language (« pt-BR,pt;q=0.9,en;q=0.8 ») : la première
 * langue proposée, par ordre de préférence, dont la partie principale est prise en charge.
 */
export function negotiateLocale(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const wanted = header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const quality = q ? Number(q.slice(2)) : 1;
      return {
        lang: (tag ?? "").toLowerCase().split("-")[0] ?? "",
        quality: Number.isFinite(quality) ? quality : 0,
        index,
      };
    })
    .filter((w) => w.lang && w.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);
  return wanted.map((w) => w.lang).find(isLocale) ?? DEFAULT_LOCALE;
}

/** Vérifie qu'un nom de fuseau horaire est connu (« Europe/Paris », « America/Sao_Paulo »…). */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Texte traduisible : une chaîne, ou des variantes selon le nombre (règles Intl.PluralRules). */
export type Plural = {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
};
export type MessageValue = string | Plural;
export type Catalog = { [key: string]: MessageValue | Catalog };
export type Params = Record<string, string | number>;

const isPlural = (v: unknown): v is Plural =>
  typeof v === "object" &&
  v !== null &&
  "other" in v &&
  typeof (v as Plural).other === "string";

/** Remplace {nom} par la valeur correspondante ; {nom} reste tel quel si la valeur manque. */
export function interpolate(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (all, name: string) =>
    name in params ? String(params[name]) : all,
  );
}

function lookup(catalog: Catalog, key: string): MessageValue | undefined {
  let node: MessageValue | Catalog | undefined = catalog;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null || isPlural(node))
      return undefined;
    node = (node as Catalog)[part];
  }
  return typeof node === "string" || isPlural(node) ? node : undefined;
}

/**
 * Fonction de traduction pour une langue. `catalogs` va de la langue voulue aux langues de repli.
 * Un nombre `count` dans les paramètres choisit la variante (one, few, other…). Une clé inconnue
 * est rendue telle quelle, ce qui la rend visible pendant le développement.
 */
export function createTranslator(locale: Locale, catalogs: Catalog[]) {
  const plural = new Intl.PluralRules(INTL_LOCALE[locale]);
  const t = (key: string, params?: Params): string => {
    for (const catalog of catalogs) {
      const value = lookup(catalog, key);
      if (value === undefined) continue;
      if (typeof value === "string") return interpolate(value, params);
      const count = Number(params?.count ?? 0);
      const form = value[plural.select(count)] ?? value.other;
      return interpolate(form, params);
    }
    return key;
  };
  const has = (key: string) =>
    catalogs.some((c) => lookup(c, key) !== undefined);
  return { t, has };
}

/** Assemble plusieurs catalogues en un seul (le dernier l'emporte en cas de clé commune). */
export function mergeCatalogs(...catalogs: (Catalog | undefined)[]): Catalog {
  const out: Catalog = {};
  for (const catalog of catalogs) {
    if (!catalog) continue;
    for (const [k, v] of Object.entries(catalog)) {
      const prev = out[k];
      out[k] =
        typeof v === "object" &&
        !isPlural(v) &&
        typeof prev === "object" &&
        !isPlural(prev)
          ? mergeCatalogs(prev as Catalog, v as Catalog)
          : v;
    }
  }
  return out;
}

/**
 * Message d'erreur transportable (schémas Zod, réponses du serveur) : une clé de traduction et ses
 * paramètres, traduits à l'affichage. `messageKey("errors.maxChars", { max: 500 })`.
 */
export function messageKey(key: string, params?: Params): string {
  return params ? `${key}|${JSON.stringify(params)}` : key;
}

export function decodeMessage(text: string): { key: string; params?: Params } {
  const bar = text.indexOf("|");
  if (bar < 0) return { key: text };
  try {
    return {
      key: text.slice(0, bar),
      params: JSON.parse(text.slice(bar + 1)) as Params,
    };
  } catch {
    return { key: text };
  }
}
