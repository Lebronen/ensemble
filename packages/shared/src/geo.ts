import { z } from "zod";

/** Position géographique en degrés décimaux. */
export type Position = { latitude: number; longitude: number };

/** Position envoyée par le navigateur (géolocalisation). */
export const positionSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

/**
 * Position arrondie au centième de degré (environ 1 km) : c'est assez pour trouver la ville la plus
 * proche, et le navigateur n'envoie ainsi jamais la position exacte.
 */
export function roundPosition({ latitude, longitude }: Position): Position {
  const round = (n: number) => Math.round(n * 100) / 100;
  return { latitude: round(latitude), longitude: round(longitude) };
}

/** Distance à vol d'oiseau en km (formule de haversine). */
export function distanceKm(a: Position, b: Position): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Lieu le plus proche de la position, ou null s'il n'y en a aucun à moins de `maxKm`. */
export function nearestPlace<T extends Position>(
  places: Iterable<T>,
  position: Position,
  maxKm = 100,
): T | null {
  let best: T | null = null;
  let bestKm = maxKm;
  for (const place of places) {
    const km = distanceKm(position, place);
    if (km <= bestKm) {
      best = place;
      bestKm = km;
    }
  }
  return best;
}
