import type { SupabaseClient } from "@supabase/supabase-js";
import {
  deleteAdFiles,
  deleteAllBandFiles,
  deleteAllMediaFiles,
} from "./media.server";

/**
 * Efface les fichiers d'un compte avant sa suppression : la base ne supprime pas les fichiers en cascade.
 * Photos, vocaux et vidéos du profil, photos de ses annonces, et fichiers des groupes dont il est le
 * dernier membre inscrit (ces groupes disparaissent avec lui).
 * `supabase` est le client du membre lui-même, ou le client du serveur (maintenance).
 */
export async function deleteAccountFiles(
  supabase: SupabaseClient,
  userId: string,
) {
  await deleteAllMediaFiles(supabase, userId);
  const { data: ads } = await supabase
    .from("ads")
    .select("id")
    .eq("author_id", userId);
  await deleteAdFiles(
    supabase,
    ((ads ?? []) as Array<{ id: string }>).map((a) => a.id),
  );
  const { data: memberships } = await supabase
    .from("band_members")
    .select("band_id")
    .eq("profile_id", userId)
    .eq("status", "active");
  for (const { band_id } of (memberships ?? []) as Array<{ band_id: string }>) {
    const { count } = await supabase
      .from("band_members")
      .select("id", { count: "exact", head: true })
      .eq("band_id", band_id)
      .eq("status", "active")
      .not("profile_id", "is", null);
    if (count === 1) await deleteAllBandFiles(supabase, band_id);
  }
}
