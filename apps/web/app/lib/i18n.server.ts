import {
  DEFAULT_TIME_ZONE,
  isLocale,
  isTimeZone,
  LOCALE_COOKIE,
  type Locale,
  negotiateLocale,
  TIME_ZONE_COOKIE,
} from "@app/shared/i18n";
import { catalogFor } from "~/i18n";

export { catalogFor };

import { makeI18n } from "./i18n";

function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get("Cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) {
      try {
        return decodeURIComponent(v.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Langue de la requête : choix enregistré dans le cookie, sinon celle du navigateur. */
export function getLocale(request: Request): Locale {
  const chosen = readCookie(request, LOCALE_COOKIE);
  return isLocale(chosen)
    ? chosen
    : negotiateLocale(request.headers.get("Accept-Language"));
}

export function getTimeZone(request: Request): string {
  const tz = readCookie(request, TIME_ZONE_COOKIE);
  return isTimeZone(tz) ? tz : DEFAULT_TIME_ZONE;
}

/** Outils de traduction pour une langue donnée (e-mails, tâches de fond). */
export function i18nFor(locale: Locale, timeZone = DEFAULT_TIME_ZONE) {
  return makeI18n({ locale, timeZone, catalog: catalogFor(locale) });
}

/** Outils de traduction dans la langue de la personne qui fait la requête (loaders, actions). */
export function getI18n(request: Request) {
  return i18nFor(getLocale(request), getTimeZone(request));
}

/** En-tête Set-Cookie qui mémorise la langue pendant un an. */
export function localeCookie(locale: Locale): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}
