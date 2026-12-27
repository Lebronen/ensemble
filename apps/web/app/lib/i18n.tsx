import { PASSWORD_MIN_LENGTH } from "@app/shared";
import {
  type Catalog,
  createTranslator,
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  decodeMessage,
  INTL_LOCALE,
  interpolate,
  type Locale,
  localeDir,
  type Params,
} from "@app/shared/i18n";
import { createContext, Fragment, type ReactNode, useContext } from "react";
import type { MessageKey } from "~/i18n";

export type OptionList =
  | "instrument"
  | "genre"
  | "level"
  | "goal"
  | "repertoire"
  | "availability"
  | "reason"
  | "category"
  | "categoryOffer"
  | "categoryRequest"
  | "priceUnit"
  | "condition";

export type I18nData = { locale: Locale; timeZone: string; catalog: Catalog };

/** Outils de traduction et de mise en forme pour une langue et un fuseau horaire. */
export function makeI18n({ locale, timeZone, catalog }: I18nData) {
  const { t: translate, has } = createTranslator(locale, [catalog]);
  const intl = INTL_LOCALE[locale];

  /** Texte d'une clé connue. */
  const t = (key: MessageKey, params?: Params) => translate(key, params);
  /** Texte d'une clé calculée (libellé d'une liste, erreur renvoyée par le serveur…). */
  const tx = (key: string, params?: Params) => translate(key, params);
  /** Libellé d'une valeur d'une liste : `label("instrument", "piano")`, `label("reason", "arnaque")`. */
  const label = (list: OptionList, id: string) =>
    has(`options.${list}.${id}`) ? translate(`options.${list}.${id}`) : id;
  /** Libellé d'un style, niveau, objectif, répertoire ou disponibilité (identifiants distincts). */
  const option = (id: string) => {
    for (const list of [
      "genre",
      "level",
      "goal",
      "repertoire",
      "availability",
    ] as const)
      if (has(`options.${list}.${id}`))
        return translate(`options.${list}.${id}`);
    return id;
  };
  /** Instrument, ou « Un groupe » pour la recherche d'un groupe. */
  const instrument = (id: string) => label("instrument", id);

  /**
   * Texte avec des balises : « Lisez les <terms>conditions</terms> » rend la partie balisée avec la
   * fonction `terms`. Les balises ne s'imbriquent pas.
   */
  const rich = (
    key: MessageKey,
    tags: Record<string, (chunk: string) => ReactNode>,
    params?: Params,
  ): ReactNode => {
    // Les paramètres saisis par les membres (titre d'annonce, nom de groupe) sont insérés après
    // l'analyse des balises : un « </ad> » reste du texte. Seul `count` sert avant, pour le pluriel.
    const text = translate(
      key,
      params && "count" in params ? { count: params.count ?? 0 } : undefined,
    );
    const fill = (chunk: string) => interpolate(chunk, params);
    const parts: ReactNode[] = [];
    const re = /<(\w+)>(.*?)<\/\1>/gs;
    let last = 0;
    let i = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      if (m.index > last) parts.push(fill(text.slice(last, m.index)));
      const render = tags[m[1] ?? ""];
      const chunk = fill(m[2] ?? "");
      parts.push(
        <Fragment key={i++}>{render ? render(chunk) : chunk}</Fragment>,
      );
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(fill(text.slice(last)));
    return <>{parts}</>;
  };

  const date = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intl, { timeZone, ...options });
  const time = date({ hour: "2-digit", minute: "2-digit" });
  const dayMonth = date({ day: "numeric", month: "short" });
  const full = date({ dateStyle: "long" });
  const fullTime = date({ dateStyle: "long", timeStyle: "short" });
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone });
  const number = new Intl.NumberFormat(intl);

  const fmt = {
    /** « 14:32 ». */
    time: (iso: string) => time.format(new Date(iso)),
    /** « 3 décembre 2026 ». */
    day: (iso: string) => full.format(new Date(iso)),
    /** « 3 décembre 2026 à 14:32 ». */
    dateTime: (iso: string) => fullTime.format(new Date(iso)),
    /** L'heure si c'est aujourd'hui, sinon le jour et le mois. */
    shortDate: (iso: string, now = new Date()) => {
      const d = new Date(iso);
      return dayKey.format(d) === dayKey.format(now)
        ? time.format(d)
        : dayMonth.format(d);
    },
    sameDay: (a: string, b: string) =>
      dayKey.format(new Date(a)) === dayKey.format(new Date(b)),
    /** Date au format AAAA-MM-JJ dans le fuseau de la personne (pour les champs de date). */
    dayKey: (iso: string) => dayKey.format(new Date(iso)),
    number: (n: number) => number.format(n),
    /** Taille de fichier : « 10 Mo », « 10 MB », « 300 ko »… */
    bytes: (n: number) =>
      new Intl.NumberFormat(intl, {
        style: "unit",
        unit: n >= 1024 * 1024 ? "megabyte" : "kilobyte",
        maximumFractionDigits: 0,
      }).format(n >= 1024 * 1024 ? n / 1024 / 1024 : Math.max(1, n / 1024)),
    /** Prix en euros, par exemple « 120 € » ou « 25,50 € / heure ». */
    price: (cents: number, unit?: string | null) => {
      const amount = new Intl.NumberFormat(intl, {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
      }).format(cents / 100);
      return unit && has(`options.priceUnit.${unit}`)
        ? translate("common.pricePerUnit", {
            price: amount,
            unit: translate(`options.priceUnit.${unit}`),
          })
        : amount;
    },
    /** « À 12 km » ou « À moins d'1 km ». */
    distance: (km: number) =>
      km < 1
        ? translate("common.distanceUnder1")
        : translate("common.distanceKm", { km: number.format(Math.round(km)) }),
    /** « 12 km » (« < 1 km » en dessous d'un kilomètre). */
    km: (n: number) =>
      n < 1
        ? `< ${new Intl.NumberFormat(intl, { style: "unit", unit: "kilometer" }).format(1)}`
        : new Intl.NumberFormat(intl, {
            style: "unit",
            unit: "kilometer",
            maximumFractionDigits: 0,
          }).format(Math.round(n)),
    list: (items: string[]) =>
      new Intl.ListFormat(intl, { style: "long", type: "conjunction" }).format(
        items,
      ),
  };

  /** Traduit si c'est une clé connue, sinon rend le texte tel quel. */
  const listOf = (items: string[]) =>
    new Intl.ListFormat(intl, { style: "long", type: "conjunction" }).format(
      items,
    );
  const msg = (keyOrText: string, params?: Params) => {
    const { key, params: own } = decodeMessage(keyOrText);
    if (!has(key)) return keyOrText;
    const all: Params = { ...own, ...params };
    // Listes d'identifiants (raisons du classement) : mises en forme dans la langue.
    const inline = (text: string) =>
      locale === "de" ? text : text.toLocaleLowerCase(intl);
    const ids = (v: string | number) => String(v).split(",").filter(Boolean);
    if (all.instruments !== undefined)
      all.instruments = listOf(
        ids(all.instruments).map((id) => inline(instrument(id))),
      );
    if (all.genres !== undefined)
      all.genres = listOf(ids(all.genres).map((id) => inline(option(id))));
    // Formats de fichiers acceptés : liste avec le « ou » de la langue.
    if (all.formats !== undefined)
      all.formats = new Intl.ListFormat(intl, { type: "disjunction" }).format(
        ids(all.formats),
      );
    if (all.level !== undefined) all.level = inline(option(String(all.level)));
    if (all.km !== undefined) all.distance = fmt.distance(Number(all.km));
    // Règles du mot de passe manquantes : identifiants à remplacer par leur libellé.
    if (key === "errors.passwordMissing" && typeof all.rules === "string")
      all.rules = String(all.rules)
        .split(",")
        .map((id) =>
          translate(`errors.passwordRule.${id}`, {
            min: PASSWORD_MIN_LENGTH,
          }).toLowerCase(),
        )
        .join(", ");
    return translate(key, all);
  };

  return {
    locale,
    dir: localeDir(locale),
    timeZone,
    t,
    tx,
    msg,
    label,
    option,
    instrument,
    rich,
    fmt,
    intl,
  };
}

export type I18n = ReturnType<typeof makeI18n>;

const I18nContext = createContext<I18n>(
  makeI18n({
    locale: DEFAULT_LOCALE,
    timeZone: DEFAULT_TIME_ZONE,
    catalog: {},
  }),
);

export function I18nProvider({
  value,
  children,
}: {
  value: I18n;
  children: ReactNode;
}) {
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Traduction et mise en forme dans la langue de la personne. */
export const useI18n = () => useContext(I18nContext);

/**
 * Pour les fonctions `meta` : la langue vient des données de la racine, déjà chargées.
 * Usage : `export const meta = ({ matches }) => [{ title: metaI18n(matches).t("…") }]`.
 */
export function metaI18n(matches: readonly unknown[]) {
  const root = matches.find(
    (m) => (m as { id?: string } | undefined)?.id === "root",
  ) as { data?: Partial<I18nData> } | undefined;
  const d = root?.data;
  return makeI18n({
    locale: d?.locale ?? DEFAULT_LOCALE,
    timeZone: d?.timeZone ?? DEFAULT_TIME_ZONE,
    catalog: d?.catalog ?? {},
  });
}
