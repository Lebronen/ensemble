import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-mes-donnees";

/** Droit d'accès et à la portabilité : télécharge toutes les données du compte au format JSON. */
export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, headers } = await requireUser(request);
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) {
    console.error("Export des données impossible :", error.message);
    throw new Response("L'export a échoué. Réessayez.", { status: 500 });
  }
  const day = new Date().toISOString().slice(0, 10);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set(
    "Content-Disposition",
    `attachment; filename="ensemble-mes-donnees-${day}.json"`,
  );
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data, null, 2), { headers });
}
