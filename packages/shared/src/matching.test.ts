import { expect, test } from "vitest";
import {
  AD_WEIGHTS,
  type AdForRanking,
  RESPONDER_WEIGHTS,
  rankAds,
  rankResponders,
  suggestAds,
  type Viewer,
} from "./matching";

const now = new Date("2026-12-10T12:00:00Z");
const old = "2026-01-01T00:00:00Z";

// Une violoniste confirmée, sans groupe.
const viewer: Viewer = {
  id: "me",
  instruments: ["violon"],
  lookingFor: ["piano"],
  inBand: false,
  instrumentLevels: { violon: "confirme" },
};

const ad = (over: Partial<AdForRanking> & { id: string }): AdForRanking => ({
  seeking: [],
  instruments: [],
  genres: [],
  distanceKm: 5,
  createdAt: old,
  ...over,
});

const order = (v: Viewer, ads: AdForRanking[]) =>
  rankAds(v, ads, now)
    .map((a) => a.id)
    .join();

test("toutes les annonces sont classées, quelle que soit leur catégorie", () => {
  const ads = [
    ad({ id: "drums", seeking: ["batterie"] }),
    ad({ id: "room", category: "salles", direction: "offer" }),
    ad({ id: "other", category: "autre", direction: "offer" }),
    ad({ id: "violin", seeking: ["violon"] }),
  ];
  expect(rankAds(viewer, ads, now).length).toBe(4);
  expect(order(viewer, ads).startsWith("violin,room")).toBe(true);
});

test("un guitariste voit d'abord la vente de guitare, avant celle de batterie", () => {
  const guitarist: Viewer = {
    id: "g",
    instruments: ["guitare"],
    lookingFor: [],
    inBand: false,
  };
  const ads = [
    ad({
      id: "drums-sale",
      category: "materiel",
      direction: "offer",
      instruments: ["batterie"],
    }),
    ad({
      id: "guitar-sale",
      category: "materiel",
      direction: "offer",
      instruments: ["guitare"],
    }),
  ];
  expect(order(guitarist, ads)).toBe("guitar-sale,drums-sale");
  expect(rankAds(guitarist, ads, now)[0]?.reasons[0]).toBe(
    'reasons.gearYouPlay|{"instruments":"guitare"}',
  );
});

test("une demande de cours est mise en avant pour qui maîtrise l'instrument, pas pour un débutant", () => {
  const lesson = ad({
    id: "l",
    category: "cours",
    direction: "request",
    instruments: ["violon"],
  });
  expect(suggestAds(viewer, [lesson], now)[0]?.reasons[0]).toBe(
    'reasons.wantsLessons|{"instruments":"violon"}',
  );
  const beginner: Viewer = {
    ...viewer,
    instrumentLevels: { violon: "debutant" },
  };
  expect(suggestAds(beginner, [lesson], now).length).toBe(0);
});

test("des cours proposés intéressent davantage un débutant qu'un confirmé", () => {
  const offer = ad({
    id: "o",
    category: "cours",
    direction: "offer",
    instruments: ["violon"],
  });
  const beginner: Viewer = {
    ...viewer,
    instrumentLevels: { violon: "debutant" },
  };
  expect(
    rankAds(beginner, [offer], now)[0]!.score >
      rankAds(viewer, [offer], now)[0]!.score,
  ).toBe(true);
});

test("un lieu qui cherche des artistes sans préciser d'instrument est mis en avant pour tous", () => {
  const gig = ad({ id: "bar", category: "prestations", direction: "request" });
  expect(suggestAds(viewer, [gig], now)[0]?.reasons[0]).toBe(
    "reasons.seeksArtists",
  );
});

test("une annonce qui cherche un groupe est mise en avant pour les musiciens qui en ont un", () => {
  const inBand: Viewer = { ...viewer, inBand: true };
  expect(
    suggestAds(inBand, [ad({ id: "x", seeking: ["groupe"] })], now).length,
  ).toBe(1);
  expect(
    suggestAds(viewer, [ad({ id: "x", seeking: ["groupe"] })], now).length,
  ).toBe(0);
});

test("à pertinence égale, l'annonce proche et du même style passe devant", () => {
  const me: Viewer = { ...viewer, genres: ["jazz"] };
  const far = ad({
    id: "far",
    seeking: ["violon"],
    distanceKm: 120,
    genres: ["jazz"],
  });
  const nearOtherStyle = ad({
    id: "near-rock",
    seeking: ["violon"],
    distanceKm: 3,
    genres: ["rock"],
  });
  const nearJazz = ad({
    id: "near-jazz",
    seeking: ["violon"],
    distanceKm: 3,
    genres: ["jazz"],
  });
  expect(order(me, [far, nearOtherStyle, nearJazz])).toBe(
    "near-jazz,near-rock,far",
  );
});

test("ses propres annonces passent en dernier et ne sont jamais mises en avant", () => {
  const mine = ad({ id: "mine", seeking: ["violon"], isMine: true });
  const other = ad({ id: "other", category: "autre", direction: "offer" });
  expect(order(viewer, [mine, other])).toBe("other,mine");
  expect(suggestAds(viewer, [mine], now).length).toBe(0);
});

test("réponses : d'abord celles qui jouent l'instrument recherché, au meilleur niveau", () => {
  const drumsAd = ad({ id: "a", seeking: ["batterie"], genres: ["rock"] });
  const ranked = rankResponders(drumsAd, [
    {
      id: "guitar",
      instruments: ["guitare"],
      instrumentLevels: { guitare: "professionnel" },
      inBand: false,
      distanceKm: 2,
    },
    {
      id: "drums-beginner",
      instruments: ["batterie"],
      instrumentLevels: { batterie: "debutant" },
      inBand: false,
      distanceKm: 2,
    },
    {
      id: "drums-pro",
      instruments: ["batterie"],
      instrumentLevels: { batterie: "professionnel" },
      genres: ["rock"],
      inBand: false,
      distanceKm: 2,
    },
  ]);
  expect(ranked.map((r) => r.id).join()).toBe(
    "drums-pro,drums-beginner,guitar",
  );
  expect(ranked[0]?.reasons[0]).toBe(
    'reasons.playsWithLevel|{"instruments":"batterie","level":"professionnel"}',
  );
  expect(ranked[2]?.reasons[0]).toBe("reasons.doesNotPlay");
});

test("les poids totalisent 1", () => {
  const sum = (w: Record<string, number>) =>
    Math.round(Object.values(w).reduce((a, b) => a + b, 0) * 1000) / 1000;
  expect(sum(AD_WEIGHTS)).toBe(1);
  expect(sum(RESPONDER_WEIGHTS)).toBe(1);
});
