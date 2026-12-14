import { expect, test } from "vitest";
import { AD_WEIGHTS, type AdForRanking, type Candidate, computeAffinity, rankCandidates, scoreCandidate, suggestAds, type Viewer, WEIGHTS } from "./matching";

const now = new Date("2026-12-10T12:00:00Z");
const old = "2026-01-01T00:00:00Z";

// Une violoniste qui cherche un pianiste, sans groupe.
const viewer: Viewer = { id: "me", instruments: ["violon"], lookingFor: ["piano"], inBand: false };

const candidate = (over: Partial<Candidate> & { id: string }): Candidate => ({
  instruments: ["guitare"],
  lookingFor: ["batterie"],
  inBand: false,
  distanceKm: 5,
  createdAt: old,
  ...over,
});

test("un intérêt réciproque passe devant un intérêt à sens unique", () => {
  const mutual = candidate({ id: "a", instruments: ["piano"], lookingFor: ["violon"] });
  const oneWay = candidate({ id: "b", instruments: ["piano"], lookingFor: ["batterie"] });
  const none = candidate({ id: "c" });
  const ranked = rankCandidates(viewer, [none, oneWay, mutual], new Map(), now).map((c) => c.id);
  expect(ranked.join()).toBe("a,b,c");
});

test("à compatibilité égale, le plus proche passe devant", () => {
  const near = candidate({ id: "near", instruments: ["piano"], distanceKm: 3 });
  const far = candidate({ id: "far", instruments: ["piano"], distanceKm: 80 });
  expect(rankCandidates(viewer, [far, near], new Map(), now)[0]?.id).toBe("near");
});

test("chercher un groupe correspond aux musiciens déjà dans un groupe", () => {
  const seeker: Viewer = { id: "me", instruments: ["batterie"], lookingFor: ["groupe"], inBand: false };
  const scored = scoreCandidate(seeker, candidate({ id: "x", inBand: true, lookingFor: ["batterie"] }), new Map(), now);
  expect(scored.offers.join()).toBe("groupe");
  expect(scored.seeks.join()).toBe("batterie");
  expect(scored.reasons[0]).toBe("A un groupe, et vous en cherchez un");
});

test("les likes passés font remonter les instruments appréciés", () => {
  const affinity = computeAffinity([
    { action: "like", instruments: ["saxophone"] },
    { action: "like", instruments: ["saxophone"] },
    { action: "pass", instruments: ["guitare"] },
    { action: "pass", instruments: ["guitare"] },
  ]);
  const sax = candidate({ id: "sax", instruments: ["saxophone"] });
  const gtr = candidate({ id: "gtr", instruments: ["guitare"] });
  expect(rankCandidates(viewer, [gtr, sax], affinity, now)[0]?.id).toBe("sax");
  expect(affinity.get("saxophone")).toBe(0.75);
});

test("un nouveau profil reçoit un coup de pouce et une mention", () => {
  const fresh = scoreCandidate(viewer, candidate({ id: "n", createdAt: "2026-12-09T12:00:00Z" }), new Map(), now);
  expect(fresh.reasons.includes("Nouveau sur Ensemble")).toBe(true);
});

test("le classement est stable pour une même journée", () => {
  const list = [candidate({ id: "a" }), candidate({ id: "b" }), candidate({ id: "c" })];
  const first = rankCandidates(viewer, list, new Map(), now).map((c) => c.id).join();
  const second = rankCandidates(viewer, [...list].reverse(), new Map(), now).map((c) => c.id).join();
  expect(first).toBe(second);
});

test("une distance inconnue ne fait pas planter le score", () => {
  const scored = scoreCandidate(viewer, candidate({ id: "u", distanceKm: null }), new Map(), now);
  expect(Number.isFinite(scored.score)).toBe(true);
});

test("à instruments égaux, les styles en commun font la différence", () => {
  const me: Viewer = { ...viewer, genres: ["jazz", "classique"] };
  const jazz = candidate({ id: "jazz", instruments: ["piano"], genres: ["jazz"] });
  const metal = candidate({ id: "metal", instruments: ["piano"], genres: ["metal"] });
  const ranked = rankCandidates(me, [metal, jazz], new Map(), now);
  expect(ranked[0]?.id).toBe("jazz");
  expect(ranked[0]?.reasons.includes("Aime aussi jazz")).toBe(true);
});

test("un niveau proche passe devant un niveau éloigné", () => {
  const me: Viewer = { ...viewer, instrumentLevels: { violon: "confirme" } };
  const close = candidate({ id: "close", instruments: ["piano"], instrumentLevels: { piano: "professionnel" } });
  const far = candidate({ id: "far", instruments: ["piano"], instrumentLevels: { piano: "debutant" } });
  expect(rankCandidates(me, [far, close], new Map(), now)[0]?.id).toBe("close");
});

test("un profil musical non renseigné reste neutre, ni favorisé ni pénalisé", () => {
  const me: Viewer = { ...viewer, genres: ["jazz"], instrumentLevels: { violon: "confirme" } };
  const unknown = scoreCandidate(me, candidate({ id: "u", instruments: ["piano"] }), new Map(), now);
  const mismatch = scoreCandidate(me, candidate({ id: "m", instruments: ["piano"], genres: ["metal"], instrumentLevels: { piano: "debutant" } }), new Map(), now);
  const match = scoreCandidate(me, candidate({ id: "g", instruments: ["piano"], genres: ["jazz"], instrumentLevels: { piano: "confirme" } }), new Map(), now);
  expect(unknown.score > mismatch.score && unknown.score < match.score).toBe(true);
});

test("les poids du score totalisent 1", () => {
  const total = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  expect(Math.round(total * 1000) / 1000).toBe(1);
});

test("le niveau compté est celui de l'instrument recherché, pas le meilleur du candidat", () => {
  const me: Viewer = { ...viewer, instrumentLevels: { violon: "debutant" } };
  // Guitariste professionnel mais pianiste débutant : pour moi qui cherche un pianiste, il est débutant.
  const a = scoreCandidate(me, candidate({ id: "a", instruments: ["piano", "guitare"], instrumentLevels: { piano: "debutant", guitare: "professionnel" } }), new Map(), now);
  const b = scoreCandidate(me, candidate({ id: "b", instruments: ["piano", "guitare"], instrumentLevels: { piano: "professionnel", guitare: "debutant" } }), new Map(), now);
  expect(a.score > b.score).toBe(true);
  expect(a.reasons.includes("Même niveau que vous : débutant")).toBe(true);
});

// --- Annonces ---

const ad = (over: Partial<AdForRanking> & { id: string }): AdForRanking => ({
  seeking: ["batterie"],
  genres: [],
  distanceKm: 5,
  createdAt: old,
  ...over,
});

test("une annonce n'est suggérée que si elle recherche ce que l'on propose", () => {
  // La violoniste voit les annonces qui cherchent un violon, pas celles qui cherchent un batteur.
  const ads = [ad({ id: "drums" }), ad({ id: "violin", seeking: ["violon", "piano"] })];
  const suggested = suggestAds(viewer, ads, now);
  expect(suggested.map((a) => a.id).join()).toBe("violin");
  expect(suggested[0]?.reasons[0]).toBe("Recherche violon, que vous jouez");
});

test("une annonce qui cherche un groupe est suggérée aux musiciens qui en ont un", () => {
  const inBand: Viewer = { ...viewer, inBand: true };
  expect(suggestAds(inBand, [ad({ id: "x", seeking: ["groupe"] })], now).length).toBe(1);
  expect(suggestAds(viewer, [ad({ id: "x", seeking: ["groupe"] })], now).length).toBe(0);
});

test("ses propres annonces ne sont jamais suggérées", () => {
  expect(suggestAds(viewer, [ad({ id: "mine", seeking: ["violon"], isMine: true })], now).length).toBe(0);
});

test("à pertinence égale, l'annonce proche et du même style passe devant", () => {
  const me: Viewer = { ...viewer, genres: ["jazz"] };
  const far = ad({ id: "far", seeking: ["violon"], distanceKm: 120, genres: ["jazz"] });
  const nearOtherStyle = ad({ id: "near-rock", seeking: ["violon"], distanceKm: 3, genres: ["rock"] });
  const nearJazz = ad({ id: "near-jazz", seeking: ["violon"], distanceKm: 3, genres: ["jazz"] });
  expect(suggestAds(me, [far, nearOtherStyle, nearJazz], now).map((a) => a.id).join()).toBe("near-jazz,near-rock,far");
});

test("les poids des annonces totalisent 1", () => {
  const total = Object.values(AD_WEIGHTS).reduce((a, b) => a + b, 0);
  expect(Math.round(total * 1000) / 1000).toBe(1);
});

test("une demande de cours est suggérée à qui maîtrise l'instrument", () => {
  const teacher: Viewer = { ...viewer, instrumentLevels: { violon: "professionnel" } };
  const beginner: Viewer = { ...viewer, instrumentLevels: { violon: "debutant" } };
  const lesson = ad({ id: "l", category: "cours", direction: "request", seeking: [], instruments: ["violon"] });
  expect(suggestAds(teacher, [lesson], now)[0]?.reasons[0]).toBe("Cherche des cours de violon, que vous maîtrisez");
  expect(suggestAds(beginner, [lesson], now).length).toBe(0);
});

test("du matériel pour son instrument passe après une annonce qui le recherche", () => {
  const sale = ad({ id: "sale", category: "materiel", direction: "offer", seeking: [], instruments: ["violon"] });
  const wanted = ad({ id: "wanted", seeking: ["violon"] });
  const other = ad({ id: "other", category: "materiel", direction: "offer", seeking: [], instruments: ["batterie"] });
  expect(suggestAds(viewer, [sale, other, wanted], now).map((a) => a.id).join()).toBe("wanted,sale");
});

test("un lieu qui cherche des artistes sans préciser d'instrument est suggéré à tous", () => {
  const gig = ad({ id: "bar", category: "prestations", direction: "request", seeking: [], instruments: [] });
  expect(suggestAds(viewer, [gig], now)[0]?.reasons[0]).toBe("Cherche des artistes");
});

test("les catégories « autre » ne sont jamais suggérées", () => {
  expect(suggestAds(viewer, [ad({ id: "x", category: "autre", direction: "offer", seeking: [] })], now).length).toBe(0);
});
