/**
 * Limitation simple du nombre de tentatives, en mémoire.
 * Suffisant pour un seul serveur ; à remplacer par Redis (ou équivalent) avec plusieurs instances.
 * Elle s'ajoute aux limites propres à Supabase Auth.
 */
const hits = new Map<string, number[]>();

export function consume(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const allowed = recent.length < limit;
  if (allowed) recent.push(now);
  hits.set(key, recent);

  if (hits.size > 10_000) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= windowMs)) hits.delete(k);
    }
  }
  return allowed;
}

/** Adresse IP du client, seulement si un proxy de confiance la transmet (TRUST_PROXY=true). */
export function clientIp(request: Request): string | null {
  if (process.env.TRUST_PROXY !== "true") return null;
  return request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || null;
}

/** Vrai si toutes les limites indiquées sont respectées. Les clés nulles sont ignorées. */
export function withinLimits(
  rules: Array<[key: string | null, limit: number, windowMs: number]>,
): boolean {
  return rules.every(
    ([key, limit, windowMs]) => key === null || consume(key, limit, windowMs),
  );
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
