import {
  type Catalog,
  LOCALE_IDS,
  type Locale,
  mergeCatalogs,
} from "@app/shared/i18n";
import ads from "./ads";
import auth from "./auth";
import bands from "./bands";
import common from "./common";
import db from "./db";
import emails from "./emails";
import errors from "./errors";
import home from "./home";
import media from "./media";
import messages from "./messages";
import moderation from "./moderation";
import options from "./options";
import profile from "./profile";
import reasons from "./reasons";

/**
 * Toutes les parties du site, chacune dans son fichier : `t("common.save")` lit la clé `save` de
 * i18n/common.ts. Ajouter un fichier ici pour une nouvelle partie.
 */
const namespaces = {
  moderation,
  emails,
  home,
  messages,
  bands,
  reasons,
  ads,
  db,
  media,
  profile,
  auth,
  common,
  errors,
  options,
};

type Namespaces = typeof namespaces;
export type Messages = { [N in keyof Namespaces]: Namespaces[N]["fr"] };

type Leaves<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : T[K] extends { other: string }
      ? `${Prefix}${K}`
      : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

/** Toutes les clés de traduction existantes, vérifiées à la compilation. */
export type MessageKey = Leaves<Messages>;

function catalogOf(locale: Locale): Catalog {
  const out: Catalog = {};
  for (const [name, messages] of Object.entries(namespaces)) {
    const value = (messages as Record<string, unknown>)[locale];
    if (value) out[name] = value as Catalog;
  }
  return out;
}

const cache = new Map<Locale, Catalog>();

/**
 * Catalogue complet d'une langue, déjà complété par l'anglais puis le français pour les clés qui
 * n'y sont pas encore traduites. C'est lui que la page reçoit.
 */
export function catalogFor(locale: Locale): Catalog {
  let catalog = cache.get(locale);
  if (!catalog) {
    catalog = mergeCatalogs(
      catalogOf("fr"),
      catalogOf("en"),
      catalogOf(locale),
    );
    cache.set(locale, catalog);
  }
  return catalog;
}

export const ALL_LOCALES = LOCALE_IDS;
