import { BAND, bestLevel, type InstrumentLevels, LEVELS, labelOf, optionLabel } from "./index";

/**
 * Algorithme de suggestion de profils, inspiré des applis de rencontre :
 *
 * 1. Compatibilité réciproque (comme Hinge ou OkCupid) : on mesure à la fois si le candidat
 *    correspond à ce que je cherche ET si je correspond à ce qu'il cherche. Un intérêt dans
 *    les deux sens donne un bonus, car c'est ce qui produit des matchs.
 * 1 bis. Affinités musicales : styles en commun, niveau proche, mêmes objectifs, même répertoire
 *    et disponibilités compatibles. Une information non renseignée compte comme neutre.
 * 2. Proximité : le score décroît avec la distance (rayon de recherche filtré en amont).
 * 3. Apprentissage des likes : mes likes et refus passés indiquent les instruments qui m'attirent
 *    vraiment, au-delà de ce que j'ai déclaré (comme le « swipe history » de Tinder).
 * 4. Coup de pouce aux nouveaux profils, pour qu'ils soient vus rapidement.
 * 5. Une petite part de hasard, stable sur la journée, pour varier les suggestions.
 */

/** Profil musical. Facultatif : les comptes créés avant son ajout peuvent ne pas l'avoir rempli. */
export type MusicalProfile = {
  genres?: string[];
  instrumentLevels?: InstrumentLevels | null;
  goals?: string[];
  repertoire?: string[];
  availability?: string[];
};

export type Viewer = MusicalProfile & {
  id: string;
  instruments: string[];
  lookingFor: string[];
  inBand: boolean;
};

export type Candidate = MusicalProfile & {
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
  reciprocal: 0.35,
  proximity: 0.2,
  genres: 0.15,
  level: 0.07,
  goals: 0.06,
  availability: 0.04,
  repertoire: 0.03,
  affinity: 0.06,
  freshness: 0.02,
  jitter: 0.02,
} as const;

/** Score neutre quand l'un des deux n'a pas renseigné l'information. */
const UNKNOWN = 0.5;

/** Part de choix en commun, rapportée à la plus courte des deux listes (1 = tout en commun). */
function overlap(a: string[] = [], b: string[] = []): { score: number; common: string[] } {
  if (a.length === 0 || b.length === 0) return { score: UNKNOWN, common: [] };
  const common = a.filter((x) => b.includes(x));
  return { score: common.length / Math.min(a.length, b.length), common };
}

/** 1 pour un même niveau, 0 pour débutant face à professionnel. */
function levelScore(a?: string | null, b?: string | null): number {
  const i = LEVELS.findIndex((l) => l.id === a);
  const j = LEVELS.findIndex((l) => l.id === b);
  if (i < 0 || j < 0) return UNKNOWN;
  return 1 - Math.abs(i - j) / (LEVELS.length - 1);
}

const GOAL_REASONS: Record<string, string> = {
  loisir: "Joue aussi pour le plaisir",
  concerts: "Veut aussi faire des concerts",
  enregistrement: "Veut aussi enregistrer",
  carriere: "Veut aussi en faire son métier",
};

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

  const genres = overlap(viewer.genres, candidate.genres);
  const goals = overlap(viewer.goals, candidate.goals);
  const repertoire = overlap(viewer.repertoire, candidate.repertoire);
  const availability = overlap(viewer.availability, candidate.availability);
  // On compare le niveau du candidat sur ce que je recherche à mon niveau sur ce qu'il recherche.
  const instrumentsOnly = (list: string[]) => list.filter((x) => x !== BAND);
  const candidateLevel = bestLevel(candidate.instrumentLevels, instrumentsOnly(offers));
  const viewerLevel = bestLevel(viewer.instrumentLevels, instrumentsOnly(seeks));
  const level = levelScore(viewerLevel, candidateLevel);

  const day = now.toISOString().slice(0, 10);
  const jitter = stableRandom(`${viewer.id}:${candidate.id}:${day}`);

  const score =
    WEIGHTS.reciprocal * reciprocal +
    WEIGHTS.proximity * proximity +
    WEIGHTS.genres * genres.score +
    WEIGHTS.level * level +
    WEIGHTS.goals * goals.score +
    WEIGHTS.availability * availability.score +
    WEIGHTS.repertoire * repertoire.score +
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
  if (genres.common.length > 0) {
    reasons.push(`Aime aussi ${listFr(genres.common.map((g) => optionLabel(g).toLowerCase()))}`);
  }
  if (candidateLevel && candidateLevel === viewerLevel) reasons.push(`Même niveau que vous : ${optionLabel(candidateLevel).toLowerCase()}`);
  const firstGoal = goals.common[0];
  if (firstGoal && GOAL_REASONS[firstGoal]) reasons.push(GOAL_REASONS[firstGoal]);
  if (availability.common.length > 0) {
    reasons.push(`Disponible ${listFr(availability.common.map((a) => optionLabel(a).toLowerCase()))}, comme vous`);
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

// ============================================================================================
// Annonces
// ============================================================================================

export type AdForRanking = {
  id: string;
  /** Catégorie (musique, matériel, cours…) ; « musique » par défaut. */
  category?: string;
  /** Propose (« offer ») ou recherche (« request »). */
  direction?: string;
  /** Ce que l'annonce « musique » recherche : des instruments, ou « groupe ». */
  seeking: string[];
  /** Instruments concernés par les autres catégories (matériel, cours, prestations…). */
  instruments?: string[];
  genres: string[];
  distanceKm: number | null;
  createdAt: string | Date;
  /** Annonce publiée par l'utilisateur (ou par un groupe qu'il gère) : jamais suggérée. */
  isMine?: boolean;
};

export const AD_WEIGHTS = { fit: 0.55, proximity: 0.25, genres: 0.12, freshness: 0.08 } as const;
const AD_FRESHNESS_DAYS = 30;
/** Niveau à partir duquel on peut raisonnablement donner des cours. */
const TEACHING_LEVELS = ["confirme", "professionnel"];

export type ScoredAd<A extends AdForRanking = AdForRanking> = A & {
  score: number;
  /** Adéquation de l'annonce avec l'utilisateur, de 0 (aucune) à 1. */
  fit: number;
  reasons: string[];
};

/** En quoi l'annonce concerne l'utilisateur, selon sa catégorie. */
function adFit(viewer: Viewer, ad: AdForRanking): { fit: number; reason: string | null } {
  const category = ad.category ?? "musique";
  const mine = intersect(ad.instruments ?? [], viewer.instruments);
  const names = (list: string[]) => listFr(list.map((i) => labelOf(i).toLowerCase()));
  switch (category) {
    case "musique": {
      const fits = offered({ lookingFor: ad.seeking }, viewer);
      const instrumentFits = fits.filter((f) => f !== BAND);
      if (instrumentFits.length > 0) return { fit: 1, reason: `Recherche ${names(instrumentFits)}, que vous jouez` };
      if (fits.includes(BAND)) return { fit: 1, reason: "Cherche un groupe, et vous en avez un" };
      return { fit: 0, reason: null };
    }
    case "cours": {
      if (ad.direction === "request") {
        const canTeach = mine.filter((i) => TEACHING_LEVELS.includes(viewer.instrumentLevels?.[i] ?? ""));
        return canTeach.length > 0 ? { fit: 0.9, reason: `Cherche des cours de ${names(canTeach)}, que vous maîtrisez` } : { fit: 0, reason: null };
      }
      return mine.length > 0 ? { fit: 0.5, reason: `Cours de ${names(mine)}` } : { fit: 0, reason: null };
    }
    case "prestations":
      if (ad.direction === "request") {
        if ((ad.instruments ?? []).length === 0) return { fit: 0.6, reason: "Cherche des artistes" };
        return mine.length > 0 ? { fit: 0.9, reason: `Cherche ${names(mine)}, que vous jouez` } : { fit: 0, reason: null };
      }
      return { fit: 0, reason: null };
    case "materiel":
      return mine.length > 0 ? { fit: 0.5, reason: `Matériel pour ${names(mine)}` } : { fit: 0, reason: null };
    case "salles":
      return ad.direction === "offer" ? { fit: 0.3, reason: "Salle ou studio près de chez vous" } : { fit: 0, reason: null };
    default:
      return { fit: 0, reason: null };
  }
}

/** Pertinence d'une annonce pour l'utilisateur : d'abord en quoi elle le concerne, puis la distance et les styles. */
export function scoreAd<A extends AdForRanking>(viewer: Viewer, ad: A, now: Date = new Date()): ScoredAd<A> {
  const { fit, reason } = adFit(viewer, ad);
  const proximity = ad.distanceKm === null ? UNKNOWN_PROXIMITY : Math.exp(-Math.max(0, ad.distanceKm) / PROXIMITY_SCALE_KM);
  const genres = overlap(viewer.genres, ad.genres);
  const ageDays = (now.getTime() - new Date(ad.createdAt).getTime()) / 86_400_000;
  const freshness = ageDays >= 0 && ageDays < AD_FRESHNESS_DAYS ? 1 - ageDays / AD_FRESHNESS_DAYS : 0;

  const score =
    AD_WEIGHTS.fit * fit + AD_WEIGHTS.proximity * proximity + AD_WEIGHTS.genres * genres.score + AD_WEIGHTS.freshness * freshness;

  const reasons: string[] = [];
  if (reason) reasons.push(reason);
  if (genres.common.length > 0) reasons.push(`Aime aussi ${listFr(genres.common.map((g) => optionLabel(g).toLowerCase()))}`);
  if (ad.distanceKm !== null) reasons.push(formatDistance(ad.distanceKm));

  return { ...ad, score, fit, reasons };
}

/** Annonces qui concernent l'utilisateur, les plus pertinentes d'abord (les siennes exclues). */
export function suggestAds<A extends AdForRanking>(viewer: Viewer, ads: A[], now: Date = new Date()): ScoredAd<A>[] {
  return ads
    .filter((ad) => !ad.isMine)
    .map((ad) => scoreAd(viewer, ad, now))
    .filter((ad) => ad.fit > 0)
    .sort((a, b) => b.score - a.score);
}
