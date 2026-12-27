import { localeDir, TIME_ZONE_COOKIE } from "@app/shared/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  data,
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  type ShouldRevalidateFunctionArgs,
  useRouteError,
  useRouteLoaderData,
} from "react-router";
import { I18nProvider, makeI18n, useI18n } from "~/lib/i18n";
import { catalogFor, getLocale, getTimeZone } from "~/lib/i18n.server";
import type { Route } from "./+types/root";
import "./app.css";

/** Langue, fuseau horaire et textes de toute l'interface, chargés une fois pour la session. */
export async function loader({ request }: Route.LoaderArgs) {
  const locale = getLocale(request);
  return data({
    locale,
    timeZone: getTimeZone(request),
    catalog: catalogFor(locale),
  });
}

/** Actions après lesquelles la langue peut changer (choix de la langue, connexion). */
const LOCALE_ACTIONS = ["/api/langue", "/connexion", "/inscription"];

/**
 * Les textes ne sont rechargés que si la langue a pu changer : naviguer d'une page à l'autre ne
 * renvoie pas tout le catalogue.
 */
export function shouldRevalidate({ formAction }: ShouldRevalidateFunctionArgs) {
  if (!formAction) return false;
  const path = new URL(formAction, "http://x").pathname;
  return LOCALE_ACTIONS.includes(path);
}

export function Layout({ children }: { children: React.ReactNode }) {
  const root = useRouteLoaderData<typeof loader>("root");
  const locale = root?.locale ?? "fr";
  return (
    <html lang={locale} dir={localeDir(locale)}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Icône vide en attendant un logo : évite que le navigateur demande /favicon.ico. */}
        <link rel="icon" href="data:," />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** Retient le fuseau horaire du navigateur pour afficher les heures locales dès la page suivante. */
function useTimeZoneCookie(current: string) {
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && tz !== current)
      // biome-ignore lint/suspicious/noDocumentCookie: cookie non sensible, lu par le serveur.
      document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(tz)}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, [current]);
}

export default function App({ loaderData }: Route.ComponentProps) {
  const [queryClient] = useState(() => new QueryClient());
  const i18n = useMemo(() => makeI18n(loaderData), [loaderData]);
  useTimeZoneCookie(loaderData.timeZone);
  return (
    <I18nProvider value={i18n}>
      <QueryClientProvider client={queryClient}>
        <Outlet />
      </QueryClientProvider>
    </I18nProvider>
  );
}

const FALLBACK = {
  "common.errors.notFound": "Page introuvable",
  "common.errors.generic": "Une erreur est survenue",
  "common.errors.backHome": "Retour à l'accueil",
} as const;

function ErrorContent() {
  const error = useRouteError();
  const { t: translate } = useI18n();
  // Si les textes n'ont pas pu être chargés (erreur dans la racine même), on garde le français.
  const t = (
    key:
      | "common.errors.notFound"
      | "common.errors.generic"
      | "common.errors.backHome",
  ) => {
    const text = translate(key);
    return text !== key ? text : FALLBACK[key];
  };
  const message =
    isRouteErrorResponse(error) && error.status === 404
      ? t("common.errors.notFound")
      : t("common.errors.generic");
  // En développement uniquement, on affiche le détail (ex. variable d'environnement manquante).
  const detail =
    import.meta.env.DEV && error instanceof Error ? error.message : null;
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">{message}</h1>
      {detail && (
        <pre className="mt-4 whitespace-pre-wrap text-sm text-muted">
          {detail}
        </pre>
      )}
      <Link to="/" className="mt-4 inline-block text-accent hover:underline">
        {t("common.errors.backHome")}
      </Link>
    </div>
  );
}

export function ErrorBoundary() {
  const root = useRouteLoaderData<typeof loader>("root");
  const i18n = useMemo(
    () =>
      makeI18n(root ?? { locale: "fr", timeZone: "Europe/Paris", catalog: {} }),
    [root],
  );
  return (
    <I18nProvider value={i18n}>
      <ErrorContent />
    </I18nProvider>
  );
}
