import { AD_RELEVANT, rankAds, type Viewer } from "@app/shared/matching";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type AdCardData, type AdFeedRow, toAdCard } from "./ads";

/** Annonces ouvertes dans le rayon donné (null : toute la France). */
export async function adFeed(
  supabase: SupabaseClient,
  radiusKm: number | null,
): Promise<AdFeedRow[]> {
  const { data, error } = await supabase.rpc("ad_feed", {
    p_radius_km: radiusKm,
    p_limit: 300,
  });
  if (error) throw error;
  return (data ?? []) as AdFeedRow[];
}

/** Toutes les annonces, des plus pertinentes aux moins pertinentes pour le membre, avec leurs explications. */
export function rankAdsFor(viewer: Viewer, rows: AdFeedRow[]): AdCardData[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return rankAds(
    viewer,
    rows.map((r) => ({
      id: r.id,
      category: r.category,
      direction: r.direction,
      seeking: r.seeking,
      instruments: r.instruments,
      genres: r.genres,
      distanceKm: r.distance_km,
      createdAt: r.created_at,
      isMine: r.is_mine,
    })),
  ).map((scored) => ({
    ...toAdCard(byId.get(scored.id) as AdFeedRow),
    reasons: scored.reasons,
    forYou: !scored.isMine && scored.relevance >= AD_RELEVANT,
  }));
}
