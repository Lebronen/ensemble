import {
  BAND,
  bestLevel,
  type InstrumentLevels,
  LEVELS,
  labelOf,
  optionLabel,
} from "./index";

/**
 * Classement des annonces et des réponses aux annonces.
 *
 * Toute annonce reçoit un score de pertinence, quelle que soit sa catégorie : on ne cache rien, on
 * ordonne. Le score combine ce que l'annonce représente pour le membre (selon sa catégorie, son sens et
 * ses instruments), la distance, les styles en commun et la fraîcheur.
 */

/** Profil du membre qui consulte les annonces. Les champs musicaux peuvent être vides (profils anciens). */
export type Viewer = {
  id: string;
  instruments: string[];
  lookingFor: string[];
  inBand: boolean;
  genres?: string[];
  instrumentLevels?: InstrumentLevels | null;
};

/** Score neutre quand l'un des deux n'a pas renseigné l'information. */
const UNKNOWN = 0.5;

/** Part de choix en commun, rapportée à la plus courte des deux listes (1 = tout en commun). */
function overlap(
  a: string[] = [],
  b: string[] = [],
): { score: number; common: string[] } {
  if (a.length === 0 || b.length === 0) return { score: UNKNOWN, common: [] };
  const common = a.filter((x) => b.includes(x));
  return { score: common.length / Math.min(a.length, b.length), common };
}

/** Rang du niveau : 0 (débutant) à 3 (professionnel), -1 si inconnu. */
const levelRank = (level?: string | null) =>
  LEVELS.findIndex((l) => l.id === level);

/** Distance à laquelle le score de proximité est divisé par e (~37 %). */
const PROXIMITY_SCALE_KM = 20;
/** Score de proximité quand la distance est inconnue (commune non renseignée). */
const UNKNOWN_PROXIMITY = 0.3;

const proximityScore = (km: number | null) =>
  km === null
    ? UNKNOWN_PROXIMITY
    : Math.exp(-Math.max(0, km) / PROXIMITY_SCALE_KM);

const intersect = (a: string[], b: string[]) => a.filter((x) => b.includes(x));

/** Ce que `seeker` recherche et que `offer` propose : instruments joués, ou un groupe. */
function offered(
  seeker: { lookingFor: string[] },
  offer: { instruments: string[]; inBand: boolean },
): string[] {
  const matches = intersect(
    seeker.lookingFor.filter((x) => x !== BAND),
    offer.instruments,
  );
  if (seeker.lookingFor.includes(BAND) && offer.inBand) matches.unshift(BAND);
  return matches;
}

export function formatDistance(km: number): string {
  if (km < 1) return "À moins de 1 km";
  return `À ${Math.round(km)} km`;
}

function listFr(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} et ${items.at(-1)}`;
}

const names = (list: string[]) =>
  listFr(list.map((i) => labelOf(i).toLowerCase()));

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
  /** Annonce publiée par l'utilisateur (ou par un groupe qu'il gère) : toujours en dernier. */
  isMine?: boolean;
};

export const AD_WEIGHTS = {
  relevance: 0.5,
  proximity: 0.25,
  genres: 0.15,
  freshness: 0.1,
} as const;
const AD_FRESHNESS_DAYS = 30;
/** Seuil à partir duquel une annonce est mise en avant comme « pour vous ». */
export const AD_RELEVANT = 0.6;

export type ScoredAd<A extends AdForRanking = AdForRanking> = A & {
  score: number;
  /** Ce que l'annonce représente pour le membre, de 0 à 1, selon sa catégorie. */
  relevance: number;
  reasons: string[];
};

/**
 * Ce que l'annonce représente pour le membre, de 0 à 1. Chaque catégorie a ses priorités, mais toutes
 * reposent sur la même idée : l'annonce concerne-t-elle un instrument qu'il joue, et dans quel sens ?
 */
export function adRelevance(
  viewer: Viewer,
  ad: AdForRanking,
): { relevance: number; reason: string | null } {
  const category = ad.category ?? "musique";
  const offer = ad.direction === "offer";
  const adInstruments = ad.instruments ?? [];
  const mine = intersect(adInstruments, viewer.instruments);
  const levelOf = (list: string[]) =>
    levelRank(bestLevel(viewer.instrumentLevels, list));

  switch (category) {
    case "musique": {
      const fits = offered({ lookingFor: ad.seeking }, viewer);
      const instrumentFits = fits.filter((f) => f !== BAND);
      if (instrumentFits.length > 0)
        return {
          relevance: 1,
          reason: `Recherche ${names(instrumentFits)}, que vous jouez`,
        };
      if (fits.includes(BAND))
        return {
          relevance: 1,
          reason: "Cherche un groupe, et vous en avez un",
        };
      return { relevance: 0.15, reason: null };
    }
    case "materiel":
      if (offer) {
        if (mine.length > 0)
          return {
            relevance: 1,
            reason: `Matériel de ${names(mine)}, que vous jouez`,
          };
        return {
          relevance: adInstruments.length === 0 ? 0.4 : 0.1,
          reason: null,
        };
      }
      if (mine.length > 0)
        return {
          relevance: 0.6,
          reason: `Cherche du matériel de ${names(mine)} : vous en avez peut-être`,
        };
      return {
        relevance: adInstruments.length === 0 ? 0.3 : 0.05,
        reason: null,
      };
    case "cours": {
      if (offer) {
        if (mine.length === 0)
          return {
            relevance: adInstruments.length === 0 ? 0.3 : 0.2,
            reason: null,
          };
        // Des cours sont d'autant plus utiles que l'on débute.
        const rank = levelOf(mine);
        const relevance = rank < 0 ? 0.7 : ([1, 0.9, 0.6, 0.3][rank] ?? 0.6);
        return { relevance, reason: `Cours de ${names(mine)}, que vous jouez` };
      }
      if (mine.length === 0) return { relevance: 0.05, reason: null };
      // Une demande de cours intéresse d'abord ceux qui maîtrisent l'instrument.
      const rank = levelOf(mine);
      const relevance = rank < 0 ? 0.3 : ([0.1, 0.4, 1, 1][rank] ?? 0.3);
      return {
        relevance,
        reason:
          rank >= 2
            ? `Cherche des cours de ${names(mine)}, que vous maîtrisez`
            : null,
      };
    }
    case "prestations":
      if (!offer) {
        if (mine.length > 0)
          return {
            relevance: 1,
            reason: `Cherche ${names(mine)}, que vous jouez`,
          };
        if (adInstruments.length === 0)
          return { relevance: 0.7, reason: "Cherche des artistes" };
        return { relevance: 0.1, reason: null };
      }
      return { relevance: 0.2, reason: null };
    case "salles":
      return offer
        ? { relevance: 0.5, reason: "Une salle pour répéter ou enregistrer" }
        : { relevance: 0.15, reason: null };
    default:
      return mine.length > 0
        ? { relevance: 0.6, reason: `Concerne ${names(mine)}, que vous jouez` }
        : { relevance: 0.25, reason: null };
  }
}

/** Score d'une annonce pour le membre : pertinence, distance, styles en commun et fraîcheur. */
export function scoreAd<A extends AdForRanking>(
  viewer: Viewer,
  ad: A,
  now: Date = new Date(),
): ScoredAd<A> {
  const { relevance, reason } = adRelevance(viewer, ad);
  const genres = overlap(viewer.genres, ad.genres);
  const ageDays =
    (now.getTime() - new Date(ad.createdAt).getTime()) / 86_400_000;
  const freshness =
    ageDays >= 0 && ageDays < AD_FRESHNESS_DAYS
      ? 1 - ageDays / AD_FRESHNESS_DAYS
      : 0;

  const score =
    AD_WEIGHTS.relevance * relevance +
    AD_WEIGHTS.proximity * proximityScore(ad.distanceKm) +
    AD_WEIGHTS.genres * genres.score +
    AD_WEIGHTS.freshness * freshness;

  const reasons: string[] = [];
  if (reason) reasons.push(reason);
  if (genres.common.length > 0)
    reasons.push(
      `Aime aussi ${listFr(genres.common.map((g) => optionLabel(g).toLowerCase()))}`,
    );
  if (ad.distanceKm !== null) reasons.push(formatDistance(ad.distanceKm));

  return { ...ad, score, relevance, reasons };
}

/** Toutes les annonces, des plus pertinentes aux moins pertinentes ; les siennes en dernier. */
export function rankAds<A extends AdForRanking>(
  viewer: Viewer,
  ads: A[],
  now: Date = new Date(),
): ScoredAd<A>[] {
  return ads
    .map((ad) => scoreAd(viewer, ad, now))
    .sort(
      (a, b) =>
        Number(Boolean(a.isMine)) - Number(Boolean(b.isMine)) ||
        b.score - a.score,
    );
}

/** Annonces mises en avant : celles qui concernent vraiment le membre (les siennes exclues). */
export function suggestAds<A extends AdForRanking>(
  viewer: Viewer,
  ads: A[],
  now: Date = new Date(),
): ScoredAd<A>[] {
  return rankAds(viewer, ads, now).filter(
    (ad) => !ad.isMine && ad.relevance >= AD_RELEVANT,
  );
}

// ============================================================================================
// Réponses à une annonce
// ============================================================================================

export type Responder = {
  id: string;
  instruments: string[];
  instrumentLevels?: InstrumentLevels | null;
  genres?: string[];
  inBand: boolean;
  distanceKm: number | null;
};

export const RESPONDER_WEIGHTS = {
  fit: 0.4,
  level: 0.15,
  genres: 0.2,
  proximity: 0.25,
} as const;

export type ScoredResponder<R extends Responder = Responder> = R & {
  score: number;
  reasons: string[];
};

/**
 * Classe les personnes qui ont répondu à une annonce : celles qui jouent ce que l'annonce recherche,
 * au meilleur niveau sur cet instrument, qui partagent ses styles et habitent le plus près.
 */
export function rankResponders<R extends Responder>(
  ad: AdForRanking,
  responders: R[],
): ScoredResponder<R>[] {
  const wanted =
    ad.category === undefined || ad.category === "musique"
      ? ad.seeking
      : (ad.instruments ?? []);
  return responders
    .map((r) => {
      const fits =
        ad.category === undefined || ad.category === "musique"
          ? offered({ lookingFor: wanted }, r)
          : intersect(wanted, r.instruments);
      const instrumentFits = fits.filter((f) => f !== BAND);
      const fit = fits.length > 0 ? 1 : wanted.length === 0 ? UNKNOWN : 0.2;
      const level = bestLevel(
        r.instrumentLevels,
        instrumentFits.length > 0 ? instrumentFits : r.instruments,
      );
      const rank = levelRank(level);
      const levelScore = rank < 0 ? UNKNOWN : rank / (LEVELS.length - 1);
      const genres = overlap(ad.genres, r.genres);
      const score =
        RESPONDER_WEIGHTS.fit * fit +
        RESPONDER_WEIGHTS.level * levelScore +
        RESPONDER_WEIGHTS.genres * genres.score +
        RESPONDER_WEIGHTS.proximity * proximityScore(r.distanceKm);

      const reasons: string[] = [];
      if (instrumentFits.length > 0) {
        reasons.push(
          `Joue ${names(instrumentFits)}${level ? ` (${optionLabel(level).toLowerCase()})` : ""}, comme recherché`,
        );
      } else if (fits.includes(BAND)) {
        reasons.push("A un groupe, comme recherché");
      } else if (wanted.length > 0) {
        reasons.push("Ne joue pas ce que recherche l'annonce");
      }
      if (genres.common.length > 0)
        reasons.push(
          `Aime ${listFr(genres.common.map((g) => optionLabel(g).toLowerCase()))}`,
        );
      if (r.distanceKm !== null) reasons.push(formatDistance(r.distanceKm));
      return { ...r, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
}
