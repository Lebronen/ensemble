import { positionSchema } from "@app/shared/geo";
import { data } from "react-router";
import { nearestCity } from "~/lib/geo.server";
import { getLocale } from "~/lib/i18n.server";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-ville-proche";

/**
 * Ville la plus proche de la position du membre connecté. La position arrive dans le corps de la
 * requête (jamais dans l'adresse, pour ne pas finir dans les journaux) et n'est pas conservée.
 */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { user, headers } = await getUser(request);
  if (!user) return data(null, { status: 401, headers });
  if (!withinLimits([[`ville-proche:${user.id}`, 20, MINUTE]])) {
    return data(null, { status: 429, headers });
  }
  const position = positionSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!position.success) return data(null, { status: 400, headers });
  const city = nearestCity(position.data, getLocale(request));
  return Response.json(city, { status: city ? 200 : 404, headers });
}

export function loader() {
  return new Response("Méthode non autorisée", { status: 405 });
}
