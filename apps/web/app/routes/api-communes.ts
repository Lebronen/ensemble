import { preferredCountries, searchCommunes } from "~/lib/geo.server";
import { getLocale } from "~/lib/i18n.server";
import { clientIp, MINUTE, withinLimits } from "~/lib/rate-limit.server";
import type { Route } from "./+types/api-communes";

/** Autocomplétion des villes (France et reste du monde), utilisée par le champ « Ville ». */
export async function loader({ request }: Route.LoaderArgs) {
  const ip = clientIp(request);
  if (
    !withinLimits([
      [ip && `communes:${ip}`, 120, MINUTE],
      ["communes:all", 3000, MINUTE],
    ])
  ) {
    return Response.json([], { status: 429 });
  }
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const locale = getLocale(request);
  const preferred = preferredCountries(
    request.headers.get("Accept-Language"),
    locale,
  );
  return Response.json(await searchCommunes(query, locale, preferred), {
    // Les libellés dépendent de la langue : le cache doit en tenir compte.
    headers: {
      "Cache-Control": "private, max-age=3600",
      Vary: "Accept-Language, Cookie",
    },
  });
}
