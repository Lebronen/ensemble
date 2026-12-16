/**
 * Communes françaises via l'API Découpage administratif (geo.api.gouv.fr), service public gratuit.
 * La position retenue est le centre de la commune : on ne stocke jamais l'adresse précise des membres.
 */
const API = "https://geo.api.gouv.fr";
const CODE_PATTERN = /^[0-9][0-9AB][0-9]{3}$/;

export type CommuneSuggestion = { code: string; label: string };
export type Commune = {
  code: string;
  name: string;
  longitude: number;
  latitude: number;
};

type ApiCommune = {
  nom: string;
  code: string;
  codesPostaux?: string[];
  departement?: { code: string; nom: string };
  centre?: { type: "Point"; coordinates: [number, number] };
};

async function get<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API}${path}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch (error) {
    console.warn("API des communes indisponible :", error);
    return null;
  }
}

export async function searchCommunes(
  query: string,
): Promise<CommuneSuggestion[]> {
  const q = query.trim();
  if (q.length < 2 || q.length > 60) return [];
  const byPostcode = /^\d{5}$/.test(q);
  const params = new URLSearchParams({
    fields: "nom,code,codesPostaux,departement",
    boost: "population",
    limit: "8",
  });
  params.set(byPostcode ? "codePostal" : "nom", q);
  const communes = (await get<ApiCommune[]>(`/communes?${params}`)) ?? [];
  return communes.map((c) => ({
    code: c.code,
    label: c.departement ? `${c.nom} (${c.departement.code})` : c.nom,
  }));
}

/** Relit la commune côté serveur : on ne fait jamais confiance aux coordonnées envoyées par le navigateur. */
export async function getCommune(code: string): Promise<Commune | null> {
  if (!CODE_PATTERN.test(code)) return null;
  const c = await get<ApiCommune>(`/communes/${code}?fields=nom,code,centre`);
  const coordinates = c?.centre?.coordinates;
  if (!c || !coordinates) return null;
  return {
    code: c.code,
    name: c.nom,
    longitude: coordinates[0],
    latitude: coordinates[1],
  };
}

/** Format accepté par PostGIS pour la colonne `location`. */
export function toPoint(commune: Commune): string {
  return `SRID=4326;POINT(${commune.longitude} ${commune.latitude})`;
}
