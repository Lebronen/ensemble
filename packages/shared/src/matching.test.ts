import { expect, test } from "vitest";
import { type Candidate, computeAffinity, rankCandidates, scoreCandidate, type Viewer, WEIGHTS } from "./matching";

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
