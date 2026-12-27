/** Ligne renvoyée par la fonction `ad_feed` de la base. */
export type AdFeedRow = {
  id: string;
  title: string;
  body: string;
  seeking: string[];
  genres: string[];
  city: string | null;
  distance_km: number | null;
  created_at: string;
  expires_at: string;
  author_id: string;
  author_first_name: string;
  band_id: string | null;
  band_name: string | null;
  is_mine: boolean;
  my_response_status: "pending" | "accepted" | "declined" | null;
  category: string;
  direction: "offer" | "request";
  instruments: string[];
  price_cents: number | null;
  price_unit: string | null;
  condition: string | null;
  photo_id: string | null;
};

/** Clé du libellé de l'état d'une réponse (traduit avec `t`). */
export const RESPONSE_STATUS_LABELS = {
  pending: "ads.response.pending",
  accepted: "ads.response.accepted",
  declined: "ads.response.declined",
} as const;

/** Forme commune des annonces affichées dans les listes. */
export function toAdCard(row: AdFeedRow) {
  return {
    id: row.id,
    title: row.title,
    excerpt: row.body.length > 180 ? `${row.body.slice(0, 177)}…` : row.body,
    body: row.body,
    seeking: row.seeking,
    genres: row.genres,
    city: row.city,
    distanceKm: row.distance_km,
    createdAt: row.created_at,
    by: row.band_name ?? row.author_first_name,
    byBand: row.band_id !== null,
    isMine: row.is_mine,
    myResponse: row.my_response_status,
    category: row.category,
    direction: row.direction,
    instruments: row.instruments,
    priceCents: row.price_cents,
    priceUnit: row.price_unit,
    condition: row.condition,
    photoId: row.photo_id,
  };
}

export type AdCardData = ReturnType<typeof toAdCard> & {
  reasons?: string[];
  forYou?: boolean;
};
