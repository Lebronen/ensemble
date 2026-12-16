import { searchCommunes } from "~/lib/geo.server";
import { clientIp, MINUTE, withinLimits } from "~/lib/rate-limit.server";
import type { Route } from "./+types/api-communes";

/** Autocomplétion des communes, utilisée par le champ « Ville ». */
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
  return Response.json(await searchCommunes(query), {
    headers: { "Cache-Control": "private, max-age=3600" },
  });
}
