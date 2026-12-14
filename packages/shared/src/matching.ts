import { BAND, labelOf } from "./index";

/**
 * Algorithme de suggestion de profils, inspiré des applis de rencontre :
 *
 * 1. Compatibilité réciproque (comme Hinge ou OkCupid) : on mesure à la fois si le candidat
 *    correspond à ce que je cherche ET si je correspond à ce qu'il cherche. Un intérêt dans
 *    les deux sens donne un bonus, car c'est ce qui produit des matchs.
 * 2. Proximité : le score décroît avec la distance (rayon de recherche filtré en amont).
 * 3. Apprentissage des likes : mes likes et refus passés indiquent les instruments qui m'attirent
 *    vraiment, au-delà de ce que j'ai déclaré (comme le « swipe history » de Tinder).
 * 4. Coup de pouce aux nouveaux profils, pour qu'ils soient vus rapidement.
 * 5. Une petite part de hasard, stable sur la journée, pour varier les suggestions.
 */

export type Viewer = {
  id: string;
  instruments: string[];
  lookingFor: string[];
  inBand: boolean;
};

export type Candidate = {
  id: string;
  instruments: string[];
  lookingFor: string[];
  inBand: boolean;
  distanceKm: number | null;
  createdAt: string | Date;
};

export type SwipeRecord = { action: "like" | "pass"; instruments: string[] };

/** Taux de like par instrument, lissé (1 like et 1 refus fictifs) pour ne pas sur-réagir aux premiers swipes. */
export type Affinity = Map<string, number>;

export const WEIGHTS = {
  reciprocal: 0.5,
  proximity: 0.25,
  affinity: 0.15,
  freshness: 0.05,
  jitter: 0.05,
} as const;

/** Distance à laquelle le score de proximité est divisé par e (~37 %). */
const PROXIMITY_SCALE_KM = 20;
/** Score de proximité quand la distance est inconnue (commune non renseignée). */
const UNKNOWN_PROXIMITY = 0.3;
const FRESHNESS_DAYS = 14;

export function computeAffinity(history: SwipeRecord[]): Affinity {
  const counts = new Map<string, { likes: number; total: number }>();
  for (const swipe of history) {
    for (const instrument of new Set(swipe.instruments)) {
      const c = counts.get(instrument) ?? { likes: 0, total: 0 };
      c.total += 1;
      if (swipe.action === "like") c.likes += 1;
      counts.set(instrument, c);
    }
  }
  const affinity: Affinity = new Map();
  for (const [instrument, c] of counts) affinity.set(instrument, (c.likes + 1) / (c.total + 2));
  return affinity;
}

const intersect = (a: string[], b: string[]) => a.filter((x) => b.includes(x));

/** Ce que `seeker` recherche et que `offer` propose : instruments joués, ou un groupe. */
function offered(seeker: { lookingFor: string[] }, offer: { instruments: string[]; inBand: boolean }): string[] {
  const matches = intersect(
    seeker.lookingFor.filter((x) => x !== BAND),
    offer.instruments,
  );
  if (seeker.lookingFor.includes(BAND) && offer.inBand) matches.unshift(BAND);
  return matches;
}

/** Hachage FNV-1a ramené à [0, 1[ : hasard reproductible pour un même couple et un même jour. */
function stableRandom(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 2 ** 32;
}

export type ScoredCandidate<C extends Candidate = Candidate> = C & {
  score: number;
  /** Ce que le candidat apporte à l'utilisateur (ex. « piano »). */
  offers: string[];
  /** Ce que l'utilisateur apporte au candidat. */
  seeks: string[];
  reasons: string[];
};

export function scoreCandidate<C extends Candidate>(
  viewer: Viewer,
  candidate: C,
  affinity: Affinity = new Map(),
  now: Date = new Date(),
): ScoredCandidate<C> {
  const offers = offered(viewer, candidate);
  const seeks = offered(candidate, viewer);

  const iWant = offers.length > 0 ? 1 : 0;
  const theyWant = seeks.length > 0 ? 1 : 0;
  const reciprocal = (0.6 * iWant + 0.4 * theyWant + (iWant && theyWant ? 0.2 : 0)) / 1.2;

  const proximity =
    candidate.distanceKm === null ? UNKNOWN_PROXIMITY : Math.exp(-Math.max(0, candidate.distanceKm) / PROXIMITY_SCALE_KM);

  const rates = candidate.instruments.map((i) => affinity.get(i)).filter((r): r is number => r !== undefined);
  const learned = rates.length > 0 ? Math.max(...rates) : 0.5;

  const ageDays = (now.getTime() - new Date(candidate.createdAt).getTime()) / 86_400_000;
  const freshness = ageDays >= 0 && ageDays < FRESHNESS_DAYS ? 1 - ageDays / FRESHNESS_DAYS : 0;

  const day = now.toISOString().slice(0, 10);
  const jitter = stableRandom(`${viewer.id}:${candidate.id}:${day}`);

  const score =
    WEIGHTS.reciprocal * reciprocal +
    WEIGHTS.proximity * proximity +
    WEIGHTS.affinity * learned +
    WEIGHTS.freshness * freshness +
    WEIGHTS.jitter * jitter;

  const reasons: string[] = [];
  if (offers.includes(BAND)) reasons.push("A un groupe, et vous en cherchez un");
  const instrumentOffers = offers.filter((o) => o !== BAND);
  if (instrumentOffers.length > 0) {
    reasons.push(`Joue ${listFr(instrumentOffers.map((i) => labelOf(i).toLowerCase()))}, que vous recherchez`);
  }
  if (seeks.includes(BAND)) reasons.push("Cherche un groupe, et vous en avez un");
  const instrumentSeeks = seeks.filter((s) => s !== BAND);
  if (instrumentSeeks.length > 0) {
    reasons.push(`Recherche ${listFr(instrumentSeeks.map((i) => labelOf(i).toLowerCase()))}, comme vous`);
  }
  if (candidate.distanceKm !== null) reasons.push(formatDistance(candidate.distanceKm));
  if (freshness > 0) reasons.push("Nouveau sur Ensemble");

  return { ...candidate, score, offers, seeks, reasons };
}

export function rankCandidates<C extends Candidate>(
  viewer: Viewer,
  candidates: C[],
  affinity: Affinity = new Map(),
  now: Date = new Date(),
): ScoredCandidate<C>[] {
  return candidates.map((c) => scoreCandidate(viewer, c, affinity, now)).sort((a, b) => b.score - a.score);
}

export function formatDistance(km: number): string {
  if (km < 1) return "À moins de 1 km";
  return `À ${Math.round(km)} km`;
}

function listFr(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} et ${items.at(-1)}`;
}
