import { expect, test } from "vitest";
import { distanceKm, nearestPlace, positionSchema, roundPosition } from "./geo";

const paris = { name: "Paris", latitude: 48.8566, longitude: 2.3522 };
const lyon = { name: "Lyon", latitude: 45.764, longitude: 4.8357 };

test("la distance entre Paris et Lyon est d'environ 392 km", () => {
  expect(distanceKm(paris, lyon)).toBeGreaterThan(385);
  expect(distanceKm(paris, lyon)).toBeLessThan(400);
});

test("la ville la plus proche est trouvée", () => {
  const versailles = { latitude: 48.8, longitude: 2.13 };
  expect(nearestPlace([lyon, paris], versailles)?.name).toBe("Paris");
});

test("aucune ville au-delà de la distance maximale", () => {
  const atlantique = { latitude: 45, longitude: -30 };
  expect(nearestPlace([lyon, paris], atlantique)).toBeNull();
});

test("la position est arrondie à environ 1 km", () => {
  expect(roundPosition({ latitude: 48.85661, longitude: -2.35222 })).toEqual({
    latitude: 48.86,
    longitude: -2.35,
  });
});

test("une position hors limites ou incomplète est refusée", () => {
  expect(positionSchema.safeParse(paris).success).toBe(true);
  for (const bad of [
    { latitude: 91, longitude: 0 },
    { latitude: 0, longitude: 181 },
    { latitude: "48", longitude: 2 },
    { latitude: Number.NaN, longitude: 2 },
    { latitude: 48 },
    null,
  ]) {
    expect(positionSchema.safeParse(bad).success).toBe(false);
  }
});
