/**
 * Communes françaises via l'API Découpage administratif (geo.api.gouv.fr), service public gratuit.
 * La position retenue est le centre de la commune : on ne stocke jamais l'adresse précise des membres.
 */
const API = "https://geo.api.gouv.fr";
const CODE_PATTERN = /^[0-9][0-9AB][0-9]{3}$/;
const TIMEOUT_MS = 4000;
const RETRY_DELAY_MS = 600;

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

/**
 * Communes déjà renvoyées par l'API, avec leur centre. À l'envoi d'un formulaire, la commune choisie
 * dans la liste est relue ici sans nouvel appel : l'API limite le nombre de requêtes par adresse IP,
 * et sur un hébergement mutualisé cette adresse est partagée avec d'autres sites.
 * Les données viennent toujours du serveur, jamais du navigateur.
 */
const CACHE_MAX = 5000;
const cache = new Map<string, Commune>();

function remember(c: ApiCommune) {
  const coordinates = c.centre?.coordinates;
  if (!coordinates) return;
  cache.delete(c.code);
  cache.set(c.code, {
    code: c.code,
    name: c.nom,
    longitude: coordinates[0],
    latitude: coordinates[1],
  });
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

/** Erreurs passagères qui valent une seconde tentative : trop de requêtes, panne du service, délai dépassé. */
function isRetryable(status: number) {
  return status === 429 || status >= 500;
}

async function get<T>(path: string): Promise<T | null> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(`${API}${path}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return (await response.json()) as T;
      // 404 : code inconnu, réponse normale.
      if (response.status === 404) return null;
      console.warn(
        `API des communes : réponse ${response.status} (tentative ${attempt}/2) pour ${path}`,
      );
      if (!isRetryable(response.status)) return null;
    } catch (error) {
      console.warn(
        `API des communes indisponible (tentative ${attempt}/2) :`,
        error,
      );
    }
    if (attempt < 2)
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }
  return null;
}

export async function searchCommunes(
  query: string,
): Promise<CommuneSuggestion[]> {
  const q = query.trim();
  if (q.length < 2 || q.length > 60) return [];
  const byPostcode = /^\d{5}$/.test(q);
  const params = new URLSearchParams({
    fields: "nom,code,codesPostaux,departement,centre",
    boost: "population",
    limit: "8",
  });
  params.set(byPostcode ? "codePostal" : "nom", q);
  const communes = (await get<ApiCommune[]>(`/communes?${params}`)) ?? [];
  for (const c of communes) remember(c);
  return communes.map((c) => ({
    code: c.code,
    label: c.departement ? `${c.nom} (${c.departement.code})` : c.nom,
  }));
}

/** Relit la commune côté serveur : on ne fait jamais confiance aux coordonnées envoyées par le navigateur. */
export async function getCommune(code: string): Promise<Commune | null> {
  if (!CODE_PATTERN.test(code)) return null;
  const cached = cache.get(code);
  if (cached) return cached;
  const c = await get<ApiCommune>(`/communes/${code}?fields=nom,code,centre`);
  if (!c?.centre?.coordinates) return null;
  remember(c);
  return cache.get(c.code) ?? null;
}

/** Format accepté par PostGIS pour la colonne `location`. */
export function toPoint(commune: Commune): string {
  return `SRID=4326;POINT(${commune.longitude} ${commune.latitude})`;
}
