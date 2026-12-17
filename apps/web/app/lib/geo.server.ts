/**
 * Communes françaises, cherchées dans une liste intégrée au projet (app/data/communes.tsv),
 * générée depuis le jeu « Communes et villes de France » de data.gouv.fr (Licence Ouverte 2.0)
 * par scripts/generer-communes.mjs. Aucun service extérieur n'est appelé : la recherche est
 * instantanée et ne dépend pas de la disponibilité d'une API.
 * La position retenue est le centre de la commune : on ne stocke jamais l'adresse précise des membres.
 */
import communesTsv from "~/data/communes.tsv?raw";

const CODE_PATTERN = /^[0-9][0-9AB][0-9]{3}$/;
const LIMIT = 8;

export type CommuneSuggestion = { code: string; label: string };
export type Commune = {
  code: string;
  name: string;
  longitude: number;
  latitude: number;
};

type Entry = Commune & {
  department: string;
  population: number;
  postcodes: string[];
  /** Nom normalisé pour la recherche (sans accents, minuscules, mots séparés par une espace). */
  key: string;
};

/** Minuscules, sans accents ni ponctuation, « st » et « ste » développés : « St-Étienne » → « saint etienne ». */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((word) => (word === "st" ? "saint" : word === "ste" ? "sainte" : word))
    .join(" ");
}

function load(): { list: Entry[]; byCode: Map<string, Entry> } {
  const list: Entry[] = [];
  for (const line of communesTsv.split("\n").slice(1)) {
    if (!line) continue;
    const [code, name, department, population, latitude, longitude, postcodes] =
      line.split("\t");
    list.push({
      code,
      name,
      department,
      population: Number(population),
      latitude: Number(latitude),
      longitude: Number(longitude),
      postcodes: postcodes ? postcodes.split(" ") : [],
      key: normalize(name),
    });
  }
  return { list, byCode: new Map(list.map((c) => [c.code, c])) };
}

const communes = load();

function toSuggestion(c: Entry): CommuneSuggestion {
  return { code: c.code, label: `${c.name} (${c.department})` };
}

/**
 * Rang de pertinence d'un nom pour la recherche, ou null s'il ne correspond pas. À rang égal, la
 * commune la plus peuplée passe devant : « aix » donne Aix-en-Provence avant le village d'Aix.
 */
function rank(key: string, query: string): number | null {
  if (key.startsWith(query)) return 0;
  if (` ${key}`.includes(` ${query}`)) return 1;
  if (key.includes(query)) return 2;
  return null;
}

export async function searchCommunes(
  query: string,
): Promise<CommuneSuggestion[]> {
  const q = query.trim();
  if (q.length < 2 || q.length > 60) return [];

  // Code postal, complet ou début (ex. « 78700 », « 787 ») : les communes les plus peuplées d'abord.
  if (/^\d{2,5}$/.test(q)) {
    return communes.list
      .filter((c) => c.postcodes.some((p) => p.startsWith(q)))
      .sort(
        (a, b) =>
          Number(b.postcodes.includes(q)) - Number(a.postcodes.includes(q)) ||
          b.population - a.population,
      )
      .slice(0, LIMIT)
      .map(toSuggestion);
  }

  const normalized = normalize(q);
  if (normalized.length < 2) return [];
  const matches: { commune: Entry; rank: number }[] = [];
  for (const commune of communes.list) {
    const r = rank(commune.key, normalized);
    if (r !== null) matches.push({ commune, rank: r });
  }
  return matches
    .sort(
      (a, b) => a.rank - b.rank || b.commune.population - a.commune.population,
    )
    .slice(0, LIMIT)
    .map((m) => toSuggestion(m.commune));
}

/** Relit la commune côté serveur : on ne fait jamais confiance aux coordonnées envoyées par le navigateur. */
export async function getCommune(code: string): Promise<Commune | null> {
  if (!CODE_PATTERN.test(code)) return null;
  const c = communes.byCode.get(code);
  return c
    ? {
        code: c.code,
        name: c.name,
        longitude: c.longitude,
        latitude: c.latitude,
      }
    : null;
}

/** Format accepté par PostGIS pour la colonne `location`. */
export function toPoint(commune: Commune): string {
  return `SRID=4326;POINT(${commune.longitude} ${commune.latitude})`;
}
